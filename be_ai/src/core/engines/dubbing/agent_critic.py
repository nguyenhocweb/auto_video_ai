import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple

from src.core.engines.dubbing.english_leak_guard import (
    deduplicate_consecutive_segments,
    has_excessive_english,
    rescue_english_leaks_sync,
    sanitize_english_artifacts_fast,
)
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.global_consistency_checker import run_global_consistency_pass
from src.core.engines.dubbing.local_llm_client import LocalLLMClient
from src.core.utils.text_sanitizer import clean_subtitle_text, is_ai_boilerplate

logger = logging.getLogger("agent_critic")

_EN_STRAY_RE = re.compile(r"\b(the|is|are|was|were|you|your|this|that|please|thank|subscribe)\b", re.I)
_PUNCT_ONLY_RE = re.compile(r"^[\d\.\s\-\:\,\[\]\(\)\<\>\|\/，。！？、；：“”‘’（）~～\•\*\_]+$")
_DANGLING_END_RE = re.compile(r"\b(?:nếu|vì|nhưng|khiến|rồi sẽ|hãy gọi|bị|bởi)\s*[.!]*$", re.I)


class CriticAlignerAgent:
    """
    Agent 3 — Tổng Biên Tập & Kiểm Định Nhịp (Hybrid Rule Gate + Selective 1-Pass Refine):
    - Vòng 1 (0ms GPU): Dọn văn dịch máy hiển nhiên theo anti_translationese.json, kiểm tra sót Hán/Anh,
      cảnh báo vượt trần tốc độ đọc (CPS > 20.5 ký tự/giây) và lỗi xưng hô 'tôi - bạn' cứng nhắc.
    - Vòng 2 (Chọn lọc tối đa 1 lượt): Chỉ gửi những dòng trượt Rule Gate sang Local LLM tự sửa lại.
    """

    SYSTEM_PROMPT = (
        "Bạn là Tổng biên tập kịch bản thuyết minh review phim ngắn chuyên nghiệp. "
        "Nhiệm vụ: (1) Nếu `draft_vi` bị cắt cụt/bỏ dở mệnh đề, dịch lại TRỌN VẸN câu từ `zh` bằng tiếng Việt tự nhiên; "
        "(2) Nếu `draft_vi` quá dài (`cur_w > max_w`), VIẾT LẠI THẬT SÚC TÍCH (cắt từ thừa) sao cho <= `max_w` từ nhưng GIỮ TRỌN Ý CHÍNH & thuật ngữ đúng. "
        "Ví dụ chuẩn: "
        "(cur_w=18, max_w=8) 'vì vậy anh ta đặc biệt chọn trung tâm thành phố để phát trực tiếp toàn bộ mạng' -> 'Hắn chọn trung tâm livestream toàn mạng.'; "
        "(cur_w=11, max_w=5) 'với cách này để tạo ra sự đe dọa mạnh mẽ' -> 'Nhằm răn đe cực gắt.'. "
        "TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ hay để sót tiếng Anh/Trung. "
        "Trả về duy nhất JSON: {\"fixes\": [{\"id\": 0, \"vi\": \"...\"}]}."
    )

    @classmethod
    def _apply_auto_replacements(cls, text: str, rules: List[Dict[str, str]]) -> str:
        out = sanitize_english_artifacts_fast(clean_subtitle_text(text))
        out = re.sub(r"[\u4e00-\u9fff]", "", out).strip()
        for rule in rules:
            pat = rule.get("pattern")
            repl = rule.get("replacement", "")
            if pat:
                out = re.sub(pat, repl, out, flags=re.I)
        return re.sub(r"\s+", " ", out).strip()

    @classmethod
    def _audit_single_line(
        cls,
        seg: Dict[str, Any],
        critic_flags: List[Dict[str, str]],
        genre_id: str,
        for_dubbing: bool = True,
    ) -> List[str]:
        """Kiểm tra lỗi logic, trần tốc độ miệng nói (<= 3.3 từ/s) hoặc CPS đọc và văn dịch máy."""
        vi = str(seg.get("text_translated") or "").strip()
        if not vi or vi == "[SKIP]":
            return []

        issues: List[str] = []
        dur = float(seg.get("duration") or max(0.8, float(seg.get("end", 1.0)) - float(seg.get("start", 0.0))))
        words = len(vi.split())
        wps = words / max(0.35, dur)
        if for_dubbing:
            max_words = max(5, int(round(dur * 3.8)))
            if words > max_words and wps > 4.1:
                issues.append(f"Quá dài cho thuyết minh ({words}>{max_words} từ trong {dur:.1f}s), hãy cô đọng sắc gọn giữ đúng ý chính.")
        else:
            max_chars = max(26, int(round(dur * 25.0)))
            if len(vi) > max_chars:
                issues.append(f"Quá dài ({len(vi)}>{max_chars} ký tự cho {dur:.1f}s), hãy rút gọn giữ nguyên ý.")

        zh = str(seg.get("text_origin") or "").strip()
        if _DANGLING_END_RE.search(vi) or (len(zh) >= 10 and words <= 3):
            issues.append("Câu dịch bị cắt cụt/bỏ dở mệnh đề, hãy dịch trọn nghĩa dựa trên `zh`.")

        if _EN_STRAY_RE.search(vi) or has_excessive_english(vi):
            issues.append("Còn sót từ tiếng Anh chưa Việt hóa tự nhiên.")

        for flag in critic_flags:
            code = flag.get("code", "")
            regex = flag.get("regex", "")
            if not regex:
                continue
            if code == "EXCESS_HAN_VIET" and genre_id == "ancient_wuxia":
                continue
            if re.search(regex, vi, flags=re.I):
                issues.append(str(flag.get("hint") or code))

        return issues

    @classmethod
    def refine_and_audit(
        cls,
        segments: List[Dict[str, Any]],
        scene_bible: Dict[str, Any],
        rag_store: Optional[GlossaryRAGStore] = None,
        enable_llm_refine: bool = True,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        for_dubbing: bool = True,
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """Làm sạch, kiểm định nhịp miệng nói và cô đọng chọn lọc theo micro-batch cho các dòng tràn thoại."""
        store = rag_store or GlossaryRAGStore()
        anti_rules = store.get_anti_translationese_rules()
        auto_repls = anti_rules.get("auto_replacements") or []
        critic_flags = anti_rules.get("critic_flags") or []
        genre_id = str(scene_bible.get("genre_id") or "daily_comedy")

        cleaned_list: List[Dict[str, Any]] = []
        flagged_items: List[Dict[str, Any]] = []

        for idx, seg in enumerate(segments):
            item = dict(seg)
            raw_vi = str(item.get("text_translated") or "").strip()
            if not raw_vi or re.search(r"\[\s*SKIP\s*\]", raw_vi, re.I):
                continue

            vi = cls._apply_auto_replacements(raw_vi, auto_repls)
            if not vi or _PUNCT_ONLY_RE.fullmatch(vi) or is_ai_boilerplate(vi):
                continue

            item["text_translated"] = vi
            issues = cls._audit_single_line(item, critic_flags, genre_id, for_dubbing=for_dubbing)
            if issues:
                dur = float(item.get("duration") or max(0.8, float(item.get("end", 1.0)) - float(item.get("start", 0.0))))
                wps = len(vi.split()) / max(0.35, dur)
                is_sev = any("tiếng Anh" in iss or "Hán" in iss or "cắt cụt" in iss for iss in issues)
                flagged_items.append({
                    "list_idx": len(cleaned_list),
                    "id": int(item.get("id", idx)),
                    "zh": str(item.get("text_origin") or "").strip(),
                    "draft_vi": vi,
                    "cur_w": len(vi.split()),
                    "max_w": max(5, int(round(dur * 3.7))),
                    "issues": issues,
                    "_prio": (1 if is_sev else 0, round(wps, 2)),
                    "_len_only": all("Quá dài" in iss for iss in issues),
                })
            cleaned_list.append(item)

        critic_fixed_count = 0
        pre_score = round(max(1.0, 10.0 - (len(flagged_items) / max(1, len(cleaned_list))) * 4.5), 2)
        has_severe_flag = any(fl["_prio"][0] == 1 for fl in flagged_items)
        has_dub_overflow = for_dubbing and any(fl["_prio"][1] > 4.2 for fl in flagged_items)
        should_invoke_llm_critic = (
            enable_llm_refine
            and flagged_items
            and (pre_score < 8.6 or has_severe_flag or has_dub_overflow or len(flagged_items) > 4)
        )
        if should_invoke_llm_critic:
            ordered = sorted(flagged_items, key=lambda x: x["_prio"], reverse=True)[:16]
            for start in range(0, len(ordered), 4):
                chunk_fl = ordered[start : start + 4]
                batch_for_llm = [
                    {
                        "id": local_idx,
                        "zh": f["zh"],
                        "draft_vi": f["draft_vi"],
                        "cur_w": f["cur_w"],
                        "max_w": f["max_w"],
                    }
                    for local_idx, f in enumerate(chunk_fl)
                ]
                payload = {
                    "genre": scene_bible.get("genre", ""),
                    "pronouns": scene_bible.get("pronoun_rules", ""),
                    "lines": batch_for_llm,
                }
                try:
                    raw_obj = LocalLLMClient.chat_json(
                        system_prompt=cls.SYSTEM_PROMPT,
                        user_prompt="Viết lại súc tích từng câu theo đúng thứ tự id 0..N-1 (BẮT BUỘC <= max_w từ):\n" + json.dumps(payload, ensure_ascii=False),
                        model=model, base_url=base_url, temperature=0.15, max_tokens=480, timeout=55.0,
                    )
                    fixes = (raw_obj or {}).get("fixes") if isinstance(raw_obj, dict) else raw_obj
                    if isinstance(fixes, list):
                        fix_map = {
                            int(fx["id"]): cls._apply_auto_replacements(str(fx["vi"]), auto_repls)
                            for fx in fixes if isinstance(fx, dict) and str(fx.get("id", "")).isdigit() and fx.get("vi")
                        }
                        for local_idx, fl in enumerate(chunk_fl):
                            new_vi = fix_map.get(local_idx, "")
                            old_vi = cleaned_list[fl["list_idx"]]["text_translated"]
                            if not new_vi or is_ai_boilerplate(new_vi) or new_vi == old_vi:
                                continue
                            if _DANGLING_END_RE.search(new_vi) or (len(fl["zh"]) >= 10 and len(new_vi.split()) <= 3):
                                continue
                            matched_terms = store.retrieve_matching_terms([fl["zh"]], genre_id=genre_id, extra_locked=scene_bible.get("locked_terms"))
                            if any(v.lower() in old_vi.lower() and v.lower() not in new_vi.lower() for v in matched_terms.values()):
                                continue
                            if fl["_len_only"] and (len(new_vi.split()) >= len(old_vi.split()) or len(new_vi.split()) < max(4, int(len(old_vi.split()) * 0.40))):
                                continue
                            cleaned_list[fl["list_idx"]]["text_translated"] = new_vi
                            cleaned_list[fl["list_idx"]]["critic_refined"] = True
                            critic_fixed_count += 1
                except Exception as exc:
                    logger.warning(f"Critic LLM refine batch {start} bỏ qua an toàn ({exc}), giữ bản Rule Clean.")

        if enable_llm_refine and any(has_excessive_english(str(s.get("text_translated") or "")) for s in cleaned_list):
            critic_fixed_count += rescue_english_leaks_sync(
                cleaned_list, scene_bible=scene_bible, model=model, base_url=base_url, text_key="text_translated"
            )

        critic_fixed_count += run_global_consistency_pass(
            cleaned_list,
            scene_bible=scene_bible,
            rag_store=store,
            series_key=scene_bible.get("series_key"),
            enable_llm_refine=enable_llm_refine,
            model=model,
            base_url=base_url,
        )

        cleaned_list = deduplicate_consecutive_segments(cleaned_list, text_key="text_translated", sim_threshold=82.0)

        remaining_issues = sum(1 for seg in cleaned_list if cls._audit_single_line(seg, critic_flags, genre_id, for_dubbing=for_dubbing))
        total = max(1, len(cleaned_list))
        wps_vals, tot_w, tot_d, overflow_cnt = [], 0, 0.0, 0
        for seg in cleaned_list:
            d = max(0.35, float(seg.get("duration") or max(0.5, float(seg.get("end", 1.0)) - float(seg.get("start", 0.0)))))
            w = len(str(seg.get("text_translated") or "").split())
            tot_w += w
            tot_d += d
            r = w / d
            wps_vals.append(r)
            if r > 3.7:
                overflow_cnt += 1
        avg_wps = round(tot_w / max(0.1, tot_d), 2)
        p90_wps = round(sorted(wps_vals)[int((len(wps_vals) - 1) * 0.9)], 2) if wps_vals else 0.0
        cps_violations = sum(
            1 for seg in cleaned_list
            if len(str(seg.get("text_translated") or "")) > max(26, int(round(float(seg.get("duration") or 1.5) * 25.0)))
        )
        score = round(max(1.0, 10.0 - (remaining_issues / total) * 4.5), 2)

        for i, seg in enumerate(cleaned_list):
            seg["id"] = i

        report = {
            "score": score,
            "is_approved": score >= 7.5 and len(cleaned_list) > 0,
            "total_lines": len(cleaned_list),
            "flagged_count": len(flagged_items),
            "critic_fixed_count": critic_fixed_count,
            "remaining_issues": remaining_issues,
            "cps_violation_rate": round(cps_violations / total, 3),
            "avg_wps": avg_wps,
            "p90_wps": p90_wps,
            "dubbing_overflow_count": overflow_cnt,
        }
        logger.info(
            f"[Critic Agent] QA={report['score']}/10, avg_wps={avg_wps}, p90_wps={p90_wps}, "
            f"overflow={overflow_cnt}, flagged={len(flagged_items)}, fixed={critic_fixed_count}"
        )
        return cleaned_list, report
