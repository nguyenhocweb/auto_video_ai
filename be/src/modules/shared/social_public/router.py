import logging
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from src.modules.creator.facebook.schemas import (
    FacebookPageItem,
    FacebookPostItem,
    FacebookVideoItem,
    TokenStatusResponse,
)
from src.modules.creator.tiktok.schemas import (
    TikTokAuthUrlResponse,
    TikTokChannelListResponse,
    TikTokVideoListResponse,
)
from src.modules.shared.social_public.schemas import (
    PublicDisconnectResponse,
    PublicFacebookConnectRequest,
    PublicFacebookConnectResponse,
)
from src.modules.shared.social_public.service import SocialPublicService

logger = logging.getLogger("social_public_router")

social_public_router = APIRouter(
    prefix="/public/social",
    tags=["Public - Social Channel Connect"],
)


def _service() -> SocialPublicService:
    return SocialPublicService()


@social_public_router.get("/facebook/token-status", response_model=TokenStatusResponse)
async def get_public_facebook_token_status(session_id: str = Query(..., min_length=8, max_length=64)):
    """Kiểm tra trạng thái kết nối Facebook của phiên làm việc công khai."""
    return await _service().get_facebook_token_status(session_id=session_id)


@social_public_router.post("/facebook/connect", response_model=PublicFacebookConnectResponse)
async def connect_public_facebook(req: PublicFacebookConnectRequest):
    """Kết nối Fanpage bằng Access Token cho phiên làm việc công khai."""
    try:
        return await _service().connect_facebook(session_id=req.session_id, user_token=req.user_token)
    except HTTPException:
        raise
    except Exception as ex:
        logger.error(f"Lỗi kết nối Facebook công khai: {ex}")
        raise HTTPException(status_code=400, detail=str(ex))


@social_public_router.get("/facebook/pages", response_model=List[FacebookPageItem])
async def get_public_facebook_pages(
    session_id: str = Query(..., min_length=8, max_length=64),
    force_refresh: bool = Query(False),
):
    """Lấy danh sách Fanpage đã kết nối trong phiên làm việc công khai."""
    return await _service().get_facebook_pages(session_id=session_id, force_refresh=force_refresh)


@social_public_router.get("/facebook/pages/{page_id}/videos", response_model=List[FacebookVideoItem])
async def get_public_facebook_page_videos(
    page_id: str,
    session_id: str = Query(..., min_length=8, max_length=64),
    limit: int = Query(20, ge=1, le=50),
):
    """Lấy danh sách video công khai của Fanpage đã kết nối."""
    return await _service().get_facebook_page_videos(session_id=session_id, page_id=page_id, limit=limit)


@social_public_router.get("/facebook/pages/{page_id}/posts", response_model=List[FacebookPostItem])
async def get_public_facebook_page_posts(
    page_id: str,
    session_id: str = Query(..., min_length=8, max_length=64),
    limit: int = Query(20, ge=1, le=50),
):
    """Lấy danh sách bài viết của Fanpage đã kết nối."""
    return await _service().get_facebook_page_posts(session_id=session_id, page_id=page_id, limit=limit)


@social_public_router.delete("/facebook/session", response_model=PublicDisconnectResponse)
async def disconnect_public_facebook_session(session_id: str = Query(..., min_length=8, max_length=64)):
    """Ngắt kết nối và xóa toàn bộ token Facebook trong phiên hiện tại."""
    deleted = await _service().disconnect_facebook_session(session_id=session_id)
    return PublicDisconnectResponse(
        status="success" if deleted else "noop",
        message="Đã ngắt kết nối và xóa dữ liệu phiên Facebook." if deleted else "Không tìm thấy phiên kết nối.",
    )


@social_public_router.get("/tiktok/auth-url", response_model=TikTokAuthUrlResponse)
async def get_public_tiktok_auth_url(
    session_id: str = Query(..., min_length=8, max_length=64),
    scope: Optional[str] = Query(None),
    fe_origin: Optional[str] = Query(None),
):
    """Khởi tạo đường dẫn ủy quyền TikTok OAuth v2 không cần đăng nhập tài khoản nội bộ."""
    try:
        url = _service().get_tiktok_auth_url(session_id=session_id, fe_origin=fe_origin, scope=scope)
        return TikTokAuthUrlResponse(auth_url=url)
    except HTTPException:
        raise
    except Exception as ex:
        logger.error(f"Lỗi tạo URL OAuth TikTok công khai: {ex}")
        raise HTTPException(status_code=400, detail=str(ex))


@social_public_router.get("/tiktok/channels", response_model=TikTokChannelListResponse)
async def get_public_tiktok_channels(session_id: str = Query(..., min_length=8, max_length=64)):
    """Lấy danh sách Kênh TikTok đã ủy quyền trong phiên công khai."""
    return await _service().get_tiktok_channels(session_id=session_id)


@social_public_router.get("/tiktok/channels/{channel_id}/videos", response_model=TikTokVideoListResponse)
async def get_public_tiktok_channel_videos(
    channel_id: str,
    session_id: str = Query(..., min_length=8, max_length=64),
    max_count: int = Query(20, ge=1, le=50),
):
    """Lấy danh sách video công khai của Kênh TikTok trong phiên công khai."""
    return await _service().get_tiktok_channel_videos(
        session_id=session_id, channel_id=channel_id, max_count=max_count
    )


@social_public_router.delete("/tiktok/channels/{channel_id}", response_model=PublicDisconnectResponse)
async def disconnect_public_tiktok_channel(
    channel_id: str,
    session_id: str = Query(..., min_length=8, max_length=64),
):
    """Hủy liên kết Kênh TikTok khỏi phiên công khai."""
    deleted = await _service().disconnect_tiktok_channel(session_id=session_id, channel_id=channel_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Không tìm thấy kênh TikTok để hủy liên kết.")
    return PublicDisconnectResponse(status="success", message="Đã hủy liên kết kênh TikTok thành công.")
