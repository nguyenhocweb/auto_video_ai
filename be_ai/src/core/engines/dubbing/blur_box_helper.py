"""Helper xử lý khung che mờ đa vùng (Manual Drag Boxes & Multi-Band FFmpeg Blur) + tái sử dụng file preview."""
from __future__ import annotations

import logging
import os
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2

from src.core.config import settings

logger = logging.getLogger("blur_box_helper")


def normalize_blur_boxes(raw_boxes: Any, default_blur_radius: int = 22) -> List[Dict[str, Any]]:
    """Chuẩn hóa danh sách khung mờ [xmin, ymin, xmax, ymax] trong khoảng [0..1] và khoảng giây tùy chọn."""
    if not isinstance(raw_boxes, list):
        return []
    safe_def_r = max(8, min(45, int(default_blur_radius or 22)))
    out: List[Dict[str, Any]] = []
    for raw in raw_boxes[:8]:
        if not isinstance(raw, dict):
            continue
        x1 = max(0.0, min(0.96, float(raw.get("xmin", 0.0))))
        y1 = max(0.0, min(0.96, float(raw.get("ymin", 0.0))))
        x2 = max(x1 + 0.04, min(1.0, float(raw.get("xmax", 1.0))))
        y2 = max(y1 + 0.025, min(1.0, float(raw.get("ymax", 1.0))))
        if (x2 - x1) < 0.03 or (y2 - y1) < 0.02:
            continue
        st = raw.get("start_sec")
        en = raw.get("end_sec")
        start_val = max(0.0, float(st)) if st is not None and str(st).strip() != "" else None
        end_val = max((start_val or 0.0) + 0.2, float(en)) if en is not None and str(en).strip() != "" else None
        r_raw = raw.get("blur_radius")
        blur_r = max(8, min(45, int(r_raw))) if r_raw is not None else safe_def_r
        out.append({
            "xmin": round(x1, 4),
            "ymin": round(y1, 4),
            "xmax": round(x2, 4),
            "ymax": round(y2, 4),
            "start_sec": round(start_val, 2) if start_val is not None else None,
            "end_sec": round(end_val, 2) if end_val is not None else None,
            "blur_radius": blur_r,
            "always_on": bool(raw.get("always_on", True)),
        })
    return out


def compute_margin_v_for_boxes(boxes: List[Dict[str, Any]], default_margin_v: int = 100) -> int:
    """Căn dòng Vietsub ASS nằm đúng tâm của khung mờ phía dưới màn hình."""
    lower = [b for b in boxes if float(b.get("ymax", 0.0)) >= 0.60]
    if not lower:
        return default_margin_v
    target = max(lower, key=lambda b: float(b["ymax"]))
    center_y = (float(target["ymin"]) + float(target["ymax"])) / 2.0
    margin_v = int((1.0 - center_y) * 1080 - 21)
    return max(24, min(360, margin_v))


