import asyncio
import logging
import os
import shutil
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import edge_tts
import numpy as np
from pydub import AudioSegment

from src.core.utils.text_sanitizer import clean_subtitle_text  # noqa: F401

logger = logging.getLogger("tts_synthesizer")


def _safe_unlink(path: str) -> None:
    if path and os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass


def has_audible_waveform(path: str) -> bool:
    """Kiểm tra nhanh file WAV/MP3 thực sự có tiếng nói chứ không phải file câm fallback."""
    if not path or not os.path.exists(path) or os.path.getsize(path) < 450:
        return False
    try:
        with open(path, "rb") as f_in:
            header = f_in.read(4)
        if header != b"RIFF":
            return True
        with wave.open(path, "rb") as wf:
            frames = wf.readframes(min(wf.getnframes(), 48000))
        if not frames:
            return False
        samples = np.frombuffer(frames, dtype=np.int16)
        return bool(samples.size > 0 and int(np.max(np.abs(samples))) > 40)
    except Exception:
        return False
def _write_silent_wav(path: str, duration_ms: int = 400, sample_rate: int = 24000) -> str:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    n_samples = max(1, int(sample_rate * (duration_ms / 1000.0)))
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(b"\x00\x00" * n_samples)
    return path


async def try_synthesize_segment_edge_tts(
    cleaned_text: str,
    dot_clean: str,
    simplified: str,
    output_path: str,
    clean_voice: str,
    rate: Optional[str] = "+8%",
    per_attempt_timeout_sec: float = 18.0,
) -> Tuple[str, bool]:
    """
    Tổng hợp 1 đoạn thoại qua Edge-TTS có giới hạn timeout cứng, retry nhiều cấp và
    trả về cờ boolean xác định thành công thật hay fallback im lặng.
    """
    strategies = [
        (clean_voice, rate if rate else "+0%", cleaned_text, 0.35),
        (clean_voice, "+0%", dot_clean or simplified, 1.05),
        (clean_voice, "+0%", simplified or dot_clean or cleaned_text, 0.0),
    ]

    for s_idx, (v_name, v_rate, s_text, sleep_s) in enumerate(strategies):
        if not s_text.strip():
            continue
        try:
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            communicate = edge_tts.Communicate(
                s_text,
                v_name,
                rate=v_rate,
                connect_timeout=8,
                receive_timeout=18,
            )
            await asyncio.wait_for(communicate.save(output_path), timeout=per_attempt_timeout_sec)
            if os.path.exists(output_path) and os.path.getsize(output_path) > 450:
                return output_path, True
            _safe_unlink(output_path)
        except asyncio.TimeoutError:
            _safe_unlink(output_path)
            logger.warning(f"Edge-TTS '{v_name}' timeout >{per_attempt_timeout_sec}s (lần {s_idx + 1}/3) với '{s_text[:28]}'")
        except Exception as err:
            _safe_unlink(output_path)
            logger.warning(f"Edge-TTS '{v_name}' lỗi lần {s_idx + 1}/3 ({err}) với '{s_text[:28]}'")

        if s_idx < len(strategies) - 1 and sleep_s > 0:
            await asyncio.sleep(min(sleep_s, per_attempt_timeout_sec * 1.2))

    return _write_silent_wav(output_path, duration_ms=350, sample_rate=24000), False


async def synthesize_segment_edge_tts(
    cleaned_text: str,
    dot_clean: str,
    simplified: str,
    output_path: str,
    clean_voice: str,
    rate: Optional[str] = "+8%",
    per_attempt_timeout_sec: float = 18.0,
) -> str:
    """Wrapper tương thích ngược trả về đường dẫn audio sau khi tổng hợp Edge-TTS."""
    out_path, _ok = await try_synthesize_segment_edge_tts(
        cleaned_text=cleaned_text,
        dot_clean=dot_clean,
        simplified=simplified,
        output_path=output_path,
        clean_voice=clean_voice,
        rate=rate,
        per_attempt_timeout_sec=per_attempt_timeout_sec,
    )
    return out_path


def coalesce_voiceover_segments(
    valid_items: List[Dict[str, Any]],
    max_gap_sec: float = 0.32,
    max_combined_chars: int = 210,
    max_combined_dur_sec: float = 7.5,
) -> List[Dict[str, Any]]:
    """
    Gom cụm câu thoại liên tiếp thành khối đọc theo cảnh (5-7.5s, <= 210 ký tự):
    - Xóa độ trễ đầu/đuôi vô ích khi cắt vụn hàng trăm mảnh 1.4s.
    - Cho phép câu ngắn tự bù giờ cho câu dài ngay cạnh để giọng AI đọc liền mạch như kênh Pro.
    """
    if len(valid_items) <= 1:
        return list(valid_items)
    merged: List[Dict[str, Any]] = []
    for raw in valid_items:
        cur = dict(raw)
        if not merged:
            merged.append(cur)
            continue
        prev = merged[-1]
        gap = float(cur["start"]) - float(prev["end"])
        prev_txt = str(prev.get("text") or "").strip()
        cur_txt = str(cur.get("text") or "").strip()
        combined_len = len(prev_txt) + 1 + len(cur_txt)
        prev_dur = float(prev["end"]) - float(prev["start"])
        combined_dur = max(float(prev["end"]), float(cur["end"])) - float(prev["start"])
        if gap <= max_gap_sec and combined_dur <= max_combined_dur_sec and (prev_dur < 1.35 or combined_len <= max_combined_chars):
            sep = "" if prev_txt.endswith((",", ".", "!", "?", ";", ":")) else ","
            prev["text"] = f"{prev_txt}{sep} {cur_txt}".strip()
            prev["end"] = max(float(prev["end"]), float(cur["end"]))
        else:
            merged.append(cur)
    return merged


