import asyncio
import gc
import logging
import os
import re
import shutil
import uuid
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from pydub import AudioSegment

from src.core.config import settings
from src.core.engines.dubbing.audio_sanitizer import clean_text_for_tts as _clean_tts_text, optimize_text_for_pace as _opt_pace_text
from src.core.engines.dubbing.tts_synthesizer import (
    assemble_master_track_numpy,
    batch_fit_audio_segments,
    coalesce_voiceover_segments,
    fit_audio_to_duration_sync,
    has_audible_waveform,
    load_audio_fast,
    normalize_voice_segment,
    synthesize_segment_edge_tts,
)

from src.core.engines.dubbing.audio_aligner_helpers import (
    compute_rate_for_pace,
    load_omnivoice_profile,
    synth_edge_tts_batch,
    synth_omnivoice_segment,
)
from src.core.engines.dubbing.video_speed_warper import (
    TimelineWarpMap,
    build_warp_map_from_tts_durations,
    measure_audible_durations_sync,
)

logger = logging.getLogger("dubbing_audio_aligner")

_PUNCT_ONLY_RE = re.compile(r"^[\d\.\s\-\:\,\[\]\(\)\<\>\|\/，。！？、；：“”‘’（）~～\•\*\_]+$")


class DubbingAudioAligner:
    """Engine co giãn tốc độ giọng đọc thuyết minh và ghép timeline chính xác, chống lồng tiếng tuyệt đối."""

    DEFAULT_VOICE = "vi-VN-NamMinhNeural"
    EDGE_CONCURRENCY = 3

    @classmethod
    def clean_text_for_tts(cls, text: str) -> str:
        """Làm sạch văn bản đầu vào cho TTS, loại bỏ emoji, tag xưng hô và ký tự lạ gây drop audio."""
        return _clean_tts_text(text)

    @classmethod
    def strip_audio_silence(cls, seg: AudioSegment, silence_thresh: float = -42.0) -> AudioSegment:
        """Cắt bỏ khoảng lặng đầu/cuối an toàn theo ngưỡng động để không cắt nhầm giọng nói nhỏ."""
        if len(seg) < 120 or seg.dBFS == float("-inf"):
            return seg
        gate = min(silence_thresh, float(seg.dBFS) - 18.0)
        start_trim, end_trim, chunk_len = 0, len(seg), 10
        while start_trim < min(len(seg) - 50, 400) and seg[start_trim : start_trim + chunk_len].dBFS < gate:
            start_trim += chunk_len
        while end_trim > start_trim + 50 and seg[end_trim - chunk_len : end_trim].dBFS < gate:
            end_trim -= chunk_len
        trimmed = seg[start_trim : min(len(seg), end_trim + 80)]
        return trimmed if len(trimmed) >= max(80, int(len(seg) * 0.45)) else seg

    @classmethod
    def optimize_text_for_pace(cls, text: str, available_dur_sec: float) -> str:
        """Tối ưu câu thoại súc tích chuẩn điện ảnh khớp với thời lượng phát âm (~3.5 từ/giây)."""
        return _opt_pace_text(text, available_dur_sec)

    @classmethod
    async def synthesize_single_segment_tts(
        cls,
        text: str,
        output_path: str,
        voice: str = "vi-VN-NamMinhNeural",
        voice_profile_id: Optional[str] = None,
        rate: Optional[str] = "+8%",
        timeout_sec: float = 18.0,
    ) -> str:
        """Sinh âm thanh giọng đọc Edge-TTS có timeout bảo vệ cứng (chống treo vô hạn)."""
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        cleaned_text = cls.clean_text_for_tts(text)

        if not cleaned_text or not re.search(r"[\w\u00C0-\u1EF9]", cleaned_text):
            AudioSegment.silent(duration=300, frame_rate=24000).export(output_path, format="wav")
            return output_path

        clean_voice = voice if voice and "Neural" in voice else cls.DEFAULT_VOICE
        dot_clean = re.sub(r"[\,\;\:\-\–\.\!\?…]+$", "", cleaned_text) + "."
        simplified = re.sub(r"[^\w\s\u00C0-\u1EF9]", " ", cleaned_text).strip() + "."

        return await synthesize_segment_edge_tts(
            cleaned_text=cleaned_text,
            dot_clean=dot_clean,
            simplified=simplified,
            output_path=output_path,
            clean_voice=clean_voice,
            rate=rate,
            per_attempt_timeout_sec=timeout_sec,
        )

    @classmethod
    def fit_audio_to_duration(
        cls, input_audio_path: str, output_audio_path: str, target_duration_sec: float, min_speed: float = 1.0, max_speed: float = 1.60
    ) -> str:
        return fit_audio_to_duration_sync(input_audio_path, output_audio_path, target_duration_sec, min_speed, max_speed)

    @classmethod
    def _compute_rate_for_pace(cls, text_to_speak: str, available_dur: float) -> str:
        return compute_rate_for_pace(text_to_speak, available_dur)

    @classmethod
    async def build_dubbing_track(
        cls,
        segments: List[Dict[str, Any]],
        total_duration_sec: float,
        output_track_path: str,
        voice: str = "vi-VN-NamMinhNeural",
        voice_profile_id: Optional[str] = None,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
    ) -> str:
        """Wrapper tương thích ngược trả về đường dẫn track lồng tiếng (không giảm tốc video)."""
        out_path, _ = await cls.build_dubbing_track_with_warp(
            segments=segments, total_duration_sec=total_duration_sec, output_track_path=output_track_path,
            voice=voice, voice_profile_id=voice_profile_id, progress_callback=progress_callback,
            adaptive_video_speed=False,
        )
        return out_path

    @classmethod
    async def build_dubbing_track_with_warp(
        cls,
        segments: List[Dict[str, Any]],
        total_duration_sec: float,
        output_track_path: str,
        voice: str = "vi-VN-NamMinhNeural",
        voice_profile_id: Optional[str] = None,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
        adaptive_video_speed: bool = False,
        min_video_speed: float = 0.65,
    ) -> Tuple[str, Optional[TimelineWarpMap]]:
        """Ghép timeline lồng tiếng + tùy chọn tự giãn tốc độ video cục bộ (giọng giữ tự nhiên 1.0x–1.22x)."""
        temp_dir = settings.TEMP_DIR / f"dub_temp_{uuid.uuid4().hex[:10]}"
        temp_dir.mkdir(parents=True, exist_ok=True)
        safe_min_vspd = max(0.50, min(0.95, float(min_video_speed or 0.65)))
        max_audio_spd = 1.35 if adaptive_video_speed else 1.60
        trained_model, trained_prompt = await load_omnivoice_profile(voice_profile_id, voice)

        try:
            valid_items: List[Dict[str, Any]] = []
            for idx, seg in enumerate(segments):
                raw_txt = re.sub(r"[\u4e00-\u9fff]", "", str(seg.get("text_translated") or "")).strip()
                if not raw_txt or _PUNCT_ONLY_RE.fullmatch(raw_txt):
                    continue
                s_sec, e_sec = float(seg["start"]), float(seg["end"])
                if len(raw_txt) <= 1 and (e_sec - s_sec) < 0.35:
                    continue
                valid_items.append({"orig_idx": idx, "seg_id": seg.get("id", idx), "start": s_sec, "end": e_sec, "text": raw_txt})

            valid_items = coalesce_voiceover_segments(valid_items)
            total_cnt = len(valid_items)
            if total_cnt == 0:
                out = await asyncio.to_thread(assemble_master_track_numpy, [], int(total_duration_sec * 1000), output_track_path)
                return out, None

            raw_files: Dict[int, str] = {}
            if not (trained_model and trained_prompt):
                raw_files = await synth_edge_tts_batch(
                    cls, valid_items, temp_dir, voice, adaptive_video_speed, safe_min_vspd, progress_callback
                )
            elif adaptive_video_speed:
                for pos, it in enumerate(valid_items):
                    out_raw = str(temp_dir / f"raw_{it['seg_id']}_{pos}.wav")
                    b_dur = max(0.9, it["end"] - it["start"])
                    txt_speak = cls.optimize_text_for_pace(it["text"], b_dur / safe_min_vspd)
                    await synth_omnivoice_segment(cls, trained_model, trained_prompt, txt_speak, out_raw, voice, "+0%", pos)
                    raw_files[pos] = out_raw
                    if progress_callback and ((pos + 1) % 3 == 0 or pos + 1 == total_cnt):
                        progress_callback(pos + 1, total_cnt, 80 + min(7, int(((pos + 1) / total_cnt) * 7)))

            # Pha 1.75: Tính TimelineWarpMap nếu bật chế độ tự giảm tốc độ video
            warp_map: Optional[TimelineWarpMap] = None
            effective_total_dur = total_duration_sec
            if adaptive_video_speed and raw_files:
                raw_durs = await asyncio.to_thread(
                    measure_audible_durations_sync, raw_files, load_audio_fast, cls.strip_audio_silence, has_audible_waveform
                )
                cand_map = build_warp_map_from_tts_durations(
                    valid_items, raw_durs, total_duration_sec, min_video_speed=safe_min_vspd, target_voice_speed=1.20
                )
                if not cand_map.is_identity:
                    warp_map = cand_map
                    valid_items = warp_map.remap_segments(valid_items)
                    effective_total_dur = warp_map.warped_total_dur
                    logger.info(f"Adaptive Video Slowdown kích hoạt: {warp_map.to_summary()}")

            if raw_files:
                prefit_jobs = [
                    (
                        raw_files[p],
                        str(temp_dir / f"fit_{it['seg_id']}_{p}.wav"),
                        max(0.8, min(max(0.9, it["end"] - it["start"]) + 1.2, ((valid_items[p + 1]["start"] if p + 1 < total_cnt else (it["end"] + 1.5)) + 1.1 - it["start"]))),
                    )
                    for p, it in enumerate(valid_items) if p in raw_files
                ]
                await batch_fit_audio_segments(prefit_jobs, max_workers=4, min_speed=1.0, max_speed=max_audio_spd)

            # Pha 2: Căn Zero-Collision Playhead + Co giãn an toàn + Chuẩn hóa -14dBFS
            last_end_ms = 0
            placements: List[Tuple[int, AudioSegment]] = []
            for pos, item in enumerate(valid_items):
                base_dur = max(0.9, item["end"] - item["start"])
                target_start_ms = int(item["start"] * 1000)
                actual_start_ms = max(target_start_ms, last_end_ms + 40)
                drift_ms = max(0, actual_start_ms - target_start_ms)

                if pos + 1 < total_cnt:
                    next_target_ms = int(valid_items[pos + 1]["start"] * 1000)
                    gap_sec = max(0.75, (next_target_ms + 1100 - actual_start_ms) / 1000.0)
                    available_dur = max(0.8, min(base_dur + 1.2, gap_sec))
                else:
                    available_dur = base_dur + 1.5
                if drift_ms > 200:
                    available_dur = max(0.75, available_dur * 0.88)

                raw_wav = raw_files.get(pos) or str(temp_dir / f"raw_{item['seg_id']}_{pos}.wav")
                if trained_model and trained_prompt and pos not in raw_files:
                    txt_speak = cls.optimize_text_for_pace(item["text"], available_dur)
                    rate_str = cls._compute_rate_for_pace(txt_speak, available_dur)
                    await synth_omnivoice_segment(cls, trained_model, trained_prompt, txt_speak, raw_wav, voice, rate_str, pos)
                    if progress_callback and ((pos + 1) % 3 == 0 or pos + 1 == total_cnt):
                        progress_callback(pos + 1, total_cnt, 80 + min(8, int(((pos + 1) / total_cnt) * 8)))

                fit_wav = str(temp_dir / f"fit_{item['seg_id']}_{pos}.wav")
                if not os.path.exists(fit_wav) or drift_ms > 200:
                    await asyncio.to_thread(fit_audio_to_duration_sync, raw_wav, fit_wav, available_dur, 1.0, max_audio_spd)

                if os.path.exists(fit_wav) and has_audible_waveform(fit_wav):
                    spoken_seg = await asyncio.to_thread(lambda p=fit_wav: cls.strip_audio_silence(normalize_voice_segment(load_audio_fast(p))))
                    if pos + 1 < total_cnt:
                        next_target_ms = int(valid_items[pos + 1]["start"] * 1000)
                        max_allowed_ms = next_target_ms + 900 - actual_start_ms
                        min_keep_ms = min(len(spoken_seg), max(950, int(available_dur * 850)))
                        if max_allowed_ms > min_keep_ms and len(spoken_seg) > max_allowed_ms:
                            spoken_seg = spoken_seg[:max_allowed_ms].fade_out(40)
                    placements.append((actual_start_ms, spoken_seg))
                    last_end_ms = actual_start_ms + len(spoken_seg)

            if progress_callback:
                progress_callback(total_cnt, total_cnt, 89)
            await asyncio.to_thread(assemble_master_track_numpy, placements, int(effective_total_dur * 1000), output_track_path)

            if trained_prompt and voice_profile_id:
                try:
                    from src.modules.shared.voice.repository_mongo import VoiceMongoRepository
                    await VoiceMongoRepository().increment_profile_usage(str(voice_profile_id))
                except Exception:
                    pass
            return output_track_path, warp_map
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)
            gc.collect()
