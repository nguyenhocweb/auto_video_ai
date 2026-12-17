import json
import logging
from typing import Any, Dict, List, Optional

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.local_llm_client import LocalLLMClient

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

        sample_lines = [
            {
                "id": idx,
                "spk": str(seg.get("speaker_cue") or seg.get("speaker_id") or "S0"),
                "zh": str(seg.get("text_origin") or "").strip(),
            }
            for idx, seg in enumerate(segments[:12])
            if str(seg.get("text_origin") or "").strip()
        ]
        user_payload = {
            "title": (video_title or "").strip(),
            "top_captions": top_captions[:4],
            "speakers": ((media_context or {}).get("speakers") or {}).get("profiles") or {},
            "heuristic_genre": base_bible["genre"],
            "known_terms": rag_terms,
            "dialogue_sample": sample_lines,
            "required_schema": {
                "genre": "tên thể loại tiếng Việt",
                "tone": "giọng điệu chủ đạo (vd: hài hước, kịch tính, lạnh lùng)",
                "characters": {"S0": "vai vế/giới tính nhân vật S0"},
                "pronoun_rules": "quy tắc xưng hô cụ thể giữa các nhân vật bằng tiếng Việt",
                "locked_terms": {"từ_hán_tên_riêng": "từ_dịch_khóa_nhất_quán"},
            },
        }
        user_prompt = (
            "Phân tích dữ liệu sau và xuất duy nhất JSON Object theo `required_schema`:\n"
            + json.dumps(user_payload, ensure_ascii=False)
        )

        try:
            parsed = LocalLLMClient.chat_json(
                system_prompt=cls.SYSTEM_PROMPT,
                user_prompt=user_prompt,
                model=model,
                base_url=base_url,
                temperature=0.1,
                max_tokens=280,
                timeout=35.0,
            )
            if not isinstance(parsed, dict):
                return base_bible

            merged = dict(base_bible)
            for key in ("genre", "tone", "pronoun_rules"):
                val = str(parsed.get(key) or "").strip()
                if val:
                    merged[key] = val
            if isinstance(parsed.get("characters"), dict) and parsed["characters"]:
                merged["characters"] = parsed["characters"]
            llm_terms = parsed.get("locked_terms")
            if isinstance(llm_terms, dict):
                merged_terms = dict(rag_terms)
                for zh, vi in llm_terms.items():
                    if isinstance(zh, str) and isinstance(vi, str) and zh.strip() and vi.strip():
                        merged_terms[zh.strip()] = vi.strip()
                merged["locked_terms"] = merged_terms

            merged["planner_source"] = "local_llm"
            if series_key:
                store.save_series_memory(
                    series_key=series_key,
                    genre=merged["genre"],
                    pronoun_rules=merged["pronoun_rules"],
                    characters=merged["characters"],
                    locked_terms=merged["locked_terms"],
                )
            return merged
        except OSError:
            raise
        except Exception as exc:
            logger.warning(f"Planner Agent dùng fallback heuristic do lỗi parse/LLM nhẹ: {exc}")
            return base_bible
