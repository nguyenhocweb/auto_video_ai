import asyncio
import logging
import os
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("bgm_playlist_helper")


def concat_audio_tracks(track_paths: List[str], output_wav: str) -> str:
    """
    Chuẩn hóa và nối 1..N file nhạc nền thành 1 file WAV stereo 44.1kHz duy nhất.
    Chuyển sang PCM WAV trước giúp FFmpeg `-stream_loop -1` hoạt động mượt mà
    không bị lỗi timestamp VBR MP3.
    """
    valid_paths = [p for p in track_paths if p and os.path.exists(p)]
    if not valid_paths:
        raise ValueError("Không có file âm thanh BGM hợp lệ để ghép playlist.")

    Path(output_wav).parent.mkdir(parents=True, exist_ok=True)
    cmd: List[str] = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for p in valid_paths:
        cmd.extend(["-i", p])

    if len(valid_paths) == 1:
        cmd.extend([
            "-vn", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", output_wav,
        ])
    else:
        norm_filters = "".join(
            f"[{i}:a]aformat=channel_layouts=stereo:sample_rates=44100[a{i}];"
            for i in range(len(valid_paths))
        )
        concat_inputs = "".join(f"[a{i}]" for i in range(len(valid_paths)))
        fc = f"{norm_filters}{concat_inputs}concat=n={len(valid_paths)}:v=0:a=1[outa]"
        cmd.extend([
            "-filter_complex", fc,
            "-map", "[outa]",
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", output_wav,
        ])

    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="ignore")
        raise RuntimeError(f"Không thể nối danh sách nhạc nền BGM: {err[-300:]}")
    return output_wav


def build_custom_bgm_filter(
    bgm_idx: int,
    video_duration: float,
    bgm_vol: float = 0.18,
    bgm_loop: bool = True,
    out_label: str = "custom_bgm",
) -> str:
    """
    Tạo chuỗi filter cho track BGM tùy chọn:
    - bgm_loop=True: Kết hợp `-stream_loop -1`, cắt chuẩn theo thời lượng video + fade-out mượt.
    - bgm_loop=False: Chỉ phát hết danh sách 1 lần rồi lót im lặng (apad) tới hết video.
    """
    safe_dur = max(0.2, float(video_duration or 30.0))
    safe_vol = max(0.0, min(float(bgm_vol), 0.75))
    fade = f",afade=t=out:st={max(0.0, safe_dur - 1.2):.3f}:d=1.2" if safe_dur > 2.0 else ""

    if bgm_loop:
        return (
            f"[{bgm_idx}:a]aformat=channel_layouts=stereo:sample_rates=44100,"
            f"atrim=0:{safe_dur:.3f},asetpts=PTS-STARTPTS,volume={safe_vol:.3f}{fade}[{out_label}]"
        )

    return (
        f"[{bgm_idx}:a]aformat=channel_layouts=stereo:sample_rates=44100,"
        f"apad=whole_dur={safe_dur:.3f},atrim=0:{safe_dur:.3f},asetpts=PTS-STARTPTS,"
        f"volume={safe_vol:.3f}{fade}[{out_label}]"
    )


