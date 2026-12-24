import shutil
import asyncio
import logging
import uuid
from typing import Dict, Any, Optional

from src.core.config import settings
from src.core.engines.dubbing.translator import DubbingTranslator
from src.core.engines.dubbing.subtitle_remover import SubtitleRemover
from src.modules.creator.dubbing.dubbing_media_fetcher import cleanup_dubbing_local_outputs
from src.modules.creator.dubbing.dubbing_render_helper import (
    ensure_local_media_file,
    execute_render_pipeline,
    resolve_source_for_transcribe,
)
from src.modules.creator.dubbing.schemas import (
    DubbingBlurBoxSchema,
    DubbingPreviewSourceRequest,
    DubbingPreviewSourceResponse,
    DubbingTranscribeRequest,
    DubbingTranscribeResponse,
    DubbingTranslateRequest,
    DubbingTranslateResponse,
    DubbingRenderRequest,
    AutoDubbingFromUrlRequest,
    DubbingCleanVideoRequest,
    DubbingJobResponse,
    SubtitleSegmentSchema,
)
from src.modules.creator.dubbing.repository import DubbingMongoRepository
from src.modules.creator.dubbing.gemini_keys_repository import GeminiKeysMongoRepository
from src.modules.shared.cloudinary.service import FastCloudinaryService

logger = logging.getLogger("dubbing_service")


