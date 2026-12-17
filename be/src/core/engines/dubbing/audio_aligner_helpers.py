"""Helper tổng hợp giọng thô (Edge-TTS song song + OmniVoice local) tách SRP khỏi DubbingAudioAligner."""
from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from src.core.engines.dubbing.tts_synthesizer import has_audible_waveform

logger = logging.getLogger("dubbing_audio_aligner")


def compute_rate_for_pace(text_to_speak: str, available_dur: float) -> str:
    est_sec = len(text_to_speak.split()) / 3.2
    if est_sec > available_dur * 1.45:
        return "+20%"
    if est_sec > available_dur * 1.25:
        return "+14%"
    if est_sec > available_dur * 1.10:
        return "+10%"
    if est_sec > available_dur:
        return "+6%"
    return "+0%"


async def load_omnivoice_profile(voice_profile_id: Optional[str], fallback_voice: str) -> Tuple[Any, Any]:
    if not voice_profile_id or str(voice_profile_id).strip() in ["", "none", "null"]:
        return None, None
    try:
        from src.modules.shared.voice.service import OmniVoiceService
        from src.modules.shared.voice import profile_synthesizer

        model = OmniVoiceService().get_model()
        prompt = await profile_synthesizer.resolve_voice_prompt(model, str(voice_profile_id))
        logger.info(f"Đã nạp sẵn profile giọng training vào RAM: {voice_profile_id}")
        return model, prompt
    except Exception as exc:
        logger.warning(f"Không thể nạp giọng training ({exc}), fallback Edge-TTS: {fallback_voice}")
        return None, None


async def synth_omnivoice_segment(
    aligner_cls: Any,
    trained_model: Any,
    trained_prompt: Any,
    txt_speak: str,
    raw_wav: str,
    voice: str,
    rate_str: str,
    pos: int,
) -> None:
    is_ok = False
    try:
        from src.modules.shared.voice import profile_synthesizer

        is_ok = await asyncio.wait_for(
            profile_synthesizer.synthesize_segment_local(
                model=trained_model, prompt=trained_prompt, text=txt_speak, output_path=raw_wav,
                speed=1.0, num_step=16, gender="MALE" if "NamMinh" in voice else "FEMALE",
            ), timeout=12.0,
        )
    except Exception as err:
        logger.warning(f"Lỗi giọng training câu {pos + 1} ({err}), fallback Edge-TTS")
    if not is_ok or not os.path.exists(raw_wav) or os.path.getsize(raw_wav) < 300:
        await aligner_cls.synthesize_single_segment_tts(text=txt_speak, output_path=raw_wav, voice=voice, rate=rate_str)


async def synth_edge_tts_batch(
    aligner_cls: Any,
    valid_items: List[Dict[str, Any]],
    temp_dir: Path,
    voice: str,
    adaptive_video_speed: bool,
    safe_min_vspd: float,
    progress_callback: Optional[Callable[[int, int, int], None]] = None,
) -> Dict[int, str]:
    """Tổng hợp Edge-TTS song song Semaphore(3) + Pha 1.5 cứu hộ tuần tự + fail-fast >20%."""
    total_cnt = len(valid_items)
    raw_files: Dict[int, str] = {}
    sem = asyncio.Semaphore(aligner_cls.EDGE_CONCURRENCY)
    done_tts = 0

    async def _synth_edge_job(pos: int, item: Dict[str, Any]) -> None:
        nonlocal done_tts
        base_dur = max(0.9, item["end"] - item["start"])
        next_start = valid_items[pos + 1]["start"] if pos + 1 < total_cnt else (item["end"] + 1.5)
        slot_dur = max(0.8, min(base_dur + 1.2, max(0.75, next_start - item["start"])))
        pace_budget = (slot_dur / safe_min_vspd) if adaptive_video_speed else slot_dur
        txt_speak = aligner_cls.optimize_text_for_pace(item["text"], pace_budget)
        rate_str = "+0%" if adaptive_video_speed else aligner_cls._compute_rate_for_pace(txt_speak, slot_dur)
        out_raw = str(temp_dir / f"raw_{item['seg_id']}_{pos}.wav")
        async with sem:
            await asyncio.sleep((pos % aligner_cls.EDGE_CONCURRENCY) * 0.025)
            await aligner_cls.synthesize_single_segment_tts(text=txt_speak, output_path=out_raw, voice=voice, rate=rate_str)
        raw_files[pos] = out_raw
        done_tts += 1
        if progress_callback and (done_tts % 4 == 0 or done_tts == total_cnt):
            progress_callback(done_tts, total_cnt, 80 + min(7, int((done_tts / total_cnt) * 7)))

    await asyncio.gather(*(_synth_edge_job(p, it) for p, it in enumerate(valid_items)))
    failed_pos = [p for p in range(total_cnt) if not has_audible_waveform(raw_files.get(p, ""))]
    if failed_pos:
        logger.warning(f"Edge-TTS đợt 1 sót {len(failed_pos)}/{total_cnt} câu, chạy cứu hộ tuần tự...")
        await asyncio.sleep(0.5)
        for p in failed_pos:
            it = valid_items[p]
            b_dur = max(0.9, it["end"] - it["start"])
            await aligner_cls.synthesize_single_segment_tts(
                text=aligner_cls.optimize_text_for_pace(it["text"], b_dur / safe_min_vspd if adaptive_video_speed else b_dur),
                output_path=raw_files[p], voice=voice, rate="+0%", timeout_sec=22.0,
            )
            await asyncio.sleep(0.25)

    still_failed = [p for p in range(total_cnt) if not has_audible_waveform(raw_files.get(p, ""))]
    ok_cnt = total_cnt - len(still_failed)
    logger.info(f"Edge-TTS hoàn tất: {ok_cnt}/{total_cnt} câu có tiếng ({len(still_failed)} lỗi).")
    if total_cnt >= 5 and (ok_cnt / total_cnt) < 0.80:
        raise RuntimeError(f"Edge-TTS thất bại {len(still_failed)}/{total_cnt} câu (>20%); hủy xuất bản để tránh mất tiếng.")
    return raw_files
