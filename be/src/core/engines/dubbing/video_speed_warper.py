"""
Engine co giãn tốc độ video cục bộ (Bounded Piecewise Time-Warp) khớp giọng thuyết minh:
- Chỉ làm chậm đúng đoạn thoại tiếng Việt dài hơn slot gốc, giữ nguyên 1.0x cho cảnh không thoại.
- Khóa sàn tốc độ (min_video_speed >= 0.50, mặc định 0.65) và trần tổng thời lượng (<= 1.55x).
- Dùng biểu thức FFmpeg `setpts` khoảng nửa mở `gte(T,a)*lt(T,b)` + `fps=30` qua `-filter_complex_script`:
  streaming O(1) RAM, không split/concat OOM, giữ trọn 1-Pass NVENC.
"""
from __future__ import annotations

from dataclasses import dataclass
import os
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional


@dataclass(frozen=True)
class WarpInterval:
    orig_start: float
    orig_end: float
    warped_start: float
    warped_end: float
    speed: float

    @property
    def scale(self) -> float:
        return 1.0 / self.speed if self.speed > 0 else 1.0


@dataclass
class TimelineWarpMap:
    orig_total_dur: float
    warped_total_dur: float
    intervals: List[WarpInterval]
    slowed_segments_count: int = 0
    min_speed_used: float = 1.0

    @property
    def is_identity(self) -> bool:
        return (
            not self.intervals
            or self.slowed_segments_count == 0
            or abs(self.warped_total_dur - self.orig_total_dur) < 0.08
        )

    @property
    def avg_video_speed(self) -> float:
        if self.warped_total_dur <= 0:
            return 1.0
        return round(self.orig_total_dur / self.warped_total_dur, 3)

    def map_time(self, t_orig: float) -> float:
        """Ánh xạ đơn điệu liên tục thời điểm gốc -> thời điểm sau khi giãn video."""
        t = float(t_orig)
        if not self.intervals or self.is_identity:
            return max(0.0, t)
        if t <= 0.0:
            return 0.0
        for iv in self.intervals:
            if t <= iv.orig_end + 1e-6:
                dt = max(0.0, t - iv.orig_start)
                return iv.warped_start + dt * iv.scale
        return self.warped_total_dur + max(0.0, t - self.orig_total_dur)

    def remap_segments(self, segments: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Ánh xạ lại start/end/duration của toàn bộ phụ đề (ASS/SRT/Blur) theo 1 nguồn sự thật."""
        if not segments or self.is_identity:
            return [dict(s) for s in segments]
        remapped: List[Dict[str, Any]] = []
        for seg in segments:
            s_new = round(self.map_time(float(seg.get("start", 0.0))), 3)
            e_new = round(self.map_time(float(seg.get("end", s_new + 0.2))), 3)
            if e_new <= s_new:
                e_new = round(s_new + 0.15, 3)
            item = dict(seg)
            item["start"] = s_new
            item["end"] = e_new
            item["duration"] = round(e_new - s_new, 3)
            remapped.append(item)
        return remapped

    def build_setpts_filter(
        self,
        in_label: str = "0:v",
        out_label: str = "v_warped",
        target_fps: int = 30,
    ) -> str:
        """Sinh bộ lọc `setpts` 1-pass không `split` bằng khoảng nửa mở chống double-count biên."""
        if self.is_identity:
            return ""
        terms: List[str] = []
        last_idx = len(self.intervals) - 1
        for idx, iv in enumerate(self.intervals):
            if idx == 0 and last_idx == 0:
                cond = "1"
            elif idx == 0:
                cond = f"lt(T,{iv.orig_end:.4f})"
            elif idx == last_idx:
                cond = f"gte(T,{iv.orig_start:.4f})"
            else:
                cond = f"gte(T,{iv.orig_start:.4f})*lt(T,{iv.orig_end:.4f})"
            expr = f"({iv.warped_start:.4f}+(T-{iv.orig_start:.4f})*{iv.scale:.5f})"
            terms.append(f"{expr}*{cond}" if cond != "1" else expr)
        joined = "+".join(terms)
        return f"[{in_label}]setpts='({joined})/TB',fps={int(target_fps)}[{out_label}]"

    def to_summary(self) -> Dict[str, Any]:
        return {
            "orig_duration_sec": round(self.orig_total_dur, 2),
            "warped_duration_sec": round(self.warped_total_dur, 2),
            "slowed_segments_count": self.slowed_segments_count,
            "intervals_count": len(self.intervals),
            "min_speed_used": round(self.min_speed_used, 3),
            "avg_video_speed": self.avg_video_speed,
        }


def build_atempo_chain(tempo_factor: float) -> str:
    """Xây chuỗi FFmpeg `atempo` hợp lệ cho mọi tỉ lệ (tự nối tầng nếu < 0.5 hoặc > 2.0)."""
    factor = max(0.20, min(4.0, float(tempo_factor)))
    if abs(factor - 1.0) < 0.005:
        return ""
    parts: List[str] = []
    rem = factor
    while rem < 0.5:
        parts.append("atempo=0.5000")
        rem /= 0.5
    while rem > 2.0:
        parts.append("atempo=2.0000")
        rem /= 2.0
    parts.append(f"atempo={rem:.4f}")
    return ",".join(parts)


def _coalesce_raw_spans(raw_spans: List[tuple[float, float, float]]) -> List[tuple[float, float, float]]:
    merged: List[tuple[float, float, float]] = []
    for s, e, spd in raw_spans:
        if e - s < 0.02:
            continue
        if merged and abs(merged[-1][2] - spd) < 0.015:
            merged[-1] = (merged[-1][0], e, merged[-1][2])
        else:
            merged.append((s, e, spd))
    return merged


def _build_intervals_from_spans(spans: List[tuple[float, float, float]]) -> List[WarpInterval]:
    intervals: List[WarpInterval] = []
    cur_w = 0.0
    for s, e, spd in spans:
        scale = 1.0 / spd
        w_end = cur_w + (e - s) * scale
        intervals.append(WarpInterval(orig_start=s, orig_end=e, warped_start=cur_w, warped_end=w_end, speed=spd))
        cur_w = w_end
    return intervals


def build_warp_map_from_tts_durations(
    valid_items: List[Dict[str, Any]],
    tts_durations_sec: Dict[int, float],
    orig_total_dur: float,
    min_video_speed: float = 0.65,
    target_voice_speed: float = 1.20,
    max_total_scale: float = 1.55,
) -> TimelineWarpMap:
    """
    Tính bảng giãn tốc độ video cục bộ tối ưu dựa trên độ dài TTS thật của từng câu thoại:
    - Tận dụng trước khoảng nghỉ tự nhiên (tối đa 0.45s) sau câu thoại để hạn chế làm chậm thừa.
    - Chỉ làm chậm đúng đoạn thoại vượt tốc độ đọc tự nhiên (`target_voice_speed`).
    - Giữ cứng sàn `min_video_speed` (>= 0.50) và trần phình tổng thời lượng `max_total_scale`.
    """
    safe_min_spd = max(0.50, min(0.95, float(min_video_speed or 0.65)))
    safe_voice_spd = max(1.00, min(1.35, float(target_voice_speed or 1.20)))
    safe_total = max(0.5, float(orig_total_dur or 0.0))
    if valid_items:
        safe_total = max(safe_total, float(valid_items[-1].get("end", 0.0)) + 0.1)

    raw_spans: List[tuple[float, float, float]] = []
    cursor = 0.0
    total_cnt = len(valid_items)
    slowed_count = 0

    for pos, item in enumerate(valid_items):
        s_orig = max(cursor, min(safe_total, float(item.get("start", cursor))))
        next_start = float(valid_items[pos + 1]["start"]) if pos + 1 < total_cnt else safe_total
        next_start = max(s_orig, min(safe_total, next_start))
        e_orig = max(s_orig, min(next_start, float(item.get("end", s_orig))))

        if s_orig > cursor + 0.02:
            raw_spans.append((cursor, s_orig, 1.0))

        seg_dur = e_orig - s_orig
        tts_dur = float(tts_durations_sec.get(pos, 0.0) or 0.0)
        if seg_dur < 0.08 or tts_dur <= 0.05:
            if e_orig > s_orig:
                raw_spans.append((s_orig, e_orig, 1.0))
            cursor = max(cursor, e_orig)
            continue

        gap_after = max(0.0, next_start - e_orig)
        borrowable_gap = min(gap_after, 0.45)
        usable_dur = seg_dur + borrowable_gap
        needed_total = tts_dur / safe_voice_spd

        if needed_total <= usable_dur * 1.02:
            chosen_spd = 1.0
        else:
            needed_in_seg = max(seg_dur, needed_total - borrowable_gap)
            desired_spd = seg_dur / needed_in_seg
            chosen_spd = max(safe_min_spd, min(1.0, desired_spd))
            if chosen_spd >= 0.96:
                chosen_spd = 1.0
            else:
                slowed_count += 1

        raw_spans.append((s_orig, e_orig, round(chosen_spd, 4)))
        cursor = e_orig

    if cursor < safe_total - 0.02:
        raw_spans.append((cursor, safe_total, 1.0))
    if not raw_spans:
        raw_spans = [(0.0, safe_total, 1.0)]

    spans = _coalesce_raw_spans(raw_spans)
    intervals = _build_intervals_from_spans(spans)
    warped_total = intervals[-1].warped_end if intervals else safe_total

    # Khóa trần tăng tổng thời lượng toàn video (mặc định <= 1.55x) để không làm video quá lê thê
    max_allowed_total = safe_total * max(1.05, float(max_total_scale))
    if warped_total > max_allowed_total and warped_total > safe_total:
        excess = warped_total - safe_total
        allowed_excess = max_allowed_total - safe_total
        shrink_ratio = allowed_excess / excess
        capped_spans: List[tuple[float, float, float]] = []
        for s, e, spd in spans:
            if spd < 0.999:
                new_scale = 1.0 + ((1.0 / spd) - 1.0) * shrink_ratio
                new_spd = max(safe_min_spd, min(1.0, 1.0 / new_scale))
                capped_spans.append((s, e, round(new_spd, 4)))
            else:
                capped_spans.append((s, e, 1.0))
        intervals = _build_intervals_from_spans(_coalesce_raw_spans(capped_spans))
        warped_total = intervals[-1].warped_end if intervals else safe_total

    min_used = min((iv.speed for iv in intervals), default=1.0)
    return TimelineWarpMap(
        orig_total_dur=safe_total,
        warped_total_dur=warped_total,
        intervals=intervals,
        slowed_segments_count=slowed_count,
        min_speed_used=min_used,
    )


def build_warped_orig_audio_prefix(warp_map: Optional[TimelineWarpMap]) -> str:
    """Trả về chuỗi filter kéo giãn track âm thanh gốc [0:a] khớp tổng thời lượng sau khi warp video."""
    if not warp_map or warp_map.is_identity:
        return ""
    ratio = warp_map.orig_total_dur / max(0.1, warp_map.warped_total_dur)
    tempo = build_atempo_chain(ratio)
    tempo_part = f"{tempo}," if tempo else ""
    dur = warp_map.warped_total_dur
    return f"{tempo_part}apad=whole_dur={dur:.3f},atrim=0:{dur:.3f},asetpts=PTS-STARTPTS,"


def measure_audible_durations_sync(
    raw_files: Dict[int, str],
    load_fn: Callable[[str], Any],
    strip_fn: Callable[[Any], Any],
    audible_fn: Callable[[str], bool],
) -> Dict[int, float]:
    """Đo độ dài thực tế (giây) sau khi cắt khoảng lặng của các file TTS thô trước khi tính warp."""
    durs: Dict[int, float] = {}
    for pos, path in raw_files.items():
        if not path or not os.path.exists(path) or not audible_fn(path):
            continue
        try:
            trimmed = strip_fn(load_fn(path))
            durs[pos] = len(trimmed) / 1000.0
        except Exception:
            continue
    return durs