class DubbingService:
    """Service điều phối toàn bộ chu trình xử lý Vietsub & Dubbing Thuyết Minh đa chế độ."""

    def __init__(self, repo: Optional[DubbingMongoRepository] = None):
        self.repo = repo or DubbingMongoRepository()
        settings.DUBBING_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    async def enqueue_auto_dubbing_from_url(
        self, payload: AutoDubbingFromUrlRequest, user_id: str
    ) -> DubbingJobResponse:
        """Đưa yêu cầu Vietsub & Thuyết Minh tự động từ URL vào hàng đợi chạy ngầm."""
        from src.modules.creator.dubbing.dubbing_queue_manager import DubbingQueueManager

        job = await self.repo.create_job({
            "user_id": user_id,
            "video_url": payload.url,
            "source_url": payload.url,
            "title": payload.title or "Đang phân tích link...",
            "mode": payload.mode,
            "voice_source": payload.voice_source,
            "voice_preset": payload.voice_preset,
            "voice_profile_id": payload.voice_profile_id,
            "voice_name": payload.voice_name,
            "remove_subtitles": payload.remove_subtitles,
            "blur_mode": payload.blur_mode,
            "manual_blur_boxes": [b.model_dump() for b in payload.manual_blur_boxes],
            "blur_radius": payload.blur_radius,
            "bgm_volume": payload.bgm_volume,
            "voice_volume": payload.voice_volume,
            "bgm_ids": list(payload.bgm_ids or []),
            "bgm_loop": bool(payload.bgm_loop),
            "adaptive_video_speed": bool(payload.adaptive_video_speed),
            "min_video_speed": float(payload.min_video_speed),
            "keep_orig_audio": bool(payload.keep_orig_audio),
            "orig_audio_volume": float(payload.orig_audio_volume),
            "orig_audio_duck_volume": float(payload.orig_audio_duck_volume),
            "style_preset": payload.style_preset,
            "translation_mode": payload.translation_mode,
            "status": "pending",
            "progress_step": "Đang chờ vào hàng đợi...",
            "progress_percent": 0,
        })
        queue_mgr = DubbingQueueManager.get_instance()
        await queue_mgr.enqueue_auto_dubbing_task(job["id"], user_id, payload.model_dump())
        return DubbingJobResponse(**job)

    async def delete_job(self, job_id: str, user_id: str) -> bool:
        """Xóa tác vụ thuộc quyền sở hữu của người dùng kèm Cloudinary & file cục bộ."""
        job = await self.repo.get_job_by_id(job_id, user_id)
        if not job:
            return False
        deleted = await self.repo.delete_job(job_id, user_id)
        if deleted:
            pub_id = job.get("cloudinary_public_id")
            if pub_id:
                try:
                    await FastCloudinaryService.delete_asset(str(pub_id), resource_type="video")
                except Exception as exc:
                    logger.warning(f"Không thể xóa Cloudinary asset ({pub_id}): {exc}")
            cleanup_dubbing_local_outputs(job_id, settings.DUBBING_OUTPUT_DIR)
        return deleted

    async def retry_job(self, job_id: str, user_id: str) -> Optional[DubbingJobResponse]:
        """Thử lại tác vụ vietsub / dubbing theo job_id."""
        from src.modules.creator.dubbing.dubbing_queue_manager import DubbingQueueManager

        queue_mgr = DubbingQueueManager.get_instance()
        job = await queue_mgr.retry_job(job_id, user_id)
        return DubbingJobResponse(**job) if job else None

    async def preview_source_video(self, payload: DubbingPreviewSourceRequest) -> DubbingPreviewSourceResponse:
        """Tải nhanh video về máy (cache /download/src_xxx.mp4) để giao diện phát trực tiếp & kéo thả khung mờ."""
        from src.core.engines.dubbing.blur_box_helper import probe_video_meta

        temp_dir = settings.TEMP_DIR / f"preview_{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(parents=True, exist_ok=True)
        try:
            local_vid, vid_title, vid_cover, resolved_url = await resolve_source_for_transcribe(payload.video_url, temp_dir)
            meta = await asyncio.to_thread(probe_video_meta, local_vid)
            ymin_r, ymax_r, _mv = await asyncio.to_thread(SubtitleRemover.detect_subtitle_region, local_vid, None, 8)
            suggested = [
                DubbingBlurBoxSchema(xmin=0.06, ymin=round(ymin_r, 3), xmax=0.94, ymax=round(ymax_r, 3), blur_radius=22, always_on=True)
            ]
            return DubbingPreviewSourceResponse(
                resolved_video_url=resolved_url or payload.video_url,
                title=vid_title,
                cover_url=vid_cover,
                width=int(meta.get("width") or 0),
                height=int(meta.get("height") or 0),
                duration=float(meta.get("duration") or 0.0),
                suggested_boxes=suggested,
            )
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    async def transcribe_video(self, payload: DubbingTranscribeRequest) -> DubbingTranscribeResponse:
        """Nhận diện lời thoại video gốc bằng Faster-Whisper (hỗ trợ cả link Douyin & MP4)."""
        from src.core.engines.dubbing.transcriber import DubbingTranscriber

        temp_dir = settings.TEMP_DIR / f"transcribe_{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(parents=True, exist_ok=True)
        try:
            local_video, vid_title, vid_cover, resolved_url = await resolve_source_for_transcribe(
                payload.video_url, temp_dir
            )
            segments_raw = await asyncio.to_thread(
                DubbingTranscriber.transcribe,
                media_path=local_video,
                language=payload.language,
                model_size=payload.model_size,
            )
            segments = [SubtitleSegmentSchema(**seg) for seg in segments_raw]
            total_duration = segments[-1].end if segments else 0.0
            return DubbingTranscribeResponse(
                video_url=resolved_url or payload.video_url,
                resolved_video_url=resolved_url,
                title=vid_title,
                cover_url=vid_cover,
                total_segments=len(segments),
                duration_total=total_duration,
                segments=segments,
            )
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    async def translate_segments(self, payload: DubbingTranslateRequest) -> DubbingTranslateResponse:
        """Dịch nội dung các đoạn phụ đề sang tiếng Việt (mặc định Đầu não AI Local 0 API Key)."""
        from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager

        raw_list = [s.model_dump() for s in payload.segments]
        eff_mode = (payload.translation_mode or getattr(settings, "AI_TRANSLATION_MODE", "local_agent")).strip().lower()

        if eff_mode == "cloud_pool":
            active_keys = await GeminiKeysMongoRepository().get_active_keys()
            updated_raw = await asyncio.to_thread(
                DubbingTranslator.translate_segments,
                segments=raw_list,
                source_lang=payload.source_lang,
                target_lang=payload.target_lang,
                gemini_keys=active_keys,
                translation_mode="cloud_pool",
                video_title=payload.video_title,
            )
            return DubbingTranslateResponse(segments=[SubtitleSegmentSchema(**s) for s in updated_raw])

        async with VRAMLeaseManager.lease("local_brain_api", release_before=True, release_after=True):
            updated_raw = await asyncio.to_thread(
                DubbingTranslator.translate_segments,
                segments=raw_list,
                source_lang=payload.source_lang,
                target_lang=payload.target_lang,
                translation_mode="local_agent",
                style_preset=payload.style_preset,
                video_title=payload.video_title,
            )
        return DubbingTranslateResponse(segments=[SubtitleSegmentSchema(**s) for s in updated_raw])

    async def clean_video_subtitles(self, payload: DubbingCleanVideoRequest, user_id: str) -> DubbingJobResponse:
        """Xóa sạch phụ đề cứng gốc khỏi video bằng AI Inpainting độc lập."""
        job = await self.repo.create_job({
            "user_id": user_id,
            "video_url": payload.video_url,
            "mode": "clean_subtitles",
        })
        job_id = job["id"]
        temp_dir = settings.TEMP_DIR / f"clean_{job_id}"
        temp_dir.mkdir(parents=True, exist_ok=True)
        try:
            local_video = await asyncio.to_thread(ensure_local_media_file, payload.video_url, temp_dir)
            output_cleaned = str(settings.DUBBING_OUTPUT_DIR / f"cleaned_{job_id}.mp4")
            await asyncio.to_thread(
                SubtitleRemover.clean_video,
                input_video_path=local_video,
                output_video_path=output_cleaned,
                ymin_ratio=payload.ymin_ratio,
                ymax_ratio=payload.ymax_ratio,
            )
            video_url = f"/api/v1/creator/dubbing/download/cleaned_{job_id}.mp4"
            await self.repo.update_progress(job_id=job_id, status="completed", progress_step="Hoàn thành", progress_percent=100, output_video_url=video_url)
            return DubbingJobResponse(id=job_id, user_id=user_id, mode="clean_subtitles", status="completed", output_video_url=video_url, created_at=job.get("created_at", ""))
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    async def render_dubbing_job(self, payload: DubbingRenderRequest, user_id: str) -> DubbingJobResponse:
        """Thực hiện render hoàn chỉnh theo 3 chế độ (vietsub, dubbing, both) kèm BGM playlist & Cloudinary."""
        job = await self.repo.create_job({
            "user_id": user_id,
            "video_url": payload.video_url,
            "source_url": payload.video_url,
            "title": payload.title or "Video Edit Vietsub & Thuyết Minh",
            "cover_url": payload.cover_url,
            "mode": payload.mode,
            "voice_source": payload.voice_source,
            "voice_preset": payload.voice_preset,
            "voice_profile_id": payload.voice_profile_id,
            "remove_subtitles": payload.remove_subtitles,
            "blur_mode": payload.blur_mode,
            "bgm_volume": payload.bgm_volume,
            "voice_volume": payload.voice_volume,
            "bgm_ids": list(payload.bgm_ids or []),
            "bgm_loop": bool(payload.bgm_loop),
            "adaptive_video_speed": bool(payload.adaptive_video_speed),
            "min_video_speed": float(payload.min_video_speed),
            "keep_orig_audio": bool(payload.keep_orig_audio),
            "orig_audio_volume": float(payload.orig_audio_volume),
            "orig_audio_duck_volume": float(payload.orig_audio_duck_volume),
            "segments": [s.model_dump() for s in payload.segments],
        })
        job_id = job["id"]
        try:
            res_video_url, c_url, c_pub_id, bgm_names, srt_url, ass_url, warp_meta = await execute_render_pipeline(job_id, payload)
            w_dur = warp_meta.get("warped_duration_sec") if warp_meta else None
            w_spd = warp_meta.get("avg_video_speed") if warp_meta else None
            await self.repo.update_progress(
                job_id=job_id, status="completed", progress_step="Hoàn thành", progress_percent=100,
                output_video_url=res_video_url, cloudinary_url=c_url, cloudinary_public_id=c_pub_id,
                bgm_names=bgm_names, subtitle_srt_url=srt_url, subtitle_ass_url=ass_url,
                warped_duration_sec=w_dur, avg_video_speed=w_spd,
            )
            return DubbingJobResponse(
                id=job_id, user_id=user_id, title=job.get("title"), cover_url=job.get("cover_url"),
                mode=payload.mode, status="completed", output_video_url=res_video_url, cloudinary_url=c_url,
                cloudinary_public_id=c_pub_id, bgm_ids=list(payload.bgm_ids or []), bgm_loop=payload.bgm_loop,
                bgm_names=bgm_names, adaptive_video_speed=bool(payload.adaptive_video_speed),
                min_video_speed=float(payload.min_video_speed), warped_duration_sec=w_dur, avg_video_speed=w_spd,
                keep_orig_audio=bool(payload.keep_orig_audio), orig_audio_volume=float(payload.orig_audio_volume),
                orig_audio_duck_volume=float(payload.orig_audio_duck_volume),
                subtitle_srt_url=srt_url, subtitle_ass_url=ass_url,
                created_at=job.get("created_at", ""),
            )
        except Exception as exc:
            err_msg = str(exc)
            await self.repo.update_progress(job_id=job_id, status="failed", progress_step=f"Lỗi: {err_msg}", progress_percent=0, error_message=err_msg)
            return DubbingJobResponse(id=job_id, user_id=user_id, mode=payload.mode, status="failed", error_message=err_msg, created_at=job.get("created_at", ""))
