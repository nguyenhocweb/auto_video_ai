import asyncio
import logging
import os
import shutil
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from src.core.config import settings
from src.core.engines.dubbing.audio_aligner import DubbingAudioAligner
from src.core.engines.dubbing.bgm_playlist_helper import prepare_bgm_playlist
from src.core.engines.dubbing.subtitle_remover import SubtitleRemover
from src.core.engines.dubbing.translator import DubbingTranslator
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer
from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager
from src.modules.creator.dubbing.dubbing_media_fetcher import fetch_source_video_with_audio
from src.modules.creator.dubbing.schemas import DubbingRenderRequest
from src.modules.shared.cloudinary.service import FastCloudinaryService

logger = logging.getLogger("dubbing_render_helper")


def ensure_local_media_file(url_or_path: str, temp_dir: Path) -> str:
    """Đảm bảo media nằm trên ổ đĩa local; hỗ trợ cache /download/ hoặc tải HTTP về temp_dir."""
    if os.path.exists(url_or_path):
        return url_or_path
    if url_or_path.startswith("/api/v1/creator/dubbing/download/"):
        candidate = settings.DUBBING_OUTPUT_DIR / Path(url_or_path).name
        if candidate.exists():
            return str(candidate)

    temp_name = f"download_{uuid.uuid4().hex[:8]}.mp4"
    local_path = str(temp_dir / temp_name)
    req = urllib.request.Request(
        url_or_path,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
    )
    with urllib.request.urlopen(req, timeout=60) as resp, open(local_path, "wb") as out:
        shutil.copyfileobj(resp, out)
    return local_path


async def resolve_source_for_transcribe(
    raw_url: str, temp_dir: Path
) -> Tuple[str, Optional[str], Optional[str], Optional[str]]:
    """Tải video nguồn phục vụ bước bóc tách (hỗ trợ cả link Douyin & MP4 trực tiếp)."""
    clean = raw_url.strip()
    if os.path.exists(clean) or clean.startswith("/api/v1/creator/dubbing/download/"):
        local_vid = await asyncio.to_thread(ensure_local_media_file, clean, temp_dir)
        return local_vid, None, None, None

    src_id = uuid.uuid4().hex[:8]
    local_vid, vid_title, vid_cover = await fetch_source_video_with_audio(
        job_id=f"src_{src_id}", raw_url=clean, default_title="Video Douyin", temp_dir=temp_dir
    )
    cached_name = f"src_{src_id}.mp4"
    shutil.copy2(local_vid, str(settings.DUBBING_OUTPUT_DIR / cached_name))
    return local_vid, vid_title, vid_cover, f"/api/v1/creator/dubbing/download/{cached_name}"


