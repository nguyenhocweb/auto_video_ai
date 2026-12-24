"""
Tests toàn diện cho Bước 3: Đầu não AI Agent Vietsub 100% Local (Zero 3rd-party API Key)
- LocalLLMClient: parse JSON, lột <think>, cấu hình Ollama / llama-server.
- GlossaryRAGStore: load specs JSON, detect genre, SQLite Series Memory đa tập.
- ScenePlannerAgent, ScriptTranslatorAgent (kèm Batch Bisect Fallback), CriticAlignerAgent & LocalAgentBrain.
"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.agent_critic import CriticAlignerAgent  # noqa: E402
from src.core.engines.dubbing.agent_planner import ScenePlannerAgent  # noqa: E402
from src.core.engines.dubbing.agent_translator import ScriptTranslatorAgent  # noqa: E402
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore  # noqa: E402
from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain  # noqa: E402
from src.core.engines.dubbing.local_llm_client import LocalLLMClient  # noqa: E402


class TestLocalAgentBrain(unittest.TestCase):
    def setUp(self) -> None:
        LocalLLMClient._ollama_skip_until = 0.0
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "test_entity_memory.db"
        self.store = GlossaryRAGStore(db_path=self.db_path)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_glossary_rag_and_sqlite_series_memory(self) -> None:
        heuristic = self.store.detect_genre_heuristic(
            ["贫道今天一定要降服这只尸变妖物！", "天师大人手下留情"],
            title="Thiên sư hạ sơn",
        )
        self.assertEqual(heuristic["genre_id"], "ancient_wuxia")

        self.store.save_series_memory(
            series_key="series_99",
            genre="Tổng tài",
            pronoun_rules="Tôi - Cô",
            characters={"S0": "Lục Tổng"},
            locked_terms={"陆子默": "Lục Tử Mặc"},
        )
        matched = self.store.retrieve_matching_terms(
            ["陆子默你别画大饼了！"],
            genre_id="ceo_romance",
            series_key="series_99",
        )
        self.assertEqual(matched["陆子默"], "Lục Tử Mặc")
        self.assertEqual(matched["画大饼"], "Hứa lèo")

    def test_local_llm_client_strips_think_tags_and_builds_ollama_payload(self) -> None:
        raw = "<think>suy nghĩ nội bộ tiếng Trung...</think>\n```json\n{\"translations\": [{\"id\": 0, \"vi\": \"Đỉnh thật sự!\"}]}\n```"
        parsed = LocalLLMClient.extract_json_payload(raw)
        self.assertEqual(parsed["translations"][0]["vi"], "Đỉnh thật sự!")

        captured = {}

        def fake_post(url: str, payload: dict, timeout: float):
            captured["url"] = url
            captured["payload"] = payload
            return {"message": {"content": "{\"ok\": true}"}}

        with patch.object(LocalLLMClient, "_post_json", side_effect=fake_post):
            res = LocalLLMClient.chat_json(
                system_prompt="Sys",
                user_prompt="Dịch câu",
                model="qwen3:4b",
                base_url="http://127.0.0.1:11434/v1",
            )
        self.assertEqual(res, {"ok": True})
        self.assertTrue(captured["url"].endswith("/api/chat"))
        self.assertFalse(captured["payload"]["think"])
        self.assertEqual(captured["payload"]["format"], "json")

    def test_translator_bisect_fallback_recovers_failed_batch(self) -> None:
        segments = [
            {"id": 0, "start": 0.0, "end": 1.6, "duration": 1.6, "text_origin": "少废话！", "speaker_cue": "S0 (Giọng trầm/Nam)"},
            {"id": 1, "start": 1.7, "end": 3.5, "duration": 1.8, "text_origin": "就你这冤种还想买单？", "speaker_cue": "S1 (Giọng cao/Nữ)"},
            {"id": 2, "start": 3.6, "end": 5.2, "duration": 1.6, "text_origin": "我真的会谢！", "speaker_cue": "S0 (Giọng trầm/Nam)"},
            {"id": 3, "start": 5.4, "end": 6.8, "duration": 1.4, "text_origin": "没毛病！", "speaker_cue": "S1 (Giọng cao/Nữ)"},
        ]
        bible = {"genre_id": "daily_comedy", "genre": "Hài", "tone": "Hài hước", "pronoun_rules": "Mày - Tao", "style_instruction": ""}

        calls = {"n": 0}

        def fake_chat_json(**kwargs):
            calls["n"] += 1
            prompt = kwargs["user_prompt"]
            payload_str = prompt.split(":\n", 1)[1]
            items = json.loads(payload_str)["items"]
            if len(items) == 4:
                raise ValueError("Simulated malformed JSON on full batch")
            return {"translations": [{"id": it["id"], "vi": f"Câu {it['id']} quá đỉnh"} for it in items]}

        with patch.object(LocalLLMClient, "chat_json", side_effect=fake_chat_json):
            out = ScriptTranslatorAgent.translate_segments(segments, bible, rag_store=self.store)

        self.assertEqual(calls["n"], 3)
        self.assertEqual([s["text_translated"] for s in out], ["Câu 0 quá đỉnh", "Câu 1 quá đỉnh", "Câu 2 quá đỉnh", "Câu 3 quá đỉnh"])

    def test_end_to_end_local_agent_brain_pipeline_and_critic_refine(self) -> None:
        segments = [
            {"id": 0, "start": 0.0, "end": 1.5, "duration": 1.5, "text_origin": "你为什么要对我做这种事？", "speaker_cue": "S0 (Giọng cao/Nữ)"},
            {"id": 1, "start": 1.6, "end": 3.2, "duration": 1.6, "text_origin": "谢谢大家点点关注", "speaker_cue": "S0 (Giọng cao/Nữ)"},
            {"id": 2, "start": 3.3, "end": 5.2, "duration": 1.9, "text_origin": "我于此时立刻离开！", "speaker_cue": "S1 (Giọng trầm/Nam)"},
        ]

        def fake_llm(**kwargs):
            sys_p = kwargs["system_prompt"]
            if "Đạo diễn Kịch bản" in sys_p:
                return {
                    "genre": "Ngôn tình / Drama",
                    "tone": "Kịch tính",
                    "characters": {"S0": "Vợ", "S1": "Chồng"},
                    "pronoun_rules": "Em - Anh",
                    "locked_terms": {},
                }
            if "Biên kịch phụ đề" in sys_p:
                return {
                    "translations": [
                        {"id": 0, "vi": "Tại sao bạn lại làm loại chuyện này với tôi tại thời điểm hiện tại?!"},
                        {"id": 1, "vi": "[SKIP]"},
                        {"id": 2, "vi": "Anh đi ngay đây!"},
                    ]
                }
            return {"fixes": [{"id": 0, "vi": "Sao anh nỡ làm chuyện này với em?"}]}

        with patch.object(LocalLLMClient, "chat_json", side_effect=fake_llm), \
             patch.object(LocalLLMClient, "unload_model", return_value=True) as mock_unload:
            final_segs, report = LocalAgentBrain.translate_segments(
                segments=segments,
                video_title="Drama gia đình",
                media_context={"speakers": {"profiles": {"S0": "Giọng cao/Nữ", "S1": "Giọng trầm/Nam"}}},
            )

        self.assertEqual(mock_unload.call_count, 1)
        self.assertEqual(len(final_segs), 2)
        self.assertEqual(final_segs[0]["text_translated"], "Sao anh nỡ làm chuyện này với em?")
        self.assertEqual(final_segs[1]["text_translated"], "Anh đi ngay đây!")
        self.assertEqual(report["critic_fixed_count"], 1)
        self.assertTrue(report["is_approved"])

    def test_planner_fallback_and_offline_error(self) -> None:
        with patch.object(LocalLLMClient, "chat_json", side_effect=ValueError("bad json")):
            bible = ScenePlannerAgent.plan_scene(
                [{"id": 0, "text_origin": "老大，咱们走！"}],
                video_title="Giang hồ",
                rag_store=self.store,
            )
        self.assertEqual(bible["planner_source"], "heuristic_fallback")

        with patch.object(LocalLLMClient, "chat_json", side_effect=ConnectionRefusedError("refused")):
            with self.assertRaises(RuntimeError) as ctx:
                LocalAgentBrain.translate_segments([{"id": 0, "start": 0, "end": 1, "text_origin": "你好"}])
        self.assertIn("Local LLM Brain", str(ctx.exception))

    def test_local_runner_skips_too_small_1_5b_models(self) -> None:
        from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

        found = LocalLLMRunner.find_cached_hf_qwen_dir()
        if found:
            self.assertNotIn("1.5B", found)

        # Kiểm tra resolve glossary Hanzi fallback trong ScriptTranslatorAgent
        parsed = ScriptTranslatorAgent._parse_batch_response(
            {"translations": [{"id": 0, "vi": "Hoàn thành một cú逆袭!"}]},
            [{"id": 0, "zh": "逆袭"}],
            matched_terms={"逆袭": "lật kèo ngoạn mục"},
        )
        self.assertEqual(parsed[0], "Hoàn thành một cú lật kèo ngoạn mục!")

        # Kiểm tra map lại ID bắt đầu từ 0 khi batch gốc dùng ID 15, 16
        remapped = ScriptTranslatorAgent._parse_batch_response(
            {"translations": [{"id": 0, "vi": "Câu một"}, {"id": 1, "vi": "Câu hai"}]},
            [{"id": 15, "zh": "你好"}, {"id": 16, "zh": "谢谢"}],
        )
        self.assertEqual(remapped, {15: "Câu một", 16: "Câu hai"})

    def test_parser_prevents_id_shift_and_rejects_hanzi_tail(self) -> None:
        shifted = ScriptTranslatorAgent._parse_batch_response(
            {
                "translations": [
                    {"id": 0, "vi": "Dòng một"},
                    {"id": 1, "vi": "Dòng hai"},
                    {"id": 2, "vi": "Dòng ba"},
                ]
            },
            [{"id": 1, "zh": "一"}, {"id": 2, "zh": "二"}, {"id": 3, "zh": "三"}],
        )
        self.assertEqual(shifted, {1: "Dòng một", 2: "Dòng hai", 3: "Dòng ba"})

        rejected = ScriptTranslatorAgent._sanitize_translated_line(
            "Con gái ơi, nếu在外面受委屈了就回家。",
            "女儿啊，在外面受委屈了就回家。",
        )
        self.assertEqual(rejected, "")

    def test_global_planner_scene_chunker_and_consistency_checker(self) -> None:
        from src.core.engines.dubbing.global_consistency_checker import run_global_consistency_pass
        from src.core.engines.dubbing.scene_chunker import build_dynamic_scene_batches
        from src.core.engines.dubbing.story_chapter_planner import extract_candidate_entities

        segs = [{"id": i, "start": i * 2.0, "end": i * 2.0 + 1.5, "text_origin": "好的。" if i != 24 else "木生，陈总来查了！"} for i in range(30)]
        segs[5]["text_origin"] = "虽然他没说话"
        segs[6]["text_origin"] = "但是他早就知道了。"
        cands = extract_candidate_entities(segs)
        self.assertIn("木生", cands)
        self.assertIn("陈总", cands)

        batches = build_dynamic_scene_batches(segs, chapters=[{"chapter_idx": 0, "start_idx": 0, "end_idx": 30}], target_batch=6, max_batch=8)
        self.assertTrue(any(s <= 5 < e and s <= 6 < e for s, e, _ in batches), "Mệnh đề 虽然...但是 bị cắt đôi!")

        drafts = [
            {"id": 0, "duration": 1.8, "text_origin": "木生，别怕。", "text_translated": "Mộc Sinh đừng sợ.", "speaker_cue": "S1"},
            {"id": 1, "duration": 1.8, "text_origin": "木生，你冷静啊！", "text_translated": "Bạn cần bình tĩnh chút nhé!", "speaker_cue": "S2"},
        ]
        bible = {"genre_id": "republic_mystery", "genre": "Dân gian", "pronoun_rules": "Cậu - Tôi", "locked_terms": {"木生": "Mộc Sinh"}}

        def fake_fix(**kwargs):
            return {"fixes": [{"id": 0, "vi": "Mộc Sinh, cậu bình tĩnh lại đi!"}]}

        with patch.object(LocalLLMClient, "chat_json", side_effect=fake_fix):
            n_fixed = run_global_consistency_pass(drafts, bible, self.store, enable_llm_refine=True)
        self.assertEqual(n_fixed, 1)
        self.assertEqual(drafts[1]["text_translated"], "Mộc Sinh, cậu bình tĩnh lại đi!")

    def test_find_gguf_model_prioritizes_finetuned_vietsub_checkpoint(self) -> None:
        import tempfile
        from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            base_gguf = tmp_dir / "Qwen3-4B-Q4_K_M.gguf"
            pro_gguf = tmp_dir / "Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf"
            base_gguf.write_bytes(b"")
            pro_gguf.write_bytes(b"")
            fake_stat_big = type("S", (), {"st_size": 200_000_000, "st_mtime": 100.0})()
            fake_stat_pro = type("S", (), {"st_size": 200_000_000, "st_mtime": 200.0})()
            orig_stat = Path.stat

            def _fake_stat(self_p: Path, *args, **kwargs):
                if self_p == pro_gguf:
                    return fake_stat_pro
                if self_p == base_gguf:
                    return fake_stat_big
                return orig_stat(self_p, *args, **kwargs)

            with patch.object(LocalLLMRunner, "DEFAULT_MODELS_DIR", tmp_dir), \
                 patch.object(LocalLLMRunner, "DEFAULT_GGUF", base_gguf), \
                 patch.object(Path, "stat", _fake_stat):
                chosen = LocalLLMRunner.find_gguf_model()
            self.assertEqual(chosen, pro_gguf)


if __name__ == "__main__":
    unittest.main()