def normalize_voice_segment(seg: AudioSegment, target_dbfs: float = -14.0) -> AudioSegment:
    """Chuẩn hóa âm lượng từng câu thoại về -14 dBFS (bỏ qua đoạn im lặng để không khuếch đại nhiễu)."""
    if len(seg) < 50 or seg.rms < 25 or seg.dBFS == float("-inf"):
        return seg
    gain_db = max(-6.0, min(8.0, target_dbfs - float(seg.dBFS)))
    if abs(gain_db) < 0.4:
        return seg
    return seg.apply_gain(gain_db)


def load_audio_fast(path: str) -> AudioSegment:
    """Nạp file WAV siêu tốc qua Python `wave` (0 subprocess), fallback MP3/FFmpeg nếu là luồng Edge-TTS."""
    with open(path, "rb") as f_in:
        header = f_in.read(4)
        f_in.seek(0)
        if header == b"RIFF":
            return AudioSegment.from_wav(f_in)
        return AudioSegment.from_file(f_in)


def fit_audio_to_duration_sync(
    input_audio_path: str,
    output_audio_path: str,
    target_duration_sec: float,
    min_speed: float = 1.0,
    max_speed: float = 1.60,
) -> str:
    """Co giãn tốc độ giọng đọc mượt mà (1.0x -> 1.60x); sao chép siêu tốc nếu chênh lệch <= 3%."""
    seg = load_audio_fast(input_audio_path)
    current_dur_sec = len(seg) / 1000.0
    target_dur = target_duration_sec if target_duration_sec > 0 else current_dur_sec
    speed_factor = (current_dur_sec / target_dur) if target_dur > 0 else 1.0
    if speed_factor <= 1.03:
        if os.path.abspath(input_audio_path) != os.path.abspath(output_audio_path):
            shutil.copyfile(input_audio_path, output_audio_path)
        return output_audio_path

    speed_factor = max(min_speed, min(speed_factor, max_speed))
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", input_audio_path, "-filter:a", f"atempo={speed_factor:.3f}",
        "-ar", "24000", "-ac", "1", "-vn", output_audio_path,
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
    if res.returncode != 0 or not os.path.exists(output_audio_path):
        shutil.copyfile(input_audio_path, output_audio_path)
    return output_audio_path


async def batch_fit_audio_segments(
    jobs: List[Tuple[str, str, float]],
    max_workers: int = 4,
    min_speed: float = 1.0,
    max_speed: float = 1.60,
) -> None:
    """Chạy song song FFmpeg atempo cho các đoạn TTS đã tổng hợp xong để giảm độ trễ nối tiếp."""
    if not jobs:
        return
    sem = asyncio.Semaphore(max(1, max_workers))

    async def _run_one(src: str, dst: str, dur: float) -> None:
        if not src or not os.path.exists(src):
            return
        async with sem:
            await asyncio.to_thread(fit_audio_to_duration_sync, src, dst, dur, min_speed, max_speed)

    await asyncio.gather(*(_run_one(s, d, dur) for s, d, dur in jobs))


def _audio_segment_to_float32_mono(seg: AudioSegment, target_rate: int = 24000) -> np.ndarray:
    """Chuyển AudioSegment sang mảng float32 mono [-1.0, 1.0] chuẩn 24kHz."""
    norm = seg.set_frame_rate(target_rate).set_channels(1).set_sample_width(2)
    samples = np.frombuffer(norm.raw_data, dtype=np.int16).astype(np.float32) / 32768.0
    return samples


def assemble_master_track_numpy(
    placements: List[Tuple[int, AudioSegment]],
    total_duration_ms: int,
    output_track_path: str,
    sample_rate: int = 24000,
) -> str:
    """
    Ghép toàn bộ đoạn thoại vào master track WAV bằng cộng vector NumPy O(N) một lượt duy nhất
    (thay vì gọi pydub .overlay() copy RAM O(N^2) hàng trăm lần).
    """
    max_end_ms = total_duration_ms
    prepared: List[Tuple[int, np.ndarray]] = []
    for start_ms, seg in placements:
        arr = _audio_segment_to_float32_mono(seg, target_rate=sample_rate)
        if arr.size == 0:
            continue
        s_ms = max(0, int(start_ms))
        end_ms = s_ms + int(round((arr.size * 1000.0) / sample_rate))
        if end_ms > max_end_ms:
            max_end_ms = end_ms
        prepared.append((s_ms, arr))

    total_samples = max(sample_rate, int(round((max_end_ms / 1000.0) * sample_rate)) + sample_rate)
    master_buf = np.zeros(total_samples, dtype=np.float32)

    for s_ms, arr in prepared:
        start_idx = int(round((s_ms / 1000.0) * sample_rate))
        end_idx = start_idx + arr.size
        if end_idx > master_buf.size:
            pad = np.zeros(end_idx - master_buf.size, dtype=np.float32)
            master_buf = np.concatenate([master_buf, pad])
        master_buf[start_idx:end_idx] += arr

    np.clip(master_buf, -0.98, 0.98, out=master_buf)
    pcm16 = (master_buf * 32767.0).astype(np.int16)

    Path(output_track_path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(output_track_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm16.tobytes())
    return output_track_path
