import re
from pathlib import Path
from typing import Any, Dict, List

from src.core.utils.text_sanitizer import clean_subtitle_text

_CJK_RE = re.compile(r"[\u4e00-\u9fff]")
_PUNCT_ONLY_RE = re.compile(r"^[\d\.\s\-\:\,\[\]\(\)\<\>\|\/，。！？、；：“”‘’（）~～\•\*\_]+$")


def format_timestamp_srt(seconds: float) -> str:
    """Đổi số giây sang định dạng thời gian SRT (HH:MM:SS,mmm)."""
    hrs = int(seconds // 3600)
    mins = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int(round((seconds - int(seconds)) * 1000))
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{millis:03d}"


def format_timestamp_ass(seconds: float) -> str:
    """Đổi số giây sang định dạng thời gian ASS (H:MM:SS.cc)."""
    hrs = int(seconds // 3600)
    mins = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    centis = int(round((seconds - int(seconds)) * 100))
    return f"{hrs:01d}:{mins:02d}:{secs:02d}.{centis:02d}"


def export_segments_to_srt(segments: List[Dict[str, Any]], output_path: str, use_translated: bool = True) -> str:
    """Xuất danh sách segments sang file .SRT (Tuyệt đối không lọt chữ tiếng Trung)."""
    lines = []
    out_idx = 1
    for seg in segments:
        start_str = format_timestamp_srt(float(seg["start"]))
        end_str = format_timestamp_srt(float(seg["end"]))
        text = _CJK_RE.sub("", seg.get("text_translated", "").strip()).strip() if use_translated else seg.get("text_origin", "").strip()
        clean_text = _PUNCT_ONLY_RE.sub("", clean_subtitle_text(text)).strip()
        if clean_text:
            lines.append(f"{out_idx}\n{start_str} --> {end_str}\n{clean_text}\n")
            out_idx += 1

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return output_path


def _wrap_ass_text(text: str, max_line_chars: int = 40) -> str:
    """Ngắt dòng thông minh tối đa 2 dòng cân đối bằng \\N để tránh tràn lề video."""
    words = text.split()
    if len(text) <= max_line_chars or len(words) < 2:
        return text

    total = len(text)
    mid_target = total // 2
    best_idx = 1
    best_diff = total
    running = 0
    for i, w in enumerate(words[:-1], start=1):
        running += len(w) + (1 if i > 1 else 0)
        diff = abs(running - mid_target)
        if diff < best_diff:
            best_diff = diff
            best_idx = i

    line1 = " ".join(words[:best_idx]).strip()
    line2 = " ".join(words[best_idx:]).strip()
    if len(line1) <= max_line_chars + 10 and len(line2) <= max_line_chars + 10:
        return f"{line1}\\N{line2}"

    lines: List[str] = []
    cur: List[str] = []
    cur_len = 0
    for w in words:
        add = len(w) + (1 if cur else 0)
        if cur and cur_len + add > max_line_chars:
            lines.append(" ".join(cur))
            cur = [w]
            cur_len = len(w)
        else:
            cur.append(w)
            cur_len += add
    if cur:
        lines.append(" ".join(cur))
    return "\\N".join(lines[:3])


def export_segments_to_ass(
    segments: List[Dict[str, Any]],
    output_path: str,
    font_size: int = 31,
    use_translated: bool = True,
    margin_v: int = 100,
) -> str:
    """Xuất file phụ đề ASS chuẩn Reels (Chữ vàng nghệ rực rỡ, viền đen dày nổi bật, tự ngắt dòng)."""
    actual_size = max(24, int(round(font_size * 1.85)))
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,{actual_size},&H0000E6FF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4.2,2.5,2,70,70,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    for seg in segments:
        start_str = format_timestamp_ass(float(seg["start"]))
        end_str = format_timestamp_ass(float(seg["end"]))
        text = _CJK_RE.sub("", seg.get("text_translated", "").strip()).strip() if use_translated else seg.get("text_origin", "").strip()
        clean_text = clean_subtitle_text(text.replace("\n", " ").replace("{", "").replace("}", ""))
        clean_text = _CJK_RE.sub("", clean_text).strip()
        clean_text = _PUNCT_ONLY_RE.sub("", clean_text).strip()
        if clean_text:
            wrapped = _wrap_ass_text(clean_text, max_line_chars=40)
            events.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{wrapped}")

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(header + "\n".join(events) + "\n")
    return output_path
