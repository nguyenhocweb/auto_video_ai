"""
Unit & Engine tests cho Bước 2: SpeakerCueExtractor, Clause-Complete MultimodalFusion,
VideoOCREngine.extract_top_captions và VideoLingo Context/Speaker Prompting.
"""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from unittest.mock import patch

from src.core.engines.dubbing.multimodal_fusion import MultimodalFusionEngine  # noqa: E402
from src.core.engines.dubbing.speaker_cue_extractor import SpeakerCueExtractor  # noqa: E402
from src.core.engines.dubbing.transcriber import DubbingTranscriber  # noqa: E402
from src.core.engines.dubbing.videolingo_prompt import (  # noqa: E402
    build_videolingo_prompt,
    extract_terms_and_context,
)


def _write_two_speaker_wav(wav_path: str, sr: int = 16000) -> None:
    """Tạo file WAV tổng hợp: 0..1.5s giọng nam ~115Hz, 1.8..3.3s giọng nữ ~225Hz."""
    def harmonic_tone(freq: float, dur: float, amp: float) -> np.ndarray:
        t = np.linspace(0, dur, int(sr * dur), endpoint=False)
        sig = 0.7 * np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
        return (sig * amp).astype(np.float32)

    s0 = harmonic_tone(115.0, 1.5, 0.35)
    sil = np.zeros(int(sr * 0.3), dtype=np.float32)
    s1 = harmonic_tone(225.0, 1.5, 0.65)
    s0_again = harmonic_tone(118.0, 1.2, 0.35)
    full = np.concatenate([s0, sil, s1, sil, s0_again])
    pcm16 = np.clip(full * 32767.0, -32768, 32767).astype(np.int16)

    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())


