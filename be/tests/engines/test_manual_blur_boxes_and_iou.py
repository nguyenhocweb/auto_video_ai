"""Kiểm thử thực tế: Kéo thả khung che mờ đa vùng (Manual Multi-Box), bảo mật cache preview & IoU chữ vàng anime."""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.blur_box_helper import (  # noqa: E402
    build_multi_blur_filter_chain,
    compute_margin_v_for_boxes,
    normalize_blur_boxes,
    resolve_cached_preview_video,
)
from src.core.engines.dubbing.ocr_frame_streamer import compute_subtitle_band  # noqa: E402
from src.core.engines.dubbing.subtitle_exporter import export_segments_to_ass  # noqa: E402
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer  # noqa: E402
from src.core.engines.dubbing.video_ocr_engine import VideoOCREngine  # noqa: E402
from src.modules.creator.dubbing.schemas import AutoDubbingFromUrlRequest, DubbingRenderRequest  # noqa: E402


class TestManualBlurBoxesAndIoU(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self.tmp.name)
        self.vid = str(self.tmp_dir / "sample_16_9.mp4")
        self.wav = str(self.tmp_dir / "voice.wav")
        self.ass = str(self.tmp_dir / "sub.ass")

        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "color=c=gray:s=640x360:d=3.0",
                "-f", "lavfi", "-i", "sine=frequency=300:duration=3.0",
                "-c:v", "libx264", "-c:a", "aac", self.vid,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=2.0",
                "-ar", "24000", "-ac", "1", self.wav,
            ],
            check=True,
        )
        export_segments_to_ass(
            [{"id": 0, "start": 0.2, "end": 2.4, "text_translated": "Một chiếc xe điện bất ngờ xuất hiện"}],
            self.ass,
            margin_v=76,
        )

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_chromatic_stroke_mask_and_lower_cluster_cover_gold_anime_sub(self) -> None:
        # Chữ vàng cam tối viền đen giống anime '开局一辆载具' (gray ~125-155, không sáng trắng >175)
        crop = np.full((80, 320, 3), (95, 110, 90), dtype=np.uint8)
        cv2.putText(crop, "SUBTITLE GOLD", (25, 55), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 5)
        cv2.putText(crop, "SUBTITLE GOLD", (25, 55), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (20, 145, 200), 2)
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        mask = VideoOCREngine._compute_stroke_mask(gray)
        self.assertGreaterEqual(int(np.sum(mask)), 250)

        # Kết hợp vài hộp text phụ trên cao (75%-80%) + cụm phụ đề chính bên dưới (87.4%-93.5% trên 478px)
        h = 478
        detected_boxes = [
            (0.75 * h, 0.80 * h),
            (0.75 * h, 0.80 * h),
            (0.874 * h, 0.935 * h),
            (0.876 * h, 0.934 * h),
            (0.874 * h, 0.935 * h),
            (0.875 * h, 0.936 * h),
        ]
        band = compute_subtitle_band(detected_boxes, h, is_vertical=False)
        self.assertIsNotNone(band)
        ymin_r, ymax_r, margin_v = band
        # Bắt buộc phủ trọn vẹn vùng chữ vàng 0.874..0.935!
        self.assertLessEqual(ymin_r, 0.874)
        self.assertGreaterEqual(ymax_r, 0.935)
        self.assertGreaterEqual(margin_v, 60)

    def test_manual_multi_box_ffmpeg_render_and_margin_v(self) -> None:
        raw_boxes = [
            {"xmin": 0.05, "ymin": 0.06, "xmax": 0.40, "ymax": 0.16, "start_sec": 0.0, "end_sec": 1.5, "blur_radius": 18},
            {"xmin": 0.10, "ymin": 0.86, "xmax": 0.90, "ymax": 0.95, "always_on": True, "blur_radius": 26},
        ]
        norm = normalize_blur_boxes(raw_boxes)
        self.assertEqual(len(norm), 2)
        mv = compute_margin_v_for_boxes(norm)
        self.assertEqual(mv, 81)  # center_y = 0.905 -> (1-0.905)*1080 - 21 = 81

        chain = build_multi_blur_filter_chain(norm, in_label="0:v", out_label="v_clean")
        self.assertIn("between(t,0.00,1.50)", chain)
        self.assertIn("gblur=sigma=26", chain)

        out_both = str(self.tmp_dir / "out_manual_both.mp4")
        out_sub = str(self.tmp_dir / "out_manual_sub.mp4")
        box_cfg = {"boxes": norm, "segments": [{"start": 0.2, "end": 2.4}], "blur_radius": 24}

        DubbingVideoMixer.mix_video(
            video_path=self.vid, output_path=out_sub, mode="vietsub",
            subtitle_path=self.ass, remove_subtitles_box=box_cfg,
        )
        DubbingVideoMixer.mix_video(
            video_path=self.vid, output_path=out_both, mode="both",
            subtitle_path=self.ass, dubbed_audio_path=self.wav, remove_subtitles_box=box_cfg,
        )
        self.assertGreater(os.path.getsize(out_sub), 3000)
        self.assertGreater(os.path.getsize(out_both), 3000)

    def test_cached_preview_video_security_and_schemas(self) -> None:
        fake_out = self.tmp_dir / "out_dir"
        fake_out.mkdir(parents=True, exist_ok=True)
        src_file = fake_out / "src_abc123.mp4"
        src_file.write_bytes(b"0" * 60000)
        work_tmp = self.tmp_dir / "work"
        work_tmp.mkdir(parents=True, exist_ok=True)

        with patch("src.core.engines.dubbing.blur_box_helper.settings.DUBBING_OUTPUT_DIR", fake_out):
            bad = resolve_cached_preview_video("/api/v1/creator/dubbing/download/../../etc/passwd", work_tmp, "j1")
            non_src = resolve_cached_preview_video("/api/v1/creator/dubbing/download/final_123.mp4", work_tmp, "j1")
            good = resolve_cached_preview_video("/api/v1/creator/dubbing/download/src_abc123.mp4", work_tmp, "j1")
        self.assertIsNone(bad)
        self.assertIsNone(non_src)
        self.assertIsNotNone(good)
        self.assertTrue(os.path.exists(good or ""))

        req_auto = AutoDubbingFromUrlRequest(
            url="https://v.douyin.com/xyz",
            blur_mode="manual",
            manual_blur_boxes=[{"xmin": 0.1, "ymin": 0.85, "xmax": 0.9, "ymax": 0.95}],
            blur_radius=28,
            resolved_video_url="/api/v1/creator/dubbing/download/src_abc123.mp4",
        )
        self.assertEqual(req_auto.blur_mode, "manual")
        self.assertEqual(req_auto.blur_radius, 28)

        req_render = DubbingRenderRequest(
            video_url="https://v.douyin.com/xyz",
            segments=[],
            blur_mode="manual",
            manual_blur_boxes=[{"xmin": 0.1, "ymin": 0.85, "xmax": 0.9, "ymax": 0.95}],
        )
        self.assertEqual(len(req_render.manual_blur_boxes), 1)


if __name__ == "__main__":
    unittest.main()
