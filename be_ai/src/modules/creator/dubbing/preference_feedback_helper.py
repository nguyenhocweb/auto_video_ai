import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings
from src.core.utils.date_utils import to_vn_iso, get_vn_now

logger = logging.getLogger("preference_feedback_helper")

_CJK_RE = re.compile(r"[\u4e00-\u9fff\u3040-\u30ff]")
_PUNCT_STRIP_RE = re.compile(r"[\s,.!?;:'\"“”‘’()\[\]\-]+")


class PreferenceFeedbackHelper:
    """
    Thu thập bản sửa phụ đề tay của Biên tập viên thật thành cặp Preference (Chosen vs Rejected)
    cho vòng lặp tự cải thiện DPO chuẩn Product.
    """

    @staticmethod
    def _is_meaningful_edit(zh: str, ai_vi: str, human_vi: str) -> bool:
        z, a, h = (zh or "").strip(), (ai_vi or "").strip(), (human_vi or "").strip()
        if not z or not a or not h or _CJK_RE.search(h) or len(h) < 3:
            return False
        return _PUNCT_STRIP_RE.sub("", a.lower()) != _PUNCT_STRIP_RE.sub("", h.lower())

    @classmethod
    def _build_dpo_record(cls, genre: str, item: Dict[str, Any]) -> Dict[str, Any]:
        dur = max(0.8, float(item.get("dur") or 2.0))
        prompt_obj = {
            "scene": {"genre": genre or "Đời thường / Phim ngắn", "plot_context": str(item.get("plot_context") or "")[:240]},
            "prev_vi": [str(x) for x in (item.get("prev_vi") or [])[-4:]],
            "items": [{"id": 0, "spk": str(item.get("spk") or "S0"), "dur": round(dur, 2), "max_c": max(24, int(round(dur * 22.0))), "zh": str(item["zh"]).strip()}],
        }
        return {
            "prompt": json.dumps(prompt_obj, ensure_ascii=False),
            "chosen": json.dumps({"translations": [{"id": 0, "vi": str(item["human_vi"]).strip()}]}, ensure_ascii=False),
            "rejected": json.dumps({"translations": [{"id": 0, "vi": str(item["ai_vi"]).strip()}]}, ensure_ascii=False),
        }

    @classmethod
    def save_to_jsonl(
        cls,
        genre: str,
        edits: List[Dict[str, Any]],
        output_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        target = output_path or (settings.STORAGE_DIR / "dubbing_training" / "human_feedback_dpo.jsonl")
        target.parent.mkdir(parents=True, exist_ok=True)
        existing_keys: set[str] = set()
        if target.exists():
            for ln in target.read_text(encoding="utf-8").splitlines():
                if not ln.strip():
                    continue
                try:
                    existing_keys.add(ln.strip())
                except Exception:
                    pass

        saved = 0
        with open(target, "a", encoding="utf-8") as fh:
            for it in edits:
                if not cls._is_meaningful_edit(str(it.get("zh") or ""), str(it.get("ai_vi") or ""), str(it.get("human_vi") or "")):
                    continue
                row_txt = json.dumps(cls._build_dpo_record(genre, it), ensure_ascii=False)
                if row_txt in existing_keys:
                    continue
                existing_keys.add(row_txt)
                fh.write(row_txt + "\n")
                saved += 1

        return {"saved_count": saved, "total_jsonl_count": len(existing_keys), "jsonl_path": str(target)}

    @classmethod
    async def save_preference_pairs(
        cls,
        user_id: str,
        video_title: str,
        genre: str,
        edits: List[Dict[str, Any]],
        mongo_db: Any = None,
        output_path: Optional[Path] = None,
    ) -> Dict[str, Any]:
        """Lưu đồng thời file JSONL cho training và bản ghi MongoDB để kiểm toán chất lượng."""
        res = cls.save_to_jsonl(genre=genre, edits=edits, output_path=output_path)
        valid_docs = [
            {
                "user_id": str(user_id),
                "video_title": (video_title or "").strip(),
                "genre": (genre or "").strip(),
                "zh": str(it["zh"]).strip(),
                "ai_vi": str(it["ai_vi"]).strip(),
                "human_vi": str(it["human_vi"]).strip(),
                "dur": float(it.get("dur") or 2.0),
                "prev_vi": [str(x) for x in (it.get("prev_vi") or [])[-4:]],
                "created_at": to_vn_iso(get_vn_now()),
            }
            for it in edits
            if cls._is_meaningful_edit(str(it.get("zh") or ""), str(it.get("ai_vi") or ""), str(it.get("human_vi") or ""))
        ]
        if valid_docs:
            try:
                from src.core.database_mongo import get_mongo_db

                db = mongo_db if mongo_db is not None else get_mongo_db()
                await db["vietsub_preference_feedback"].insert_many(valid_docs)
            except Exception as exc:
                logger.warning(f"Lưu MongoDB preference feedback tạm thời bỏ qua ({exc}), đã lưu an toàn vào JSONL.")
        return res
