import json
import logging
import re
from typing import Any, Dict, List, Optional

from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore
from src.core.engines.dubbing.local_llm_client import LocalLLMClient
from src.core.utils.text_sanitizer import clean_subtitle_text, is_ai_boilerplate

logger = logging.getLogger("global_consistency_checker")

_CJK_RE = re.compile(r"[\u4e00-\u9fff\u3040-\u30ff]")
_DANGLING_RE = re.compile(r"\b(?:nếu|vì|nhưng|khiến|rồi sẽ|hãy gọi|bị|bởi)\s*[.!]*$", re.I)
_DRAMATIC_GENRES = {"family_emotion", "ancient_wuxia", "republic_mystery", "underworld_action", "ceo_romance", "horror_system_game"}
_BAN_PRONOUN_RE = re.compile(
    r"(?:^|\s)bạn(?=\s|$|[,.!?])|\btôi\s+.*\bbạn\b|\bbạn\s+.*\btôi\b|\b(?:mẹ|bố|má|ba)\s+ơi\b.*\btôi\b",
    re.I,
)
# Cụm tiếng Việt hợp lệ có từ 'bạn' (tránh bắt nhầm 'bạn thân', 'bạn học', 'kết bạn')
_SAFE_BAN_COMPOUNDS_RE = re.compile(r"\b(?:bạn thân|bạn học|bạn bè|kết bạn|tình bạn|bạn đồng hành|bạn gái|bạn trai)\b", re.I)

_SYSTEM_CONSISTENCY = (
    "Bạn là Biên tập viên đọc soát toàn bộ kịch bản Vietsub. "
    "Nhiệm vụ: Sửa đúng các câu bị sót/dịch sai tên riêng (`required_terms`) hoặc bị rớt đại từ sượng ('bạn'/'tôi') về đúng vai vế `pronouns` và ngữ cảnh `prev_vi`. "
    "BẮT BUỘC giữ trọn mọi cụm từ trong `required_terms`, 100% tiếng Việt tự nhiên, không sót chữ Hán/Anh, không cắt cụt câu. "
    "Trả duy nhất JSON: {\"fixes\": [{\"id\": 0, \"vi\": \"...\"}]}."
)


def _has_forbidden_ban_pronoun(text_vi: str, genre_id: str) -> bool:
    if genre_id not in _DRAMATIC_GENRES:
        return False
    scrubbed = _SAFE_BAN_COMPOUNDS_RE.sub("", text_vi)
    return bool(_BAN_PRONOUN_RE.search(scrubbed))


def _missing_locked_entities(zh: str, vi: str, locked_terms: Dict[str, str]) -> Dict[str, str]:
    low_vi = vi.lower()
    missing: Dict[str, str] = {}
    for zk, vv in locked_terms.items():
        if not zk or not vv or zk not in zh:
            continue
        if len(zk) < 2 and zk not in ("朕",):
            continue
        if vv.lower() not in low_vi:
            missing[zk] = vv
    return missing


