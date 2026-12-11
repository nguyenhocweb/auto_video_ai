import re
import logging
from typing import List, Optional
from fastapi import HTTPException

from src.core.config import settings
from src.core.engines.facebook.facebook_reels_publisher import FacebookReelsPublisher
from src.core.engines.facebook.facebook_token_helper import FacebookTokenHelper
from src.modules.creator.facebook.schemas import (
    FacebookPageItem,
    FacebookPostItem,
    FacebookVideoItem,
    TokenStatusResponse,
)
from src.modules.creator.tiktok.schemas import (
    TikTokChannelListResponse,
    TikTokVideoListResponse,
)
from src.modules.creator.tiktok.service import TikTokService
from src.modules.shared.social_public.fb_helper import (
    build_token_status_response,
    fetch_pages_for_user_token,
    inspect_token_safe,
    sanitize_public_pages,
)
from src.modules.shared.social_public.repository import SocialPublicRepository
from src.modules.shared.social_public.schemas import PublicFacebookConnectResponse

logger = logging.getLogger("social_public_service")

_SESSION_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{8,64}$")
_ALLOWED_TIKTOK_PATHS = {"/connect/tiktok", "/creator/tiktok"}


def validate_session_id(session_id: str) -> str:
    """Chuẩn hóa và xác thực session_id công khai để cô lập dữ liệu từng phiên."""
    clean = (session_id or "").strip()
    if not _SESSION_PATTERN.match(clean):
        raise HTTPException(
            status_code=400,
            detail="Mã phiên không hợp lệ. Vui lòng tải lại trang để khởi tạo phiên mới.",
        )
    return clean


def resolve_tiktok_redirect_path(fe_path: Optional[str]) -> str:
    """Chỉ cho phép đường dẫn nội bộ an toàn sau khi TikTok OAuth callback."""
    clean = (fe_path or "").strip()
    return clean if clean in _ALLOWED_TIKTOK_PATHS else "/creator/tiktok"


class SocialPublicService:
    """Dịch vụ công khai phục vụ kết nối và kiểm tra kênh Facebook / TikTok không cần đăng nhập."""

    def __init__(self) -> None:
        self.repo = SocialPublicRepository()
        self.tiktok_service = TikTokService()

    @staticmethod
    def _tiktok_user_key(session_id: str) -> str:
        return f"public:{validate_session_id(session_id)}"

    async def get_facebook_token_status(self, session_id: str) -> TokenStatusResponse:
        clean_id = validate_session_id(session_id)
        doc = await self.repo.get_facebook_session(clean_id)
        if not doc or not doc.get("user_token"):
            return TokenStatusResponse(
                is_valid=False,
                has_token=False,
                error=None,
                expires_at_formatted="Chưa kết nối Token",
                token_type_label="Chưa kết nối",
            )
        info = await inspect_token_safe(doc["user_token"])
        return build_token_status_response(doc, info)

    async def connect_facebook(self, session_id: str, user_token: str) -> PublicFacebookConnectResponse:
        clean_id = validate_session_id(session_id)
        token_to_use = user_token.strip()
        is_long_lived = False
        days_valid: Optional[float] = None

        if getattr(settings, "FB_APP_SECRET", "").strip():
            try:
                ex_res = await FacebookTokenHelper.exchange_to_long_lived_token(token_to_use)
                if ex_res.get("access_token"):
                    token_to_use = ex_res["access_token"]
                    days_valid = ex_res.get("expires_days", 60.0)
                    is_long_lived = True
            except Exception as ex:
                logger.info(f"Bỏ qua bước đổi Long-Lived Token: {ex}")

        raw_pages = await fetch_pages_for_user_token(token_to_use)
        await self.repo.upsert_facebook_session(
            session_id=clean_id,
            user_token=token_to_use,
            pages=raw_pages,
            is_long_lived=is_long_lived,
            days_valid=days_valid,
        )
        sanitized = sanitize_public_pages(raw_pages)
        msg = (
            f"Đã kết nối {len(sanitized)} Fanpage và gia hạn token {int(days_valid or 60)} ngày."
            if is_long_lived
            else f"Đã kết nối thành công {len(sanitized)} Fanpage qua Meta Graph API."
        )
        return PublicFacebookConnectResponse(
            success=True,
            message=msg,
            is_long_lived=is_long_lived,
            days_valid=days_valid,
            pages_count=len(sanitized),
            pages=sanitized,
        )

    async def get_facebook_pages(self, session_id: str, force_refresh: bool = False) -> List[FacebookPageItem]:
        clean_id = validate_session_id(session_id)
        doc = await self.repo.get_facebook_session(clean_id)
        if not doc:
            return []
        if force_refresh and doc.get("user_token"):
            try:
                raw_pages = await fetch_pages_for_user_token(doc["user_token"])
                await self.repo.update_facebook_pages(clean_id, raw_pages)
                return sanitize_public_pages(raw_pages)
            except Exception as ex:
                logger.warning(f"Lỗi làm mới danh sách Fanpage công khai: {ex}")
        return sanitize_public_pages(doc.get("pages", []))

    async def _find_page_token(self, session_id: str, page_id: str) -> Optional[str]:
        doc = await self.repo.get_facebook_session(validate_session_id(session_id))
        if not doc:
            return None
        for p in doc.get("pages", []):
            if str(p.get("id")) == str(page_id):
                return p.get("access_token") or doc.get("user_token")
        return None

    async def get_facebook_page_videos(self, session_id: str, page_id: str, limit: int = 20) -> List[FacebookVideoItem]:
        token = await self._find_page_token(session_id, page_id)
        if not token:
            return []
        raw_videos = await FacebookReelsPublisher.get_page_videos(page_id=page_id, access_token=token, limit=limit)
        return [FacebookVideoItem(**v) for v in raw_videos]

    async def get_facebook_page_posts(self, session_id: str, page_id: str, limit: int = 20) -> List[FacebookPostItem]:
        token = await self._find_page_token(session_id, page_id)
        if not token:
            return []
        raw_posts = await FacebookReelsPublisher.get_page_posts(page_id=page_id, access_token=token, limit=limit)
        return [FacebookPostItem(**p) for p in raw_posts]

    async def disconnect_facebook_session(self, session_id: str) -> bool:
        return await self.repo.delete_facebook_session(validate_session_id(session_id))

    def get_tiktok_auth_url(self, session_id: str, fe_origin: Optional[str], scope: Optional[str]) -> str:
        user_key = self._tiktok_user_key(session_id)
        origin = (fe_origin or settings.FRONTEND_URL).rstrip("/")
        state = f"{user_key}___{origin}___/connect/tiktok"
        target_scope = scope or "user.info.basic,user.info.profile,user.info.stats,video.list"
        return self.tiktok_service.get_auth_url(user_id=state, scope=target_scope)

    async def get_tiktok_channels(self, session_id: str) -> TikTokChannelListResponse:
        return await self.tiktok_service.get_channels(user_id=self._tiktok_user_key(session_id))

    async def get_tiktok_channel_videos(
        self, session_id: str, channel_id: str, max_count: int = 20
    ) -> TikTokVideoListResponse:
        return await self.tiktok_service.get_channel_videos(
            user_id=self._tiktok_user_key(session_id), channel_id=channel_id, max_count=max_count
        )

    async def disconnect_tiktok_channel(self, session_id: str, channel_id: str) -> bool:
        return await self.tiktok_service.disconnect_channel(
            user_id=self._tiktok_user_key(session_id), channel_id=channel_id
        )
