"""
Integration tests cho Public Social Connect (Facebook Fanpage & TikTok OAuth v2 không cần đăng nhập).
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

BE_DIR = Path(__file__).resolve().parents[2]
TEST_CUR_DIR = Path(__file__).resolve().parent
for _p in (str(BE_DIR), str(TEST_CUR_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from fake_mongo import FakeMongoDatabase  # noqa: E402
from src.core import database_mongo  # noqa: E402
from src.modules.creator.tiktok import repository as tiktok_repo_mod  # noqa: E402
from src.modules.creator.tiktok import router as tiktok_router_mod  # noqa: E402
from src.modules.shared.social_public import repository as public_repo_mod  # noqa: E402
from src.modules.shared.social_public.router import social_public_router  # noqa: E402
from src.modules.shared.social_public.service import resolve_tiktok_redirect_path  # noqa: E402


def _make_client(fake_db: FakeMongoDatabase) -> TestClient:
    database_mongo.MongoDBManager.get_database = classmethod(lambda cls: fake_db)
    database_mongo.get_mongo_db = lambda: fake_db
    public_repo_mod.get_mongo_db = lambda: fake_db
    tiktok_repo_mod.get_mongo_db = lambda: fake_db

    app = FastAPI()
    app.include_router(social_public_router, prefix="/api/v1")
    app.include_router(tiktok_router_mod.tiktok_router, prefix="/api/v1/creator")
    return TestClient(app)


class TestPublicSocialConnect(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeMongoDatabase()
        self.client = _make_client(self.db)
        self.session_id = "pub_reviewer_123456"

    def test_empty_facebook_status_without_login(self) -> None:
        res = self.client.get(
            "/api/v1/public/social/facebook/token-status",
            params={"session_id": self.session_id},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertFalse(body["is_valid"])
        self.assertFalse(body["has_token"])

    def test_reject_invalid_session_id(self) -> None:
        res = self.client.get(
            "/api/v1/public/social/facebook/pages",
            params={"session_id": "bad$id_1234"},
        )
        self.assertEqual(res.status_code, 400)

    @patch(
        "src.modules.shared.social_public.service.fetch_pages_for_user_token",
        new_callable=AsyncMock,
    )
    @patch(
        "src.modules.shared.social_public.service.FacebookTokenHelper.exchange_to_long_lived_token",
        new_callable=AsyncMock,
    )
    def test_facebook_connect_list_and_disconnect(
        self, mock_exchange: AsyncMock, mock_fetch_pages: AsyncMock
    ) -> None:
        mock_exchange.return_value = {"access_token": "long_tok_999", "expires_days": 60.0}
        mock_fetch_pages.return_value = [
            {
                "id": "pg_101",
                "name": "GN Official Page",
                "category": "Media",
                "picture_url": "https://example.com/p.png",
                "fan_count": 320,
                "followers_count": 510,
                "access_token": "secret_page_tok",
            }
        ]

        with patch("src.modules.shared.social_public.service.settings.FB_APP_SECRET", "sec_1"):
            connect_res = self.client.post(
                "/api/v1/public/social/facebook/connect",
                json={"session_id": self.session_id, "user_token": "short_user_token_abc"},
            )

        self.assertEqual(connect_res.status_code, 200)
        payload = connect_res.json()
        self.assertTrue(payload["success"])
        self.assertEqual(payload["pages_count"], 1)
        self.assertEqual(payload["pages"][0]["access_token"], "")

        pages_res = self.client.get(
            "/api/v1/public/social/facebook/pages",
            params={"session_id": self.session_id},
        )
        self.assertEqual(pages_res.status_code, 200)
        self.assertEqual(pages_res.json()[0]["name"], "GN Official Page")
        self.assertEqual(pages_res.json()[0]["access_token"], "")

        del_res = self.client.delete(
            "/api/v1/public/social/facebook/session",
            params={"session_id": self.session_id},
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(del_res.json()["status"], "success")

        after_pages = self.client.get(
            "/api/v1/public/social/facebook/pages",
            params={"session_id": self.session_id},
        )
        self.assertEqual(after_pages.json(), [])

    def test_public_tiktok_auth_url_and_callback_redirect(self) -> None:
        with patch("src.modules.creator.tiktok.service.settings.TIKTOK_CLIENT_KEY", "tk_key_1"):
            res = self.client.get(
                "/api/v1/public/social/tiktok/auth-url",
                params={"session_id": self.session_id, "fe_origin": "https://nguyen-video.vercel.app"},
            )
        self.assertEqual(res.status_code, 200)
        auth_url = res.json()["auth_url"]
        self.assertIn("public%3Apub_reviewer_123456___https%3A%2F%2Fnguyen-video.vercel.app___%2Fconnect%2Ftiktok", auth_url)

        with patch.object(
            tiktok_router_mod.service,
            "handle_callback",
            new_callable=AsyncMock,
            return_value={"channel_id": "open_1", "display_name": "Creator Demo"},
        ) as mock_cb:
            cb_res = self.client.get(
                "/api/v1/creator/tiktok/callback",
                params={
                    "code": "auth_code_1",
                    "state": f"public:{self.session_id}___https://nguyen-video.vercel.app___/connect/tiktok",
                },
                follow_redirects=False,
            )
            mock_cb.assert_awaited_once_with(code="auth_code_1", user_id=f"public:{self.session_id}")
        self.assertEqual(cb_res.status_code, 307)
        self.assertEqual(
            cb_res.headers["location"],
            "https://nguyen-video.vercel.app/connect/tiktok?tiktok_connected=true",
        )

    def test_resolve_tiktok_redirect_path_blocks_arbitrary_redirect(self) -> None:
        self.assertEqual(resolve_tiktok_redirect_path("/connect/tiktok"), "/connect/tiktok")
        self.assertEqual(resolve_tiktok_redirect_path("//evil.com"), "/creator/tiktok")
        self.assertEqual(resolve_tiktok_redirect_path("/admin"), "/creator/tiktok")
