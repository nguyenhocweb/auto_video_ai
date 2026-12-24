"""
Quản lý kho giọng mẫu Offline (.pt) của hệ thống (Hoài My & Nam Minh)
và chuẩn hóa chữ số sang tiếng Việt thuần cho OmniVoice cục bộ — loại bỏ hoàn toàn Edge-TTS.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings

__all__ = [
    "BUILTIN_PRESET_SPECS",
    "get_voice_presets_dir",
    "resolve_builtin_preset_key",
    "resolve_builtin_preset_pt_path",
    "infer_gender_from_voice",
    "list_builtin_offline_presets",
    "vietnamese_int_to_words",
    "expand_vietnamese_numbers",
]

BUILTIN_PRESET_SPECS: Dict[str, Dict[str, Any]] = {
    "tddd_offline": {
        "legacy_id": "tddd_offline",
        "filename": "tddd_offline.pt",
        "display_name": "Nữ Review Phim (TDDD - Offline .pt)",
        "short_name": "Nữ Review (TDDD)",
        "gender": "FEMALE",
        "aliases": {"tddd_offline", "tddd_narrator", "tddd", "preset_tddd"},
    },
    "hoaimy_offline": {
        "legacy_id": "vi-VN-HoaiMyNeural",
        "filename": "hoaimy_offline.pt",
        "display_name": "Hoài My (Nữ Truyền Cảm - Offline .pt)",
        "short_name": "Hoài My",
        "gender": "FEMALE",
        "aliases": {"vi-vn-hoaimyneural", "hoaimy_offline", "hoaimy", "preset_hoaimy"},
    },
    "namminh_offline": {
        "legacy_id": "vi-VN-NamMinhNeural",
        "filename": "namminh_offline.pt",
        "display_name": "Nam Minh (Nam Trầm Ấm - Offline .pt)",
        "short_name": "Nam Minh",
        "gender": "MALE",
        "aliases": {"vi-vn-namminhneural", "namminh_offline", "namminh", "preset_namminh"},
    },
}

_DIGITS_VI = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"]


def get_voice_presets_dir() -> Path:
    return settings.CORE_DIR / "assets" / "voice_presets"


def resolve_builtin_preset_key(voice_or_profile: Optional[str]) -> Optional[str]:
    """Ánh xạ ID giọng (kể cả ID cũ vi-VN-HoaiMyNeural / vi-VN-NamMinhNeural) sang khóa preset offline .pt."""
    raw = str(voice_or_profile or "").strip().lower()
    if not raw:
        return None
    for key, spec in BUILTIN_PRESET_SPECS.items():
        if raw in spec["aliases"] or raw == key:
            return key
    if "hoaimy" in raw or "hoai_my" in raw:
        return "hoaimy_offline"
    if "tddd" in raw:
        return "tddd_offline"
    if "namminh" in raw or "nam_minh" in raw:
        return "namminh_offline"
    return None


def resolve_builtin_preset_pt_path(voice_or_profile: Optional[str]) -> Optional[Path]:
    """Tìm đường dẫn file `.pt` cục bộ cho giọng preset (ưu tiên assets/voice_presets, fallback storage)."""
    key = resolve_builtin_preset_key(voice_or_profile)
    if not key:
        return None
    fname = BUILTIN_PRESET_SPECS[key]["filename"]
    candidates = [
        get_voice_presets_dir() / fname,
        settings.VOICE_PROFILES_DIR / fname,
    ]
    for path in candidates:
        if path.exists() and path.stat().st_size > 256:
            return path
    return None


def infer_gender_from_voice(voice_or_profile: Optional[str]) -> str:
    raw = str(voice_or_profile or "").strip().lower()
    if any(tok in raw for tok in ("hoaimy", "hoai_my", "tddd", "female", "nu_")):
        return "FEMALE"
    return "MALE"


def list_builtin_offline_presets() -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    for key, spec in BUILTIN_PRESET_SPECS.items():
        pt_path = resolve_builtin_preset_pt_path(key)
        items.append({
            "preset_key": key,
            "id": spec["legacy_id"],
            "name": spec["display_name"],
            "short_name": spec["short_name"],
            "gender": spec["gender"],
            "pt_ready": pt_path is not None,
            "pt_path": str(pt_path) if pt_path else None,
            "pt_bytes": pt_path.stat().st_size if pt_path else 0,
        })
    return items


def _read_three_digits(num: int, full_hundreds: bool) -> str:
    h, rem = divmod(num, 100)
    t, u = divmod(rem, 10)
    parts: List[str] = []
    if h > 0 or full_hundreds:
        parts.append(f"{_DIGITS_VI[h]} trăm")
        if t == 0 and u > 0:
            parts.append("lẻ")
    if t > 1:
        parts.append(f"{_DIGITS_VI[t]} mươi")
        if u == 1:
            parts.append("mốt")
        elif u == 5:
            parts.append("lăm")
        elif u > 0:
            parts.append(_DIGITS_VI[u])
    elif t == 1:
        parts.append("mười")
        if u == 5:
            parts.append("lăm")
        elif u > 0:
            parts.append(_DIGITS_VI[u])
    elif u > 0:
        parts.append(_DIGITS_VI[u])
    return " ".join(parts)


def vietnamese_int_to_words(n: int) -> str:
    """Chuyển số nguyên dương (0..999,999,999) sang chữ tiếng Việt tự nhiên cho OmniVoice."""
    if n < 0:
        return f"âm {vietnamese_int_to_words(-n)}"
    if n == 0:
        return "không"
    if n >= 1_000_000_000:
        return " ".join(_DIGITS_VI[int(ch)] for ch in str(n))
    units = [(1_000_000, "triệu"), (1_000, "nghìn"), (1, "")]
    parts: List[str] = []
    rem = n
    has_higher = False
    for div, label in units:
        chunk, rem = divmod(rem, div)
        if chunk > 0:
            chunk_txt = _read_three_digits(chunk, full_hundreds=has_higher)
            parts.append(f"{chunk_txt} {label}".strip())
            has_higher = True
    return " ".join(parts)


def expand_vietnamese_numbers(text: str) -> str:
    """Chuyển số phần trăm, thập phân và số nguyên (VD: 2026, 50%, 1.5x) thành chữ Việt để OmniVoice đọc chuẩn."""
    if not text or not re.search(r"\d", text):
        return text

    def _repl_pct(m: re.Match[str]) -> str:
        val = m.group(1)
        if "." in val or "," in val:
            a, b = re.split(r"[.,]", val, maxsplit=1)
            return f"{vietnamese_int_to_words(int(a))} phẩy {vietnamese_int_to_words(int(b))} phần trăm"
        return f"{vietnamese_int_to_words(int(val))} phần trăm"

    def _repl_dec(m: re.Match[str]) -> str:
        a, b = int(m.group(1)), int(m.group(2))
        return f"{vietnamese_int_to_words(a)} phẩy {vietnamese_int_to_words(b)}"

    out = re.sub(r"\b(\d+(?:[.,]\d+)?)\s*%", _repl_pct, text)
    out = re.sub(r"\b(\d{1,3})[.,](\d{1,2})\b", _repl_dec, out)
    out = re.sub(r"\b(\d{1,9})\b", lambda m: vietnamese_int_to_words(int(m.group(1))), out)
    return out
