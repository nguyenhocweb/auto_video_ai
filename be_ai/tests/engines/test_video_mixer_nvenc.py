"""
Engine tests cho DubbingVideoMixer với tăng tốc phần cứng h264_nvenc
và khả năng fallback tự động sang libx264 khi NVENC thất bại.
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.video_mixer import DubbingVideoMixer  # noqa: E402


class TestVideoMixerNVENC(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self.tmp.name)
        self.in_vid = str(self.tmp_dir / "tiny_in.mp4")
        self.sub_srt = str(self.tmp_dir / "tiny_sub.srt")
        self.out_vid = str(self.tmp_dir / "tiny_out.mp4")

        # Tạo video 320x240 dài 1s không cần mạng để kiểm chứng FFmpeg thật
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "lavfi", "-i", "color=c=black:s=320x240:d=1",
                "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-t", "1",
                "-c:v", "libx264", "-c:a", "aac", self.in_vid,
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )
        Path(self.sub_srt).write_text("1\n00:00:00,000 --> 00:00:00,900\nXin chao\n", encoding="utf-8")

    def tearDown(self) -> None:
        DubbingVideoMixer._nvenc_supported = None
        self.tmp.cleanup()

    def test_codec_args_prefers_nvenc_and_supports_cpu_fallback(self) -> None:
        DubbingVideoMixer._nvenc_supported = True
        nv_args = DubbingVideoMixer._video_codec_args(22, force_cpu=False)
        cpu_args = DubbingVideoMixer._video_codec_args(22, force_cpu=True)
        self.assertIn("h264_nvenc", nv_args)
        self.assertIn("libx264", cpu_args)

    def test_real_ffmpeg_render_vietsub_runs_cleanly_without_nvenc_crash(self) -> None:
        DubbingVideoMixer._nvenc_supported = None
        res = DubbingVideoMixer.mix_video(
            video_path=self.in_vid,
            output_path=self.out_vid,
            mode="vietsub",
            subtitle_path=self.sub_srt,
        )
        self.assertTrue(os.path.exists(res))
        self.assertGreater(os.path.getsize(res), 2000)
        # Xác nhận probe caching không để True giả khi driver không tương thích NVENC
        self.assertIsNotNone(DubbingVideoMixer._nvenc_supported)

    def test_runtime_nvenc_failure_falls_back_cleanly_to_libx264(self) -> None:
        with patch.object(DubbingVideoMixer, "_video_codec_args", side_effect=[
            ["-c:v", "nonexistent_broken_nvenc", "-pix_fmt", "yuv420p"],
            ["-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p"],
        ]), patch.object(DubbingVideoMixer, "_has_nvenc", return_value=True):
            res = DubbingVideoMixer.mix_video(
                video_path=self.in_vid,
                output_path=self.out_vid,
                mode="vietsub",
                subtitle_path=self.sub_srt,
            )
        self.assertTrue(os.path.exists(res))
        self.assertGreater(os.path.getsize(res), 2000)


if __name__ == "__main__":
    unittest.main()
