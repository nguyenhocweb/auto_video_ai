"""Helper tổng hợp giọng thô 100% Offline bằng OmniVoice (.pt) — không dùng Microsoft Edge-TTS."""
from __future__ import annotations

import asyncio
import logging
import re
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from src.core.engines.dubbing.offline_voice_presets import (
    resolve_builtin_preset_key,
    resolve_builtin_preset_pt_path,
)
from src.core.engines.dubbing.tts_synthesizer import (
    has_audible_waveform,
    try_synthesize_segment_offline_pt,
)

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


def compute_speed_for_pace(text_to_speak: str, available_dur: float, adaptive_video_speed: bool = False) -> float:
    """Tính tốc độ đọc tự nhiên (1.0x..1.18x) cho OmniVoice offline .pt."""
    if adaptive_video_speed:
        return 1.0
    est_sec = len(text_to_speak.split()) / 3.2
    if est_sec > available_dur * 1.35:
        return 1.18
    if est_sec > available_dur * 1.15:
        return 1.10
    if est_sec > available_dur:
        return 1.05
    return 1.0


async def load_omnivoice_profile(
    voice_profile_id: Optional[str], fallback_voice: str = "vi-VN-HoaiMyNeural"
) -> Tuple[Any, Any]:
    """
    Nạp OmniVoice cục bộ + file `.pt` tương ứng:
    - Nếu người dùng chọn Profile đã train (`voice_profile_id`): nạp file `.pt` của profile đó.
    - Nếu dùng giọng mẫu hệ thống (`Hoài My` / `Nam Minh`): tự nạp `hoaimy_offline.pt` / `namminh_offline.pt`.
    - Tuyệt đối KHÔNG gọi Microsoft Edge-TTS.
    """
    from src.modules.shared.voice import profile_synthesizer
    from src.modules.shared.voice.service import OmniVoiceService

    model = OmniVoiceService().get_model()
    clean_pid = str(voice_profile_id or "").strip()
    target_id = clean_pid if clean_pid and clean_pid.lower() not in ("none", "null") else str(fallback_voice or "vi-VN-HoaiMyNeural").strip()

    prompt = await profile_synthesizer.resolve_voice_prompt(model, target_id)
    if prompt is None and clean_pid:
        # Nếu profile ID không còn trên đĩa, fallback sang preset .pt cục bộ (Hoài My / Nam Minh)
        preset_pt = resolve_builtin_preset_pt_path(fallback_voice)
        if preset_pt is not None:
            prompt = await profile_synthesizer.resolve_voice_prompt(model, str(preset_pt))
            logger.warning(f"Không tìm thấy profile '{clean_pid}', chuyển sang giọng offline preset: {preset_pt.name}")

    preset_key = resolve_builtin_preset_key(target_id)
    label = f"preset:{preset_key}" if preset_key else target_id
    logger.info(f"Đã nạp OmniVoice Offline (.pt): target={label}, prompt_loaded={prompt is not None}")
    return model, prompt


async def synth_offline_batch(
    aligner_cls: Any,
    trained_model: Any,
    trained_prompt: Any,
    valid_items: List[Dict[str, Any]],
    temp_dir: Path,
    voice: str,
    adaptive_video_speed: bool,
    safe_min_vspd: float,
    progress_callback: Optional[Callable[[int, int, int], None]] = None,
    per_attempt_timeout_sec: float = 30.0,
) -> Dict[int, str]:
    """
    Tổng hợp toàn bộ các khối thoại tuần tự trên OmniVoice Offline (.pt):
    - 100% cục bộ (GPU/CPU), không phụ thuộc mạng, không bị Microsoft rate-limit.
    - Tự động thử lại 1 lượt cho câu lỗi (nếu có) + fail-fast khi lỗi >20%.
    """
    if trained_model is None:
        raise RuntimeError("Không thể khởi tạo OmniVoice Offline (.pt); hủy xuất bản để tránh mất tiếng.")

    total_cnt = len(valid_items)
    raw_files: Dict[int, str] = {}

    for pos, item in enumerate(valid_items):
        base_dur = max(0.9, item["end"] - item["start"])
        next_start = valid_items[pos + 1]["start"] if pos + 1 < total_cnt else (item["end"] + 1.5)
        slot_dur = max(0.8, min(base_dur + 1.2, max(0.75, next_start - item["start"])))
        pace_budget = (slot_dur / safe_min_vspd) if adaptive_video_speed else slot_dur
        txt_speak = aligner_cls.clean_text_for_tts(aligner_cls.optimize_text_for_pace(item["text"], pace_budget))
        simplified = re.sub(r"[^\w\s\u00C0-\u1EF9]", " ", txt_speak).strip() + "."
        spd = compute_speed_for_pace(txt_speak, slot_dur, adaptive_video_speed=adaptive_video_speed)
        out_raw = str(temp_dir / f"raw_{item['seg_id']}_{pos}.wav")

        if txt_speak and re.search(r"[\w\u00C0-\u1EF9]", txt_speak):
            await try_synthesize_segment_offline_pt(
                model=trained_model,
                prompt=trained_prompt,
                cleaned_text=txt_speak,
                simplified=simplified,
                output_path=out_raw,
                voice=voice,
                speed=spd,
                num_step=16,
                per_attempt_timeout_sec=per_attempt_timeout_sec,
            )
        raw_files[pos] = out_raw
        if progress_callback and ((pos + 1) % 2 == 0 or pos + 1 == total_cnt):
            progress_callback(pos + 1, total_cnt, 80 + min(7, int(((pos + 1) / total_cnt) * 7)))

    failed_pos = [p for p in range(total_cnt) if not has_audible_waveform(raw_files.get(p, ""))]
    if failed_pos:
        logger.warning(f"OmniVoice offline sót {len(failed_pos)}/{total_cnt} câu, chạy thử lại 1 lượt...")
        for p in failed_pos:
            it = valid_items[p]
            b_dur = max(0.9, it["end"] - it["start"])
            txt_retry = aligner_cls.clean_text_for_tts(
                aligner_cls.optimize_text_for_pace(it["text"], b_dur / safe_min_vspd if adaptive_video_speed else b_dur)
            )
            simp_retry = re.sub(r"[^\w\s\u00C0-\u1EF9]", " ", txt_retry).strip() + "."
            await try_synthesize_segment_offline_pt(
                model=trained_model,
                prompt=trained_prompt,
                cleaned_text=txt_retry,
                simplified=simp_retry,
                output_path=raw_files[p],
                voice=voice,
                speed=1.0,
                num_step=16,
                per_attempt_timeout_sec=per_attempt_timeout_sec,
            )

    still_failed = [p for p in range(total_cnt) if not has_audible_waveform(raw_files.get(p, ""))]
    ok_cnt = total_cnt - len(still_failed)
    logger.info(f"OmniVoice Offline (.pt) hoàn tất: {ok_cnt}/{total_cnt} câu có tiếng ({len(still_failed)} lỗi).")
    if total_cnt >= 5 and (ok_cnt / total_cnt) < 0.80:
        raise RuntimeError(
            f"OmniVoice Offline (.pt) thất bại {len(still_failed)}/{total_cnt} câu (>20%); hủy xuất bản để tránh mất tiếng."
        )
    return raw_files
