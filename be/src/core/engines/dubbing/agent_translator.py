import json
import logging
import re
from typing import Any, Callable, Dict, List, Optional

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.local_llm_client import LocalLLMClient
from src.core.utils.text_sanitizer import clean_subtitle_text, is_ai_boilerplate, is_length_hallucination

logger = logging.getLogger("agent_translator")


class ScriptTranslatorAgent:
    """
    Agent 2 — Biên kịch Vietsub Khẩu ngữ:
    - Chia micro-batch 8-10 câu tối ưu cho model 3B-4B ở context 4K.
    - Nhúng SceneBible + Sliding Window (3 câu trước + 2 câu lookahead) + Glossary khớp động + giới hạn CPS.
    - Tự động chia đôi batch (Bisect Fallback) nếu model nhỏ trả thiếu câu hoặc vỡ JSON.
    """

    BATCH_SIZE = 8
    SYSTEM_PROMPT = (
        "Bạn là Biên kịch phụ đề & thuyết minh người Việt bản ngữ. "
        "Dịch 100% TIẾNG VIỆT THOÁT Ý, SÚC TÍCH theo khẩu ngữ tự nhiên đúng vai vế xưng hô; "
        "cắt bỏ từ đệm rườm rà ('vì vậy', 'tại thời điểm đó', 'dứt lời', 'để tạo ra sự...') và TUÂN THỦ tối đa `max_w` từ (nếu có) để khớp nhịp đọc rõ ràng. "
        "CHỈ dịch đúng câu gốc (prev_vi chỉ giữ mạch xưng hô, KHÔNG chép ý câu trước), TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ, KHÔNG sót chữ Trung/Anh. "
        "Nếu câu gốc là rác BGM/follow hãy điền \"[SKIP]\". "
        "BẮT BUỘC trả về JSON Object dạng: {\"translations\": [{\"id\": 0, \"vi\": \"...\"}]}."
    )

    @classmethod
    def _sanitize_translated_line(
        cls, raw_val: str, zh_ref: str, matched_terms: Optional[Dict[str, str]] = None
    ) -> str:
        """Làm sạch câu dịch, lọc sót chữ Hán & boilerplate."""
        val = raw_val.strip()
        if not val:
            return ""
        if re.search(r"\[\s*SKIP\s*\]", val, re.I) or val.upper() == "SKIP":
            return "[SKIP]"
        if matched_terms and re.search(r"[\u4e00-\u9fff]", val):
            for zh_k, vi_v in matched_terms.items():
                if zh_k and zh_k in val and vi_v:
                    val = val.replace(zh_k, f" {vi_v} ")
        cleaned = re.sub(r"[\u4e00-\u9fff]", "", clean_subtitle_text(val))
        cleaned = re.sub(r"\s+([,.!?;:])", r"\1", re.sub(r"\s+", " ", cleaned)).strip()
        if cleaned and not is_ai_boilerplate(cleaned) and not is_length_hallucination(zh_ref, cleaned):
            return cleaned
        return ""

    @classmethod
    def _parse_batch_response(
        cls,
        raw_obj: Any,
        items: List[Dict[str, Any]],
        matched_terms: Optional[Dict[str, str]] = None,
    ) -> Dict[int, str]:
        """Chuẩn hóa kết quả JSON (chấp nhận cả {'translations': [...]} và list/dict)."""
        if isinstance(raw_obj, dict):
            candidates = (
                raw_obj.get("translations")
                or raw_obj.get("items")
                or raw_obj.get("lines")
                or raw_obj.get("results")
            )
            if candidates is None and ("vi" in raw_obj or "text" in raw_obj):
                candidates = [raw_obj]
            elif candidates is None and all(str(k).isdigit() for k in raw_obj.keys()):
                candidates = [{"id": int(k), "vi": v} for k, v in raw_obj.items()]
        elif isinstance(raw_obj, list):
            candidates = raw_obj
        else:
            candidates = None

        if not isinstance(candidates, list):
            return {}

        zh_by_id = {int(it["id"]): str(it["zh"]) for it in items}
        item_ids = [int(it["id"]) for it in items]
        parsed: Dict[int, str] = {}
        for pos_idx, entry in enumerate(candidates):
            if not isinstance(entry, dict):
                continue
            try:
                line_id = int(entry.get("id"))
            except (TypeError, ValueError):
                line_id = item_ids[pos_idx] if pos_idx < len(item_ids) else -1
            if line_id not in zh_by_id and 0 <= line_id < len(item_ids) and len(candidates) == len(item_ids):
                line_id = item_ids[line_id]
            elif line_id not in zh_by_id and pos_idx < len(item_ids) and len(candidates) == len(item_ids):
                line_id = item_ids[pos_idx]
            if line_id not in zh_by_id:
                continue
            val = str(entry.get("vi") or entry.get("text") or "")
            cleaned = cls._sanitize_translated_line(val, zh_by_id[line_id], matched_terms)
            if cleaned:
                parsed[line_id] = cleaned
        return parsed

    @classmethod
    def _translate_chunk_call(
        cls,
        chunk_items: List[Dict[str, Any]],
        scene_bible: Dict[str, Any],
        prev_lines: List[str],
        lookahead_zh: List[str],
        matched_terms: Dict[str, str],
        model: Optional[str],
        base_url: Optional[str],
    ) -> Dict[int, str]:
        """Thực hiện 1 lần gọi Local LLM cho danh sách câu nhỏ."""
        payload = {
            "scene": {
                "genre": scene_bible.get("genre", ""),
                "tone": scene_bible.get("tone", ""),
                "pronouns": scene_bible.get("pronoun_rules", ""),
                "style": scene_bible.get("style_instruction", ""),
            },
            "prev_vi": prev_lines[-3:],
            "lookahead_zh_readonly": lookahead_zh[:2],
            "glossary": matched_terms,
            "items": chunk_items,
            "output_format": "{\"translations\": [{\"id\": 0, \"vi\": \"bản dịch tự nhiên <= max_c ký tự\"}]}",
        }
        user_prompt = "Dịch đúng các phần tử trong `items` theo `output_format`:\n" + json.dumps(payload, ensure_ascii=False)
        raw_obj = LocalLLMClient.chat_json(
            system_prompt=cls.SYSTEM_PROMPT,
            user_prompt=user_prompt,
            model=model,
            base_url=base_url,
            temperature=0.15,
            max_tokens=min(360, max(160, len(chunk_items) * 38)),
            timeout=45.0,
        )
        return cls._parse_batch_response(raw_obj, chunk_items, matched_terms=matched_terms)

    @classmethod
    def _translate_with_bisect(
        cls,
        chunk_items: List[Dict[str, Any]],
        scene_bible: Dict[str, Any],
        prev_lines: List[str],
        lookahead_zh: List[str],
        matched_terms: Dict[str, str],
        model: Optional[str],
        base_url: Optional[str],
    ) -> Dict[int, str]:
        """Nếu model nhỏ parse lỗi hoặc trả thiếu câu, chia đôi đệ quy tối thiểu còn 1 câu."""
        if not chunk_items:
            return {}

        try:
            parsed = cls._translate_chunk_call(
                chunk_items, scene_bible, prev_lines, lookahead_zh, matched_terms, model, base_url
            )
            if len(parsed) >= max(1, int(len(chunk_items) * 0.8)):
                if len(parsed) == len(chunk_items):
                    return parsed
                missing = [it for it in chunk_items if int(it["id"]) not in parsed]
                if missing and len(chunk_items) > 1:
                    extra = cls._translate_with_bisect(
                        missing, scene_bible, prev_lines, lookahead_zh, matched_terms, model, base_url
                    )
                    parsed.update(extra)
                return parsed
        except (ConnectionError, ConnectionRefusedError):
            raise
        except Exception as exc:
            if len(chunk_items) == 1:
                logger.warning(f"Câu đơn lỗi JSON ({exc}); thử dịch lại dạng văn bản thuần...")
                return cls._translate_single_plain_fallback(
                    chunk_items[0], scene_bible, prev_lines, matched_terms, model, base_url
                )
            logger.warning(f"Chunk {len(chunk_items)} câu lỗi JSON/timeout ({exc}); thử chia đôi...")

        if len(chunk_items) == 1:
            return cls._translate_single_plain_fallback(
                chunk_items[0], scene_bible, prev_lines, matched_terms, model, base_url
            )

        mid = len(chunk_items) // 2
        left = cls._translate_with_bisect(
            chunk_items[:mid], scene_bible, prev_lines, [it["zh"] for it in chunk_items[mid : mid + 2]], matched_terms, model, base_url
        )
        tail_prev = prev_lines + [left[it["id"]] for it in chunk_items[:mid] if it["id"] in left and left[it["id"]] != "[SKIP]"]
        right = cls._translate_with_bisect(
            chunk_items[mid:], scene_bible, tail_prev[-3:], lookahead_zh, matched_terms, model, base_url
        )
        left.update(right)
        return left

    @classmethod
    def _translate_single_plain_fallback(
        cls, item: Dict[str, Any], scene_bible: Dict[str, Any], prev_lines: List[str],
        matched_terms: Dict[str, str], model: Optional[str], base_url: Optional[str],
    ) -> Dict[int, str]:
        """Dự phòng khi Local LLM lỗi cú pháp JSON ở câu đơn: gọi text thuần 1 dòng."""
        zh_ref, line_id = str(item.get("zh") or "").strip(), int(item["id"])
        if not zh_ref:
            return {}
        prompt = (
            f"Bối cảnh: {scene_bible.get('genre', '')} | Xưng hô: {scene_bible.get('pronoun_rules', '')}\n"
            f"Câu trước: {prev_lines[-2:]} | Từ điển: {matched_terms}\n"
            f"Dịch khẩu ngữ tiếng Việt tự nhiên (<= {item.get('max_c', 40)} ký tự), CHỈ 1 dòng, KHÔNG JSON:\n{zh_ref}"
        )
        try:
            raw = LocalLLMClient.chat_completion(
                system_prompt="Bạn là biên kịch Vietsub bản ngữ. Chỉ trả đúng 1 dòng tiếng Việt tự nhiên.",
                user_prompt=prompt, model=model, base_url=base_url,
                temperature=0.1, max_tokens=120, json_mode=False, timeout=25.0,
            )
        except (ConnectionError, ConnectionRefusedError):
            raise
        except Exception:
            return {}

        cleaned_raw = LocalLLMClient.strip_thinking_tags(raw)
        if '"vi"' in cleaned_raw or '"translations"' in cleaned_raw:
            try:
                rescued = cls._parse_batch_response(
                    LocalLLMClient.extract_json_payload(cleaned_raw), [item], matched_terms=matched_terms
                )
                if rescued:
                    return rescued
            except Exception:
                pass
        first_line = re.sub(r"^(?:vi|dịch|trả lời)\s*:\s*", "", (cleaned_raw.splitlines() or [""])[0].strip(), flags=re.I)
        cleaned = cls._sanitize_translated_line(first_line.strip().strip('"').strip("'"), zh_ref, matched_terms)
        return {line_id: cleaned} if cleaned else {}

    @classmethod
    def translate_segments(
        cls,
        segments: List[Dict[str, Any]],
        scene_bible: Dict[str, Any],
        series_key: Optional[str] = None,
        rag_store: Optional[GlossaryRAGStore] = None,
        progress_callback: Optional[Callable[[int, int], None]] = None,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        batch_size: int = BATCH_SIZE,
        for_dubbing: bool = True,
    ) -> List[Dict[str, Any]]:
        """Dịch toàn bộ segments theo micro-batch trượt với bộ nhớ ngữ cảnh."""
        if not segments:
            return []

        store = rag_store or GlossaryRAGStore()
        genre_id = str(scene_bible.get("genre_id") or "all")
        locked_terms = scene_bible.get("locked_terms") or {}

        drafts: List[Dict[str, Any]] = [dict(s) for s in segments]
        recent_pairs: List[tuple[str, str]] = []
        total = len(drafts)
        eff_batch = 5 if (batch_size == cls.BATCH_SIZE and LocalLLMClient.is_slow_inprocess_active(base_url)) else max(1, batch_size)

        for start in range(0, total, eff_batch):
            end = min(total, start + eff_batch)
            batch_slice = drafts[start:end]
            chunk_items: List[Dict[str, Any]] = []
            batch_zh: List[str] = []

            for seg in batch_slice:
                zh = str(seg.get("text_origin") or "").strip()
                dur = float(seg.get("duration") or max(0.8, float(seg.get("end", 1.0)) - float(seg.get("start", 0.0))))
                it_obj: Dict[str, Any] = {
                    "id": int(seg.get("id", start)), "spk": str(seg.get("speaker_cue") or seg.get("speaker_id") or "S0"),
                    "dur": round(dur, 2), "max_c": max(14, int(round(dur * (15.5 if for_dubbing else 19.0)))), "zh": zh,
                }
                if for_dubbing:
                    it_obj["max_w"] = max(3, int(round(dur * 3.2)))
                chunk_items.append(it_obj)
                batch_zh.append(zh)

            lookahead_zh = [str(drafts[j].get("text_origin") or "").strip() for j in range(end, min(total, end + 2))]
            matched_terms = store.retrieve_matching_terms(batch_zh, genre_id=genre_id, series_key=series_key, extra_locked=locked_terms)
            prev_win = recent_pairs[-3:]
            translated_map = cls._translate_with_bisect(
                chunk_items=chunk_items, scene_bible=scene_bible, prev_lines=[p[1] for p in prev_win],
                lookahead_zh=lookahead_zh, matched_terms=matched_terms, model=model, base_url=base_url,
            )

            for item, seg in zip(chunk_items, batch_slice):
                sid = int(seg.get("id", 0))
                vi = translated_map.get(sid, "")
                if vi and vi != "[SKIP]" and any(p_vi.lower() == vi.lower() and p_zh != item["zh"] for p_zh, p_vi in prev_win):
                    rescued = cls._translate_single_plain_fallback(item, scene_bible, [], matched_terms, model, base_url)
                    vi = rescued.get(sid) or vi
                seg["text_translated"] = vi
                if vi and vi != "[SKIP]":
                    recent_pairs.append((item["zh"], vi))

            if progress_callback:
                progress_callback(end, total)

        return drafts