async def execute_render_pipeline(
    job_id: str, payload: DubbingRenderRequest
) -> Tuple[str, Optional[str], Optional[str], List[str], str, str, Optional[Dict[str, Any]]]:
    """Pipeline render đồng bộ: TTS + TimelineWarpMap (nếu bật) -> SRT/ASS/Blur -> 1-Pass NVENC -> Cloudinary."""
    temp_dir = settings.TEMP_DIR / f"render_{job_id}"
    temp_dir.mkdir(parents=True, exist_ok=True)
    try:
        local_video = await asyncio.to_thread(ensure_local_media_file, payload.video_url, temp_dir)
        segments_data = [s.model_dump() for s in payload.segments]
        orig_vid_dur = await asyncio.to_thread(DubbingVideoMixer.get_media_duration, local_video)
        ymin_r, ymax_r, opt_margin_v = await asyncio.to_thread(
            SubtitleRemover.detect_subtitle_region, local_video, segments_data
        )

        # Bước 1: Sinh TTS trước để đo độ dài thật và lập TimelineWarpMap nếu bật giảm tốc video
        dubbed_audio_path = None
        warp_map = None
        if payload.mode in ["dubbing", "both"]:
            total_dur = max(orig_vid_dur, segments_data[-1]["end"] if segments_data else 30.0)
            dubbed_audio_path = str(temp_dir / f"dubbed_{job_id}.wav")
            dubbed_audio_path, warp_map = await DubbingAudioAligner.build_dubbing_track_with_warp(
                segments=segments_data,
                total_duration_sec=total_dur,
                output_track_path=dubbed_audio_path,
                voice=payload.voice_preset,
                voice_profile_id=payload.voice_profile_id if payload.voice_source == "profile" else None,
                adaptive_video_speed=bool(getattr(payload, "adaptive_video_speed", False)),
                min_video_speed=float(getattr(payload, "min_video_speed", 0.65) or 0.65),
            )

        # Bước 2: Remap 1 nguồn sự thật cho SRT/ASS và dải mờ Soft Blur
        final_segments = warp_map.remap_segments(segments_data) if (warp_map and not warp_map.is_identity) else segments_data
        remove_subtitles_box = (
            {"segments": final_segments, "ymin_ratio": ymin_r, "ymax_ratio": ymax_r}
            if payload.remove_subtitles
            else None
        )

        srt_path = str(settings.DUBBING_OUTPUT_DIR / f"sub_{job_id}.srt")
        ass_path = str(settings.DUBBING_OUTPUT_DIR / f"sub_{job_id}.ass")
        DubbingTranslator.export_srt(final_segments, srt_path, use_translated=True)
        sub_font_size = int(getattr(payload, "font_size", 31) or 31)
        DubbingTranslator.export_ass(
            final_segments, ass_path, font_size=sub_font_size, use_translated=True, margin_v=opt_margin_v
        )

        custom_bgm_path, bgm_names, _ = await prepare_bgm_playlist(list(payload.bgm_ids or []), temp_dir)
        rendered_video_path = str(settings.DUBBING_OUTPUT_DIR / f"rendered_{job_id}.mp4")
        await asyncio.to_thread(
            DubbingVideoMixer.mix_video,
            video_path=local_video,
            output_path=rendered_video_path,
            mode=payload.mode,
            subtitle_path=ass_path,
            dubbed_audio_path=dubbed_audio_path,
            bgm_volume=payload.bgm_volume,
            voice_volume=payload.voice_volume,
            bgm_path=custom_bgm_path,
            bgm_loop=payload.bgm_loop,
            remove_subtitles_box=remove_subtitles_box,
            warp_map=warp_map,
            keep_orig_audio=bool(getattr(payload, "keep_orig_audio", True)),
            orig_audio_volume=float(getattr(payload, "orig_audio_volume", 0.90)),
            orig_audio_duck_volume=float(getattr(payload, "orig_audio_duck_volume", 0.18)),
        )

        video_url = f"/api/v1/creator/dubbing/download/rendered_{job_id}.mp4"
        c_url: Optional[str] = None
        c_pub_id: Optional[str] = None
        try:
            c_res = await FastCloudinaryService.upload_large_file(
                rendered_video_path, filename=f"dubbed_{job_id}.mp4", folder="video_ai/dubbed_videos", resource_type="video"
            )
            if c_res and c_res.get("secure_url"):
                c_url = str(c_res["secure_url"])
                c_pub_id = str(c_res.get("public_id") or "") or None
                video_url = c_url
        except Exception as c_exc:
            logger.warning(f"Upload Cloudinary video thất bại: {c_exc}")

        return (
            video_url,
            c_url,
            c_pub_id,
            bgm_names,
            f"/api/v1/creator/dubbing/download/sub_{job_id}.srt",
            f"/api/v1/creator/dubbing/download/sub_{job_id}.ass",
            warp_map.to_summary() if warp_map else None,
        )
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


async def run_step5_dubbing_tts(
    job_id: str,
    voiceover_segments: List[dict],
    payload_data: dict,
    temp_dir: Path,
    notify_step_fn,
    video_duration_sec: Optional[float] = None,
) -> Tuple[str, Optional[Any]]:
    """Thực thi bước 5 (tạo giọng đọc khớp timeline 80%->89% + tùy chọn tự giãn video cục bộ)."""
    seg_end = float(voiceover_segments[-1]["end"]) if voiceover_segments else 30.0
    total_dur = max(float(video_duration_sec or 0.0), seg_end)
    dubbed_audio_path = str(temp_dir / f"dubbed_{job_id}.wav")
    last_tts_pct = 79
    adaptive_spd = bool(payload_data.get("adaptive_video_speed", False))
    min_vspd = float(payload_data.get("min_video_speed", 0.65) or 0.65)

    def on_tts_progress(done_cnt: int, tot_cnt: int, pct: int) -> None:
        nonlocal last_tts_pct
        if pct > last_tts_pct or done_cnt == tot_cnt:
            last_tts_pct = pct
            notify_step_fn(f"Đang tạo giọng đọc câu {done_cnt}/{tot_cnt} ({pct}%)...", pct)

    use_gpu_voice = payload_data.get("voice_source") == "profile" and payload_data.get("voice_profile_id")
    if use_gpu_voice:
        async with VRAMLeaseManager.lease(f"tts_voice:{job_id}", release_before=True, release_after=True):
            return await DubbingAudioAligner.build_dubbing_track_with_warp(
                segments=voiceover_segments,
                total_duration_sec=total_dur,
                output_track_path=dubbed_audio_path,
                voice=payload_data.get("voice_preset", "vi-VN-NamMinhNeural"),
                voice_profile_id=payload_data.get("voice_profile_id"),
                progress_callback=on_tts_progress,
                adaptive_video_speed=adaptive_spd,
                min_video_speed=min_vspd,
            )
    return await DubbingAudioAligner.build_dubbing_track_with_warp(
        segments=voiceover_segments,
        total_duration_sec=total_dur,
        output_track_path=dubbed_audio_path,
        voice=payload_data.get("voice_preset", "vi-VN-NamMinhNeural"),
        voice_profile_id=None,
        progress_callback=on_tts_progress,
        adaptive_video_speed=adaptive_spd,
        min_video_speed=min_vspd,
    )
