import logging
from typing import Any, Dict, List, Optional

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.story_chapter_planner import build_global_story_bible

logger = logging.getLogger("agent_planner")


class ScenePlannerAgent:
    """
    Agent 1 — Đạo diễn Kịch bản:
    Đọc lướt hội thoại gốc + tiêu đề + nhãn giọng nói (S0/S1) để xuất SceneBible JSON:
    - genre, tone, style_instruction
    - characters & pronoun_rules (khóa cặp xưng hô xuyên suốt video)
    - locked_terms (gộp từ Planner + RAG + Series Memory)
    """

    SYSTEM_PROMPT = (
        "Bạn là Đạo diễn Kịch bản & Biên tập Phim ngắn Trung-Việt. "
        "Phân tích trích đoạn thoại, tiêu đề và gợi ý giọng nói để lập hồ sơ ngữ cảnh SceneBible. "
        "`pronoun_rules` CHỈ ghi quy tắc vai vế ngắn gọn khớp đúng giới tính/xưng hô thực tế trong `dialogue_sample` (VD: Mẹ-Con, Anh-Em, Sếp-Em, Mày-Tao khi gắt), TUYỆT ĐỐI KHÔNG tự bịa 'con trai' hoặc nhãn mâu thuẫn câu gốc. "
        "CHỈ trả về JSON Object hợp lệ, không giải thích dài dòng."
    )

    @classmethod
    def build_fallback_bible(
        cls,
        heuristic: Dict[str, Any],
        media_context: Optional[Dict[str, Any]] = None,
        rag_terms: Optional[Dict[str, str]] = None,
        style_preset: Optional[str] = None,
        rag_store: Optional[GlossaryRAGStore] = None,
    ) -> Dict[str, Any]:
        """Tạo SceneBible an toàn bằng quy tắc nếu Local LLM chưa phản hồi JSON chuẩn."""
        store = rag_store or GlossaryRAGStore()
        styles = (store.load_knowledge_specs().get("genre_rules") or {}).get("style_presets") or {}
        eff_style = style_preset if style_preset in styles else heuristic.get("style_id", "cinematic_standard")
        style_inst = (styles.get(eff_style) or {}).get("instruction") or heuristic.get("style_instruction", "")
        speakers = ((media_context or {}).get("speakers") or {}).get("profiles") or {}

        return {
            "genre_id": heuristic.get("genre_id", "daily_comedy"),
            "genre": heuristic.get("genre_name", "Đời thường / Phim ngắn"),
            "tone": "Tự nhiên, đúng nhịp cảm xúc gốc",
            "style_id": eff_style,
            "style_instruction": style_inst,
            "characters": speakers,
            "pronoun_rules": heuristic.get("pronouns", "Xưng hô tự nhiên theo vai vế (Anh-Em, Tôi-Cậu, Mày-Tao)."),
            "locked_terms": dict(rag_terms or {}),
            "planner_source": "heuristic_fallback",
        }

    @classmethod
    def plan_scene(
        cls,
        segments: List[Dict[str, Any]],
        video_title: str = "",
        media_context: Optional[Dict[str, Any]] = None,
        style_preset: Optional[str] = None,
        series_key: Optional[str] = None,
        rag_store: Optional[GlossaryRAGStore] = None,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Lập SceneBible cho toàn bộ video bằng Local LLM + Glossary RAG."""
        store = rag_store or GlossaryRAGStore()
        all_texts = [str(s.get("text_origin") or "").strip() for s in segments if s.get("text_origin")]
        top_captions = list((media_context or {}).get("top_captions") or [])
        heuristic = store.detect_genre_heuristic(all_texts, title=video_title, captions=top_captions)
        rag_terms = store.retrieve_matching_terms(
            all_texts,
            genre_id=heuristic["genre_id"],
            series_key=series_key,
        )
        base_bible = cls.build_fallback_bible(
            heuristic=heuristic,
            media_context=media_context,
            rag_terms=rag_terms,
            style_preset=style_preset,
            rag_store=store,
        )
        if not all_texts:
            return base_bible

        try:
            return build_global_story_bible(
                segments=segments,
                video_title=video_title,
                base_bible=base_bible,
                top_captions=top_captions,
                speakers=((media_context or {}).get("speakers") or {}).get("profiles") or {},
                rag_store=store,
                series_key=series_key,
                model=model,
                base_url=base_url,
            )
        except (ConnectionError, ConnectionRefusedError):
            raise
        except Exception as exc:
            logger.warning(f"Planner Agent dùng fallback heuristic do lỗi parse/LLM nhẹ: {exc}")
            return base_bible
