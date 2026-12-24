import json
import logging
import re
from typing import Any, Callable, Dict, List, Optional

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.local_llm_client import LocalLLMClient
from src.core.engines.dubbing.scene_chunker import build_dynamic_scene_batches, format_running_summary
from src.core.engines.dubbing.translator_response_parser import (
    parse_batch_response,
    sanitize_translated_line,
    translate_single_plain_fallback,
)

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
        "Dịch 100% TIẾNG VIỆT THOÁT Ý trọn vẹn cả câu theo khẩu ngữ tự nhiên (lược chủ ngữ nếu liền mạch, cấm từ đệm sáo). "
        "TUYỆT ĐỐI KHÔNG chép lại dù chỉ 1 chữ Hán nào trong `vi`, KHÔNG cắt cụt mệnh đề hay bỏ dở câu (cấm 'nếu.', 'hãy gọi.'), khóa đúng `glossary`. "
        "Giữ đúng vai vế trên câu gốc (女儿=Con gái, 儿子=Con trai, 陛下=Bệ hạ, 秘书=Thư ký, 老大=Sếp/Đại ca, 废话=nói nhảm) & linh hoạt Anh-Em/Mày-Tao/Ông-Tôi, CẤM 'Tôi-Bạn'. "
        "Câu rác BGM/follow điền \"[SKIP]\". "
        "Ví dụ JSON chuẩn: {\"translations\": [{\"id\": 0, \"vi\": \"Con gái à, ra ngoài ấm ức thì về với mẹ.\"}, {\"id\": 1, \"vi\": \"[SKIP]\"}]}."
    )

    @classmethod
    def _sanitize_translated_line(
        cls,
        raw_val: str,
        zh_ref: str,
        matched_terms: Optional[Dict[str, str]] = None,
        reject_hanzi_leak: bool = True,
    ) -> str:
        """Ủy quyền làm sạch câu dịch (từ chối sót Hán tự để kích hoạt dịch lại)."""
        return sanitize_translated_line(raw_val, zh_ref, matched_terms, reject_hanzi_leak=reject_hanzi_leak)

    @classmethod
    def _parse_batch_response(
        cls,
        raw_obj: Any,
        items: List[Dict[str, Any]],
        matched_terms: Optional[Dict[str, str]] = None,
    ) -> Dict[int, str]:
        """Ủy quyền parse & chống lệch ID batch."""
        return parse_batch_response(raw_obj, items, matched_terms=matched_terms, reject_hanzi_leak=True)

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
                "plot_context": scene_bible.get("running_summary", ""),
            },
            "prev_vi": prev_lines[-4:],
            "lookahead_zh_readonly": lookahead_zh[:3],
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
            max_tokens=min(960, max(240, len(chunk_items) * 90)),
            timeout=75.0,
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
        cls,
        item: Dict[str, Any],
        scene_bible: Dict[str, Any],
        prev_lines: List[str],
        matched_terms: Dict[str, str],
        model: Optional[str],
        base_url: Optional[str],
    ) -> Dict[int, str]:
        """Ủy quyền dịch dự phòng câu đơn."""
        return translate_single_plain_fallback(item, scene_bible, prev_lines, matched_terms, model, base_url)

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
        slow_mode = LocalLLMClient.is_slow_inprocess_active(base_url)
        eff_max = 5 if (batch_size == cls.BATCH_SIZE and slow_mode) else max(1, min(batch_size, 8))
        batches = build_dynamic_scene_batches(
            drafts,
            chapters=scene_bible.get("chapters"),
            min_batch=min(4, eff_max),
            target_batch=min(6, eff_max),
            max_batch=eff_max,
        )
        prev_chapter_summaries: List[str] = []
        last_ch_idx: Optional[int] = None

        for start, end, ch_meta in batches:
            ch_idx = int(ch_meta.get("chapter_idx", 0))
            if last_ch_idx is not None and ch_idx != last_ch_idx:
                prev_ch = next((c for c in (scene_bible.get("chapters") or []) if int(c.get("chapter_idx", -1)) == last_ch_idx), None)
                if prev_ch and prev_ch.get("summary"):
                    prev_chapter_summaries.append(str(prev_ch["summary"]))
            last_ch_idx = ch_idx

            batch_slice = drafts[start:end]
            chunk_items: List[Dict[str, Any]] = []
            batch_zh: List[str] = []

            for local_idx, seg in enumerate(batch_slice):
                zh = str(seg.get("text_origin") or "").strip()
                dur = float(seg.get("duration") or max(0.8, float(seg.get("end", 1.0)) - float(seg.get("start", 0.0))))
                it_obj: Dict[str, Any] = {
                    "id": local_idx, "spk": str(seg.get("speaker_cue") or seg.get("speaker_id") or "S0"),
                    "dur": round(dur, 2), "max_c": max(24, int(round(dur * (21.0 if for_dubbing else 24.0)))), "zh": zh,
                }
                if for_dubbing:
                    it_obj["max_w"] = max(5, int(round(dur * 3.9)))
                chunk_items.append(it_obj)
                batch_zh.append(zh)

            lookahead_zh = [str(drafts[j].get("text_origin") or "").strip() for j in range(end, min(total, end + 3))]
            matched_terms = store.retrieve_matching_terms(batch_zh, genre_id=genre_id, series_key=series_key, extra_locked=locked_terms)
            prev_win = recent_pairs[-4:]
            batch_bible = dict(scene_bible)
            if ch_meta.get("pronoun_rules"):
                batch_bible["pronoun_rules"] = ch_meta["pronoun_rules"]
            batch_bible["running_summary"] = format_running_summary(
                str(scene_bible.get("global_plot_arc") or ""),
                prev_chapter_summaries,
                str(ch_meta.get("summary") or ""),
                prev_win,
            )
            translated_map = cls._translate_with_bisect(
                chunk_items=chunk_items, scene_bible=batch_bible, prev_lines=[p[1] for p in prev_win],
                lookahead_zh=lookahead_zh, matched_terms=matched_terms, model=model, base_url=base_url,
            )

            for item, seg in zip(chunk_items, batch_slice):
                lid = int(item["id"])
                vi = translated_map.get(lid, "")
                if not vi and item["zh"]:
                    rescued = cls._translate_single_plain_fallback(item, batch_bible, [p[1] for p in prev_win], matched_terms, model, base_url)
                    vi = rescued.get(lid, "")
                elif vi and vi != "[SKIP]" and any(p_vi.lower() == vi.lower() and p_zh != item["zh"] for p_zh, p_vi in prev_win):
                    rescued = cls._translate_single_plain_fallback(item, batch_bible, [], matched_terms, model, base_url)
                    vi = rescued.get(lid) or vi
                seg["text_translated"] = vi
                if vi and vi != "[SKIP]":
                    recent_pairs.append((item["zh"], vi))

            if progress_callback:
                progress_callback(end, total)

        return drafts