class TestStep2PerceptionUpgrades(unittest.TestCase):
    def test_speaker_cue_extractor_separates_male_deep_and_female_high(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            wav_path = os.path.join(tmp, "dialogue.wav")
            _write_two_speaker_wav(wav_path)

            segments = [
                {"id": 0, "start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "你到底去哪了？"},
                {"id": 1, "start": 1.8, "end": 3.3, "duration": 1.5, "text_origin": "我刚下班回来！"},
                {"id": 2, "start": 3.6, "end": 4.8, "duration": 1.2, "text_origin": "吃饭了吗？"},
            ]

            out = SpeakerCueExtractor.annotate_segments(wav_path, segments)
            summary = SpeakerCueExtractor.summarize_speakers(out)

            self.assertEqual(summary["speaker_count"], 2)
            self.assertEqual(out[0]["speaker_id"], "S0")
            self.assertEqual(out[0]["voice_register"], "male_deep")
            self.assertEqual(out[1]["speaker_id"], "S1")
            self.assertEqual(out[1]["voice_register"], "female_high")
            self.assertEqual(out[2]["speaker_id"], "S0")
            self.assertIn("Giọng trầm/Nam", out[0]["speaker_cue"])
            self.assertIn("Giọng cao/Nữ", out[1]["speaker_cue"])

    def test_speaker_cue_extractor_handles_missing_wav_gracefully(self) -> None:
        segs = [{"id": 0, "start": 0.0, "end": 1.2, "text_origin": "你好"}]
        out = SpeakerCueExtractor.annotate_segments("D:/non_existent_audio.wav", segs)
        self.assertEqual(out[0]["speaker_id"], "S0")
        self.assertEqual(out[0]["voice_register"], "unknown")

    def test_multimodal_fusion_stitches_unclosed_chinese_clause(self) -> None:
        ocr_frags = [
            {"start": 0.5, "end": 1.6, "duration": 1.1, "text_origin": "虽然他没说"},
            {"start": 1.8, "end": 3.1, "duration": 1.3, "text_origin": "但我早就猜到了。"},
            {"start": 3.5, "end": 4.2, "duration": 0.7, "text_origin": "人都死了2000"},
            {"start": 4.3, "end": 5.2, "duration": 0.9, "text_origin": "多年了还有意识。"},
        ]
        stitched = MultimodalFusionEngine.stitch_consecutive_ocr_fragments(ocr_frags)
        self.assertEqual(len(stitched), 2)
        self.assertEqual(stitched[0]["text_origin"], "虽然他没说，但我早就猜到了。")
        self.assertEqual(stitched[1]["text_origin"], "人都死了2000多年了还有意识。")

    def test_context_and_prompt_include_title_captions_and_speaker_cues(self) -> None:
        ctx = extract_terms_and_context(
            all_texts=["这事交给我处理。"],
            video_title="Lão đại quay về trả thù",
            media_context={"top_captions": ["第1集：重生归来"], "speakers": {"speaker_count": 2}},
        )
        prompt = build_videolingo_prompt(
            texts=["老大，动手吗？", "先别急，看看再说。"],
            context=ctx,
            speaker_cues=["S0 (Giọng trầm/Nam)", "S1 (Giọng cao/Nữ)"],
        )
        self.assertIn("Tiêu đề video gốc: Lão đại quay về trả thù.", prompt)
        self.assertIn("Chữ tiêu đề trên màn hình: 第1集：重生归来.", prompt)
        self.assertIn("LINE_0: [S0 (Giọng trầm/Nam)] 老大，动手吗？", prompt)
        self.assertIn("LINE_1: [S1 (Giọng cao/Nữ)] 先别急，看看再说。", prompt)

    def test_transcribe_with_context_attaches_speakers_and_meta(self) -> None:
        from src.core.engines.dubbing.sensevoice_engine import SenseVoiceEngine

        with tempfile.TemporaryDirectory() as tmp:
            wav_path = os.path.join(tmp, "dialogue.wav")
            _write_two_speaker_wav(wav_path)
            fake_asr = [
                {"id": 0, "start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "你到底去哪了？", "text_translated": ""},
                {"id": 1, "start": 1.8, "end": 3.3, "duration": 1.5, "text_origin": "我刚下班回来！", "text_translated": ""},
            ]
            with patch.object(SenseVoiceEngine, "is_available", return_value=False), \
                 patch.object(DubbingTranscriber, "_run_whisper_asr", return_value=fake_asr):
                segs, meta = DubbingTranscriber.transcribe_with_context(wav_path, use_ocr=False)

            self.assertEqual(len(segs), 2)
            self.assertEqual(segs[0]["speaker_id"], "S0")
            self.assertEqual(segs[1]["speaker_id"], "S1")
            self.assertEqual(meta["speakers"]["speaker_count"], 2)

    def test_transcriber_prefers_sensevoice_when_available_and_marks_clause_group_id(self) -> None:
        from src.core.engines.dubbing.scene_chunker import build_dynamic_scene_batches
        from src.core.engines.dubbing.sensevoice_engine import SenseVoiceEngine

        with tempfile.TemporaryDirectory() as tmp:
            wav_path = os.path.join(tmp, "sv.wav")
            _write_two_speaker_wav(wav_path)
            fake_sv = [
                {"start": 0.0, "end": 1.6, "duration": 1.6, "text_origin": "虽然他平时一句话都不怎么爱说"},
                {"start": 1.8, "end": 3.2, "duration": 1.4, "text_origin": "但是心里其实什么事情都清楚着呢。"},
            ]
            with patch.object(SenseVoiceEngine, "is_available", return_value=True), \
                 patch.object(SenseVoiceEngine, "transcribe", return_value=fake_sv) as mock_sv, \
                 patch.object(SenseVoiceEngine, "release_model") as mock_rel:
                segs, _meta = DubbingTranscriber.transcribe_with_context(wav_path, use_ocr=False)
            self.assertEqual(mock_sv.call_count, 1)
            self.assertEqual(mock_rel.call_count, 1)
            self.assertEqual(len(segs), 2)

        long_frags = [
            {"start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "这是普通第一句。"},
            {"start": 1.6, "end": 3.1, "duration": 1.5, "text_origin": "这是普通第二句。"},
            {"start": 3.2, "end": 4.7, "duration": 1.5, "text_origin": "这是普通第三句。"},
            {"start": 4.8, "end": 6.5, "duration": 1.7, "text_origin": "虽然他今天晚上在外面忙了一整夜没有休息"},
            {"start": 6.7, "end": 8.2, "duration": 1.5, "text_origin": "但是明天早上依然会准时来开会。"},
        ]
        stitched = MultimodalFusionEngine.stitch_consecutive_ocr_fragments(long_frags, max_len=28)
        self.assertEqual(len(stitched), 5)
        self.assertIsNotNone(stitched[3].get("clause_group_id"))
        self.assertEqual(stitched[3]["clause_group_id"], stitched[4]["clause_group_id"])
        batches = build_dynamic_scene_batches(stitched, target_batch=4, max_batch=6)
        self.assertTrue(any(s <= 3 < e and s <= 4 < e for s, e, _ in batches))

    def test_hallucination_filter_preserves_long_video_cues_and_no_speech_dialogue(self) -> None:
        from src.core.engines.dubbing.hallucination_filter import (
            filter_repeated_hallucination_segments,
            is_hallucinated_segment,
        )
        from src.core.utils.text_sanitizer import clean_subtitle_text

        self.assertFalse(is_hallucinated_segment("这是我送你的机缘", duration=2.0, no_speech_prob=0.67))
        self.assertTrue(is_hallucinated_segment("嗯", duration=1.0, no_speech_prob=0.72))

        long_segs = [{"id": i, "text_origin": "就在这时" if i % 40 == 0 else f"台词第{i}句"} for i in range(250)]
        pruned = filter_repeated_hallucination_segments(long_segs)
        self.assertGreaterEqual(sum(1 for s in pruned if s["text_origin"] == "就在这时"), 6)
        self.assertEqual(clean_subtitle_text("Mày-Tao khi gắt: Yên tâm, cửa chắc lắm!"), "Yên tâm, cửa chắc lắm!")


if __name__ == "__main__":
    unittest.main()
