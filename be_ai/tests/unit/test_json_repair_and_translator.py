"""
Unit tests cho bộ phục hồi JSON lỗi từ Local LLM nhỏ, fallback câu đơn
và cấu hình chống churn DNS nền của MongoDB.
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BE_AI_DIR = Path(__file__).resolve().parents[2]
if str(BE_AI_DIR) not in sys.path:
    sys.path.insert(0, str(BE_AI_DIR))

from src.core.database_mongo import MongoDBManager  # noqa: E402
from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent  # noqa: E402
from src.core.engines.dubbing.local_llm_client import LocalLLMClient  # noqa: E402


class TestJsonRepairAndMongoStability(unittest.TestCase):
    def test_extract_json_repairs_exact_log_stray_brace_and_truncation(self) -> None:
        # Chuỗi lỗi thực tế từ log Local LLM: dư dấu `}` trước `]` và thiếu `}` đóng cuối
        raw_log_error = (
            '{"translations": [{"id": 0, '
            '"vi": "hắn thân thể này đã có hệ thống huấn luyện đặc biệt xã hội đại tài"}}]'
        )
        parsed = LocalLLMClient.extract_json_payload(raw_log_error)
        self.assertEqual(
            parsed,
            {
                "translations": [
                    {
                        "id": 0,
                        "vi": "hắn thân thể này đã có hệ thống huấn luyện đặc biệt xã hội đại tài",
                    }
                ]
            },
        )

    def test_extract_json_repairs_truncated_output_and_unescaped_quotes(self) -> None:
        truncated = '{"translations": [{"id": 0, "vi": "Cẩn thận phía sau!"'
        self.assertEqual(
            LocalLLMClient.extract_json_payload(truncated),
            {"translations": [{"id": 0, "vi": "Cẩn thận phía sau!"}]},
        )

        unescaped = '{"translations": [{"id": 3, "vi": "Anh ấy bảo "tuyệt đối không đi""}]}'
        self.assertEqual(
            LocalLLMClient.extract_json_payload(unescaped),
            {"translations": [{"id": 3, "vi": 'Anh ấy bảo "tuyệt đối không đi"'}]},
        )

    def test_single_item_json_failure_falls_back_to_plain_text(self) -> None:
        items = [{"id": 7, "spk": "S0", "dur": 2.0, "max_c": 36, "zh": "他真的很有才"}]
        with patch.object(LocalLLMClient, "chat_json", side_effect=ValueError("bad json")), patch.object(
            LocalLLMClient, "chat_completion", return_value="Anh ấy thực sự rất có tài"
        ):
            res = ScriptTranslatorAgent._translate_with_bisect(
                chunk_items=items,
                scene_bible={"genre": "modern", "pronoun_rules": "tôi/cậu"},
                prev_lines=[],
                lookahead_zh=[],
                matched_terms={},
                model=None,
                base_url=None,
            )
        self.assertEqual(res, {7: "Anh ấy thực sự rất có tài"})

    def test_mongodb_client_uses_zero_min_pool_to_avoid_idle_dns_storms(self) -> None:
        prev_client, prev_db = MongoDBManager.client, MongoDBManager.db
        MongoDBManager.client = None
        MongoDBManager.db = None
        try:
            with patch("src.core.database_mongo.AsyncIOMotorClient") as mock_motor:
                MongoDBManager.get_client()
                kwargs = mock_motor.call_args.kwargs
                self.assertEqual(kwargs.get("minPoolSize"), 0)
                self.assertGreaterEqual(kwargs.get("maxIdleTimeMS", 0), 120000)
                self.assertGreaterEqual(kwargs.get("serverSelectionTimeoutMS", 0), 15000)
                self.assertTrue(kwargs.get("retryReads"))
                self.assertTrue(kwargs.get("retryWrites"))
        finally:
            MongoDBManager.client, MongoDBManager.db = prev_client, prev_db


if __name__ == "__main__":
    unittest.main()
