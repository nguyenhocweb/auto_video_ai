import os
import time
import shutil
import asyncio
import logging
from typing import Dict, Any, Optional

from src.core.config import settings
from src.modules.shared.ws.notification_ws import notify_user
from src.modules.shared.cloudinary.service import FastCloudinaryService
from src.core.engines.dubbing.transcriber import DubbingTranscriber
from src.core.engines.dubbing.translator import DubbingTranslator
from src.core.engines.dubbing.video_mixer import DubbingVideoMixer
from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager
from src.core.engines.dubbing.bgm_playlist_helper import prepare_bgm_playlist
from src.core.engines.dubbing.blur_box_helper import (
    resolve_cached_preview_video,
    resolve_job_blur_config,
)
from src.modules.creator.dubbing.dubbing_render_helper import run_step5_dubbing_tts
from src.modules.creator.dubbing.dubbing_media_fetcher import fetch_source_video_with_audio
from src.modules.creator.dubbing.repository import DubbingMongoRepository
from src.modules.creator.dubbing.gemini_keys_repository import GeminiKeysMongoRepository
from src.modules.creator.dubbing.groq_keys_repository import GroqKeysMongoRepository
from src.modules.creator.dubbing.dubbing_notifier import DubbingNotifier

logger = logging.getLogger("dubbing_worker")


