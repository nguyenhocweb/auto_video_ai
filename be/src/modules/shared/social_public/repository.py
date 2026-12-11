from typing import Any, Dict, List, Optional
from src.core.database_mongo import get_mongo_db
from src.core.utils.date_utils import get_vn_now, to_vn_iso


class SocialPublicRepository:
    """Repository lưu trữ phiên kết nối Facebook công khai cô lập theo session_id."""

    def __init__(self) -> None:
        self.db = get_mongo_db()
        self.fb_col = self.db["public_facebook_connections"]

    async def upsert_facebook_session(
        self,
        session_id: str,
        user_token: str,
        pages: List[Dict[str, Any]],
        is_long_lived: bool = False,
        days_valid: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Lưu hoặc cập nhật thông tin token và danh sách Fanpage cho một phiên công khai."""
        now = to_vn_iso(get_vn_now())
        doc: Dict[str, Any] = {
            "session_id": session_id,
            "user_token": user_token,
            "pages": pages,
            "is_long_lived": is_long_lived,
            "days_valid": days_valid,
            "updated_at": now,
        }
        existing = await self.fb_col.find_one({"session_id": session_id})
        if existing:
            await self.fb_col.update_one({"session_id": session_id}, {"$set": doc})
            merged = dict(existing)
            merged.update(doc)
            return merged

        insert_doc = {**doc, "created_at": now}
        await self.fb_col.insert_one(insert_doc)
        return insert_doc

    async def get_facebook_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Lấy thông tin phiên kết nối Facebook theo session_id."""
        doc = await self.fb_col.find_one({"session_id": session_id})
        return dict(doc) if doc else None

    async def update_facebook_pages(
        self,
        session_id: str,
        pages: List[Dict[str, Any]],
    ) -> None:
        """Cập nhật danh sách Fanpage đã đồng bộ cho session_id."""
        await self.fb_col.update_one(
            {"session_id": session_id},
            {"$set": {"pages": pages, "updated_at": to_vn_iso(get_vn_now())}},
        )

    async def delete_facebook_session(self, session_id: str) -> bool:
        """Ngắt kết nối và xóa toàn bộ token/Fanpage của session_id khỏi MongoDB."""
        existing = await self.fb_col.find_one({"session_id": session_id})
        if not existing:
            return False
        await self.fb_col.delete_many({"session_id": session_id})
        return True