def build_multi_blur_filter_chain(
    boxes: List[Dict[str, Any]],
    segments: Optional[List[Dict[str, Any]]] = None,
    default_blur_radius: int = 22,
    in_label: str = "0:v",
    out_label: str = "v_clean",
) -> str:
    """Ghép chuỗi FFmpeg split/crop/gblur/overlay cho 1 hoặc nhiều khung mờ do người dùng kéo thả."""
    from src.core.engines.dubbing.subtitle_remover import SubtitleRemover

    norm = normalize_blur_boxes(boxes, default_blur_radius=default_blur_radius)
    if not norm:
        return f"[{in_label}]null[{out_label}]"

    parts: List[str] = []
    cur = in_label
    timeline_expr = SubtitleRemover.build_timeline_enable_expr(segments) if segments else ""

    for idx, box in enumerate(norm):
        w_r = max(0.04, box["xmax"] - box["xmin"])
        h_r = max(0.025, box["ymax"] - box["ymin"])
        x_r = min(0.96, box["xmin"])
        y_r = min(0.97, box["ymin"])
        sigma = int(box.get("blur_radius") or default_blur_radius)

        enable_expr = ""
        if box["start_sec"] is not None or box["end_sec"] is not None:
            st = box["start_sec"] if box["start_sec"] is not None else 0.0
            en = box["end_sec"] if box["end_sec"] is not None else 86400.0
            enable_expr = f"between(t,{st:.2f},{en:.2f})"
        elif not box.get("always_on", True) and timeline_expr:
            enable_expr = timeline_expr

        nxt = out_label if idx == len(norm) - 1 else f"v_mb_{idx}"
        base_lbl, crop_lbl, blur_lbl = f"b_{idx}", f"c_{idx}", f"bl_{idx}"
        ov_opts = f"x=2*floor(W*{x_r:.4f}/2):y=2*floor(H*{y_r:.4f}/2)"
        if enable_expr:
            ov_opts += f":enable='{enable_expr}'"
        parts.append(
            f"[{cur}]split[{base_lbl}][{crop_lbl}];"
            f"[{crop_lbl}]crop=w=max(2\\,2*floor(iw*{w_r:.4f}/2)):h=max(2\\,2*floor(ih*{h_r:.4f}/2)):"
            f"x=2*floor(iw*{x_r:.4f}/2):y=2*floor(ih*{y_r:.4f}/2),"
            f"gblur=sigma={sigma}:steps=3[{blur_lbl}];"
            f"[{base_lbl}][{blur_lbl}]overlay={ov_opts}[{nxt}]"
        )
        cur = nxt

    return ";".join(parts)


def resolve_cached_preview_video(raw_url: str, temp_dir: Path, job_id: str) -> Optional[str]:
    """Tái sử dụng video đã tải sẵn ở bước Xem Trước (`/download/src_xxx.mp4`) tránh tải lại Douyin."""
    clean = (raw_url or "").strip()
    if "/api/v1/creator/dubbing/download/" not in clean:
        return None
    fname = Path(clean.split("?")[0]).name
    if not fname.startswith("src_") or not fname.endswith(".mp4"):
        return None
    cand = settings.DUBBING_OUTPUT_DIR / fname
    if not cand.exists() or os.path.getsize(cand) < 50000:
        return None
    dst = temp_dir / f"cached_{job_id}_{fname}"
    shutil.copy2(str(cand), str(dst))
    logger.info(f"Tái sử dụng video xem trước đã tải sẵn: {fname} (tiết kiệm tải lại CDN).")
    return str(dst)


def probe_video_meta(video_path: str) -> Dict[str, Any]:
    """Đọc nhanh width, height và duration thực tế của video preview."""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return {"width": 0, "height": 0, "duration": 0.0}
    try:
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        dur = round(frames / fps, 2) if fps > 0 and frames > 0 else 0.0
        return {"width": w, "height": h, "duration": dur}
    finally:
        cap.release()


def resolve_job_blur_config(
    local_video: str,
    remove_subtitles: bool,
    blur_mode: str,
    raw_manual_boxes: Any,
    blur_radius: int,
    raw_segments: List[Dict[str, Any]],
) -> Tuple[Optional[Dict[str, Any]], int]:
    """Tính chung (remove_subtitles_box_dict, opt_margin_v) cho Worker & Render Helper."""
    from src.core.engines.dubbing.subtitle_remover import SubtitleRemover

    safe_r = max(8, min(45, int(blur_radius or 22)))
    norm_boxes = normalize_blur_boxes(raw_manual_boxes, default_blur_radius=safe_r)
    if str(blur_mode or "auto") == "manual" and norm_boxes:
        opt_mv = compute_margin_v_for_boxes(norm_boxes, default_margin_v=100)
        box_cfg = (
            {"boxes": norm_boxes, "segments": raw_segments, "blur_radius": safe_r}
            if remove_subtitles
            else None
        )
        return box_cfg, opt_mv

    ymin_r, ymax_r, opt_mv = SubtitleRemover.detect_subtitle_region(local_video, raw_segments)
    box_cfg = (
        {"segments": raw_segments, "ymin_ratio": ymin_r, "ymax_ratio": ymax_r, "blur_radius": safe_r}
        if remove_subtitles
        else None
    )
    return box_cfg, opt_mv

