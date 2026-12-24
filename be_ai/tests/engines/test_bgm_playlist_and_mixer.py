"""
Engine & Service tests cho Multi-BGM Playlist Concatenation, BGM Loop Toggle,
và dọn dẹp Cloudinary/local khi xóa video Edit Vietsub & Thuyết Minh.
"""
from __future__ import annotations

import asyncio
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

BE_AI_DIR = Path(__file__).resolve().parents[2]
if str(BE_AI_DIR) not in sys.path:
    sys.path.insert(0, str(BE_AI_DIR))

from src.core.engines.dubbing.bgm_playlist_helper import (  # noqa: E402
    build_custom_bgm_filter,
    build_custom_bgm_mix_filter,
    concat_audio_tracks,
    prepare_bgm_playlist,
)
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer  # noqa: E402
from src.modules.creator.dubbing.schemas import (  # noqa: E402
    AutoDubbingFromUrlRequest,
    DubbingRenderRequest,
    SubtitleSegmentSchema,
)
from src.modules.creator.dubbing.service import DubbingService  # noqa: E402


class TestBgmPlaylistAndMixer(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self.tmp.name)
        self.in_vid = str(self.tmp_dir / "video_2s.mp4")
        self.voice_wav = str(self.tmp_dir / "voice_2s.wav")
        self.bgm_a = str(self.tmp_dir / "bgm_a.wav")
        self.bgm_b = str(self.tmp_dir / "bgm_b.wav")
        self.sub_srt = str(self.tmp_dir / "sub.srt")

        # Tạo video 2.5s + thoại 2.5s + 2 bản BGM 0.6s bằng FFmpeg lavfi
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "color=c=black:s=320x240:d=2.5",
                "-f", "lavfi", "-i", "sine=frequency=220:duration=2.5",
                "-c:v", "libx264", "-c:a", "aac", self.in_vid,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=440:duration=2.5",
                "-ar", "44100", "-ac", "2", self.voice_wav,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=330:duration=0.6",
                "-ar", "22050", "-ac", "1", self.bgm_a,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "sine=frequency=520:duration=0.6",
                "-ar", "48000", "-ac", "2", self.bgm_b,
            ],
            check=True,
        )
        Path(self.sub_srt).write_text("1\n00:00:00,000 --> 00:00:02,000\nXin chao\n", encoding="utf-8")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_concat_multiple_bgm_tracks_preserves_combined_duration(self) -> None:
        playlist_wav = str(self.tmp_dir / "playlist.wav")
        out = concat_audio_tracks([self.bgm_a, self.bgm_b], playlist_wav)
        self.assertTrue(os.path.exists(out))
        dur = DubbingVideoMixer.get_media_duration(out)
        self.assertGreaterEqual(dur, 1.1)
        self.assertLessEqual(dur, 1.35)

    def test_build_custom_bgm_filter_loop_vs_once(self) -> None:
        loop_f = build_custom_bgm_filter(2, video_duration=12.0, bgm_vol=0.25, bgm_loop=True)
        once_f = build_custom_bgm_filter(2, video_duration=12.0, bgm_vol=0.25, bgm_loop=False)
        self.assertNotIn("apad=", loop_f)
        self.assertIn("apad=whole_dur=12.000", once_f)
        self.assertIn("volume=0.250", loop_f)
        self.assertIn("afade=t=out", once_f)

    def test_mix_video_all_modes_with_bgm_loop_and_single_play(self) -> None:
        playlist_wav = concat_audio_tracks([self.bgm_a, self.bgm_b], str(self.tmp_dir / "pl.wav"))
        cases = [
            ("vietsub", True, str(self.tmp_dir / "out_v_loop.mp4")),
            ("vietsub", False, str(self.tmp_dir / "out_v_once.mp4")),
            ("dubbing", True, str(self.tmp_dir / "out_d_loop.mp4")),
            ("dubbing", False, str(self.tmp_dir / "out_d_once.mp4")),
            ("both", True, str(self.tmp_dir / "out_b_loop.mp4")),
            ("both", False, str(self.tmp_dir / "out_b_once.mp4")),
        ]
        for mode, loop_flag, out_file in cases:
            with self.subTest(mode=mode, bgm_loop=loop_flag):
                res = DubbingVideoMixer.mix_video(
                    video_path=self.in_vid,
                    output_path=out_file,
                    mode=mode,
                    subtitle_path=self.sub_srt,
                    dubbed_audio_path=self.voice_wav if mode != "vietsub" else None,
                    bgm_volume=0.2,
                    voice_volume=1.0,
                    bgm_path=playlist_wav,
                    bgm_loop=loop_flag,
                )
                self.assertTrue(os.path.exists(res))
                self.assertTrue(DubbingVideoMixer._has_audio_stream(res))
                dur = DubbingVideoMixer.get_media_duration(res)
                self.assertGreaterEqual(dur, 2.2)
                self.assertLessEqual(dur, 2.9)

    def test_prepare_bgm_playlist_preserves_user_selection_order(self) -> None:
        fake_service = MagicMock()
        # MongoDB $in có thể trả ngược thứ tự [id_b, id_a] -> helper phải khôi phục [id_a, id_b]
        fake_service.repo.get_tracks_by_ids = AsyncMock(return_value=[
            {"id": "id_b", "title": "Bai B"},
            {"id": "id_a", "title": "Bai A"},
        ])
        fake_service.resolve_track_to_local_file = AsyncMock(
            side_effect=lambda track, use_cache=True: self.bgm_a if track["id"] == "id_a" else self.bgm_b
        )
        wav_path, titles, resolved_ids = asyncio.run(
            prepare_bgm_playlist(["id_a", "id_b"], self.tmp_dir, bgm_service=fake_service)
        )
        self.assertIsNotNone(wav_path)
        self.assertTrue(os.path.exists(wav_path or ""))
        self.assertEqual(titles, ["Bai A", "Bai B"])
        self.assertEqual(resolved_ids, ["id_a", "id_b"])

    def test_delete_job_cleans_cloudinary_and_local_files(self) -> None:
        fake_repo = MagicMock()
        fake_repo.get_job_by_id = AsyncMock(return_value={
            "id": "job123",
            "user_id": "u1",
            "cloudinary_public_id": "video_ai/dubbed_videos/final_job123",
        })
        fake_repo.delete_job = AsyncMock(return_value=True)
        out_dir = self.tmp_dir / "dub_out"
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "final_job123.mp4").write_bytes(b"mp4")
        (out_dir / "sub_job123.srt").write_text("1\n", encoding="utf-8")

        svc = DubbingService(repo=fake_repo)
        with patch("src.modules.creator.dubbing.service.FastCloudinaryService.delete_asset", new=AsyncMock(return_value=True)) as del_cloud, \
             patch("src.modules.creator.dubbing.service.settings.DUBBING_OUTPUT_DIR", out_dir):
            ok = asyncio.run(svc.delete_job("job123", "u1"))

        self.assertTrue(ok)
        del_cloud.assert_awaited_once_with("video_ai/dubbed_videos/final_job123", resource_type="video")
        self.assertFalse((out_dir / "final_job123.mp4").exists())
        self.assertFalse((out_dir / "sub_job123.srt").exists())

    def test_schemas_support_bgm_ids_and_loop(self) -> None:
        auto_req = AutoDubbingFromUrlRequest(url="https://v.douyin.com/abc", bgm_ids=["b1", "b2"], bgm_loop=False)
        self.assertEqual(auto_req.bgm_ids, ["b1", "b2"])
        self.assertFalse(auto_req.bgm_loop)

        render_req = DubbingRenderRequest(
            video_url="https://example.com/v.mp4",
            segments=[SubtitleSegmentSchema(id=1, start=0.0, end=2.0, duration=2.0, text_origin="a", text_translated="b")],
            bgm_ids=["b1"],
            bgm_loop=True,
            keep_orig_audio=True,
            orig_audio_volume=0.85,
            orig_audio_duck_volume=0.22,
        )
        self.assertEqual(render_req.bgm_ids, ["b1"])
        self.assertTrue(render_req.bgm_loop)
        self.assertTrue(render_req.keep_orig_audio)
        self.assertAlmostEqual(render_req.orig_audio_volume, 0.85)
        self.assertAlmostEqual(render_req.orig_audio_duck_volume, 0.22)

    @staticmethod
    def _measure_tone_amp(media_path: str, freq_hz: float, start_s: float, end_s: float) -> float:
        import math, struct, wave
        wav_out = f"{media_path}.probe.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", media_path, "-vn", "-ar", "16000", "-ac", "1", wav_out],
            check=True,
        )
        with wave.open(wav_out, "rb") as wf:
            sr = wf.getframerate()
            i0, i1 = int(start_s * sr), int(end_s * sr)
            wf.setpos(i0)
            raw = wf.readframes(max(1, i1 - i0))
        vals = struct.unpack(f"<{len(raw) // 2}h", raw)
        n = max(1, len(vals))
        w = 2.0 * math.pi * freq_hz / sr
        re = sum(s * math.cos(w * k) for k, s in enumerate(vals))
        im = sum(s * math.sin(w * k) for k, s in enumerate(vals))
        return (2.0 / n) * math.hypot(re, im) / 32768.0

    def test_custom_bgm_mix_filter_keeps_or_mutes_orig_audio(self) -> None:
        f_keep = build_custom_bgm_mix_filter(
            mode="both", has_orig_audio=True, voice_vol=1.0, bgm_vol=0.2,
            video_duration=10.0, bgm_loop=True, dynamic=True,
            keep_orig_audio=True, orig_audio_volume=0.90, orig_audio_duck_volume=0.20,
        )
        f_mute = build_custom_bgm_mix_filter(
            mode="both", has_orig_audio=True, voice_vol=1.0, bgm_vol=0.2,
            video_duration=10.0, bgm_loop=True, dynamic=True,
            keep_orig_audio=False, orig_audio_volume=0.90, orig_audio_duck_volume=0.20,
        )
        self.assertIn("[orig_out]", f_keep)
        self.assertIn("amix=inputs=3", f_keep)
        self.assertNotIn("[orig_out]", f_mute)
        self.assertIn("amix=inputs=2", f_mute)

    def test_broadcast_auto_ducking_preserves_orig_in_silence_and_ducks_not_mutes(self) -> None:
        # Video 3.0s với âm thanh gốc 220Hz liên tục; giọng đọc câm 0..1.5s và nói 880Hz ở 1.5..3.0s
        vid_3s = str(self.tmp_dir / "orig_3s.mp4")
        vox_gap = str(self.tmp_dir / "vox_gap.wav")
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "color=c=black:s=320x240:d=3.0",
                "-f", "lavfi", "-i", "sine=frequency=220:duration=3.0",
                "-c:v", "libx264", "-ac", "2", "-c:a", "aac", vid_3s,
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo:d=1.5",
                "-f", "lavfi", "-i", "sine=frequency=880:duration=1.5",
                "-filter_complex", "[0:a][1:a]concat=n=2:v=0:a=1[v]", "-map", "[v]",
                "-ar", "44100", "-ac", "2", vox_gap,
            ],
            check=True,
        )
        raw_orig_amp = self._measure_tone_amp(vid_3s, 220.0, 0.25, 1.15)
        self.assertGreater(raw_orig_amp, 0.05)

        for label, bgm_file in [("no_bgm", None), ("with_bgm", self.bgm_a)]:
            with self.subTest(case=label):
                out_mp4 = str(self.tmp_dir / f"duck_{label}.mp4")
                DubbingVideoMixer.mix_video(
                    video_path=vid_3s, output_path=out_mp4, mode="dubbing",
                    dubbed_audio_path=vox_gap, bgm_volume=0.15, voice_volume=1.0,
                    bgm_path=bgm_file, bgm_loop=True,
                    keep_orig_audio=True, orig_audio_volume=0.90, orig_audio_duck_volume=0.20,
                )
                amp_silent = self._measure_tone_amp(out_mp4, 220.0, 0.25, 1.15)
                amp_speech = self._measure_tone_amp(out_mp4, 220.0, 1.85, 2.75)
                silent_ratio = amp_silent / raw_orig_amp
                speech_ratio = amp_speech / raw_orig_amp
                # Khi không có giọng đọc: giữ gần nguyên ~90% âm thanh gốc
                self.assertGreaterEqual(silent_ratio, 0.78)
                self.assertLessEqual(silent_ratio, 1.02)
                # Khi đang đọc: hạ mượt xuống nền ~20% (16%..38%), KHÔNG biến mất (như mức 0.8% cũ)
                self.assertGreaterEqual(speech_ratio, 0.16)
                self.assertLessEqual(speech_ratio, 0.38)
                self.assertGreater(amp_silent, amp_speech * 2.2)

        # Kiểm chứng tắt âm thanh gốc (keep_orig_audio=False)
        out_muted = str(self.tmp_dir / "duck_muted.mp4")
        DubbingVideoMixer.mix_video(
            video_path=vid_3s, output_path=out_muted, mode="dubbing",
            dubbed_audio_path=vox_gap, bgm_volume=0.15, voice_volume=1.0,
            keep_orig_audio=False, orig_audio_volume=0.90, orig_audio_duck_volume=0.20,
        )
        self.assertLess(self._measure_tone_amp(out_muted, 220.0, 0.25, 1.15) / raw_orig_amp, 0.05)


if __name__ == "__main__":
    unittest.main()
