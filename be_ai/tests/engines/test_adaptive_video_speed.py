from __future__ import annotations

import asyncio
import math
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from src.core.engines.dubbing.audio_aligner import DubbingAudioAligner  # noqa: E402
from src.core.engines.dubbing.subtitle_exporter import export_segments_to_ass  # noqa: E402
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer  # noqa: E402
from src.core.engines.dubbing.video_mixer_filters import materialize_filter_complex_script  # noqa: E402
from src.core.engines.dubbing.video_speed_warper import (  # noqa: E402
    build_atempo_chain,
    build_warp_map_from_tts_durations,
)
from src.modules.creator.dubbing.schemas import AutoDubbingFromUrlRequest, DubbingRenderRequest  # noqa: E402


def _make_tone_wav(path: Path, dur_sec: float, freq: float = 440.0, sr: int = 24000) -> str:
    n = int(sr * dur_sec)
    t = np.linspace(0.0, dur_sec, n, endpoint=False)
    pcm = (np.sin(2.0 * math.pi * freq * t) * 12000.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return str(path)


class TestAdaptiveVideoSpeed(unittest.TestCase):
    def test_warp_map_is_monotonic_half_open_and_respects_floor_and_cap(self) -> None:
        items = [
            {"id": 0, "start": 1.0, "end": 2.2, "text": "Câu thoại dài cần giảm tốc"},
            {"id": 1, "start": 3.0, "end": 4.2, "text": "Câu thoại bình thường"},
        ]
        # Câu 0 đọc 2.8s trong slot 1.2s (+0.45s gap) -> cần giảm tốc; Câu 1 đọc 1.1s -> giữ 1.0x
        wmap = build_warp_map_from_tts_durations(
            items, {0: 2.8, 1: 1.1}, orig_total_dur=5.0, min_video_speed=0.65, target_voice_speed=1.20
        )
        self.assertFalse(wmap.is_identity)
        self.assertEqual(wmap.slowed_segments_count, 1)
        self.assertGreaterEqual(wmap.min_speed_used, 0.65)
        self.assertGreater(wmap.warped_total_dur, 5.0)
        self.assertLessEqual(wmap.warped_total_dur, 5.0 * 1.56)

        # Kiểm tra ánh xạ đơn điệu liên tục
        prev_t = -1.0
        for step in range(51):
            mapped = wmap.map_time(step * 0.1)
            self.assertGreaterEqual(mapped, prev_t)
            prev_t = mapped

        # Kiểm tra biểu thức setpts dùng khoảng nửa mở gte*lt (không dùng between ở biên chung)
        fc = wmap.build_setpts_filter(in_label="0:v", out_label="v_warp", target_fps=30)
        self.assertIn("setpts=", fc)
        self.assertIn("lt(T,", fc)
        self.assertIn("gte(T,", fc)
        self.assertNotIn("between(", fc)

        remapped = wmap.remap_segments(items)
        self.assertAlmostEqual(remapped[0]["start"], 1.0, places=2)
        self.assertGreater(remapped[0]["duration"], 1.5)
        self.assertAlmostEqual(remapped[1]["duration"], 1.2, places=2)

    def test_atempo_chain_handles_below_half_speed_and_script_materializer(self) -> None:
        self.assertEqual(build_atempo_chain(0.8), "atempo=0.8000")
        self.assertEqual(build_atempo_chain(0.4), "atempo=0.5000,atempo=0.8000")
        self.assertEqual(build_atempo_chain(1.0), "")

        with tempfile.TemporaryDirectory() as tmp:
            long_fc = "[0:v]null[vout];" + ("a" * 2200)
            new_cmd, sc_path = materialize_filter_complex_script(["ffmpeg", "-filter_complex", long_fc], Path(tmp))
            self.assertEqual(new_cmd[1], "-filter_complex_script")
            self.assertIsNotNone(sc_path)
            assert sc_path is not None
            self.assertTrue(sc_path.exists())
            self.assertEqual(sc_path.read_text(encoding="utf-8"), long_fc)

    def test_schemas_support_and_validate_adaptive_video_speed(self) -> None:
        req = AutoDubbingFromUrlRequest(url="https://v.douyin.com/abc", adaptive_video_speed=True, min_video_speed=0.55)
        self.assertTrue(req.adaptive_video_speed)
        self.assertEqual(req.min_video_speed, 0.55)

        rreq = DubbingRenderRequest(
            video_url="demo.mp4",
            segments=[{"id": 0, "start": 0.0, "end": 2.0, "duration": 2.0, "text_origin": "你好", "text_translated": "Xin chào"}],
            adaptive_video_speed=True,
            min_video_speed=0.75,
        )
        self.assertTrue(rreq.adaptive_video_speed)
        self.assertEqual(rreq.min_video_speed, 0.75)

        with self.assertRaises(Exception):
            AutoDubbingFromUrlRequest(url="https://v.douyin.com/abc", adaptive_video_speed=True, min_video_speed=0.30)

    def test_aligner_adaptive_mode_uses_natural_rate_and_builds_warp_map(self) -> None:
        seen_speeds = []

        async def fake_offline_pt(model, prompt, cleaned_text, simplified, output_path, voice="vi-VN-HoaiMyNeural", speed=1.0, num_step=16, per_attempt_timeout_sec=30.0):
            seen_speeds.append(speed)
            _make_tone_wav(Path(output_path), dur_sec=2.6)
            return output_path, True

        async def fake_loader(pid, voice):
            return object(), object()

        segs = [
            {"id": 0, "start": 0.5, "end": 1.7, "text_translated": "Đây là một câu thoại thuyết minh tiếng Việt khá dài cần không gian đọc tự nhiên"},
            {"id": 1, "start": 2.4, "end": 3.6, "text_translated": "Câu tiếp theo cũng khá dài để kiểm tra độ trôi timeline đồng bộ"},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            out_wav = str(Path(tmp) / "dubbed.wav")
            with (
                patch("src.core.engines.dubbing.audio_aligner.load_omnivoice_profile", side_effect=fake_loader),
                patch("src.core.engines.dubbing.audio_aligner_helpers.try_synthesize_segment_offline_pt", side_effect=fake_offline_pt),
            ):
                track_path, warp_map = asyncio.run(
                    DubbingAudioAligner.build_dubbing_track_with_warp(
                        segments=segs,
                        total_duration_sec=4.5,
                        output_track_path=out_wav,
                        adaptive_video_speed=True,
                        min_video_speed=0.65,
                    )
                )
            self.assertTrue(Path(track_path).exists())
            self.assertIsNotNone(warp_map)
            assert warp_map is not None
            self.assertFalse(warp_map.is_identity)
            self.assertGreater(warp_map.warped_total_dur, 5.2)
            self.assertTrue(all(s == 1.0 for s in seen_speeds))

    def test_real_ffmpeg_warped_render_matches_expected_duration_both_and_dubbing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_p = Path(tmp)
            src_mp4 = str(tmp_p / "src.mp4")
            ff = DubbingVideoMixer._ffmpeg_exe()
            gen = subprocess.run(
                [
                    ff, "-y", "-hide_banner", "-loglevel", "error",
                    "-f", "lavfi", "-i", "color=c=navy:s=320x240:d=4.0:r=25",
                    "-f", "lavfi", "-i", "sine=frequency=220:duration=4.0",
                    "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "96k", src_mp4,
                ],
                stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            )
            self.assertEqual(gen.returncode, 0, gen.stderr.decode("utf-8", errors="ignore"))

            segs = [{"id": 0, "start": 0.5, "end": 2.0, "text_translated": "Đoạn thoại cần kéo chậm hình ảnh để nghe thật êm tai"}]
            wmap = build_warp_map_from_tts_durations(segs, {0: 3.1}, orig_total_dur=4.0, min_video_speed=0.65, target_voice_speed=1.18)
            self.assertFalse(wmap.is_identity)

            remapped = wmap.remap_segments(segs)
            ass_path = str(tmp_p / "sub.ass")
            export_segments_to_ass(remapped, ass_path)
            dub_wav = _make_tone_wav(tmp_p / "dub.wav", dur_sec=wmap.warped_total_dur, freq=520.0)

            out_both = str(tmp_p / "out_both.mp4")
            DubbingVideoMixer.mix_video(
                video_path=src_mp4,
                output_path=out_both,
                mode="both",
                subtitle_path=ass_path,
                dubbed_audio_path=dub_wav,
                remove_subtitles_box={"segments": remapped, "ymin_ratio": 0.78, "ymax_ratio": 0.92},
                warp_map=wmap,
            )
            dur_both = DubbingVideoMixer.get_media_duration(out_both)
            self.assertLess(abs(dur_both - wmap.warped_total_dur), 0.25)

            out_dub = str(tmp_p / "out_dub.mp4")
            DubbingVideoMixer.mix_video(
                video_path=src_mp4,
                output_path=out_dub,
                mode="dubbing",
                dubbed_audio_path=dub_wav,
                remove_subtitles_box={"segments": remapped, "ymin_ratio": 0.78, "ymax_ratio": 0.92},
                warp_map=wmap,
            )
            dur_dub = DubbingVideoMixer.get_media_duration(out_dub)
            self.assertLess(abs(dur_dub - wmap.warped_total_dur), 0.25)

    def test_critic_dubbing_condenser_uses_sequential_local_ids_and_rejects_longer_rewrites(self) -> None:
        from src.core.engines.dubbing.agent_critic import CriticAlignerAgent

        # id=0 có wps thấp hơn id=1 -> sau khi sort ưu tiên, id=1 lên đầu (local_idx=0), id=0 xuống thứ 2 (local_idx=1)
        segs = [
            {"id": 0, "start": 0.0, "end": 2.0, "duration": 2.0, "text_origin": "测试一", "text_translated": "Một hai ba bốn năm sáu bảy tám chín mười"},
            {"id": 1, "start": 2.0, "end": 3.5, "duration": 1.5, "text_origin": "测试二", "text_translated": "Một hai ba bốn năm sáu bảy tám chín mười mười một mười hai"},
        ]
        captured_prompts = []

        def fake_chat_json(*args, **kwargs):
            captured_prompts.append(kwargs.get("user_prompt") or "")
            # Trả local_idx=0 (ứng với seg id=1) ngắn gọn, local_idx=1 (ứng với seg id=0) cố tình dài hơn để test guard
            return {
                "fixes": [
                    {"id": 0, "vi": "Bản rút gọn đúng cho câu hai"},
                    {"id": 1, "vi": "Câu viết lại cố tình bị dài hơn rất nhiều so với bản gốc ban đầu"},
                ]
            }

        with patch("src.core.engines.dubbing.agent_critic.LocalLLMClient.chat_json", side_effect=fake_chat_json):
            out, rep = CriticAlignerAgent.refine_and_audit(
                segs, {"genre": "review", "genre_id": "daily_comedy", "pronoun_rules": "tự nhiên"}, enable_llm_refine=True, for_dubbing=True
            )
        self.assertEqual(len(captured_prompts), 1)
        # Xác nhận id=1 nhận đúng bản rút gọn (không bị tráo sang id=0) và id=0 từ chối bản viết lại dài hơn
        self.assertEqual(out[1]["text_translated"], "Bản rút gọn đúng cho câu hai")
        self.assertEqual(out[0]["text_translated"], "Một hai ba bốn năm sáu bảy tám chín mười")
        self.assertIn("avg_wps", rep)
        self.assertIn("p90_wps", rep)
        self.assertEqual(rep["critic_fixed_count"], 1)

    def test_scene_coalescing_and_ocr_density_guard_and_translator_max_w(self) -> None:
        from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent
        from src.core.engines.dubbing.multimodal_fusion import MultimodalFusionEngine
        from src.core.engines.dubbing.tts_synthesizer import coalesce_voiceover_segments

        dense_items = [
            {"seg_id": i, "start": i * 1.5, "end": (i + 1) * 1.5, "text": f"Câu ngắn số {i} rất mượt"}
            for i in range(10)
        ]
        grouped = coalesce_voiceover_segments(dense_items)
        self.assertLess(len(grouped), 5)
        self.assertTrue(all((g["end"] - g["start"]) <= 7.6 for g in grouped))

        # OCR quá dày (>7.5 chữ/giây) không được gom dính vào nhau
        ocr = [
            {"start": 0.0, "end": 0.8, "duration": 0.8, "text_origin": "速度决定神经反应等级C级"},
            {"start": 0.9, "end": 1.4, "duration": 0.5, "text_origin": "精神强度C级全面爆发"},
        ]
        stitched = MultimodalFusionEngine.stitch_consecutive_ocr_fragments(ocr)
        self.assertEqual(len(stitched), 2)

        seen_payload = []

        def fake_trans(*args, **kwargs):
            seen_payload.append(kwargs.get("user_prompt") or "")
            return {"translations": [{"id": 0, "vi": "Hắn chọn livestream toàn mạng"}]}

        with patch("src.core.engines.dubbing.agent_translator.LocalLLMClient.chat_json", side_effect=fake_trans):
            ScriptTranslatorAgent.translate_segments(
                [{"id": 0, "start": 0.0, "end": 2.5, "duration": 2.5, "text_origin": "所以他特意选在市中心全网直播"}],
                {"genre": "review"},
                for_dubbing=True,
            )
        self.assertTrue(seen_payload and '"max_w": 10' in seen_payload[0])


if __name__ == "__main__":
    unittest.main()
