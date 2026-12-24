import asyncio
import json
import re
from typing import Any, Dict, List, Optional

from rapidfuzz import fuzz

from src.core.engines.dubbing.local_llm_client import LocalLLMClient

_VI_DIACRITIC_RE = re.compile(
    r"[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ"
    r"ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]"
)
_EN_HONORIFIC_RE = re.compile(r"\b(?:Mr|Mrs|Ms|Miss)\.?\s*", re.IGNORECASE)
_EN_COMMON_LEAK_RE = re.compile(
    r"\b(?:chump|everything|something|nothing|anything|someone|everyone|anyone|actually|literally|"
    r"suddenly|probably|definitely|however|because|although|already|anymore|forever|together|"
    r"outside|inside|behind|before|between|through|without|against|warning|monster|creature|"
    r"human|people|person|friend|brother|sister|father|mother|detector|trap|unlock|bound|"
    r"ground|floor|projection|shadow|wizard|destroy|completely|plan|ruin|just\s+now|bro|now|left|check)\b",
    re.IGNORECASE,
)
_EN_SUFFIX_OR_CHAR_RE = re.compile(
    r"(?:[fjwz]|'s$|tion$|sion$|ment$|ness$|able$|ible$|less$|ous$|fully$|ingly$|thing$|where$)",
    re.IGNORECASE,
)

_SAFE_LOAN_TOKENS = frozenset({
    "ai", "vip", "ceo", "ok", "tv", "mv", "dj", "mc", "pc", "gpu", "cpu", "id", "dlc",
    "hr", "pr", "it", "ui", "ux", "cg", "fps", "hd", "4k", "bgm", "ost", "pdf", "app",
    "web", "wifi", "youtube", "tiktok", "facebook", "iphone", "google", "online",
    "boss", "game", "top", "combo", "level", "team", "review", "mega", "livestream",
})

_VI_PLAIN_WORDS = frozenset({
    "anh", "em", "con", "cha", "me", "ong", "ba", "co", "chu", "bac", "toi", "ban",
    "no", "ho", "ta", "minh", "nha", "nguoi", "nay", "kia", "day", "khi", "luc",
    "sau", "truoc", "trong", "ngoai", "tren", "duoi", "cho", "voi", "hay", "hoac",
    "nhung", "ma", "thi", "la", "do", "vi", "neu", "nen", "se", "da", "dang",
    "khong", "chua", "roi", "nhe", "di", "ra", "vao", "len", "xuong", "ve", "den",
    "tai", "tu", "qua", "lai", "het", "xong", "lam", "noi", "nghe", "xem", "thay",
    "biet", "hieu", "muon", "can", "phai", "duoc", "bi", "mat", "giu", "lay", "dua",
    "mang", "chay", "bay", "dung", "ngoi", "nam", "ngu", "an", "uong", "choi", "hoc",
    "yeu", "ghet", "so", "vui", "buon", "dau", "tot", "xau", "cao", "thap", "lon",
    "nho", "nhieu", "it", "mot", "hai", "bon", "sau", "tam", "chin", "muoi", "cua",
    "va", "cac", "moi", "toan", "ca", "chung", "cung", "them", "nua", "hon", "bang",
    "nhu", "the", "sao", "nao", "ai", "gi", "chi", "bao", "may", "lo", "du", "nhanh",
})

_FAST_EN_REPLACEMENTS = [
    (re.compile(r"\bUnlock\s+new\s+skill\b", re.IGNORECASE), "Mở khóa kỹ năng mới"),
    (re.compile(r"\bBound\s+Trap\s+Detector\b", re.IGNORECASE), "Máy dò bẫy rập"),
    (re.compile(r"\bground\s+floor\b", re.IGNORECASE), "tầng hầm"),
    (re.compile(r"\bprojection\b", re.IGNORECASE), "ảo ảnh"),
    (re.compile(r"\bjust\s+now\b", re.IGNORECASE), "vừa nãy"),
    (re.compile(r"\bvừa\s+now\b", re.IGNORECASE), "vừa nãy"),
    (re.compile(r"\bnow\b", re.IGNORECASE), "lúc này"),
    (re.compile(r"\bbro\b", re.IGNORECASE), "ông bạn"),
    (re.compile(r"\beverything\b", re.IGNORECASE), "mọi thứ"),
    (re.compile(r"\bsomething\b", re.IGNORECASE), "thứ gì đó"),
    (re.compile(r"\bnothing\b", re.IGNORECASE), "chẳng có gì"),
    (re.compile(r"\bactually\b", re.IGNORECASE), "thật ra"),
    (re.compile(r"\bliterally\b", re.IGNORECASE), "thật sự"),
    (re.compile(r"\bchump\b", re.IGNORECASE), "ông bạn"),
    (re.compile(r"\bMr\.\s*", re.IGNORECASE), "Ngài "),
    (re.compile(r"\bMrs\.\s*", re.IGNORECASE), "Bà "),
]