def run_global_consistency_pass(
    segments: List[Dict[str, Any]],
    scene_bible: Dict[str, Any],
    rag_store: GlossaryRAGStore,
    series_key: Optional[str] = None,
    enable_llm_refine: bool = True,
    model: Optional[str] = None,
    base_url: Optional[str] = None,
) -> int:
    """
    Kiểm toán nhất quán toàn tập (Entity Drift + Pronoun Drift):
    - Đảm bảo 1 tên nhân vật/địa danh xuyên suốt cả video dùng đúng tên khóa trong GlobalStoryBible.
    - Chữa triệt để đại từ 'bạn'/'tôi' lạc quẻ trong cảnh gia đình, cổ trang, giang hồ, tổng tài.
    Trả về số câu đã được hiệu đính.
    """
    if not segments:
        return 0

    genre_id = str(scene_bible.get("genre_id") or "daily_comedy")
    bible_terms = dict(scene_bible.get("locked_terms") or {})
    if series_key:
        for zk, vv in rag_store.get_series_terms(series_key).items():
            bible_terms.setdefault(zk, vv)

    candidates: List[Dict[str, Any]] = []
    for idx, seg in enumerate(segments):
        zh = str(seg.get("text_origin") or "").strip()
        vi = str(seg.get("text_translated") or "").strip()
        if not zh or not vi or vi == "[SKIP]":
            continue
        matched_terms = rag_store.retrieve_matching_terms(
            [zh], genre_id=genre_id, series_key=series_key, extra_locked=bible_terms
        )
        missing = _missing_locked_entities(zh, vi, matched_terms)
        bad_pron = _has_forbidden_ban_pronoun(vi, genre_id)
        if missing or bad_pron:
            prev_vi = [
                str(segments[j].get("text_translated") or "").strip()
                for j in range(max(0, idx - 2), idx)
                if segments[j].get("text_translated")
            ]
            candidates.append(
                {
                    "idx": idx,
                    "zh": zh,
                    "draft_vi": vi,
                    "spk": str(seg.get("speaker_cue") or "S0"),
                    "dur": float(seg.get("duration") or 2.0),
                    "prev_vi": prev_vi,
                    "required_terms": missing,
                    "fix_pronoun": bad_pron,
                    "_prio": (1 if missing else 0, len(missing)),
                }
            )

    if not candidates or not enable_llm_refine:
        return 0

    ordered = sorted(candidates, key=lambda x: x["_prio"], reverse=True)[:16]
    fixed = 0
    for start in range(0, len(ordered), 4):
        batch = ordered[start : start + 4]
        payload = {
            "genre": scene_bible.get("genre", ""),
            "pronouns": scene_bible.get("pronoun_rules", ""),
            "plot": str(scene_bible.get("global_plot_arc") or "")[:240],
            "items": [
                {
                    "id": loc_i,
                    "spk": c["spk"],
                    "prev_vi": c["prev_vi"],
                    "zh": c["zh"],
                    "draft_vi": c["draft_vi"],
                    "required_terms": c["required_terms"],
                    "max_c": max(28, int(round(c["dur"] * 24.0))),
                }
                for loc_i, c in enumerate(batch)
            ],
        }
        try:
            raw = LocalLLMClient.chat_json(
                system_prompt=_SYSTEM_CONSISTENCY,
                user_prompt="Hiệu đính đúng các câu theo `required_terms` và `pronouns`:\n" + json.dumps(payload, ensure_ascii=False),
                model=model,
                base_url=base_url,
                temperature=0.1,
                max_tokens=480,
                timeout=55.0,
            )
            fixes = (raw or {}).get("fixes") if isinstance(raw, dict) else raw
            if not isinstance(fixes, list):
                continue
            by_id = {
                int(fx["id"]): clean_subtitle_text(str(fx["vi"]))
                for fx in fixes
                if isinstance(fx, dict) and str(fx.get("id", "")).isdigit() and fx.get("vi")
            }
            for loc_i, c in enumerate(batch):
                new_vi = by_id.get(loc_i, "").strip()
                if not new_vi or new_vi == c["draft_vi"] or _CJK_RE.search(new_vi) or is_ai_boilerplate(new_vi):
                    continue
                if _DANGLING_RE.search(new_vi) or (len(c["zh"]) >= 10 and len(new_vi.split()) <= 3):
                    continue
                req_vals = [v.lower() for v in c["required_terms"].values()]
                if req_vals and not all(v in new_vi.lower() for v in req_vals):
                    continue
                segments[c["idx"]]["text_translated"] = new_vi
                segments[c["idx"]]["consistency_fixed"] = True
                fixed += 1
        except Exception as exc:
            logger.warning(f"GlobalConsistency batch {start} bỏ qua an toàn ({exc}).")
    return fixed
