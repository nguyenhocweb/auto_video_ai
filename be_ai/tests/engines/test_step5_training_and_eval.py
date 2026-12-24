"""
Tests cho Bước 5:
- Bộ 100 câu Golden Benchmark (20 câu x 5 thể loại) tại golden_eval_100.json.
- VietsubEvalHarness: xác nhận bản chuẩn đạt PASS 6 chỉ số, bản dịch máy bị đánh RỚT chính xác.
- TrainingDatasetBuilder: tạo sft_planner.jsonl, sft_translator.jsonl, dpo_vietsub.jsonl & export từ job MongoDB giả lập.
"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.eval_harness import VietsubEvalHarness  # noqa: E402
from src.core.engines.dubbing.training_dataset_builder import TrainingDatasetBuilder  # noqa: E402


class TestStep5TrainingAndEval(unittest.TestCase):
    def test_golden_eval_100_has_exact_distribution(self) -> None:
        items = VietsubEvalHarness.load_golden_set()
        self.assertEqual(len(items), 100)
        counts = {}
        for it in items:
            cat = it["category"]
            counts[cat] = counts.get(cat, 0) + 1
        self.assertEqual(
            counts,
            {
                "daily_comedy": 20,
                "relationship_pronouns": 20,
                "ancient_wuxia": 20,
                "fast_rhythm": 20,
                "noise_and_skip": 20,
            },
        )

    def test_eval_harness_passes_gold_and_fails_machine_bad(self) -> None:
        items = VietsubEvalHarness.load_golden_set()
        gold_preds = {int(it["id"]): it["gold_vi"] for it in items}
        bad_preds = {int(it["id"]): it["bad_vi"] for it in items}

        gold_res = VietsubEvalHarness.evaluate_predictions(gold_preds, golden_items=items)
        self.assertTrue(gold_res["overall_pass"], f"Gold failed unexpectedly: {gold_res}")
        self.assertEqual(gold_res["metrics"]["zero_foreign_leak_rate"], 1.0)
        self.assertEqual(gold_res["metrics"]["skip_noise_precision"], 1.0)
        self.assertGreaterEqual(gold_res["metrics"]["cps_compliance_rate"], 0.95)
        self.assertGreaterEqual(gold_res["metrics"]["glossary_adherence_rate"], 0.96)
        self.assertLessEqual(gold_res["metrics"]["anti_translationese_rate"], 0.03)

        bad_res = VietsubEvalHarness.evaluate_predictions(bad_preds, golden_items=items)
        self.assertFalse(bad_res["overall_pass"])
        self.assertEqual(bad_res["metrics"]["skip_noise_precision"], 0.0)
        self.assertGreater(bad_res["failures_count"], 50)

    def test_training_dataset_builder_exports_valid_sft_and_dpo_jsonl(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            summary = TrainingDatasetBuilder.build_seed_corpus(output_dir=tmp_dir, upsample_gold=2)

            self.assertEqual(summary["sft_planner_count"], 5)
            self.assertGreaterEqual(summary["sft_translator_count"], 40)
            self.assertEqual(summary["dpo_vietsub_count"], 100)

            for fname in ("sft_planner.jsonl", "sft_translator.jsonl", "dpo_vietsub.jsonl"):
                fpath = tmp_dir / fname
                self.assertTrue(fpath.exists())
                lines = [json.loads(ln) for ln in fpath.read_text(encoding="utf-8").splitlines() if ln.strip()]
                self.assertGreater(len(lines), 0)
                if fname.startswith("sft_"):
                    self.assertEqual([m["role"] for m in lines[0]["messages"]], ["system", "user", "assistant"])
                else:
                    self.assertIn("prompt", lines[0])
                    self.assertIn("chosen", lines[0])
                    self.assertIn("rejected", lines[0])

            jobs_out = TrainingDatasetBuilder.export_from_job_records(
                jobs=[
                    {
                        "title": "Hài gia đình",
                        "segments": [
                            {"text_origin": "你到底在干嘛？", "text_translated": "Anh làm cái gì thế?", "duration": 1.8, "speaker_cue": "S0"},
                            {"text_origin": "谢谢关注", "text_translated": "Nhỡ sót 谢谢", "duration": 1.5, "speaker_cue": "S0"},
                            {"text_origin": "快过来帮忙！", "text_translated": "Lại phụ một tay mau!", "duration": 1.6, "speaker_cue": "S1"},
                        ],
                    }
                ],
                output_file=tmp_dir / "from_jobs.jsonl",
            )
            self.assertEqual(jobs_out["records_exported"], 1)

            split_out = TrainingDatasetBuilder.build_clean_train_and_heldout(
                output_dir=tmp_dir,
                real_sft_path=tmp_dir / "missing_real.jsonl",
                heldout_per_category=6,
            )
            self.assertEqual(split_out["heldout_count"], 30)
            self.assertGreater(split_out["natural_dialogue_sft_count"], 0)
            self.assertGreaterEqual(split_out["train_dpo_count"], 70)
            ho_zh = {it["zh"] for it in json.loads(Path(split_out["heldout_file"]).read_text(encoding="utf-8"))["items"]}
            tr_text = Path(split_out["train_sft_file"]).read_text(encoding="utf-8")
            dpo_text = Path(split_out["train_dpo_file"]).read_text(encoding="utf-8")
            self.assertTrue(all(z not in tr_text for z in ho_zh), "Held-out câu thi kín bị rò rỉ vào tập train SFT!")
            self.assertTrue(all(z not in dpo_text for z in ho_zh), "Held-out câu thi kín bị rò rỉ vào tập train DPO!")

    def test_scene_sft_builder_has_zero_episode_leakage_and_token_budget(self) -> None:
        from src.core.engines.dubbing.episode_eval_harness import EpisodeEvalHarness
        from src.core.engines.dubbing.real_episode_miner import RealEpisodeMiner
        from src.core.engines.dubbing.scene_sft_builder import SceneSFTBuilder

        with tempfile.TemporaryDirectory() as tmp:
            res = SceneSFTBuilder.build_scene_datasets(output_dir=Path(tmp), real_sft_path=Path(tmp) / "missing.jsonl")
            self.assertGreaterEqual(res["mined_scenes_count"], 20)
            self.assertGreaterEqual(res["train_scene_sft_count"], 1500)
            self.assertGreaterEqual(res["train_context_dpo_count"], 1000)
            self.assertLessEqual(res["max_estimated_tokens"], 2800)

            forb, _ = RealEpisodeMiner.build_forbidden_eval_sets()
            ep_zh = {str(t.get("zh") or "").strip() for ep in EpisodeEvalHarness.load_episodes() for t in ep.get("turns") or [] if t.get("zh")}
            all_forb = forb | ep_zh
            sft_text = Path(res["train_scene_sft_file"]).read_text(encoding="utf-8")
            dpo_text = Path(res["train_context_dpo_file"]).read_text(encoding="utf-8")
            self.assertTrue(all(z not in sft_text for z in all_forb), "Rò rỉ đề thi Episode vào train_scene_sft_3k!")
            self.assertTrue(all(z not in dpo_text for z in all_forb), "Rò rỉ đề thi Episode vào train_context_dpo_2k!")
            mined = RealEpisodeMiner.mine_cohesive_scenes(real_sft_path=Path(tmp) / "missing.jsonl")
            self.assertTrue(any(s["scene_id"].startswith("hist_") for s in mined["scenes"]))


if __name__ == "__main__":
    unittest.main()
