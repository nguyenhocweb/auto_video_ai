import asyncio
import logging
import os
import shutil
import subprocess
import urllib.request
from pathlib import Path
from typing import Optional, Tuple

from src.core.engines.douyin.extractor import DouyinExtractor

logger = logging.getLogger("dubbing_media_fetcher")


async def fetch_source_video_with_audio(
    job_id: str,
    raw_url: str,
    default_title: str,
    temp_dir: Path,
) -> Tuple[str, str, Optional[str]]:
    """Tải video gốc từ Douyin/CDN và tự động ghép luồng nhạc DASH nếu video không có track âm thanh."""
    title = default_title
    cover_url: Optional[str] = None
    music_url: Optional[str] = None
    local_video = str(temp_dir / f"orig_{job_id}.mp4")
    clean_url = raw_url.strip()

    if "douyin.com" in clean_url or "iesdouyin.com" in clean_url:
        res = await DouyinExtractor.extract_no_watermark_video(clean_url)
        douyin_video_url = res.get("video_url")
        music_url = res.get("music_url")
        title = str(res.get("title", title))
        cover_url = res.get("cover_url")
        if not douyin_video_url:
            raise RuntimeError("Không thể bóc tách luồng video sạch từ Douyin.")
        clean_url = str(douyin_video_url)

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        ),
        "Referer": "https://www.douyin.com/",
    }
    for attempt in range(3):
        try:
            req = urllib.request.Request(clean_url, headers=headers)
            with urllib.request.urlopen(req, timeout=90) as resp, open(local_video, "wb") as f_out:
                shutil.copyfileobj(resp, f_out)
            if os.path.exists(local_video) and os.path.getsize(local_video) > 50000:
                break
        except Exception as dl_err:
            if attempt == 2:
                raise RuntimeError(f"Tải video từ CDN thất bại: {dl_err}")
            await asyncio.sleep(2)

    if not os.path.exists(local_video) or os.path.getsize(local_video) < 50000:
        raise RuntimeError("File video tải về từ CDN bị rỗng hoặc lỗi mạng. Vui lòng bấm Thử Lại.")

    chk_cmd = ["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name", "-of", "csv=p=0", local_video]
    has_audio = bool(subprocess.run(chk_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.strip())
    if not has_audio and music_url:
        local_music = str(temp_dir / f"music_{job_id}.mp3")
        try:
            m_req = urllib.request.Request(music_url, headers=headers)
            with urllib.request.urlopen(m_req, timeout=60) as m_resp, open(local_music, "wb") as m_out:
                shutil.copyfileobj(m_resp, m_out)
            if os.path.exists(local_music) and os.path.getsize(local_music) > 1000:
                mux_vid = str(temp_dir / f"muxed_{job_id}.mp4")
                mux_cmd = ["ffmpeg", "-y", "-i", local_video, "-i", local_music, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", mux_vid]
                if subprocess.run(mux_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).returncode == 0:
                    local_video = mux_vid
                    logger.info(f"Đã ghép thành công âm thanh vào video {job_id}!")
        except Exception as mux_err:
            logger.warning(f"Lỗi ghép audio phụ: {mux_err}")

    return local_video, title, cover_url


def cleanup_dubbing_local_outputs(job_id: str, output_dir: Path) -> None:
    """Dọn sạch các file MP4/SRT/ASS cục bộ gắn với job_id khi người dùng xóa."""
    for fname in (
        f"final_{job_id}.mp4",
        f"rendered_{job_id}.mp4",
        f"cleaned_{job_id}.mp4",
        f"sub_{job_id}.srt",
        f"sub_{job_id}.ass",
    ):
        target = output_dir / fname
        if target.exists():
            try:
                target.unlink()
            except OSError as exc:
                logger.warning(f"Không thể xóa file local {target}: {exc}")
