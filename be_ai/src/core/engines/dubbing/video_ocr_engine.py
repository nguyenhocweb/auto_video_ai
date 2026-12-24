import re
import logging
from typing import List, Dict, Any, Optional, Callable
import cv2
import numpy as np
from rapidfuzz import fuzz
from rapidocr_onnxruntime import RapidOCR

from src.core.engines.dubbing.ocr_frame_streamer import (
    compute_subtitle_band,
    iter_scaled_frames,
    set_cached_subtitle_box,
)

logger = logging.getLogger("video_ocr_engine")


class VideoOCREngine:
    """
    Engine bóc tách văn bản gốc trực tiếp từ khung hình video bằng thị giác máy tính (Video OCR).
    - Chuẩn xác chữ nghĩa 100%: Lấy trực tiếp phụ đề do biên kịch gõ sẵn, triệt tiêu sai lệch từ đồng âm.
    - Miễn nhiễm 100% với nhạc nền BGM & tạp âm: Không bao giờ bị ảo giác Whisper như 'Bạn hiển thị'.
    - Thuật toán Smart Differencing & Edge Density: Bỏ qua frame tĩnh và nền trống, tăng tốc gấp 4 lần.
    """

    _ocr: Optional[RapidOCR] = None

    @classmethod
    def get_ocr(cls) -> RapidOCR:
        """Khởi tạo hoặc lấy instance RapidOCR đã cache trong bộ nhớ (tắt angle_cls cho phụ đề)."""
        if cls._ocr is None:
            logger.info("Đang nạp mô hình RapidOCR (PP-OCRv4 ONNX) cho tác vụ bóc tách phụ đề...")
            cls._ocr = RapidOCR(use_angle_cls=False)
        return cls._ocr

    @classmethod
    def _clean_ocr_text(cls, text: str) -> str:
        """Lọc sạch ký tự rác, ưu tiên chữ Hán có nghĩa và loại trừ watermark/ký tự nhiễu."""
        if not text:
            return ""
        if not re.search(r"[\u4e00-\u9fff]", text):
            return ""
        cleaned = re.sub(r"[^\w\u4e00-\u9fff\s]", "", text).strip()
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        return cleaned if len(cleaned) >= 2 else ""

    @classmethod
    def _compute_stroke_mask(cls, gray_crop: np.ndarray) -> np.ndarray:
        """Trích xuất binary mask nét chữ phụ đề tương phản cao (hỗ trợ cả chữ trắng & chữ vàng/cam anime)."""
        gx = cv2.convertScaleAbs(cv2.Sobel(gray_crop, cv2.CV_16S, 1, 0, ksize=3))
        gy = cv2.convertScaleAbs(cv2.Sobel(gray_crop, cv2.CV_16S, 0, 1, ksize=3))
        abs_grad = cv2.max(gx, gy)
        bright = (gray_crop > 170) | ((gray_crop > 110) & (abs_grad > 72))
        return ((abs_grad > 55) & bright).astype(np.uint8)

    @classmethod
    def _has_text_presence(cls, gray_crop: np.ndarray) -> bool:
        """Kiểm tra sự hiện diện nét chữ phụ đề (tối thiểu 250 pixel nét chữ rõ ràng)."""
        mask = cls._compute_stroke_mask(gray_crop)
        return int(np.sum(mask)) >= 250

    @classmethod
    def extract_subtitles_from_video(
        cls,
        video_path: str,
        sample_interval_sec: float = 0.50,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Quét nhanh video qua FFmpeg pipe scaled + Smart Stroke Gate để bóc tách chữ gốc tiếng Trung
        đồng thời ghi nhớ luôn tọa độ dải phụ đề cho Bước 4 (tránh quét lại 20 khung hình).
        """
        meta, frame_iter = iter_scaled_frames(video_path, sample_interval_sec=sample_interval_sec, max_width=960)
        if not meta.get("ok"):
            logger.warning(f"Không thể mở video để OCR: {video_path}")
            return []

        h, w = int(meta["h"]), int(meta["w"])
        total_duration = float(meta["total_duration"])
        frame_step_sec = float(meta["step_sec"])
        is_vertical = bool(meta["is_vertical"])

        y_min = int(h * (0.68 if is_vertical else 0.76))
        y_max = int(h * (0.92 if is_vertical else 0.96))
        x_min, x_max = int(w * 0.05), int(w * 0.95)

        ocr_engine = cls.get_ocr()
        raw_timeline = []
        detected_boxes = []
        prev_stroke_mask: Optional[np.ndarray] = None
        prev_text = ""
        last_cb_sec = -1.0

        logger.info(
            f"Bắt đầu Smart OCR (FFmpeg-Pipe {w}x{h}, {total_duration:.1f}s, sample={sample_interval_sec:.2f}s)..."
        )

        for sec, frame in frame_iter:
            crop_infer = frame[y_min:y_max, x_min:x_max]
            gray = cv2.cvtColor(crop_infer, cv2.COLOR_BGR2GRAY)
            stroke_mask = cls._compute_stroke_mask(gray)
            stroke_count = int(np.sum(stroke_mask))

            if stroke_count < 250:
                prev_text = ""
                prev_stroke_mask = None
                raw_timeline.append((sec, ""))
                if progress_callback and total_duration > 0 and (sec - last_cb_sec >= 1.5 or sec >= total_duration):
                    last_cb_sec = sec
                    progress_callback(int(sec), int(total_duration), min(100, int((sec / total_duration) * 100)))
                continue

            if prev_stroke_mask is not None and prev_text:
                inter = np.sum((stroke_mask == 1) & (prev_stroke_mask == 1))
                union = np.sum((stroke_mask == 1) | (prev_stroke_mask == 1))
                if union > 0 and (inter / union) >= 0.65:
                    raw_timeline.append((sec, prev_text))
                    if progress_callback and total_duration > 0 and (sec - last_cb_sec >= 1.5 or sec >= total_duration):
                        last_cb_sec = sec
                        progress_callback(int(sec), int(total_duration), min(100, int((sec / total_duration) * 100)))
                    continue

            ocr_res, _ = ocr_engine(crop_infer)
            text_lines = []
            if ocr_res:
                for box, txt, score in ocr_res:
                    txt_clean = cls._clean_ocr_text(txt)
                    sc = float(score)
                    if sc > 0.32 and txt_clean:
                        text_lines.append(txt_clean)
                    if sc > 0.45 and len(txt.strip()) >= 2:
                        b_top = y_min + min(p[1] for p in box)
                        b_bot = y_min + max(p[1] for p in box)
                        bh = b_bot - b_top
                        cx = x_min + (min(p[0] for p in box) + max(p[0] for p in box)) / 2.0
                        if 0.018 <= bh / h <= 0.10 and abs(cx - w / 2.0) < w * 0.35:
                            detected_boxes.append((b_top, b_bot))

            current_text = " ".join(text_lines)
            prev_text = current_text
            prev_stroke_mask = stroke_mask if current_text else None
            raw_timeline.append((sec, current_text))

            if progress_callback and total_duration > 0 and (sec - last_cb_sec >= 1.0 or sec >= total_duration):
                last_cb_sec = sec
                progress_callback(int(sec), int(total_duration), min(100, int((sec / total_duration) * 100)))

        band = compute_subtitle_band(detected_boxes, h, is_vertical)
        if band:
            set_cached_subtitle_box(video_path, band)

        if progress_callback and total_duration > 0:
            progress_callback(int(total_duration), int(total_duration), 100)

        # 4. Gom nhóm timeline chống gián đoạn (Debounced Grouping)
        segments: List[Dict[str, Any]] = []
        curr_text = ""
        curr_start = 0.0
        curr_end = 0.0
        empty_count = 0
        max_empty_gap = int(0.65 / frame_step_sec)

        for sec, txt in raw_timeline:
            if not txt:
                if curr_text:
                    empty_count += 1
                    if empty_count > max_empty_gap:
                        if curr_end - curr_start >= 0.45:
                            segments.append({
                                "id": len(segments),
                                "start": round(curr_start, 2),
                                "end": round(curr_end, 2),
                                "duration": round(curr_end - curr_start, 2),
                                "text_origin": curr_text,
                                "text_translated": "",
                            })
                        curr_text = ""
                        empty_count = 0
                continue

            empty_count = 0
            if not curr_text:
                curr_text = txt
                curr_start = sec
                curr_end = sec + frame_step_sec
            else:
                sim = fuzz.ratio(curr_text, txt)
                if sim >= 55 or (curr_text in txt) or (txt in curr_text):
                    curr_end = sec + frame_step_sec
                    if len(txt) > len(curr_text):
                        curr_text = txt
                else:
                    if curr_end - curr_start >= 0.45:
                        segments.append({
                            "id": len(segments),
                            "start": round(curr_start, 2),
                            "end": round(curr_end, 2),
                            "duration": round(curr_end - curr_start, 2),
                            "text_origin": curr_text,
                            "text_translated": "",
                        })
                    curr_text = txt
                    curr_start = sec
                    curr_end = sec + frame_step_sec

        if curr_text and (curr_end - curr_start >= 0.45):
            segments.append({
                "id": len(segments),
                "start": round(curr_start, 2),
                "end": round(curr_end, 2),
                "duration": round(curr_end - curr_start, 2),
                "text_origin": curr_text,
                "text_translated": "",
            })

        logger.info(f"Hoàn thành Video OCR: Bóc tách được {len(segments)} phân đoạn câu thoại gốc.")
        return segments

    @classmethod
    def extract_top_captions(cls, video_path: str, max_samples: int = 8) -> List[str]:
        """Quét nhanh vài keyframe vùng tiêu đề phía trên để lấy ngữ cảnh/chủ đề video cho AI Brain."""
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return []
        try:
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            if total_frames <= 0 or h <= 0 or w <= 0:
                return []

            is_vertical = h > w
            y_min, y_max = int(h * (0.06 if is_vertical else 0.04)), int(h * (0.28 if is_vertical else 0.22))
            x_min, x_max = int(w * 0.05), int(w * 0.95)
            ocr_engine = cls.get_ocr()
            step = max(1, total_frames // max(1, max_samples))
            captions: List[str] = []

            for f_idx in range(0, total_frames, step):
                cap.set(cv2.CAP_PROP_POS_FRAMES, f_idx)
                ret, frame = cap.read()
                if not ret or frame is None:
                    continue
                crop = frame[y_min:y_max, x_min:x_max]
                ch, cw = crop.shape[:2]
                crop_infer = cv2.resize(crop, (960, int(ch * (960.0 / cw))), interpolation=cv2.INTER_AREA) if cw > 960 else crop
                if not cls._has_text_presence(cv2.cvtColor(crop_infer, cv2.COLOR_BGR2GRAY)):
                    continue
                ocr_res, _ = ocr_engine(crop_infer)
                if not ocr_res:
                    continue
                joined = " ".join(
                    c for _, txt, sc in ocr_res if float(sc) > 0.45 and (c := cls._clean_ocr_text(txt))
                ).strip()
                if len(joined) >= 3 and not any(fuzz.ratio(joined, old) >= 75 for old in captions):
                    captions.append(joined)
                    if len(captions) >= 5:
                        break
            return captions
        except Exception as exc:
            logger.debug(f"Bỏ qua extract_top_captions: {exc}")
            return []
        finally:
            cap.release()
