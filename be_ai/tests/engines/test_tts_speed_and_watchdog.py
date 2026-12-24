"""
Tests cho hệ thống giọng đọc Offline (.pt) OmniVoice (loại bỏ hoàn toàn Microsoft Edge-TTS):
- Kiểm chứng hoaimy_offline.pt & namminh_offline.pt tồn tại, ánh xạ đúng từ ID cũ & 0 gọi edge_tts
- Chuyển chữ số tiếng Việt chuẩn cho OmniVoice
- Timeout chống treo cục bộ + dọn file 0-byte + cứu hộ lượt 2 + fail-fast >20%
- NumPy O(N) master track mixing, lọc nhiễu OCR, Critic QA & Watchdog lifecycle
"""
from __future__ import annotations

import asyncio
import inspect
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

BE_AI_DIR = Path(__file__).resolve().parents[2]
if str(BE_AI_DIR) not in sys.path:
    sys.path.insert(0, str(BE_AI_DIR))

from src.core.engines.dubbing.agent_critic import CriticAlignerAgent  # noqa: E402
from src.core.engines.dubbing.audio_aligner import DubbingAudioAligner  # noqa: E402
from src.core.engines.dubbing.multimodal_fusion import MultimodalFusionEngine  # noqa: E402
from src.core.engines.dubbing.offline_voice_presets import (  # noqa: E402
    expand_vietnamese_numbers,
    list_builtin_offline_presets,
    resolve_builtin_preset_pt_path,
)
from src.core.engines.dubbing.tts_synthesizer import (  # noqa: E402
    _write_silent_wav,
    assemble_master_track_numpy,
    load_audio_fast,
    normalize_voice_segment,
    try_synthesize_segment_offline_pt,
)
from src.modules.creator.dubbing.dubbing_queue_manager import DubbingQueueManager  # noqa: E402
from src.modules.creator.dubbing.repository import DubbingMongoRepository  # noqa: E402


