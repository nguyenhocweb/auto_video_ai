import logging
import math
import os
import subprocess
from collections import OrderedDict
from typing import Any, Dict, Iterator, List, Optional, Tuple

import cv2
import numpy as np

logger = logging.getLogger("ocr_frame_streamer")

_SUBTITLE_BOX_CACHE: "OrderedDict[str, Tuple[float, float, int]]" = OrderedDict()
_MAX_CACHE_ITEMS = 64


def _cache_key(video_path: str) -> str:
    try:
        return os.path.abspath(video_path).lower()
    except Exception:
        return str(video_path)


def set_cached_subtitle_box(video_path: str, box: Tuple[float, float, int]) -> None:
    key = _cache_key(video_path)
    _SUBTITLE_BOX_CACHE[key] = box
    _SUBTITLE_BOX_CACHE.move_to_end(key)
    while len(_SUBTITLE_BOX_CACHE) > _MAX_CACHE_ITEMS:
        _SUBTITLE_BOX_CACHE.popitem(last=False)


def get_cached_subtitle_box(video_path: str) -> Optional[Tuple[float, float, int]]:
    return _SUBTITLE_BOX_CACHE.get(_cache_key(video_path))


def compute_subtitle_band(
    detected_boxes: List[Tuple[float, float]],
    frame_h: int,
    is_vertical: bool,
) -> Optional[Tuple[float, float, int]]:
    """Tính (ymin_ratio, ymax_ratio, margin_v) ưu tiên cụm phụ đề đáy & bao phủ trọn chữ lớn/2 dòng."""
    if not detected_boxes or frame_h <= 0:
        return None
    # Gom cụm theo chiều dọc (tránh median đơn lẻ bỏ rớt dòng dưới khi có text/chú thích phía trên)
    clusters: List[List[Tuple[float, float]]] = []
    for box in detected_boxes:
        cy = (box[0] + box[1]) / 2.0
        placed = False
        for cl in clusters:
            anchor = sum((x[0] + x[1]) / 2.0 for x in cl) / len(cl)
            if abs(cy - anchor) <= frame_h * 0.07:
                cl.append(box)
                placed = True
                break
        if not placed:
            clusters.append([box])

    floor_y = frame_h * (0.76 if is_vertical else 0.80)
    min_support = max(1, len(detected_boxes) // 5)
    lower_clusters = [c for c in clusters if (sum((x[0] + x[1]) / 2.0 for x in c) / len(c)) >= floor_y and len(c) >= min_support]
    pool = lower_clusters if lower_clusters else clusters
    valid = max(pool, key=lambda c: (len(c), sum((x[0] + x[1]) / 2.0 for x in c) / len(c)))

    low_top = float(np.percentile([b[0] for b in valid], 15))
    high_bot = float(np.percentile([b[1] for b in valid], 92))
    text_h = max(int(frame_h * 0.025), high_bot - low_top)
    pad = max(int(frame_h * 0.011), int(text_h * 0.18))

    ymin_r = max(0.73 if is_vertical else 0.74, (low_top - pad) / frame_h)
    ymax_r = min(0.975, (high_bot + pad) / frame_h)
    if (ymax_r - ymin_r) > 0.155:
        ymax_r = min(0.975, ymax_r)
        ymin_r = max(0.73 if is_vertical else 0.74, ymax_r - 0.155)

    center_y = (ymin_r + ymax_r) / 2.0
    margin_v = max(30, int((1.0 - center_y) * 1080 - 21))
    margin_v = max(100, min(175, margin_v)) if is_vertical else max(60, min(145, margin_v))
    return round(ymin_r, 3), round(ymax_r, 3), margin_v


def probe_video_geometry(video_path: str) -> Tuple[int, int, float, int, float]:
    """Đọc nhanh (orig_w, orig_h, fps, total_frames, total_duration) từ header MP4."""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return 0, 0, 25.0, 0, 0.0
    try:
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        total_dur = total_frames / fps if fps > 0 else 0.0
        return w, h, fps, total_frames, total_dur
    finally:
        cap.release()


def iter_scaled_frames(
    video_path: str,
    sample_interval_sec: float = 0.50,
    max_width: int = 960,
) -> Tuple[Dict[str, Any], Iterator[Tuple[float, np.ndarray]]]:
    """
    Giải mã video ở tốc độ FFmpeg C + scale trước (<=960px) ở fps mục tiêu (nhanh hơn 3-5x so với OpenCV cap.grab).
    Fallback tự động sang OpenCV nếu pipe FFmpeg không khả dụng.
    """
    w, h, fps, total_frames, total_dur = probe_video_geometry(video_path)
    if w <= 0 or h <= 0 or total_frames <= 0:
        return {"ok": False}, iter(())

    target_w = max_width if w > max_width else (w - (w % 2))
    scale_ratio = target_w / float(w)
    target_h = max(2, int(round(h * scale_ratio)) // 2 * 2)
    step_sec = max(0.20, float(sample_interval_sec))
    out_fps = 1.0 / step_sec
    meta = {
        "ok": True,
        "w": target_w,
        "h": target_h,
        "orig_w": w,
        "orig_h": h,
        "is_vertical": target_h > target_w,
        "total_duration": total_dur,
        "step_sec": step_sec,
    }

    def _gen() -> Iterator[Tuple[float, np.ndarray]]:
        frame_bytes = target_w * target_h * 3
        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", video_path,
            "-vf", f"fps={out_fps:.4f},scale={target_w}:{target_h}:flags=fast_bilinear",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "pipe:1",
        ]
        yielded = 0
        try:
            proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=max(frame_bytes * 2, 1048576))
            idx = 0
            assert proc.stdout is not None
            while True:
                raw = proc.stdout.read(frame_bytes)
                if len(raw) < frame_bytes:
                    break
                arr = np.frombuffer(raw, dtype=np.uint8).reshape((target_h, target_w, 3))
                yielded += 1
                yield min(total_dur, idx * step_sec), arr
                idx += 1
            proc.stdout.close()
            proc.wait(timeout=5)
            if yielded > 0:
                return
        except Exception as pipe_err:
            logger.debug(f"FFmpeg OCR pipe fallback sang OpenCV ({pipe_err})")

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return
        try:
            sample_step = max(3, int(round(fps * step_sec)))
            f_idx = 0
            while f_idx < total_frames:
                ret, frame = cap.read()
                if not ret or frame is None:
                    break
                resized = cv2.resize(frame, (target_w, target_h), interpolation=cv2.INTER_AREA) if (w != target_w or h != target_h) else frame
                yield (f_idx / fps), resized
                for _ in range(sample_step - 1):
                    if not cap.grab():
                        break
                f_idx += sample_step
        finally:
            cap.release()

    return meta, _gen()
