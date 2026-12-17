import logging
import wave
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

logger = logging.getLogger("speaker_cue_extractor")


class SpeakerCueExtractor:
    """
    Bộ trích xuất đặc trưng âm học & phân cụm người nói siêu nhẹ (CPU-only, 0 MB VRAM).
    - Tính cao độ trung vị (Pitch F0), năng lượng (RMS) và khoảng ngắt câu cho từng segment.
    - Gom cụm speaker_id (S0, S1, S2...) kèm nhãn gợi ý giọng trầm/trung/cao
      để Đầu não AI Agent chọn đúng đại từ xưng hô (Anh-Em, Tao-Mày, Bố-Con...).
    """

    MIN_HZ = 65.0
    MAX_HZ = 380.0
    CLUSTER_GAP_HZ = 28.0

    @classmethod
    def _load_mono_wav(cls, wav_path: str) -> Tuple[Optional[np.ndarray], int]:
        """Đọc file WAV mono PCM16 thành mảng float32 [-1.0, 1.0]."""
        try:
            with wave.open(wav_path, "rb") as wf:
                sr = wf.getframerate()
                n_ch = wf.getnchannels()
                sw = wf.getsampwidth()
                frames = wf.readframes(wf.getnframes())
            if sw != 2 or not frames or sr <= 0:
                return None, 0
            data = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
            if n_ch > 1:
                data = data.reshape(-1, n_ch).mean(axis=1)
            return data, sr
        except Exception as exc:
            logger.debug(f"Không thể đọc WAV bằng wave stdlib ({exc}); thử soundfile...")
            try:
                import soundfile as sf  # type: ignore

                arr, sr = sf.read(wav_path, dtype="float32")
                if arr.ndim > 1:
                    arr = arr.mean(axis=1)
                return arr, int(sr)
            except Exception as inner_exc:
                logger.debug(f"Bỏ qua speaker cue vì không đọc được WAV: {inner_exc}")
                return None, 0

    @classmethod
    def _estimate_pitch_and_rms(cls, clip: np.ndarray, sr: int) -> Tuple[Optional[float], float]:
        """Ước lượng Pitch F0 trung vị (Hz) và năng lượng RMS (dB) cho 1 đoạn thoại."""
        if clip.size < int(sr * 0.12):
            rms = float(np.sqrt(np.mean(clip ** 2))) if clip.size else 0.0
            db = round(float(20.0 * np.log10(max(rms, 1e-6))), 1)
            return None, db

        rms_total = float(np.sqrt(np.mean(clip ** 2)))
        db_total = round(float(20.0 * np.log10(max(rms_total, 1e-6))), 1)
        if rms_total < 0.008:
            return None, db_total

        frame_len = max(256, int(sr * 0.03))
        hop_len = max(128, int(sr * 0.015))
        min_lag = max(1, int(sr / cls.MAX_HZ))
        max_lag = min(frame_len - 2, int(sr / cls.MIN_HZ))
        if max_lag <= min_lag:
            return None, db_total

        pitches: List[float] = []
        limit_samples = min(clip.size, int(sr * 6.0))
        for start in range(0, limit_samples - frame_len + 1, hop_len):
            frm = clip[start : start + frame_len]
            if float(np.sqrt(np.mean(frm ** 2))) < 0.012:
                continue
            frm_zm = frm - float(np.mean(frm))
            energy = float(np.dot(frm_zm, frm_zm))
            if energy <= 1e-7:
                continue
            corr = np.correlate(frm_zm, frm_zm, mode="full")[frame_len - 1 :]
            seg_corr = corr[min_lag : max_lag + 1]
            if seg_corr.size == 0:
                continue
            best_rel = int(np.argmax(seg_corr))
            peak_ratio = float(seg_corr[best_rel]) / energy
            if peak_ratio >= 0.38:
                lag = min_lag + best_rel
                pitches.append(float(sr) / float(lag))

        if not pitches:
            return None, db_total
        return round(float(np.median(pitches)), 1), db_total

    @classmethod
    def _classify_register(cls, pitch_hz: Optional[float]) -> Tuple[str, str]:
        """Ánh xạ cao độ thành nhãn vùng giọng chuẩn cho Prompt Agent."""
        if pitch_hz is None or pitch_hz <= 0:
            return "unknown", "Chưa rõ giọng"
        if pitch_hz < 150.0:
            return "male_deep", "Giọng trầm/Nam"
        if pitch_hz <= 185.0:
            return "mid_neutral", "Giọng trung"
        return "female_high", "Giọng cao/Nữ"

    @classmethod
    def _cluster_speakers(cls, pitch_values: List[Optional[float]]) -> List[str]:
        """Phân cụm tối đa 3 người nói dựa trên khoảng cách F0 theo thứ tự xuất hiện."""
        centers: List[float] = []
        raw_labels: List[str] = []

        for p in pitch_values:
            if p is None:
                raw_labels.append(raw_labels[-1] if raw_labels else "S0")
                continue

            best_idx = -1
            best_dist = 9999.0
            for idx, c in enumerate(centers):
                dist = abs(p - c)
                if dist < best_dist:
                    best_dist = dist
                    best_idx = idx

            if best_idx >= 0 and best_dist <= cls.CLUSTER_GAP_HZ:
                centers[best_idx] = round((centers[best_idx] * 0.7) + (p * 0.3), 1)
                raw_labels.append(f"S{best_idx}")
            elif len(centers) < 3:
                new_idx = len(centers)
                centers.append(p)
                raw_labels.append(f"S{new_idx}")
            else:
                raw_labels.append(f"S{best_idx if best_idx >= 0 else 0}")

        return raw_labels

    @classmethod
    def annotate_segments(
        cls,
        wav_path: Optional[str],
        segments: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Gắn thông tin speaker_id, voice_register, energy_level và speaker_cue vào từng segment."""
        if not segments:
            return []

        audio_data, sr = (cls._load_mono_wav(wav_path) if wav_path else (None, 0))
        pitch_list: List[Optional[float]] = []
        db_list: List[float] = []

        prev_end = 0.0
        for seg in segments:
            s_sec = max(0.0, float(seg.get("start", 0.0)))
            e_sec = max(s_sec, float(seg.get("end", s_sec)))
            seg["gap_prev_sec"] = round(max(0.0, s_sec - prev_end), 2)
            prev_end = e_sec

            if audio_data is not None and sr > 0:
                i0 = max(0, int(s_sec * sr))
                i1 = min(audio_data.size, int(e_sec * sr))
                pitch_hz, db_val = cls._estimate_pitch_and_rms(audio_data[i0:i1], sr)
            else:
                pitch_hz, db_val = None, -30.0

            pitch_list.append(pitch_hz)
            db_list.append(db_val)

        speaker_ids = cls._cluster_speakers(pitch_list)
        voiced_dbs = [d for d in db_list if d > -45.0]
        median_db = float(np.median(voiced_dbs)) if voiced_dbs else -24.0

        for idx, seg in enumerate(segments):
            pitch_hz = pitch_list[idx]
            db_val = db_list[idx]
            reg_code, reg_label = cls._classify_register(pitch_hz)
            spk_id = speaker_ids[idx]

            if db_val >= median_db + 3.5:
                energy_lvl = "intense"
            elif db_val <= median_db - 4.5:
                energy_lvl = "calm"
            else:
                energy_lvl = "normal"

            seg["speaker_id"] = spk_id
            seg["voice_register"] = reg_code
            seg["pitch_hz"] = pitch_hz
            seg["rms_db"] = db_val
            seg["energy_level"] = energy_lvl
            seg["speaker_cue"] = f"{spk_id} ({reg_label})"

        return segments

    @classmethod
    def summarize_speakers(cls, segments: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Tạo bản tóm tắt hồ sơ các giọng nói xuất hiện trong video cho Planner Agent."""
        by_spk: Dict[str, List[float]] = {}
        reg_map: Dict[str, str] = {}
        for seg in segments:
            spk = str(seg.get("speaker_id") or "S0")
            if seg.get("pitch_hz"):
                by_spk.setdefault(spk, []).append(float(seg["pitch_hz"]))
            if spk not in reg_map or reg_map[spk] == "unknown":
                reg_map[spk] = str(seg.get("voice_register") or "unknown")

        profiles: Dict[str, str] = {}
        for spk in sorted(set(list(by_spk.keys()) + list(reg_map.keys()))):
            avg_hz = round(float(np.median(by_spk[spk])), 0) if by_spk.get(spk) else None
            _, lbl = cls._classify_register(avg_hz)
            profiles[spk] = f"{lbl} (~{int(avg_hz)}Hz)" if avg_hz else lbl

        return {"speaker_count": len(profiles), "profiles": profiles}
