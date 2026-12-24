import hashlib
import logging
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

from src.core.engines.dubbing.agent_critic import CriticAlignerAgent
from src.core.engines.dubbing.agent_planner import ScenePlannerAgent
from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.hallucination_filter import is_cta_or_metadata_noise
from src.core.engines.dubbing.local_llm_client import LocalLLMClient
from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager

logger = logging.getLogger("local_agent_brain")


class LocalAgentBrain:
    """
    Facade Điều Phối Đầu Não AI Agent Vietsub 100% Local (Zero 3rd-party API Key):
    1. Planner Agent -> lập SceneBible & khóa cặp xưng hô.
    2. Translator Agent -> dịch micro-batch 10 câu có Sliding Window & RAG Glossary.
    3. Critic Agent -> quét lỗi Hán Việt/CPS/dịch máy & tự sửa 1 lượt có chọn lọc.
    4. Tự động giải phóng VRAM Local LLM ngay khi hoàn tất toàn bộ batch.
    """

    @classmethod
    def derive_series_key(cls, video_title: str = "", source_url: str = "") -> Optional[str]:
        """Sinh mã series từ tiêu đề/link cụ thể (bỏ qua tiêu đề mặc định tránh trộn nhân vật giữa video khác nhau)."""
        cleaned = (video_title or "").strip().lower()
        if cleaned in ("", "video douyin", "video", "untitled", "douyin"):
            cleaned = ""
        if not cleaned and not source_url:
            return None
        seed = cleaned[:60] if cleaned else source_url.strip()[:80]
        return hashlib.sha1(seed.encode("utf-8")).hexdigest()[:12]

    @classmethod
    def translate_segments(
        cls,
        segments: List[Dict[str, Any]],
        video_title: str = "",
        media_context: Optional[Dict[str, Any]] = None,
        style_preset: Optional[str] = None,
        series_key: Optional[str] = None,
        progress_callback: Optional[Callable[[int, int], None]] = None,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        unload_after: bool = True,
        enable_critic_llm: bool = True,
        for_dubbing: bool = True,
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """Chạy trọn vẹn quy trình 3 Agent trên Local LLM và trả về (segments_vi, brain_report)."""
        if not segments:
            return [], {"score": 0.0, "total_lines": 0, "engine": "local_agent"}

        t0 = time.time()
        rag_store = GlossaryRAGStore()
        filtered_segments = [s for s in segments if not is_cta_or_metadata_noise(str(s.get("text_origin") or ""))]
        if not filtered_segments:
            return [], {"score": 10.0, "total_lines": 0, "skipped_cta": len(segments), "engine": "local_agent"}

        try:
            scene_bible = ScenePlannerAgent.plan_scene(
                segments=filtered_segments,
                video_title=video_title,
                media_context=media_context,
                style_preset=style_preset,
                series_key=series_key,
                rag_store=rag_store,
                model=model,
                base_url=base_url,
            )
            if series_key:
                scene_bible["series_key"] = series_key

            drafts = ScriptTranslatorAgent.translate_segments(
                segments=filtered_segments,
                scene_bible=scene_bible,
                series_key=series_key,
                rag_store=rag_store,
                progress_callback=progress_callback,
                model=model,
                base_url=base_url,
                for_dubbing=for_dubbing,
            )

            final_segments, qa_report = CriticAlignerAgent.refine_and_audit(
                segments=drafts,
                scene_bible=scene_bible,
                rag_store=rag_store,
                enable_llm_refine=enable_critic_llm,
                model=model,
                base_url=base_url,
                for_dubbing=for_dubbing,
            )
        except OSError as conn_err:
            target = LocalLLMClient.get_active_endpoint_url(base_url)
            raise RuntimeError(
                f"Không thể kết nối Local LLM Brain tại {target} ({conn_err}). "
                "Vui lòng mở Ollama hoặc llama-server trên máy trước khi chạy!"
            ) from conn_err
        finally:
            if unload_after:
                LocalLLMClient.unload_model(model_name=model, base_url=base_url)
                VRAMLeaseManager.purge_torch_vram()

        elapsed_sec = round(time.time() - t0, 2)
        report = {
            "engine": "local_agent",
            "elapsed_sec": elapsed_sec,
            "scene_bible": {
                "genre_id": scene_bible.get("genre_id"),
                "genre": scene_bible.get("genre"),
                "tone": scene_bible.get("tone"),
                "pronoun_rules": scene_bible.get("pronoun_rules"),
                "planner_source": scene_bible.get("planner_source"),
            },
            **qa_report,
        }
        logger.info(
            f"[LocalAgentBrain] Hoàn tất {len(final_segments)} câu trong {elapsed_sec}s "
            f"(QA={report.get('score')}/10, Critic fixed={report.get('critic_fixed_count')})."
        )
        return final_segments, report
