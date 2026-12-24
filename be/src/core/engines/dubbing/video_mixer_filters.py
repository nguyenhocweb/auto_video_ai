"""
Bộ tạo chuỗi FFmpeg Filter Complex cho DubbingVideoMixer (tách SRP để đảm bảo <= 300 dòng):
- Kết hợp 1-Pass: Adaptive Video Slowdown (`setpts` nửa mở) -> Soft Blur Strip -> Hardsub ASS.
- Hòa âm điện ảnh Sidechain Ducking kèm kéo giãn âm gốc [0:a] đồng bộ thời lượng sau warp.
- Tự động xuất `-filter_complex_script` khi biểu thức dài vượt ngưỡng CLI Windows.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import uuid

from src.core.engines.dubbing.video_speed_warper import build_warped_orig_audio_prefix

__all__ = [
    "compose_video_filter_with_blur",
    "build_orig_audio_ducked_chain",
    "build_audio_filter",
    "materialize_filter_complex_script",
]


def materialize_filter_complex_script(
    cmd: List[str], temp_dir: Path, threshold_chars: int = 1800
) -> Tuple[List[str], Optional[Path]]:
    """Nếu chuỗi `-filter_complex` quá dài (>1800 ký tự), ghi ra file tạm dùng `-filter_complex_script` tránh vỡ CLI Windows."""
    if "-filter_complex" not in cmd:
        return cmd, None
    idx = cmd.index("-filter_complex")
    if idx + 1 >= len(cmd):
        return cmd, None
    fc = cmd[idx + 1]
    if len(fc) <= threshold_chars:
        return cmd, None
    temp_dir.mkdir(parents=True, exist_ok=True)
    script_path = temp_dir / f"fc_{uuid.uuid4().hex[:10]}.txt"
    script_path.write_text(fc, encoding="utf-8")
    new_cmd = list(cmd)
    new_cmd[idx] = "-filter_complex_script"
    new_cmd[idx + 1] = str(script_path)
    return new_cmd, script_path


def compose_video_filter_with_blur(
    vf_sub: Optional[str],
    remove_subtitles_box: Optional[Dict[str, Any]],
    warp_map: Optional[Any] = None,
) -> Tuple[str, str]:
    """Gộp bộ lọc giảm tốc cục bộ (setpts) + làm mờ phụ đề gốc + đốt phụ đề mới trong 1-Pass FFmpeg."""
    parts: List[str] = []
    cur_label = "0:v"
    if warp_map and not getattr(warp_map, "is_identity", True):
        parts.append(warp_map.build_setpts_filter(in_label="0:v", out_label="v_warp", target_fps=30))
        cur_label = "v_warp"
    if remove_subtitles_box:
        from src.core.engines.dubbing.blur_box_helper import build_multi_blur_filter_chain
        from src.core.engines.dubbing.subtitle_remover import SubtitleRemover

        manual_boxes = remove_subtitles_box.get("boxes")
        if manual_boxes:
            parts.append(
                build_multi_blur_filter_chain(
                    boxes=manual_boxes,
                    segments=remove_subtitles_box.get("segments"),
                    default_blur_radius=int(remove_subtitles_box.get("blur_radius") or 22),
                    in_label=cur_label,
                    out_label="v_clean",
                )
            )
        else:
            parts.append(
                SubtitleRemover.build_blur_filter_chain(
                    segments=remove_subtitles_box.get("segments"),
                    ymin_ratio=float(remove_subtitles_box.get("ymin_ratio", 0.840)),
                    ymax_ratio=float(remove_subtitles_box.get("ymax_ratio", 0.935)),
                    blur_radius=int(remove_subtitles_box.get("blur_radius") or 22),
                    in_label=cur_label,
                    out_label="v_clean",
                )
            )
        cur_label = "v_clean"
    if vf_sub:
        parts.append(f"[{cur_label}]{vf_sub}[vout]")
        cur_label = "vout"
    if not parts:
        return "", "0:v"
    return ";".join(parts), f"[{cur_label}]"


def build_orig_audio_ducked_chain(
    orig_audio_volume: float = 0.90,
    orig_audio_duck_volume: float = 0.18,
    dynamic: bool = True,
    warp_map: Optional[Any] = None,
    sc_label: str = "vox_sc_orig",
    out_label: str = "orig_out",
) -> Tuple[str, bool]:
    """
    Hòa âm âm thanh gốc [0:a] chuẩn Broadcast Parallel-Floor Auto-Ducking:
    - Lúc KHÔNG có giọng đọc: giữ nguyên mức `orig_audio_volume` (mặc định 90%, nghe rõ tự nhiên).
    - Lúc CÓ giọng đọc: nhánh trên tự nén mượt xuống, nhánh nền `orig_audio_duck_volume` (mặc định 18%)
      luôn tồn tại nên âm thanh gốc chỉ hạ nhỏ êm tai chứ KHÔNG BAO GIỜ biến mất.
    Trả về: (filter_chain_str, uses_sidechain_label).
    """
    base_vol = max(0.0, min(1.0, float(orig_audio_volume)))
    floor_vol = max(0.0, min(base_vol, float(orig_audio_duck_volume)))
    orig_warp = build_warped_orig_audio_prefix(warp_map)
    norm_head = f"[0:a]aformat=channel_layouts=stereo:sample_rates=44100,{orig_warp}"

    if not dynamic:
        flat_vol = floor_vol if floor_vol > 0.02 else min(base_vol, 0.20)
        return f"{norm_head}volume={flat_vol:.3f}[{out_label}]", False

    top_vol = round(base_vol - floor_vol, 4)
    if top_vol <= 0.015:
        return f"{norm_head}volume={base_vol:.3f}[{out_label}]", False

    if floor_vol <= 0.005:
        return (
            f"{norm_head}volume={base_vol:.3f}[orig_tp];"
            f"[orig_tp][{sc_label}]sidechaincompress=threshold=0.015:ratio=18:attack=15:release=320:knee=2.5:makeup=1[{out_label}]"
        ), True

    return (
        f"{norm_head}asplit=2[orig_fl_in][orig_tp_in];"
        f"[orig_fl_in]volume={floor_vol:.3f}[orig_fl];"
        f"[orig_tp_in]volume={top_vol:.3f}[orig_tp];"
        f"[orig_tp][{sc_label}]sidechaincompress=threshold=0.015:ratio=20:attack=15:release=350:knee=2.5:makeup=1[orig_tp_duck];"
        f"[orig_fl][orig_tp_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[{out_label}]"
    ), True


def build_audio_filter(
    has_orig_audio: bool,
    voice_vol: float,
    bgm_vol: float = 0.18,
    dynamic: bool = True,
    warp_map: Optional[Any] = None,
    keep_orig_audio: bool = True,
    orig_audio_volume: float = 0.90,
    orig_audio_duck_volume: Optional[float] = None,
) -> str:
    """Tạo filter complex hòa âm điện ảnh: giữ âm gốc khi nghỉ, hạ nhỏ mượt (không tắt hẳn) khi đọc."""
    eff_base = max(0.0, min(1.0, float(orig_audio_volume)))
    eff_duck = max(0.0, min(eff_base, float(bgm_vol if orig_audio_duck_volume is None else orig_audio_duck_volume)))
    if not has_orig_audio or not keep_orig_audio or eff_base <= 0.005:
        return (
            f"[1:a]aformat=channel_layouts=stereo:sample_rates=44100,highpass=f=80,"
            f"volume={voice_vol},alimiter=limit=0.96:attack=5:release=50[aout]"
        )

    orig_fc, uses_sc = build_orig_audio_ducked_chain(
        orig_audio_volume=eff_base,
        orig_audio_duck_volume=eff_duck,
        dynamic=dynamic,
        warp_map=warp_map,
        sc_label="vox_sc_orig",
        out_label="orig_out",
    )
    if uses_sc:
        vox_fc = (
            f"[1:a]aformat=channel_layouts=stereo:sample_rates=44100,highpass=f=80,lowpass=f=12000,"
            f"volume={voice_vol},asplit=2[vox_sc_orig][vox_main]"
        )
    else:
        vox_fc = (
            f"[1:a]aformat=channel_layouts=stereo:sample_rates=44100,highpass=f=80,lowpass=f=12000,"
            f"volume={voice_vol}[vox_main]"
        )
    return (
        f"{vox_fc};{orig_fc};"
        f"[orig_out][vox_main]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
        f"alimiter=limit=0.96:attack=5:release=50[aout]"
    )
