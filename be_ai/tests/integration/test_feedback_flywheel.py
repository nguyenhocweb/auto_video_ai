import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.modules.creator.dubbing.preference_feedback_helper import PreferenceFeedbackHelper  # noqa: E402
from src.modules.creator.dubbing.router import router as dubbing_router  # noqa: E402
from src.modules.shared.auth.dependencies import get_current_user  # noqa: E402


class TestFeedbackFlywheel(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.include_router(dubbing_router, prefix="/api/v1/creator")
        self.app.dependency_overrides[get_current_user] = lambda: {"id": "u-editor-1", "role": "CREATOR"}
        self.client = TestClient(self.app)

    def test_preference_feedback_saves_jsonl_and_ignores_punctuation_only_diffs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_jsonl = Path(tmp) / "human_feedback_dpo.jsonl"

            async def fake_save(user_id, video_title, genre, edits, mongo_db=None, output_path=None):
                return PreferenceFeedbackHelper.save_to_jsonl(genre=genre, edits=edits, output_path=out_jsonl)

            with patch.object(PreferenceFeedbackHelper, "save_preference_pairs", side_effect=fake_save):
                res = self.client.post(
                    "/api/v1/creator/dubbing/feedback/preference",
                    json={
                        "video_title": "Thung lũng Xà Vương",
                        "genre": "republic_mystery",
                        "edits": [
                            {
                                "zh": "木生，你冷静啊！",
                                "ai_vi": "Mày cần bình tĩnh chút nhé!",
                                "human_vi": "Mộc Sinh, cậu bình tĩnh lại đi!",
                                "dur": 1.8,
                                "prev_vi": ["Nó đang uy hiếp ta đấy!"],
                            },
                            {
                                "zh": "好。",
                                "ai_vi": "Được.",
                                "human_vi": "Được!",
                                "dur": 1.0,
                                "prev_vi": [],
                            },
                        ],
                    },
                )
            self.assertEqual(res.status_code, 200, res.text)
            body = res.json()
            self.assertEqual(body["saved_count"], 1)
            self.assertEqual(body["total_jsonl_count"], 1)

            row = json.loads(out_jsonl.read_text(encoding="utf-8").splitlines()[0])
            self.assertIn("Nó đang uy hiếp ta đấy!", row["prompt"])
            self.assertIn("Mộc Sinh, cậu bình tĩnh lại đi!", row["chosen"])
            self.assertIn("Mày cần bình tĩnh chút nhé!", row["rejected"])


if __name__ == "__main__":
    unittest.main()