async def execute_dubbing_worker(
    job_id: str, user_id: str, payload_data: Dict[str, Any], repo: DubbingMongoRepository
) -> None:
    """Tiến trình Worker thực thi 8 bước xử lý video chạy ngầm."""
    temp_dir = settings.TEMP_DIR / f"auto_dub_{job_id}"
    temp_dir.mkdir(parents=True, exist_ok=True)
    title: str = str(payload_data.get("title") or "Video Douyin")
    cover_url: Optional[str] = None
    music_url: Optional[str] = None
    final_video_url: str = f"/api/v1/creator/dubbing/download/final_{job_id}.mp4"

    try:
        # Bước 1: Bóc tách video Douyin không logo
        await repo.update_progress(
            job_id=job_id, status="processing", progress_step="Đang bóc tách video Douyin sạch 1080p...", progress_percent=15
        )
        await notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": "Đang bóc tách video...", "percent": 15})

        cached_src = resolve_cached_preview_video(
            str(payload_data.get("resolved_video_url") or payload_data.get("url") or ""), temp_dir, job_id
        )
        if cached_src:
            local_video = cached_src
        else:
            local_video, title, cover_url = await fetch_source_video_with_audio(
                job_id=job_id,
                raw_url=payload_data.get("url", ""),
                default_title=title,
                temp_dir=temp_dir,
            )

        await repo.update_progress(
            job_id=job_id, status="processing", progress_step="Đã tải video gốc. Bắt đầu nhận diện âm thanh...", progress_percent=25, title=title, cover_url=cover_url
        )
        await notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": "Đã tải video gốc. Bắt đầu nhận diện âm thanh...", "percent": 25, "status": "processing", "title": title, "cover_url": cover_url})

        mode = payload_data.get("mode", "both")
        if mode in ["download_only", "reup_transform"]:
            from src.modules.creator.dubbing.dubbing_reup_helper import DubbingReupHelper
            await DubbingReupHelper.process_reup_or_download(
                job_id=job_id, user_id=user_id, local_video=local_video, title=title,
                cover_url=cover_url, payload_data=payload_data, repo=repo, temp_dir=temp_dir,
            )
            return

        # Bước 2: Nhận diện lời thoại (Faster-Whisper)
        loop = asyncio.get_running_loop()
        last_whisper_pct = -1
        last_notify_ts = 0.0

        def notify_step(msg: str, pct: int, count: Optional[int] = None):
            asyncio.run_coroutine_threadsafe(repo.update_progress(job_id=job_id, status="processing", progress_step=msg, progress_percent=pct, segments_count=count), loop)
            asyncio.run_coroutine_threadsafe(notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": msg, "percent": pct, "status": "processing"}), loop)

        def on_whisper_progress(cur_sec: int, total_sec: int, pct: int):
            nonlocal last_whisper_pct, last_notify_ts
            now = time.time()
            if pct - last_whisper_pct >= 3 or pct >= 100 or (now - last_notify_ts >= 2.0):
                last_whisper_pct = pct
                last_notify_ts = now
                notify_step(f"Đang bóc tách đa phương thức: {cur_sec}s / {total_sec}s ({pct}%)...", 25 + int(pct * 0.15))

        # Mặc định kích hoạt Đa Phương Thức (Video OCR chữ + ASR âm thanh) cho mọi video
        effective_use_ocr = payload_data.get("use_ocr") is not False
        notify_step("Đang bóc tách Đa Phương Thức (OCR chữ hình ảnh + ASR âm thanh)...", 25)

        async with VRAMLeaseManager.lease(f"asr_ocr:{job_id}", release_before=True, release_after=True):
            segments_raw, media_context = await asyncio.to_thread(
                DubbingTranscriber.transcribe_with_context,
                media_path=local_video,
                language="zh",
                model_size=getattr(settings, "WHISPER_MODEL_SIZE", "base"),
                beam_size=5,
                progress_callback=on_whisper_progress,
                use_ocr=effective_use_ocr,
            )
        if not segments_raw:
            raise RuntimeError("Không trích xuất được phụ đề hoặc lời thoại nào trong video này.")
        logger.info(
            f"Job {job_id} nhận thức ngữ cảnh: speakers={media_context.get('speakers')}, "
            f"top_captions={len(media_context.get('top_captions', []))}"
        )

        # Bước 3: Dịch phụ đề sang tiếng Việt (Mặc định Đầu não AI Local 0 API Key)
        last_trans_pct = -1

        def on_trans_progress(done_cnt: int, total_cnt: int):
            nonlocal last_trans_pct
            pct = int((done_cnt / total_cnt) * 100) if total_cnt > 0 else 100
            if pct - last_trans_pct >= 10 or pct >= 100:
                last_trans_pct = pct
                notify_step(f"Đang dịch phụ đề: {done_cnt}/{total_cnt} câu ({pct}%)...", 40 + int(pct * 0.15), total_cnt)

        trans_mode = str(payload_data.get("translation_mode") or getattr(settings, "AI_TRANSLATION_MODE", "local_agent")).strip().lower()
        style_preset = str(payload_data.get("style_preset") or "natural_genz").strip()
        act_groq, act_gemini = [], []

        if trans_mode == "cloud_pool":
            groq_repo, gemini_repo = GroqKeysMongoRepository(), GeminiKeysMongoRepository()
            act_groq, act_gemini = await groq_repo.get_active_keys(), await gemini_repo.get_active_keys()
            engine_lbl = "Groq LPU (Qwen 3.8 27B)" if act_groq else "Gemini Pool"

            def on_key_used(k_id: str, success: bool):
                target_repo = groq_repo if k_id.startswith("groq_") else gemini_repo
                asyncio.run_coroutine_threadsafe(target_repo.record_usage(k_id, success), loop)
        else:
            engine_lbl = f"Đầu não AI Local ({getattr(settings, 'LOCAL_LLM_MODEL', 'qwen3:4b')})"
            on_key_used = None  # type: ignore[assignment]

        notify_step(f"Đang dịch {len(segments_raw)} câu qua {engine_lbl}...", 40, len(segments_raw))

        async with VRAMLeaseManager.lease(f"llm_brain:{job_id}", release_before=True, release_after=True):
            translated_segments = await asyncio.to_thread(
                DubbingTranslator.translate_segments,
                segments=segments_raw, source_lang="zh-CN", target_lang="vi", progress_callback=on_trans_progress,
                groq_keys=act_groq, gemini_keys=act_gemini, on_key_used=on_key_used,
                video_title=title, media_context=media_context, translation_mode=trans_mode,
                style_preset=style_preset, for_dubbing=(mode in ("dubbing", "both")),
            )

        # Bước 3.5: Kiểm soát chất lượng bản dịch tự động (Automated QA Gate)
        from src.core.engines.dubbing.qa_gate import AutomatedQAGate
        from src.core.engines.dubbing.subtitle_pacer import SubtitlePacer
        translated_segments, qa_report = AutomatedQAGate.audit_and_clean_subtitles(translated_segments)
        logger.info(f"Job {job_id} QA Score: {qa_report['score']}/10 (Approved: {qa_report['is_approved']})")
        voiceover_segments = [dict(s) for s in translated_segments]
        paced_segments = SubtitlePacer.pace_segments(translated_segments)

        # Nhận diện vùng phụ đề gốc (hoặc khung thủ công) & warp trước khi sinh giọng + mix 1-Pass
        orig_vid_dur = await asyncio.to_thread(DubbingVideoMixer.get_media_duration, local_video)
        remove_subtitles_box, opt_margin_v = await asyncio.to_thread(
            resolve_job_blur_config,
            local_video,
            bool(payload_data.get("remove_subtitles", True)),
            str(payload_data.get("blur_mode") or "auto"),
            payload_data.get("manual_blur_boxes"),
            int(payload_data.get("blur_radius") or 22),
            paced_segments,
        )

        # Bước 4 & 5: Sinh giọng thuyết minh tiếng Việt (+ tự tính TimelineWarpMap nếu bật giảm tốc video)
        dubbed_audio_path: Optional[str] = None
        warp_map: Optional[Any] = None
        if mode in ["dubbing", "both"]:
            step_lbl = (
                "Đang tạo giọng đọc tự nhiên & tính nhịp giảm tốc video..."
                if payload_data.get("adaptive_video_speed")
                else "Đang tạo giọng đọc thuyết minh tiếng Việt khớp timeline..."
            )
            await repo.update_progress(job_id=job_id, status="processing", progress_step=step_lbl, progress_percent=75)
            await notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": step_lbl, "percent": 75, "status": "processing"})
            dubbed_audio_path, warp_map = await run_step5_dubbing_tts(
                job_id=job_id,
                voiceover_segments=voiceover_segments,
                payload_data=payload_data,
                temp_dir=temp_dir,
                notify_step_fn=notify_step,
                video_duration_sec=orig_vid_dur,
            )

        # Ánh xạ 1 nguồn sự thật cho SRT, ASS & dải mờ che chữ gốc (tất cả chạy 1-Pass NVENC ở Bước 6)
        final_paced_segments = warp_map.remap_segments(paced_segments) if (warp_map and not warp_map.is_identity) else paced_segments
        srt_path = str(settings.DUBBING_OUTPUT_DIR / f"sub_{job_id}.srt")
        ass_path = str(settings.DUBBING_OUTPUT_DIR / f"sub_{job_id}.ass")
        DubbingTranslator.export_srt(final_paced_segments, srt_path, use_translated=True)
        DubbingTranslator.export_ass(
            final_paced_segments,
            ass_path,
            font_size=int(payload_data.get("font_size", 31)),
            use_translated=True,
            margin_v=opt_margin_v,
        )
        video_for_mix = local_video
        if remove_subtitles_box is not None:
            remove_subtitles_box["segments"] = final_paced_segments

        # Bước 5.5: Chuẩn bị danh sách Nhạc nền (BGM Playlist) từ Kho Nhạc Nền (nếu user có chọn)
        bgm_ids = [str(b) for b in (payload_data.get("bgm_ids") or []) if b]
        bgm_loop = bool(payload_data.get("bgm_loop", True))
        custom_bgm_path: Optional[str] = None
        bgm_names: list[str] = []
        if bgm_ids:
            await repo.update_progress(
                job_id=job_id,
                status="processing",
                progress_step=f"Đang tải & ghép playlist {len(bgm_ids)} bài nhạc nền...",
                progress_percent=86,
            )
            custom_bgm_path, bgm_names, _ = await prepare_bgm_playlist(bgm_ids, temp_dir)

        # Bước 6: Render ghép video bằng FFmpeg (ưu tiên NVENC GPU sau khi đã xả sạch VRAM ASR/TTS)
        await repo.update_progress(
            job_id=job_id, status="processing", progress_step="Đang render video thành phẩm & ghép phụ đề/âm thanh...", progress_percent=90, bgm_names=bgm_names or None
        )
        await notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": "Đang render video thành phẩm & ghép phụ đề/âm thanh...", "percent": 90, "status": "processing"})
        rendered_mp4 = str(settings.DUBBING_OUTPUT_DIR / f"final_{job_id}.mp4")
        async with VRAMLeaseManager.lease(f"ffmpeg_mix:{job_id}", release_before=True, release_after=True):
            await asyncio.to_thread(
                DubbingVideoMixer.mix_video,
                video_path=video_for_mix,
                output_path=rendered_mp4,
                mode=mode,
                subtitle_path=ass_path,
                dubbed_audio_path=dubbed_audio_path,
                bgm_volume=float(payload_data.get("bgm_volume", 0.18)),
                voice_volume=float(payload_data.get("voice_volume", 1.0)),
                bgm_path=custom_bgm_path,
                bgm_loop=bgm_loop,
                remove_subtitles_box=remove_subtitles_box,
                warp_map=warp_map,
                keep_orig_audio=bool(payload_data.get("keep_orig_audio", True)),
                orig_audio_volume=float(payload_data.get("orig_audio_volume", 0.90) if payload_data.get("orig_audio_volume") is not None else 0.90),
                orig_audio_duck_volume=float(payload_data.get("orig_audio_duck_volume", 0.18) if payload_data.get("orig_audio_duck_volume") is not None else 0.18),
            )

        # Bước 7: Tải lên Cloudinary CDN
        await repo.update_progress(
            job_id=job_id, status="processing", progress_step="Đang tải video thành phẩm lên Cloudinary CDN...", progress_percent=95
        )
        await notify_user(user_id, "DUBBING_PROGRESS", {"job_id": job_id, "step": "Đang tải video thành phẩm lên Cloudinary CDN...", "percent": 95, "status": "processing"})
        c_url: Optional[str] = None
        c_public_id: Optional[str] = None
        try:
            c_res = await FastCloudinaryService.upload_large_file(rendered_mp4, filename=f"final_{job_id}.mp4", folder="video_ai/dubbed_videos", resource_type="video")
            if c_res and c_res.get("secure_url"):
                c_url = str(c_res["secure_url"])
                c_public_id = str(c_res.get("public_id") or "") or None
                final_video_url = c_url
        except Exception as c_err:
            logger.warning(f"Upload Cloudinary thất bại, dùng local link: {c_err}")

        # Bước 8: Hoàn thành 100%
        warp_sum = warp_map.to_summary() if (warp_map and not warp_map.is_identity) else {}
        await repo.update_progress(
            job_id=job_id, status="completed", progress_step="Hoàn thành xuất sắc 100%!",
            progress_percent=100, output_video_url=final_video_url, cloudinary_url=c_url,
            cloudinary_public_id=c_public_id,
            bgm_names=bgm_names,
            subtitle_srt_url=f"/api/v1/creator/dubbing/download/sub_{job_id}.srt",
            subtitle_ass_url=f"/api/v1/creator/dubbing/download/sub_{job_id}.ass",
            segments=final_paced_segments, segments_count=len(final_paced_segments),
            warped_duration_sec=warp_sum.get("warped_duration_sec"),
            avg_video_speed=warp_sum.get("avg_video_speed"),
        )
        await notify_user(user_id, "DUBBING_COMPLETED", {"job_id": job_id, "video_url": final_video_url, "status": "completed"})
        await DubbingNotifier.notify_completed(user_id, job_id, title, final_video_url, cover_url)
        logger.info(f"Dubbing Job {job_id} hoàn tất 100%!")

    except Exception as exc:
        err_msg = str(exc)
        logger.error(f"Dubbing Job {job_id} thất bại: {err_msg}", exc_info=True)
        await repo.update_progress(
            job_id=job_id, status="failed", progress_step=f"Thất bại: {err_msg[:120]}", progress_percent=0, error_message=err_msg
        )
        await notify_user(user_id, "DUBBING_FAILED", {"job_id": job_id, "error": err_msg, "status": "failed"})
        await DubbingNotifier.notify_failed(user_id, job_id, err_msg, title)
    finally:
        VRAMLeaseManager.release_all_gpu_models(reason=f"worker_finally:{job_id}")
        shutil.rmtree(temp_dir, ignore_errors=True)

