import os
import subprocess
import logging
from pathlib import Path
from typing import Any, Dict, Optional, List, Tuple
from src.core.config import settings
from src.core.engines.dubbing.video_mixer_filters import (
    build_audio_filter,
    compose_video_filter_with_blur,
    materialize_filter_complex_script,
)

logger = logging.getLogger("dubbing_video_mixer")


class DubbingVideoMixer:
    """Engine kết hợp FFmpeg dập phụ đề (Hardsub), NVENC GPU và hòa âm điện ảnh (Sidechain Ducking)."""

    _nvenc_supported: Optional[bool] = None
    _resolved_ffmpeg_bin: Optional[str] = None
    _NVENC_FFMPEG = Path(r"D:\video_ai_models\ffmpeg_bin\ffmpeg.exe")

    @classmethod
    def _ffmpeg_exe(cls) -> str:
        if cls._resolved_ffmpeg_bin is None:
            cand = str(cls._NVENC_FFMPEG)
            if cls._NVENC_FFMPEG.exists():
                try:
                    res = subprocess.run([cand, "-version"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=4)
                    if res.returncode == 0:
                        cls._resolved_ffmpeg_bin = cand
                except OSError:
                    pass
            if cls._resolved_ffmpeg_bin is None:
                cls._resolved_ffmpeg_bin = "ffmpeg"
        return cls._resolved_ffmpeg_bin

    @classmethod
    def _has_nvenc(cls) -> bool:
        """Kiểm tra thực sự phần cứng + driver có encode được h264_nvenc (tránh thử thừa mỗi job)."""
        if not getattr(settings, "ENABLE_NVENC", True):
            return False
        if cls._nvenc_supported is None:
            try:
                probe = subprocess.run(
                    [
                        cls._ffmpeg_exe(), "-y", "-hide_banner", "-loglevel", "error",
                        "-f", "lavfi", "-i", "color=c=black:s=256x256:d=0.04",
                        "-vframes", "1", "-c:v", "h264_nvenc", "-f", "null", "-",
                    ],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=5,
                )
                cls._nvenc_supported = probe.returncode == 0
                if not cls._nvenc_supported:
                    reason = probe.stderr.decode(errors="ignore").strip().splitlines()[-1:] or ["unknown"]
                    logger.info(f"Tắt NVENC tạm thời (dùng libx264 ngay): {reason[0]}")
            except Exception:
                cls._nvenc_supported = False
        return bool(cls._nvenc_supported)

    @classmethod
    def _video_codec_args(cls, crf: int = 22, force_cpu: bool = False) -> List[str]:
        """Trả về tham số encoder GPU NVENC hoặc libx264 an toàn."""
        if not force_cpu and cls._has_nvenc():
            return ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", str(crf), "-pix_fmt", "yuv420p"]
        return ["-c:v", "libx264", "-preset", "veryfast", "-crf", str(crf), "-pix_fmt", "yuv420p"]

    @classmethod
    def _compose_video_filter_with_blur(
        cls, vf_sub: Optional[str], remove_subtitles_box: Optional[Dict[str, Any]], warp_map: Optional[Any] = None
    ) -> Tuple[str, str]:
        return compose_video_filter_with_blur(vf_sub, remove_subtitles_box, warp_map=warp_map)

    @classmethod
    def _escape_filter_path(cls, file_path: str) -> str:
        """Chuẩn hóa đường dẫn file để tương thích an toàn với bộ lọc FFmpeg trên Windows."""
        resolved = str(Path(file_path).resolve()).replace("\\", "/")
        return resolved.replace(":", "\\:").replace("'", "\\'")

    @classmethod
    def _has_audio_stream(cls, file_path: str) -> bool:
        """Kiểm tra file video có track âm thanh hợp lệ hay không bằng ffprobe."""
        try:
            cmd = [
                "ffprobe", "-v", "error", "-select_streams", "a:0",
                "-show_entries", "stream=codec_type", "-of", "default=nw=1:nk=1", file_path,
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=8)
            return "audio" in res.stdout.decode().lower()
        except Exception:
            return True

    @classmethod
    def _build_audio_filter(
        cls,
        has_orig_audio: bool,
        voice_vol: float,
        bgm_vol: float = 0.18,
        dynamic: bool = True,
        warp_map: Optional[Any] = None,
        keep_orig_audio: bool = True,
        orig_audio_volume: float = 0.90,
        orig_audio_duck_volume: Optional[float] = None,
    ) -> str:
        return build_audio_filter(
            has_orig_audio, voice_vol, bgm_vol=bgm_vol, dynamic=dynamic, warp_map=warp_map,
            keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume,
        )

    @classmethod
    def mix_video(
        cls,
        video_path: str,
        output_path: str,
        mode: str = "both",
        subtitle_path: Optional[str] = None,
        dubbed_audio_path: Optional[str] = None,
        bgm_volume: float = 0.18,
        voice_volume: float = 1.35,
        bgm_path: Optional[str] = None,
        bgm_loop: bool = True,
        remove_subtitles_box: Optional[Dict[str, Any]] = None,
        warp_map: Optional[Any] = None,
        keep_orig_audio: bool = True,
        orig_audio_volume: float = 0.90,
        orig_audio_duck_volume: float = 0.18,
    ) -> str:
        """Render video theo 3 chế độ ('vietsub', 'dubbing', 'both') kèm 1-Pass warp tốc độ + che phụ đề + BGM."""
        from src.core.engines.dubbing.bgm_playlist_helper import build_custom_bgm_mix_filter

        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        has_orig_audio = cls._has_audio_stream(video_path)
        has_custom_bgm = bool(bgm_path and os.path.exists(bgm_path))
        has_warp = bool(warp_map and not getattr(warp_map, "is_identity", True))
        bgm_inputs = (["-stream_loop", "-1", "-i", bgm_path] if bgm_loop else ["-i", bgm_path]) if has_custom_bgm else []
        vid_dur = float(warp_map.warped_total_dur) if has_warp else (cls.get_media_duration(video_path) if has_custom_bgm else 0.0)

        ff = cls._ffmpeg_exe()
        if mode == "vietsub":
            if not subtitle_path or not os.path.exists(subtitle_path):
                raise ValueError("Thiếu file phụ đề (.ass hoặc .srt) cho chế độ vietsub.")
            esc_sub = cls._escape_filter_path(subtitle_path)
            filter_str = f"ass='{esc_sub}'" if subtitle_path.endswith(".ass") else f"subtitles='{esc_sub}'"
            vid_fc, vid_map = cls._compose_video_filter_with_blur(filter_str, remove_subtitles_box)
            if not has_custom_bgm:
                base = (
                    [ff, "-y", "-i", video_path, "-filter_complex", vid_fc, "-map", vid_map] + (["-map", "0:a?"] if has_orig_audio else [])
                    if remove_subtitles_box else [ff, "-y", "-i", video_path, "-vf", filter_str]
                )
                cmd_primary = base + cls._video_codec_args(22) + ["-c:a", "copy", output_path]
                cmd_fb = base + cls._video_codec_args(22, force_cpu=True) + ["-c:a", "copy", output_path]
                cls._execute_ffmpeg(cmd_primary, "Chỉ Vietsub", fallback_cmd=cmd_fb if cls._has_nvenc() else None)
                return output_path

            base_in = [ff, "-y", "-i", video_path] + bgm_inputs
            fc_dyn = f"{vid_fc};" + build_custom_bgm_mix_filter("vietsub", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=True, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume)
            fc_fb = f"{vid_fc};" + build_custom_bgm_mix_filter("vietsub", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=False, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume)
            cmd_primary = base_in + ["-filter_complex", fc_dyn, "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22) + ["-c:a", "aac", "-b:a", "192k", output_path]
            cmd_fb = base_in + ["-filter_complex", fc_fb, "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22, force_cpu=True) + ["-c:a", "aac", "-b:a", "192k", output_path]
            cls._execute_ffmpeg(cmd_primary, "Chỉ Vietsub + BGM", fallback_cmd=cmd_fb)
            return output_path

        elif mode == "dubbing":
            if not dubbed_audio_path or not os.path.exists(dubbed_audio_path):
                raise ValueError("Thiếu file âm thanh thuyết minh cho chế độ dubbing.")

            base_in = [ff, "-y", "-i", video_path, "-i", dubbed_audio_path] + bgm_inputs
            aud_dyn = build_custom_bgm_mix_filter("dubbing", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=True, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume, warp_map=warp_map) if has_custom_bgm else cls._build_audio_filter(has_orig_audio, voice_volume, bgm_volume, dynamic=True, warp_map=warp_map, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume)
            aud_fb = build_custom_bgm_mix_filter("dubbing", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=False, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume, warp_map=warp_map) if has_custom_bgm else cls._build_audio_filter(has_orig_audio, voice_volume, bgm_volume, dynamic=False, warp_map=warp_map, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume)
            if has_warp or remove_subtitles_box:
                vid_fc, vid_map = cls._compose_video_filter_with_blur(None, remove_subtitles_box, warp_map=warp_map)
                cmd_dyn = base_in + ["-filter_complex", f"{vid_fc};{aud_dyn}", "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22) + ["-c:a", "aac", "-b:a", "192k", output_path]
                cmd_fb = base_in + ["-filter_complex", f"{vid_fc};{aud_fb}", "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22, force_cpu=True) + ["-c:a", "aac", "-b:a", "192k", output_path]
            else:
                cmd_dyn = base_in + ["-filter_complex", aud_dyn, "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", output_path]
                cmd_fb = base_in + ["-filter_complex", aud_fb, "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", output_path]
            cls._execute_ffmpeg(cmd_dyn, "Thuyết Minh (Sidechain Ducking)", fallback_cmd=cmd_fb)
            return output_path

        elif mode == "both":
            if not subtitle_path or not os.path.exists(subtitle_path):
                raise ValueError("Thiếu file phụ đề cho chế độ both.")
            if not dubbed_audio_path or not os.path.exists(dubbed_audio_path):
                raise ValueError("Thiếu file âm thanh thuyết minh cho chế độ both.")

            esc_sub = cls._escape_filter_path(subtitle_path)
            vf_sub = f"ass='{esc_sub}'" if subtitle_path.endswith(".ass") else f"subtitles='{esc_sub}'"
            vid_fc, vid_map = cls._compose_video_filter_with_blur(vf_sub, remove_subtitles_box, warp_map=warp_map)
            base_in = [ff, "-y", "-i", video_path, "-i", dubbed_audio_path] + bgm_inputs
            fc_dyn = f"{vid_fc};" + (build_custom_bgm_mix_filter("both", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=True, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume, warp_map=warp_map) if has_custom_bgm else cls._build_audio_filter(has_orig_audio, voice_volume, bgm_volume, dynamic=True, warp_map=warp_map, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume))
            fc_fb = f"{vid_fc};" + (build_custom_bgm_mix_filter("both", has_orig_audio, voice_volume, bgm_volume, vid_dur, bgm_loop, dynamic=False, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume, warp_map=warp_map) if has_custom_bgm else cls._build_audio_filter(has_orig_audio, voice_volume, bgm_volume, dynamic=False, warp_map=warp_map, keep_orig_audio=keep_orig_audio, orig_audio_volume=orig_audio_volume, orig_audio_duck_volume=orig_audio_duck_volume))
            cmd_dyn = base_in + ["-filter_complex", fc_dyn, "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22) + ["-c:a", "aac", "-b:a", "192k", output_path]
            cmd_fb = base_in + ["-filter_complex", fc_fb, "-map", vid_map, "-map", "[aout]"] + cls._video_codec_args(22, force_cpu=True) + ["-c:a", "aac", "-b:a", "192k", output_path]
            cls._execute_ffmpeg(cmd_dyn, "Vietsub & Thuyết Minh (Sidechain Ducking)", fallback_cmd=cmd_fb)
            return output_path

        else:
            raise ValueError(f"Chế độ '{mode}' không hợp lệ. Chọn 'vietsub', 'dubbing', hoặc 'both'.")

    @classmethod
    def get_media_duration(cls, file_path: str) -> float:
        """Lấy thời lượng video/audio qua ffprobe."""
        try:
            cmd = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file_path]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=8)
            return float(res.stdout.decode().strip())
        except Exception:
            return 30.0

    @classmethod
    def transform_reup_video(
        cls,
        video_path: str,
        output_path: str,
        bgm_path: Optional[str] = None,
        bgm_volume: float = 0.95,
        orig_audio_volume: float = 0.15,
        zoom_factor: float = 1.04,
    ) -> str:
        """Mô hình 2: Biến đổi nhẹ pHash/Histogram, xóa metadata và hòa âm BGM sạch."""
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        ff = cls._ffmpeg_exe()
        dur = cls.get_media_duration(video_path)
        has_orig_audio = cls._has_audio_stream(video_path)

        vf_reup = (
            f"scale=iw*{zoom_factor:.2f}:ih*{zoom_factor:.2f},"
            f"crop=iw/{zoom_factor:.2f}:ih/{zoom_factor:.2f}:(iw*{zoom_factor:.2f}-iw)/2:(ih*{zoom_factor:.2f}-ih)/2,"
            "eq=contrast=1.02:brightness=0.01:saturation=1.03"
        )

        fade_start = max(0.5, dur - 2.0)
        if bgm_path and os.path.exists(bgm_path):
            if has_orig_audio and orig_audio_volume > 0.01:
                fc = (
                    f"[0:v]{vf_reup}[vout];"
                    f"[0:a]volume={orig_audio_volume:.2f}[a_orig];"
                    f"[1:a]aloop=loop=-1:size=2e+09,atrim=0:{dur:.2f},asetpts=PTS-STARTPTS,"
                    f"volume={bgm_volume:.2f},afade=t=out:st={fade_start:.2f}:d=2[a_bgm];"
                    f"[a_orig][a_bgm]amix=inputs=2:duration=first:dropout_transition=0[aout]"
                )
            else:
                fc = (
                    f"[0:v]{vf_reup}[vout];"
                    f"[1:a]aloop=loop=-1:size=2e+09,atrim=0:{dur:.2f},asetpts=PTS-STARTPTS,"
                    f"volume={bgm_volume:.2f},afade=t=out:st={fade_start:.2f}:d=2[aout]"
                )
            base_reup = [ff, "-y", "-i", video_path, "-i", bgm_path, "-filter_complex", fc, "-map", "[vout]", "-map", "[aout]", "-t", f"{dur:.2f}"]
            tail_reup = ["-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", output_path]
            cmd = base_reup + cls._video_codec_args(21) + tail_reup
            cmd_fb = base_reup + cls._video_codec_args(21, force_cpu=True) + tail_reup
        else:
            base_reup = [ff, "-y", "-i", video_path, "-vf", vf_reup, "-t", f"{dur:.2f}"]
            tail_reup = ["-c:a", "copy" if has_orig_audio else "aac", "-map_metadata", "-1", output_path]
            cmd = base_reup + cls._video_codec_args(21) + tail_reup
            cmd_fb = base_reup + cls._video_codec_args(21, force_cpu=True) + tail_reup

        cls._execute_ffmpeg(cmd, "Lách Thuật Toán Re-up (Mô hình 2)", fallback_cmd=cmd_fb if cls._has_nvenc() else None)
        return output_path

    @classmethod
    def _execute_ffmpeg(cls, cmd: List[str], task_name: str, fallback_cmd: Optional[List[str]] = None) -> None:
        """Thực thi FFmpeg (tự dùng -filter_complex_script nếu filter dài) kèm fallback CPU/audio an toàn."""
        logger.info(f"Bắt đầu render FFmpeg [{task_name}]...")
        run_cmd, sc1 = materialize_filter_complex_script(cmd, settings.TEMP_DIR)
        sc2: Optional[Path] = None
        try:
            process = subprocess.run(run_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if process.returncode != 0:
                err_msg = process.stderr.decode("utf-8", errors="ignore")
                logger.warning(f"FFmpeg [{task_name}] cảnh báo/lỗi: {err_msg[-350:]}")
                if fallback_cmd:
                    logger.info(f"Chạy hòa âm dự phòng cho [{task_name}]...")
                    run_fb, sc2 = materialize_filter_complex_script(fallback_cmd, settings.TEMP_DIR)
                    fb_proc = subprocess.run(run_fb, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
                    if fb_proc.returncode == 0:
                        logger.info(f"Hòa âm dự phòng [{task_name}] thành công.")
                        return
                    raise RuntimeError(f"Lỗi khi xử lý video bằng FFmpeg (kèm fallback): {fb_proc.stderr.decode('utf-8', errors='ignore')[-300:]}")
                raise RuntimeError(f"Lỗi khi xử lý video bằng FFmpeg: {err_msg[-300:]}")
            logger.info(f"FFmpeg [{task_name}] hoàn tất thành công.")
        finally:
            for sc in (sc1, sc2):
                if sc and sc.exists():
                    sc.unlink(missing_ok=True)
