"""
Integration tests cho Bước 4:
- Mặc định AI_TRANSLATION_MODE='local_agent' chạy qua LocalAgentBrain với 0 API Key bên thứ 3.
- Endpoint GET /api/v1/creator/dubbing/local-brain/status và POST /api/v1/creator/dubbing/translate.
- ContentTranslator ưu tiên LocalLLMClient trước khi đụng REST ngoài.
"""
from __future__ import annotations

import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.config import settings  # noqa: E402
from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain  # noqa: E402
from src.core.engines.dubbing.local_llm_client import LocalLLMClient  # noqa: E402
from src.core.engines.dubbing.translator import DubbingTranslator  # noqa: E402
from src.core.utils.content_translator import ContentTranslator  # noqa: E402
from src.modules.creator.dubbing.router import router as dubbing_router  # noqa: E402
from src.modules.shared.auth.dependencies import get_current_user  # noqa: E402


class TestStep4LocalPipelineIntegration(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.include_router(dubbing_router, prefix="/api/v1/creator")
        self.app.dependency_overrides[get_current_user] = lambda: {
            "id": "u-test-1",
            "email": "test@local.dev",
            "role": "CREATOR",
        }
        self.client = TestClient(self.app)

    def test_default_config_is_zero_key_local_agent(self) -> None:
        self.assertEqual(settings.AI_TRANSLATION_MODE, "local_agent")
        self.assertTrue(bool(settings.LOCAL_LLM_MODEL))
        self.assertGreaterEqual(settings.LOCAL_LLM_CTX_SIZE, 2048)

    def test_local_brain_status_endpoint_returns_presets_and_vram(self) -> None:
        fake_health = {
            "online": True,
            "endpoint": "http://127.0.0.1:11434/api/tags",
            "models": ["qwen3:4b"],
        }
        with patch.object(LocalLLMClient, "health_check", return_value=fake_health):
            res = self.client.get("/api/v1/creator/dubbing/local-brain/status")

        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertEqual(body["mode"], "local_agent")
        self.assertTrue(body["online"])
        self.assertEqual(body["configured_model"], settings.LOCAL_LLM_MODEL)
        preset_ids = [p["id"] for p in body["style_presets"]]
        self.assertIn("natural_genz", preset_ids)
        self.assertIn("ancient_hanviet", preset_ids)
        self.assertIn("vram", body)

    def test_translate_endpoint_uses_local_brain_without_any_api_keys(self) -> None:
        fake_segs = [{"id": 0, "start": 0.0, "end": 1.6, "duration": 1.6, "text_origin": "没毛病！", "text_translated": "Chuẩn luôn!"}]
        with patch.object(LocalAgentBrain, "translate_segments", return_value=(fake_segs, {"score": 9.5})) as mock_brain:
            res = self.client.post(
                "/api/v1/creator/dubbing/translate",
                json={
                    "segments": [
                        {"id": 0, "start": 0.0, "end": 1.6, "duration": 1.6, "text_origin": "没毛病！", "text_translated": ""}
                    ],
                    "style_preset": "natural_genz",
                    "translation_mode": "local_agent",
                },
            )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertEqual(mock_brain.call_count, 1)
        self.assertEqual(res.json()["segments"][0]["text_translated"], "Chuẩn luôn!")

    def test_dubbing_translator_routes_by_mode_and_content_translator_uses_local_first(self) -> None:
        fake_segs = [{"id": 0, "start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "你好", "text_translated": "Chào bạn"}]
        with patch.object(LocalAgentBrain, "translate_segments", return_value=(fake_segs, {})) as mock_brain:
            out = DubbingTranslator.translate_segments(
                [{"id": 0, "start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "你好"}],
                translation_mode="local_agent",
                style_preset="cinematic_standard",
            )
        self.assertEqual(out[0]["text_translated"], "Chào bạn")
        self.assertEqual(mock_brain.call_args.kwargs["style_preset"], "cinematic_standard")

        with patch.object(LocalLLMClient, "chat_json", return_value={"items": ["Cười xỉu với anh bạn"]}):
            t_title, t_cap = asyncio.run(ContentTranslator.translate_title_and_caption("太搞笑了", "#douyin"))
        self.assertEqual(t_title, "Cười xỉu với anh bạn")
        self.assertIn("#douyin", t_cap)


if __name__ == "__main__":
    unittest.main()