class TestTtsSpeedAndWatchdog(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self.tmp.name)
        self.sample_wav = str(self.tmp_dir / "tone.wav")
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=0.4",
                "-ar", "24000", "-ac", "1", self.sample_wav,
            ],
            check=True,
        )

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_builtin_offline_pt_presets_exist_and_zero_edge_tts_imports(self) -> None:
        hm_pt = resolve_builtin_preset_pt_path("vi-VN-HoaiMyNeural")
        nm_pt = resolve_builtin_preset_pt_path("vi-VN-NamMinhNeural")
        self.assertIsNotNone(hm_pt)
        self.assertIsNotNone(nm_pt)
        assert hm_pt is not None and nm_pt is not None
        self.assertEqual(hm_pt.name, "hoaimy_offline.pt")
        self.assertEqual(nm_pt.name, "namminh_offline.pt")
        self.assertGreater(hm_pt.stat().st_size, 10_000)
        self.assertGreater(nm_pt.stat().st_size, 10_000)

        presets = list_builtin_offline_presets()
        self.assertTrue(all(p["pt_ready"] for p in presets))

        # Xác nhận tuyệt đối không còn import edge_tts trong các module tổng hợp giọng
        for rel in (
            "src/core/engines/dubbing/tts_synthesizer.py",
            "src/core/engines/dubbing/audio_aligner.py",
            "src/core/engines/dubbing/audio_aligner_helpers.py",
            "src/core/engines/video/storyboard_renderer.py",
        ):
            code = (BE_AI_DIR / rel).read_text(encoding="utf-8")
            self.assertNotIn("import edge_tts", code, msg=f"Vẫn còn import edge_tts trong {rel}")

    def test_vietnamese_number_expansion_for_omnivoice(self) -> None:
        txt = expand_vietnamese_numbers("Năm 2026 tăng 50% và gấp 1.5 lần, còn 105 người.")
        self.assertIn("hai nghìn không trăm hai mươi sáu", txt)
        self.assertIn("năm mươi phần trăm", txt)
        self.assertIn("một phẩy năm", txt)
        self.assertIn("một trăm lẻ năm", txt)

    def test_offline_pt_timeout_cleans_zero_byte_file_and_falls_back(self) -> None:
        out_wav = str(self.tmp_dir / "hung.wav")

        async def hanging_synth(model, prompt, text, output_path, **kwargs) -> bool:
            Path(output_path).write_bytes(b"")
            await asyncio.sleep(5.0)
            return True

        with patch("src.modules.shared.voice.profile_synthesizer.synthesize_segment_local", side_effect=hanging_synth):
            t0 = time.monotonic()
            res, ok = asyncio.run(
                try_synthesize_segment_offline_pt(
                    model=object(),
                    prompt=object(),
                    cleaned_text="Câu thử nghiệm",
                    simplified="Câu thử nghiệm.",
                    output_path=out_wav,
                    voice="vi-VN-HoaiMyNeural",
                    per_attempt_timeout_sec=0.12,
                )
            )
            elapsed = time.monotonic() - t0
        self.assertFalse(ok)
        self.assertLess(elapsed, 1.2)
        self.assertTrue(os.path.exists(res))
        self.assertGreater(os.path.getsize(res), 300)

    def test_build_dubbing_track_offline_pt_and_progress(self) -> None:
        segments = [
            {"id": i, "start": i * 1.4, "end": i * 1.4 + 0.9, "text_translated": f"Câu thoại số {i}"}
            for i in range(6)
        ]
        progress_events = []

        async def fake_offline_pt(model, prompt, cleaned_text, simplified, output_path, **kwargs):
            Path(output_path).write_bytes(Path(self.sample_wav).read_bytes())
            return output_path, True

        async def fake_loader(pid, voice):
            return object(), object()

        out_master = str(self.tmp_dir / "master.wav")
        with (
            patch("src.core.engines.dubbing.audio_aligner.load_omnivoice_profile", side_effect=fake_loader),
            patch("src.core.engines.dubbing.audio_aligner_helpers.try_synthesize_segment_offline_pt", side_effect=fake_offline_pt),
        ):
            res = asyncio.run(
                DubbingAudioAligner.build_dubbing_track(
                    segments=segments,
                    total_duration_sec=10.0,
                    output_track_path=out_master,
                    voice="vi-VN-HoaiMyNeural",
                    progress_callback=lambda d, tot, pct: progress_events.append((d, tot, pct)),
                )
            )
        self.assertTrue(os.path.exists(res))
        self.assertGreater(os.path.getsize(res), 10000)
        self.assertTrue(any(p[2] == 89 for p in progress_events))

    def test_assemble_master_track_numpy_places_segments(self) -> None:
        seg = load_audio_fast(self.sample_wav)
        out_wav = str(self.tmp_dir / "numpy_mix.wav")
        res = assemble_master_track_numpy([(500, seg), (1500, seg)], total_duration_ms=2500, output_track_path=out_wav)
        self.assertTrue(os.path.exists(res))
        loaded = load_audio_fast(res)
        self.assertGreaterEqual(len(loaded), 2400)

    def test_multimodal_fusion_drops_tiny_one_char_noise(self) -> None:
        asr = [
            {"start": 0.0, "end": 2.0, "text_origin": "他终于来了", "no_speech_prob": 0.05},
            {"start": 2.1, "end": 2.25, "text_origin": "在", "no_speech_prob": 0.2},
        ]
        res = MultimodalFusionEngine.fuse([], asr)
        self.assertEqual(len(res), 1)
        self.assertEqual(res[0]["text_origin"], "他终于来了")

    def test_critic_skips_llm_when_qa_score_high(self) -> None:
        segs = [{"id": 0, "start": 0.0, "end": 3.0, "duration": 3.0, "text_origin": "你好", "text_translated": "Chào cậu nhé!"}]
        with patch("src.core.engines.dubbing.agent_critic.LocalLLMClient.chat_json") as mock_llm:
            out, report = CriticAlignerAgent.refine_and_audit(
                segs, {"genre": "modern", "genre_id": "daily_comedy", "pronoun_rules": "tôi-cậu"}, enable_llm_refine=True
            )
        mock_llm.assert_not_called()
        self.assertGreaterEqual(report["score"], 9.0)
        self.assertEqual(len(out), 1)

    def test_stale_cleanup_default_is_15_min_and_watchdog_lifecycle(self) -> None:
        sig = inspect.signature(DubbingMongoRepository.cleanup_stale_processing_jobs)
        self.assertEqual(sig.parameters["timeout_minutes"].default, 15)
        mgr = DubbingQueueManager()
        mgr.stop_watchdog()

    def test_second_chance_rescue_recovers_failed_offline_segments(self) -> None:
        segs = [
            {"id": i, "start": i * 1.5, "end": i * 1.5 + 1.0, "text_translated": f"Câu thứ {i} rất rõ"}
            for i in range(6)
        ]
        seen_texts = {}

        async def flaky_synth(model, prompt, cleaned_text, simplified, output_path, **kwargs):
            attempt = seen_texts.get(cleaned_text, 0) + 1
            seen_texts[cleaned_text] = attempt
            if ("một" in cleaned_text or "ba" in cleaned_text) and attempt == 1:
                return _write_silent_wav(output_path, duration_ms=350), False
            Path(output_path).write_bytes(Path(self.sample_wav).read_bytes())
            return output_path, True

        async def fake_loader(pid, voice):
            return object(), object()

        out_master = str(self.tmp_dir / "rescued_master.wav")
        with (
            patch("src.core.engines.dubbing.audio_aligner.load_omnivoice_profile", side_effect=fake_loader),
            patch("src.core.engines.dubbing.audio_aligner_helpers.try_synthesize_segment_offline_pt", side_effect=flaky_synth),
        ):
            res = asyncio.run(
                DubbingAudioAligner.build_dubbing_track(
                    segments=segs, total_duration_sec=10.0, output_track_path=out_master, voice="vi-VN-HoaiMyNeural"
                )
            )
        self.assertTrue(os.path.exists(res))
        self.assertEqual(sum(seen_texts.values()), 8)

    def test_fail_fast_when_tts_failures_exceed_threshold(self) -> None:
        segs = [
            {"id": i, "start": i * 1.5, "end": i * 1.5 + 1.0, "text_translated": f"Đoạn thoại lỗi số {i}"}
            for i in range(6)
        ]

        async def always_silent(model, prompt, cleaned_text, simplified, output_path, **kwargs):
            return _write_silent_wav(output_path, duration_ms=350), False

        async def fake_loader(pid, voice):
            return object(), object()

        out_master = str(self.tmp_dir / "fail_master.wav")
        with (
            patch("src.core.engines.dubbing.audio_aligner.load_omnivoice_profile", side_effect=fake_loader),
            patch("src.core.engines.dubbing.audio_aligner_helpers.try_synthesize_segment_offline_pt", side_effect=always_silent),
        ):
            with self.assertRaises(RuntimeError):
                asyncio.run(
                    DubbingAudioAligner.build_dubbing_track(
                        segments=segs, total_duration_sec=10.0, output_track_path=out_master
                    )
                )

    def test_no_300ms_chop_and_normalize_voice_loudness(self) -> None:
        quiet_wav = str(self.tmp_dir / "quiet_long.wav")
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=1.6",
                "-filter:a", "volume=0.25", "-ar", "24000", "-ac", "1", quiet_wav,
            ],
            check=True,
        )
        quiet_seg = load_audio_fast(quiet_wav)
        norm_seg = normalize_voice_segment(quiet_seg, target_dbfs=-14.0)
        self.assertGreater(norm_seg.dBFS, quiet_seg.dBFS + 5.0)

        segs = [
            {"id": i, "start": i * 1.25, "end": i * 1.25 + 0.85, "text_translated": f"Tình tiết bất ngờ thứ {i}"}
            for i in range(4)
        ]

        async def long_voice(model, prompt, cleaned_text, simplified, output_path, **kwargs):
            Path(output_path).write_bytes(Path(quiet_wav).read_bytes())
            return output_path, True

        async def fake_loader(pid, voice):
            return object(), object()

        captured_placements = []

        def fake_mix(placements, total_ms, out_path, sample_rate=24000):
            captured_placements.extend(placements)
            return assemble_master_track_numpy(placements, total_ms, out_path, sample_rate)

        out_master = str(self.tmp_dir / "anti_chop.wav")
        with (
            patch("src.core.engines.dubbing.audio_aligner.load_omnivoice_profile", side_effect=fake_loader),
            patch("src.core.engines.dubbing.audio_aligner_helpers.try_synthesize_segment_offline_pt", side_effect=long_voice),
            patch("src.core.engines.dubbing.audio_aligner.assemble_master_track_numpy", side_effect=fake_mix),
        ):
            asyncio.run(
                DubbingAudioAligner.build_dubbing_track(
                    segments=segs, total_duration_sec=6.0, output_track_path=out_master
                )
            )

        self.assertEqual(len(captured_placements), 4)
        for _start_ms, seg in captured_placements:
            self.assertGreaterEqual(len(seg), 750)

    def test_tddd_offline_preset_pt_available(self) -> None:
        from src.core.engines.dubbing.offline_voice_presets import infer_gender_from_voice, resolve_builtin_preset_pt_path

        pt = resolve_builtin_preset_pt_path("tddd_offline")
        self.assertIsNotNone(pt)
        self.assertTrue(Path(pt).exists())
        self.assertEqual(infer_gender_from_voice("tddd_offline"), "FEMALE")


if __name__ == "__main__":
    unittest.main()