def build_custom_bgm_mix_filter(
    mode: str,
    has_orig_audio: bool,
    voice_vol: float,
    bgm_vol: float,
    video_duration: float,
    bgm_loop: bool = True,
    dynamic: bool = True,
    keep_orig_audio: bool = True,
    orig_audio_volume: float = 0.90,
    orig_audio_duck_volume: float = 0.18,
    warp_map: Optional[Any] = None,
) -> str:
    """Xây dựng filter_complex hòa âm khi có Custom BGM từ Kho Nhạc Nền (vẫn giữ âm gốc auto-ducking nếu bật)."""
    from src.core.engines.dubbing.video_mixer_filters import build_orig_audio_ducked_chain

    eff_orig_vol = max(0.0, min(1.0, float(orig_audio_volume)))
    use_orig = bool(has_orig_audio and keep_orig_audio and eff_orig_vol > 0.005)

    if mode == "vietsub":
        # Inputs: [0] video_path, [1] bgm_path
        bgm_chain = build_custom_bgm_filter(1, video_duration, bgm_vol, bgm_loop, out_label="bgm")
        if not use_orig:
            return f"{bgm_chain};[bgm]alimiter=limit=0.96:attack=5:release=50[aout]"

        if dynamic:
            return (
                f"{bgm_chain};"
                f"[0:a]aformat=channel_layouts=stereo:sample_rates=44100,volume={eff_orig_vol:.3f},asplit=2[orig_sc][orig_main];"
                f"[bgm][orig_sc]sidechaincompress=threshold=0.025:ratio=6:attack=8:release=250:knee=2.0:makeup=1[ducked];"
                f"[ducked][orig_main]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
                f"alimiter=limit=0.96:attack=5:release=50[aout]"
            )
        return (
            f"{bgm_chain};"
            f"[0:a]aformat=channel_layouts=stereo:sample_rates=44100,volume={eff_orig_vol:.3f}[a0];"
            f"[bgm][a0]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
            f"alimiter=limit=0.96:attack=5:release=50[aout]"
        )

    # Modes 'dubbing' & 'both': Inputs [0] video, [1] dubbed_voice, [2] bgm_path
    bgm_chain = build_custom_bgm_filter(2, video_duration, bgm_vol, bgm_loop, out_label="bgm")
    orig_fc, orig_uses_sc = ("", False)
    if use_orig:
        orig_fc, orig_uses_sc = build_orig_audio_ducked_chain(
            orig_audio_volume=eff_orig_vol,
            orig_audio_duck_volume=orig_audio_duck_volume,
            dynamic=dynamic,
            warp_map=warp_map,
            sc_label="vox_sc_orig",
            out_label="orig_out",
        )

    if dynamic:
        vox_head = f"[1:a]aformat=channel_layouts=stereo:sample_rates=44100,highpass=f=80,lowpass=f=12000,volume={voice_vol}"
        if use_orig and orig_uses_sc:
            vox_fc = f"{vox_head},asplit=3[vox_sc_bgm][vox_sc_orig][vox_main]"
        else:
            vox_fc = f"{vox_head},asplit=2[vox_sc_bgm][vox_main]"
        bgm_duck = "[bgm][vox_sc_bgm]sidechaincompress=threshold=0.020:ratio=12:attack=10:release=260:knee=2.0:makeup=1[ducked]"
        if use_orig:
            return (
                f"{bgm_chain};{vox_fc};{orig_fc};{bgm_duck};"
                f"[ducked][orig_out][vox_main]amix=inputs=3:duration=first:dropout_transition=0:normalize=0,"
                f"alimiter=limit=0.96:attack=5:release=50[aout]"
            )
        return (
            f"{bgm_chain};{vox_fc};{bgm_duck};"
            f"[ducked][vox_main]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
            f"alimiter=limit=0.96:attack=5:release=50[aout]"
        )

    vox_fc = f"[1:a]aformat=channel_layouts=stereo:sample_rates=44100,highpass=f=80,volume={voice_vol}[vox]"
    if use_orig:
        return (
            f"{bgm_chain};{vox_fc};{orig_fc};"
            f"[bgm][orig_out][vox]amix=inputs=3:duration=first:dropout_transition=0:normalize=0,"
            f"alimiter=limit=0.96:attack=5:release=50[aout]"
        )
    return (
        f"{bgm_chain};{vox_fc};"
        f"[bgm][vox]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
        f"alimiter=limit=0.96:attack=5:release=50[aout]"
    )


async def prepare_bgm_playlist(
    bgm_ids: List[str],
    temp_dir: Path,
    bgm_service: Optional[Any] = None,
) -> Tuple[Optional[str], List[str], List[str]]:
    """
    Tải (hoặc lấy từ cache) các bản nhạc BGM được user chọn theo đúng thứ tự
    và nối thành 1 file WAV sẵn sàng để FFmpeg mix/loop.
    """
    clean_ids = [str(bid).strip() for bid in (bgm_ids or []) if str(bid).strip()]
    if not clean_ids:
        return None, [], []

    if bgm_service is None:
        from src.modules.creator.bgm.service import BgmService
        bgm_service = BgmService()

    fetched_tracks: List[Dict[str, Any]] = await bgm_service.repo.get_tracks_by_ids(clean_ids)
    by_id: Dict[str, Dict[str, Any]] = {str(t.get("id")): t for t in fetched_tracks if t.get("id")}
    ordered_tracks: List[Dict[str, Any]] = [by_id[bid] for bid in clean_ids if bid in by_id]

    if not ordered_tracks:
        logger.warning(f"Không tìm thấy track BGM nào khớp bgm_ids={clean_ids}")
        return None, [], []

    resolved_paths: List[str] = []
    resolved_titles: List[str] = []
    resolved_ids: List[str] = []

    for track in ordered_tracks:
        local_path = await bgm_service.resolve_track_to_local_file(track, use_cache=True)
        if local_path and os.path.exists(local_path):
            resolved_paths.append(local_path)
            resolved_titles.append(str(track.get("title") or "Nhạc nền BGM"))
            resolved_ids.append(str(track.get("id")))
        else:
            logger.warning(f"Bỏ qua BGM '{track.get('title')}' do không tải được file local.")

    if not resolved_paths:
        return None, [], []

    playlist_wav = str(temp_dir / "custom_bgm_playlist.wav")
    await asyncio.to_thread(concat_audio_tracks, resolved_paths, playlist_wav)
    logger.info(f"Đã ghép playlist {len(resolved_paths)} bài BGM: {resolved_titles} -> {playlist_wav}")
    return playlist_wav, resolved_titles, resolved_ids
