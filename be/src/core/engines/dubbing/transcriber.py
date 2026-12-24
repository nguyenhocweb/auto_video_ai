import os
import re
import subprocess
import logging
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
import torch
from faster_whisper import WhisperModel
from src.core.config import settings
from src.core.engines.dubbing.asr_helpers import split_whisper_segment_by_sentences
from src.core.engines.dubbing.hallucination_filter import (
    is_hallucinated_segment,
    filter_repeated_hallucination_segments,
)
from src.core.engines.dubbing.multimodal_fusion import MultimodalFusionEngine
from src.core.engines.dubbing.speaker_cue_extractor import SpeakerCueExtractor

logger = logging.getLogger("dubbing_transcriber")


class DubbingTranscriber:
    """Engine bóc tách giọng nói phụ đề bằng SenseVoice-Small & Faster-Whisper chống ảo giác BGM."""

    _model_cache: Dict[str, WhisperModel] = {}

    @classmethod
    def get_model(cls, model_size: str = "base") -> WhisperModel:
        """Tải hoặc lấy model Faster-Whisper đã được cache trong RAM/GPU."""
        if model_size not in cls._model_cache:
            device = "cuda" if torch.cuda.is_available() else "cpu"
            compute_type = "float16" if device == "cuda" else "int8"
            whisper_cache_dir = settings.HF_CACHE_DIR / "whisper"
            whisper_cache_dir.mkdir(parents=True, exist_ok=True)

            model_target = model_size
            # Ưu tiên load snapshot offline có sẵn trong ổ đĩa để triệt tiêu độ trễ mạng
            snap_dir = whisper_cache_dir / f"models--Systran--faster-whisper-{model_size}" / "snapshots"
            if snap_dir.exists():
                snaps = [p for p in snap_dir.iterdir() if p.is_dir()]
                if snaps:
                    model_target = str(snaps[0])

            logger.info(f"Đang nạp mô hình Faster-Whisper '{model_size}' trên {device} ({compute_type})...")
            cls._model_cache[model_size] = WhisperModel(
                model_size_or_path=model_target,
                device=device,
                compute_type=compute_type,
                download_root=str(whisper_cache_dir),
            )
        return cls._model_cache[model_size]

    @classmethod
    def release_model(cls) -> None:
        """Giải phóng toàn bộ Faster-Whisper khỏi GPU/RAM giữa các pha."""
        if cls._model_cache:
            keys, items = list(cls._model_cache.keys()), list(cls._model_cache.values())
            cls._model_cache.clear()
            del items
            logger.info(f"Đã giải phóng model Faster-Whisper ({keys}) khỏi bộ nhớ.")

    @classmethod
    def extract_audio_from_video(cls, video_path: str, output_wav: Optional[str] = None) -> str:
        """Trích xuất âm thanh từ video sang định dạng WAV 16kHz Mono kèm bộ lọc tăng cường giọng nói."""
        if not output_wav:
            output_wav = str(settings.TEMP_DIR / f"temp_{Path(video_path).stem}.wav")

        cmd = [
            "ffmpeg", "-y",
            "-i", video_path,
            "-vn",
            "-af", "highpass=f=100,lowpass=f=6500,dynaudnorm",
            "-acodec", "pcm_s16le",
            "-ar", "16000",
            "-ac", "1",
            output_wav,
        ]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if res.returncode != 0:
            err_text = res.stderr.decode("utf-8", errors="ignore")
            if "does not contain any stream" in err_text or "Output file is empty" in err_text:
                logger.warning(f"Video không có track âm thanh hợp lệ: {video_path}")
                return ""
            raise RuntimeError(f"Lỗi khi trích xuất âm thanh: {err_text}")

        return output_wav

    @classmethod
    def _split_segment_by_sentences(cls, seg: Any) -> List[Dict[str, Any]]:
        """Ủy quyền tách câu theo ngữ nghĩa cho asr_helpers."""
        return split_whisper_segment_by_sentences(seg)

    @classmethod
    def _collect_whisper_segments(
        cls,
        segments: Any,
        total_dur: float,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
    ) -> List[Dict[str, Any]]:
        """Chuẩn hóa danh sách segment từ output của Faster-Whisper."""
        items: List[Dict[str, Any]] = []
        for seg in segments:
            no_speech = getattr(seg, "no_speech_prob", None)
            for item in cls._split_segment_by_sentences(seg):
                item_dur = round(float(item["end"] - item["start"]), 2)
                if is_hallucinated_segment(item["text_origin"], item_dur, no_speech_prob=no_speech):
                    continue
                item["id"] = len(items)
                item["duration"] = item_dur
                item["text_translated"] = ""
                items.append(item)
            if progress_callback and total_dur > 0:
                progress_callback(int(seg.end), int(total_dur), min(100, int((seg.end / total_dur) * 100)))
        return items

    @classmethod
    def _run_whisper_asr(
        cls,
        wav_path: str,
        language: str = "zh",
        model_size: str = "base",
        beam_size: int = 5,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
    ) -> List[Dict[str, Any]]:
        """Nhận diện giọng nói từ file WAV qua Faster-Whisper kèm bộ lọc ảo giác BGM."""
        if not wav_path or not os.path.exists(wav_path):
            return []

        model = cls.get_model(model_size)
        logger.info(f"Chạy Faster-Whisper ASR '{language}' (beam={beam_size}, word_timestamps=True)...")

        vad_params = dict(
            threshold=0.35, min_speech_duration_ms=250, max_speech_duration_s=7.0,
            min_silence_duration_ms=400, speech_pad_ms=250,
        )
        segments, info = model.transcribe(
            wav_path,
            language=language if language != "auto" else None,
            beam_size=max(1, beam_size),
            word_timestamps=True,
            condition_on_previous_text=False,
            no_speech_threshold=0.6,
            vad_filter=True,
            vad_parameters=vad_params,
        )
        total_dur = float(info.duration) if info and info.duration else 0.0
        result = cls._collect_whisper_segments(segments, total_dur, progress_callback)

        if not result:
            fb_segs, _ = model.transcribe(
                wav_path, language=language if language != "auto" else None,
                beam_size=max(1, beam_size), condition_on_previous_text=False,
                word_timestamps=True, vad_filter=False,
            )
            result = cls._collect_whisper_segments(fb_segs, total_dur, None)

        return filter_repeated_hallucination_segments(result)

    @classmethod
    def _run_dual_stream_ocr_asr(
        cls,
        media_path: str,
        wav_path: str,
        language: str,
        model_size: str,
        beam_size: int,
        progress_callback: Optional[Callable[[int, int, int], None]],
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[str]]:
        """Chạy song song Video OCR (đáy + tiêu đề trên) và Faster-Whisper ASR."""
        p_lock, p_state = Lock(), {"ocr": 0, "asr": 0, "cur_s": 0, "tot_s": 0}

        def make_sub_cb(task_name: str):
            def _cb(cur_s: int, tot_s: int, pct: int):
                if not progress_callback:
                    return
                with p_lock:
                    p_state[task_name] = pct
                    p_state["cur_s"] = max(p_state["cur_s"], cur_s)
                    p_state["tot_s"] = max(p_state["tot_s"], tot_s)
                    progress_callback(p_state["cur_s"], p_state["tot_s"], (p_state["ocr"] + p_state["asr"]) // 2)
            return _cb

        def _ocr_worker():
            try:
                from src.core.engines.dubbing.video_ocr_engine import VideoOCREngine
                segs = VideoOCREngine.extract_subtitles_from_video(media_path, 0.50, make_sub_cb("ocr"))
                caps = VideoOCREngine.extract_top_captions(media_path)
                return segs, caps
            except Exception as err:
                logger.warning(f"Video OCR gặp sự cố ({err}), fallback sang ASR.")
                return [], []

        logger.info("Khởi chạy song song Video OCR và SenseVoice/Whisper ASR (Dual-Stream)...")
        with ThreadPoolExecutor(max_workers=2) as pool:
            f_ocr = pool.submit(_ocr_worker)
            f_asr = pool.submit(cls._run_best_asr, wav_path, language, model_size, min(beam_size, 2), make_sub_cb("asr"))
            ocr_segs, top_captions = f_ocr.result()
            return ocr_segs, f_asr.result(), top_captions

    @classmethod
    def _run_best_asr(
        cls,
        wav_path: str,
        language: str,
        model_size: str,
        beam_size: int,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
    ) -> List[Dict[str, Any]]:
        """Ưu tiên SenseVoice-Small offline (giữ nhịp & chống BGM), dự phòng Faster-Whisper `small`/`base`."""
        from src.core.engines.dubbing.sensevoice_engine import SenseVoiceEngine
        if SenseVoiceEngine.is_available():
            try:
                sv_raw = SenseVoiceEngine.transcribe(wav_path, language=language) or []
                out = [
                    {
                        "id": i, "start": round(float(s.get("start") or 0.0), 2), "end": round(float(s.get("end") or 0.0), 2),
                        "duration": round(float(s.get("duration") or max(0.2, float(s.get("end", 0)) - float(s.get("start", 0)))), 2),
                        "text_origin": str(s.get("text_origin") or "").strip(), "text_translated": "",
                    }
                    for i, s in enumerate(sv_raw) if str(s.get("text_origin") or "").strip()
                ]
                if out:
                    return out
            finally:
                SenseVoiceEngine.release_model()
        eff_size = model_size
        small_snaps = settings.HF_CACHE_DIR / "whisper" / "models--Systran--faster-whisper-small" / "snapshots"
        if model_size == "base" and small_snaps.exists() and any(p.is_dir() for p in small_snaps.iterdir()):
            eff_size = "small"
        return cls._run_whisper_asr(wav_path, language, eff_size, beam_size, progress_callback)

    @classmethod
    def transcribe_with_context(
        cls,
        media_path: str,
        language: str = "zh",
        model_size: str = "base",
        beam_size: int = 5,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
        use_ocr: bool = True,
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """Nhận diện lời thoại đa phương thức kèm đặc trưng giọng nói & ngữ cảnh tiêu đề video."""
        temp_wav = None
        try:
            is_video = media_path.lower().endswith((".mp4", ".mkv", ".mov", ".flv", ".webm", ".avi"))
            if is_video and (not os.path.exists(media_path) or os.path.getsize(media_path) < 10000):
                raise RuntimeError("File video tải về bị rỗng hoặc lỗi mạng. Vui lòng thử lại.")

            ocr_segs, asr_segs, top_captions = [], [], []
            if use_ocr and is_video:
                wav_path = cls.extract_audio_from_video(media_path)
                temp_wav = wav_path
                ocr_segs, asr_segs, top_captions = cls._run_dual_stream_ocr_asr(
                    media_path, wav_path, language, model_size, beam_size, progress_callback
                )
            else:
                wav_path = cls.extract_audio_from_video(media_path) if is_video else media_path
                temp_wav = wav_path if is_video else None
                asr_segs = cls._run_best_asr(wav_path, language, model_size, beam_size, progress_callback)

            if ocr_segs and asr_segs:
                logger.info(f"Kích hoạt Multi-Modal Fusion: {len(ocr_segs)} OCR + {len(asr_segs)} ASR...")
                fused = MultimodalFusionEngine.fuse(ocr_segs, asr_segs)
            elif ocr_segs:
                fused = MultimodalFusionEngine.stitch_consecutive_ocr_fragments(ocr_segs)
            else:
                fused = asr_segs

            fused = SpeakerCueExtractor.annotate_segments(wav_path, fused)
            context_meta = {
                "speakers": SpeakerCueExtractor.summarize_speakers(fused),
                "top_captions": top_captions,
                "has_ocr": bool(ocr_segs),
            }
            return fused, context_meta
        finally:
            if temp_wav and os.path.exists(temp_wav):
                try:
                    os.remove(temp_wav)
                except Exception:
                    pass

    @classmethod
    def transcribe(
        cls,
        media_path: str,
        language: str = "zh",
        model_size: str = "base",
        beam_size: int = 5,
        progress_callback: Optional[Callable[[int, int, int], None]] = None,
        use_ocr: bool = True,
    ) -> List[Dict[str, Any]]:
        """Nhận diện lời thoại kết hợp Đa Phương Thức (Multi-Modal Fusion: OCR + ASR)."""
        segs, _ = cls.transcribe_with_context(
            media_path, language, model_size, beam_size, progress_callback, use_ocr
        )
        return segs
