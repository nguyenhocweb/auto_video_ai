from __future__ import annotations

import asyncio
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent  # noqa: E402
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore  # noqa: E402
from src.core.engines.dubbing.local_llm_client import LocalLLMClient  # noqa: E402
from src.core.engines.dubbing.ocr_frame_streamer import set_cached_subtitle_box  # noqa: E402
from src.core.engines.dubbing.subtitle_exporter import export_segments_to_ass  # noqa: E402
from src.core.engines.dubbing.subtitle_remover import SubtitleRemover  # noqa: E402
from src.core.engines.dubbing.tts_synthesizer import batch_fit_audio_segments  # noqa: E402
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer  # noqa: E402
from src.core.engines.dubbing.video_ocr_engine import VideoOCREngine  # noqa: E402


class TestSpeedOptimizations(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self.tmp.name)
        self.vid = str(self.tmp_dir / "tiny.mp4")
        self.wav = str(self.tmp_dir / "voice.wav")
        self.ass = str(self.tmp_dir / "sub.ass")

        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=1",
                "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
                "-t", "1", "-c:v", "libx264", "-c:a", "aac", self.vid,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=0.5",
                "-ar", "24000", "-ac", "1", self.wav,
            ],
            check=True,
        )
        export_segments_to_ass(
            [{"id": 0, "start": 0.1, "end": 0.9, "text_translated": "Xin chào tốc độ cao"}],
            self.ass,
        )

    def tearDown(self) -> None:
        LocalLLMClient._ollama_skip_until = 0.0
        self.tmp.cleanup()

    def test_one_pass_blur_and_ass_render_both_and_vietsub(self) -> None:
        box = {"segments": [{"start": 0.1, "end": 0.9}], "ymin_ratio": 0.80, "ymax_ratio": 0.93}
        out_vietsub = str(self.tmp_dir / "out_v.mp4")
        out_both = str(self.tmp_dir / "out_b.mp4")
        DubbingVideoMixer.mix_video(
            video_path=self.vid,
            output_path=out_vietsub,
            mode="vietsub",
            subtitle_path=self.ass,
            remove_subtitles_box=box,
        )
        DubbingVideoMixer.mix_video(
            video_path=self.vid,
            output_path=out_both,
            mode="both",
            subtitle_path=self.ass,
            dubbed_audio_path=self.wav,
            remove_subtitles_box=box,
        )
        self.assertGreater(os.path.getsize(out_vietsub), 2000)
        self.assertGreater(os.path.getsize(out_both), 2000)

    def test_ocr_pipe_caches_subtitle_box_and_skips_second_scan(self) -> None:
        synthetic_frame = np.zeros((240, 320, 3), dtype=np.uint8)
        cv2.putText(synthetic_frame, "TEXT SUBTITLE BAR", (20, 205), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 3)

        def fake_ocr(_img):
            return [([[20, 4], [280, 4], [280, 26], [20, 26]], "这是测试字幕", 0.95)], None

        with (
            patch.object(VideoOCREngine, "get_ocr", return_value=fake_ocr),
            patch(
                "src.core.engines.dubbing.video_ocr_engine.iter_scaled_frames",
                return_value=(
                    {"ok": True, "w": 320, "h": 240, "is_vertical": False, "total_duration": 1.0, "step_sec": 0.5},
                    iter([(0.0, synthetic_frame), (0.5, synthetic_frame)]),
                ),
            ),
        ):
            segs = VideoOCREngine.extract_subtitles_from_video(self.vid)
        self.assertEqual(len(segs), 1)
        self.assertEqual(segs[0]["text_origin"], "这是测试字幕")

        with patch("cv2.VideoCapture", side_effect=AssertionError("Should reuse cached box without reopening video")):
            ymin, ymax, mv = SubtitleRemover.detect_subtitle_region(self.vid)
        self.assertGreater(ymax, ymin)
        self.assertGreaterEqual(mv, 85)

    def test_batch_fit_audio_skips_ffmpeg_when_close_duration(self) -> None:
        jobs = [(self.wav, str(self.tmp_dir / f"fit_{i}.wav"), 0.49) for i in range(4)]
        with patch("src.core.engines.dubbing.tts_synthesizer.subprocess.run", side_effect=AssertionError("No ffmpeg needed")):
            asyncio.run(batch_fit_audio_segments(jobs, max_workers=4))
        for _src, dst, _dur in jobs:
            self.assertTrue(os.path.exists(dst))
            self.assertGreater(os.path.getsize(dst), 1000)

    def test_slow_inprocess_adapts_translator_batch_size(self) -> None:
        LocalLLMClient._ollama_skip_until = time.time() + 300.0
        segs = [{"id": i, "start": i * 1.0, "end": i * 1.0 + 0.9, "text_origin": f"第{i}句"} for i in range(8)]
        batch_sizes = []

        def fake_chat_json(**kwargs):
            payload = kwargs["user_prompt"].split(":\n", 1)[1]
            import json
            items = json.loads(payload)["items"]
            batch_sizes.append(len(items))
            return {"translations": [{"id": it["id"], "vi": f"Câu {it['id']}"} for it in items]}

        with (
            patch("src.core.engines.dubbing.local_llm_runner.LocalLLMRunner.has_managed_llama_server", return_value=False),
            patch("src.core.engines.dubbing.local_llm_runner.LocalLLMRunner.find_inprocess_target", return_value=("b", "a")),
            patch.object(LocalLLMClient, "chat_json", side_effect=fake_chat_json),
        ):
            out = ScriptTranslatorAgent.translate_segments(
                segs, {"genre_id": "all", "genre": "Hài", "pronoun_rules": "Tôi-Bạn"}, rag_store=GlossaryRAGStore(db_path=self.tmp_dir / "g.db")
            )
        self.assertEqual(batch_sizes, [5, 3])
        self.assertEqual(len(out), 8)


if __name__ == "__main__":
    unittest.main()
