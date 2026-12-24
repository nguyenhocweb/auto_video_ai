"""Kiểm thử hồi quy: Chống tràn VRAM WDDM, chịu lỗi Timeout ở Planner, báo đúng cổng 11435 và dọn tensor GPU."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.agent_planner import ScenePlannerAgent  # noqa: E402
from src.core.engines.dubbing.glossary_rag_store import GlossaryRAGStore  # noqa: E402
from src.core.engines.dubbing.local_agent_brain import LocalAgentBrain  # noqa: E402
from src.core.engines.dubbing.local_llm_client import LocalLLMClient  # noqa: E402
from src.core.engines.dubbing.local_llm_vram_helper import (  # noqa: E402
    build_llama_server_cmd,
    compute_safe_ngl_and_ctx,
    get_conservative_free_vram_mb,
)
from src.core.engines.dubbing.story_chapter_planner import build_global_story_bible  # noqa: E402


class TestVramAndPlannerTimeout(unittest.TestCase):
    def setUp(self) -> None:
        LocalLLMClient._last_endpoint_url = ""
        LocalLLMClient._ollama_skip_until = 0.0

    def test_conservative_vram_and_safe_ngl_prevents_wddm_spill(self) -> None:
        with patch("src.core.engines.dubbing.local_llm_vram_helper.get_nvidia_smi_free_mb", return_value=2350.0), \
             patch("src.core.engines.dubbing.local_llm_vram_helper.get_torch_free_vram_mb", return_value=2242.5):
            free_mb = get_conservative_free_vram_mb()
            ngl, eff_ctx, sampled = compute_safe_ngl_and_ctx(4096)

        self.assertEqual(free_mb, 2242.5)
        self.assertEqual(sampled, 2242.5)
        self.assertEqual(ngl, 16)
        self.assertEqual(eff_ctx, 2048)

        cmd = build_llama_server_cmd(
            llama_exe=Path("D:/video_ai_models/llama_bin/llama-server.exe"),
            gguf=Path("D:/video_ai_models/Qwen3-4B-Q4_K_M.gguf"),
            port=11435,
            ctx_size=eff_ctx,
            ngl=ngl,
            nv_dev="Vulkan1",
        )
        self.assertIn("-ctk", cmd)
        self.assertIn("q8_0", cmd)
        self.assertIn("-ctv", cmd)
        self.assertIn("Vulkan1", cmd)

        with patch("src.core.engines.dubbing.local_llm_vram_helper.get_nvidia_smi_free_mb", return_value=3600.0), \
             patch("src.core.engines.dubbing.local_llm_vram_helper.get_torch_free_vram_mb", return_value=3600.0):
            ngl_hi, ctx_hi, _ = compute_safe_ngl_and_ctx(4096)
        self.assertEqual(ngl_hi, 99)
        self.assertEqual(ctx_hi, 3072)

    def test_story_chapter_planner_retries_compact_on_timeout_then_falls_back(self) -> None:
        import json
        import tempfile

        segs = [
            {"id": i, "start": i * 2.0, "end": i * 2.0 + 1.5, "text_origin": f"第{i}句，顾文快跑！"}
            for i in range(56)
        ]
        with tempfile.TemporaryDirectory() as tmp:
            store = GlossaryRAGStore(db_path=Path(tmp) / "m.db")
            base_bible = {
                "genre_id": "horror_system_game",
                "genre": "Quái đàm",
                "tone": "Căng thẳng",
                "pronoun_rules": "Anh - Tôi",
                "locked_terms": {},
                "characters": {},
                "planner_source": "heuristic_fallback",
            }
            calls = {"n": 0, "compact_lines": []}

            def fake_chat_retry(**kwargs):
                calls["n"] += 1
                payload = json.loads(kwargs["user_prompt"].split(":\n", 1)[1])
                calls["compact_lines"].append(len(payload["lines"]))
                if calls["n"] == 1:
                    raise TimeoutError("timed out")
                return {
                    "summary": "Cố Văn chạy thoát.",
                    "genre": "Quái đàm",
                    "tone": "Hồi hộp",
                    "pronoun_rules": "Anh - Em",
                    "characters": {"S0": "Cố Văn"},
                    "locked_terms": {"顾文": "Cố Văn"},
                }

            with patch("src.core.engines.dubbing.story_chapter_planner.LocalLLMClient.chat_json", side_effect=fake_chat_retry), \
                 patch("src.core.engines.dubbing.story_chapter_planner.LocalLLMClient.unload_model", return_value=True) as mock_unload:
                out = build_global_story_bible(
                    segments=segs,
                    video_title="Quái đàm 56 câu",
                    base_bible=base_bible,
                    top_captions=[],
                    speakers={},
                    rag_store=store,
                )
            self.assertEqual(mock_unload.call_count, 1)
            self.assertEqual(calls["compact_lines"][0], 18)
            self.assertEqual(calls["compact_lines"][1], 10)
            self.assertEqual(out["planner_source"], "local_llm_map_reduce")
            self.assertEqual(out["locked_terms"].get("顾文"), "Cố Văn")

            with patch("src.core.engines.dubbing.story_chapter_planner.LocalLLMClient.chat_json", side_effect=TimeoutError("timed out")), \
                 patch("src.core.engines.dubbing.story_chapter_planner.LocalLLMClient.unload_model", return_value=True):
                fallback_bible = ScenePlannerAgent.plan_scene(segs[:12], video_title="Test", rag_store=store)
            self.assertEqual(fallback_bible["planner_source"], "heuristic_fallback")

    def test_local_agent_brain_error_reports_active_managed_port_11435(self) -> None:
        def fake_fail(*args, **kwargs):
            LocalLLMClient._last_endpoint_url = "http://127.0.0.1:11435/v1"
            raise ConnectionRefusedError("down on 11435")

        with patch("src.core.engines.dubbing.agent_planner.ScenePlannerAgent.plan_scene", side_effect=fake_fail):
            with self.assertRaises(RuntimeError) as ctx:
                LocalAgentBrain.translate_segments([{"id": 0, "start": 0.0, "end": 1.2, "text_origin": "你好"}])
        self.assertIn("127.0.0.1:11435/v1", str(ctx.exception))
        self.assertNotIn("11434", str(ctx.exception))

    def test_omnivoice_release_model_clears_torch_module_tree(self) -> None:
        from src.modules.shared.voice.service import OmniVoiceService

        class _FakeSubMod:
            def __init__(self):
                self._parameters = {"w": "tensor"}
                self._buffers = {"b": "buf"}
                self._modules = {"c": "child"}

        class _FakeModel:
            def __init__(self):
                self.sub = _FakeSubMod()
                self.vocoder = "fake_vocoder"

            def modules(self):
                return [self.sub]

        fake_m = _FakeModel()
        OmniVoiceService._model = fake_m
        OmniVoiceService.release_model()
        self.assertIsNone(OmniVoiceService._model)
        self.assertEqual(fake_m.sub._parameters, {})
        self.assertEqual(fake_m.sub._buffers, {})
        self.assertIsNone(fake_m.vocoder)


if __name__ == "__main__":
    unittest.main()