def _normalize_dedup_key(text: str) -> str:
    cleaned = re.sub(r"[^\wÀ-ỹ\s]", " ", (text or "").lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def has_excessive_english(text: str) -> bool:
    """Phát hiện câu tiếng Việt vẫn còn sót cụm/câu tiếng Anh chưa dịch."""
    raw = (text or "").strip()
    if len(raw) < 3:
        return False
    if _EN_HONORIFIC_RE.search(raw) or _EN_COMMON_LEAK_RE.search(raw):
        return True

    tokens = re.findall(r"[A-Za-zÀ-ỹ]+(?:'[A-Za-z]+)?", raw)
    if not tokens:
        return False

    non_vi_flags: List[bool] = []
    for tok in tokens:
        low = tok.lower()
        if _VI_DIACRITIC_RE.search(tok) or low in _SAFE_LOAN_TOKENS or low in _VI_PLAIN_WORDS:
            non_vi_flags.append(False)
            continue
        is_pure_ascii = bool(re.fullmatch(r"[A-Za-z]{2,}(?:'[A-Za-z]+)?", tok))
        if is_pure_ascii and _EN_SUFFIX_OR_CHAR_RE.search(tok):
            return True
        non_vi_flags.append(is_pure_ascii)

    consecutive = 0
    for flagged in non_vi_flags:
        consecutive = consecutive + 1 if flagged else 0
        if consecutive >= 2:
            return True

    non_vi_count = sum(1 for f in non_vi_flags if f)
    if len(raw) >= 8 and not _VI_DIACRITIC_RE.search(raw) and non_vi_count >= 2:
        return True
    return non_vi_count >= 2 and (non_vi_count / max(1, len(tokens))) >= 0.35


def sanitize_english_artifacts_fast(text: str) -> str:
    """Thay nhanh các cụm từ tiếng Anh hay bị rò rỉ trong anime/donghua recap."""
    out = (text or "").strip()
    for pat, repl in _FAST_EN_REPLACEMENTS:
        out = pat.sub(repl, out)
    return re.sub(r"\s{2,}", " ", out).strip()


def deduplicate_consecutive_segments(
    segments: List[Dict[str, Any]],
    text_key: str = "text",
    sim_threshold: float = 82.0,
) -> List[Dict[str, Any]]:
    """Gộp các dòng phụ đề/OCR liền kề bị trùng lặp nội dung để tránh lặp thoại."""
    if not segments:
        return []
    merged: List[Dict[str, Any]] = []
    for raw in segments:
        cur = dict(raw)
        cur_txt = str(cur.get(text_key) or "").strip()
        if not merged or not cur_txt:
            merged.append(cur)
            continue

        prev = merged[-1]
        prev_txt = str(prev.get(text_key) or "").strip()
        n_prev = _normalize_dedup_key(prev_txt)
        n_cur = _normalize_dedup_key(cur_txt)
        prev_zh = str(prev.get("text_origin") or "").strip()
        cur_zh = str(cur.get("text_origin") or "").strip()
        distinct_origins = bool(prev_zh and cur_zh and fuzz.ratio(prev_zh, cur_zh) < 55.0)
        gap = float(cur.get("start", 0.0)) - float(prev.get("end", 0.0))

        is_exact = bool(not distinct_origins and n_prev and n_prev == n_cur and gap <= 4.0)
        is_near = bool(
            not distinct_origins
            and n_prev
            and n_cur
            and len(n_prev) >= 6
            and gap <= 2.5
            and fuzz.ratio(n_prev, n_cur) >= sim_threshold
        )
        if is_exact or is_near:
            if len(cur_txt) > len(prev_txt):
                prev[text_key] = cur_txt
            prev["end"] = round(max(float(prev.get("end", 0.0)), float(cur.get("end", 0.0))), 2)
            prev["duration"] = round(max(0.1, float(prev["end"]) - float(prev.get("start", 0.0))), 2)
        else:
            merged.append(cur)

    for idx, item in enumerate(merged):
        if "id" in item:
            item["id"] = idx
    return merged


def rescue_english_leaks_sync(
    segments: List[Dict[str, Any]],
    scene_bible: Optional[Dict[str, Any]] = None,
    model: Optional[str] = None,
    base_url: Optional[str] = None,
    text_key: str = "text",
) -> int:
    """Dịch cưỡng bức đồng bộ các câu còn dính tiếng Anh sang 100% tiếng Việt tự nhiên."""
    leaky_indices = [
        idx for idx, seg in enumerate(segments)
        if has_excessive_english(str(seg.get(text_key) or ""))
    ]
    if not leaky_indices:
        return 0

    fixed = 0
    for idx in leaky_indices:
        seg = segments[idx]
        fast_fixed = sanitize_english_artifacts_fast(str(seg.get(text_key) or ""))
        seg[text_key] = fast_fixed
        if not has_excessive_english(fast_fixed):
            fixed += 1

    still_leaky = [
        idx for idx in leaky_indices
        if has_excessive_english(str(segments[idx].get(text_key) or ""))
    ]
    if not still_leaky:
        return fixed

    payload = [
        {
            "id": idx,
            "origin": str(segments[idx].get("text_origin") or ""),
            "en_draft": str(segments[idx].get(text_key) or ""),
        }
        for idx in still_leaky[:12]
    ]
    sys_prompt = (
        "Bạn là biên dịch viên tiếng Việt bản địa. Nhiệm vụ: viết lại toàn bộ câu đầu vào sang 100% TIẾNG VIỆT tự nhiên, ngắn gọn, "
        "CHỈ bám sát nội dung gốc, TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ và KHÔNG còn từ/cụm tiếng Anh nào. "
        "Trả về DUY NHẤT JSON: {\"items\": [{\"id\": <id>, \"vi\": \"...\"}]}"
    )
    safe_bible = dict(scene_bible or {})
    if isinstance(safe_bible.get("locked_terms"), dict):
        safe_bible["locked_terms"] = {k: v for k, v in safe_bible["locked_terms"].items() if not has_excessive_english(str(v))}
    usr_prompt = (
        f"Bối cảnh: {json.dumps(safe_bible, ensure_ascii=False)}\n"
        f"Danh sách cần chuyển sang 100% tiếng Việt:\n{json.dumps(payload, ensure_ascii=False)}"
    )
    try:
        resp = LocalLLMClient.chat_json(
            sys_prompt,
            usr_prompt,
            model=model,
            base_url=base_url,
            temperature=0.1,
            max_tokens=900,
            timeout=55.0,
        )
        items = resp.get("items") if isinstance(resp, dict) else resp
        if isinstance(items, list):
            by_id = {int(x["id"]): str(x.get("vi") or "").strip() for x in items if isinstance(x, dict) and "id" in x}
            for idx in still_leaky[:12]:
                cand = sanitize_english_artifacts_fast(by_id.get(idx, ""))
                if cand and not has_excessive_english(cand):
                    segments[idx][text_key] = cand
                    fixed += 1
    except Exception:
        pass
    return fixed


async def rescue_english_leaks(
    segments: List[Dict[str, Any]],
    scene_bible: Optional[Dict[str, Any]] = None,
    model: Optional[str] = None,
    base_url: Optional[str] = None,
    text_key: str = "text",
) -> int:
    """Wrapper bất đồng bộ cho rescue_english_leaks_sync."""
    return await asyncio.to_thread(
        rescue_english_leaks_sync,
        segments,
        scene_bible,
        model,
        base_url,
        text_key,
    )
