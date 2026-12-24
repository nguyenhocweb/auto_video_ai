import json
import sys
import unittest
from pathlib import Path

BE_AI = Path(__file__).resolve().parents[2]
if str(BE_AI) not in sys.path:
    sys.path.insert(0, str(BE_AI))

from src.core.config import settings  # noqa: E402
from src.core.engines.dubbing.episode_eval_harness import EpisodeEvalHarness  # noqa: E402


class TestEpisodeEvalHarness(unittest.TestCase):
    def test_episodes_pass_gold_and_catch_drift_and_isolation(self) -> None:
        eps = EpisodeEvalHarness.load_episodes()
        self.assertEqual(len(eps), 5)

        gold_preds = {
            ep["id"]: {int(t["id"]): t["gold_vi"] for t in ep["turns"]}
            for ep in eps
        }
        gold_res = EpisodeEvalHarness.evaluate_episodes(gold_preds, episodes=eps)
        m = gold_res["metrics"]
        self.assertEqual(m["entity_consistency_rate"], 1.0)
        self.assertEqual(m["pronoun_coherence_rate"], 1.0)
        self.assertEqual(m["zero_foreign_and_truncation_rate"], 1.0)
        self.assertEqual(m["plot_sense_score"], 1.0)

        # Kiểm tra bắt chính xác lỗi dịch nhầm '木生' -> 'Bố sinh' và trôi về 'bạn'
        broken = {ep["id"]: dict(gold_preds[ep["id"]]) for ep in eps}
        broken["ep_tddd_climax"][21] = "Bố sinh, bạn hãy bình tĩnh lại!"
        broken["ep_ancient_palace"][15] = "Lệnh sắt đen bị mất rồi!"
        bad_res = EpisodeEvalHarness.evaluate_episodes(broken, episodes=eps)
        self.assertLess(bad_res["metrics"]["entity_consistency_rate"], 1.0)
        self.assertLess(bad_res["metrics"]["pronoun_coherence_rate"], 1.0)

        # Khẳng định 0% rò rỉ giữa eval_full_episodes_5 và kho training hiện tại
        ho_zh = {t["zh"].strip() for ep in eps for t in ep["turns"]}
        nat_path = settings.CORE_DIR / "assets" / "dubbing_knowledge" / "natural_dialogue_corpus.json"
        if nat_path.exists():
            nat_zh = {
                str(t.get("zh") or "").strip()
                for sc in (json.loads(nat_path.read_text(encoding="utf-8")).get("scenes") or [])
                for t in (sc.get("turns") or [])
            }
            self.assertEqual(ho_zh & nat_zh, set(), "eval_full_episodes_5 trùng câu với natural_dialogue_corpus!")


if __name__ == "__main__":
    unittest.main()
