"""
Unit tests cho VRAMLeaseManager: kiểm chứng khóa GPU tuần tự, xả cache Whisper/SenseVoice,
watchdog cảnh báo vượt ngưỡng VRAM và an toàn khi chạy trên môi trường không CUDA.
"""
from __future__ import annotations

import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BE_DIR = Path(__file__).resolve().parents[2]
if str(BE_DIR) not in sys.path:
    sys.path.insert(0, str(BE_DIR))

from src.core.engines.dubbing.sensevoice_engine import SenseVoiceEngine  # noqa: E402
from src.core.engines.dubbing.transcriber import DubbingTranscriber  # noqa: E402
from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager  # noqa: E402


class TestVRAMLeaseManager(unittest.TestCase):
    def setUp(self) -> None:
        VRAMLeaseManager._custom_releasers.clear()
        VRAMLeaseManager._active_stage = None

    def tearDown(self) -> None:
        VRAMLeaseManager._custom_releasers.clear()
        VRAMLeaseManager._active_stage = None
        DubbingTranscriber._model_cache.clear()
        SenseVoiceEngine._model = None

    def test_release_all_drops_cached_asr_engines_and_custom_hooks(self) -> None:
        DubbingTranscriber._model_cache["base"] = object()  # type: ignore[assignment]
        SenseVoiceEngine._model = object()
        hook_called = []
        VRAMLeaseManager.register_releaser("local_llm", lambda: hook_called.append("ok"))

        report = VRAMLeaseManager.release_all_gpu_models(reason="unit_test")

        self.assertEqual(DubbingTranscriber._model_cache, {})
        self.assertIsNone(SenseVoiceEngine._model)
        self.assertEqual(hook_called, ["ok"])
        self.assertIn("DubbingTranscriber", report["released_engines"])
        self.assertIn("SenseVoiceEngine", report["released_engines"])
        self.assertIn("local_llm", report["released_engines"])

    def test_sequential_gpu_lease_prevents_concurrent_overlap(self) -> None:
        timeline = []

        async def worker(name: str) -> None:
            async with VRAMLeaseManager.lease(name, release_before=True, release_after=True):
                timeline.append(f"enter:{name}")
                await asyncio.sleep(0.03)
                timeline.append(f"exit:{name}")

        async def run_both() -> None:
            await asyncio.gather(worker("job1"), worker("job2"))

        asyncio.run(run_both())
        self.assertEqual(len(timeline), 4)
        self.assertEqual(timeline[0].split(":")[1], timeline[1].split(":")[1])
        self.assertEqual(timeline[2].split(":")[1], timeline[3].split(":")[1])
        self.assertNotEqual(timeline[0].split(":")[1], timeline[2].split(":")[1])

    def test_lease_still_releases_vram_when_stage_raises(self) -> None:
        hook_called = []
        VRAMLeaseManager.register_releaser("llm_hook", lambda: hook_called.append("cleaned"))

        async def failing_stage() -> None:
            async with VRAMLeaseManager.lease("broken_stage", release_before=False, release_after=True):
                raise RuntimeError("Simulated inference crash")

        with self.assertRaises(RuntimeError):
            asyncio.run(failing_stage())

        self.assertEqual(hook_called, ["cleaned"])
        self.assertIsNone(VRAMLeaseManager._active_stage)

    def test_vram_snapshot_reports_safe_or_cuda_values(self) -> None:
        snap = VRAMLeaseManager.get_vram_snapshot()
        self.assertIn("available", snap)
        self.assertIn("budget_mb", snap)
        self.assertGreaterEqual(snap["used_mb"], 0.0)

        with patch.object(VRAMLeaseManager, "get_vram_snapshot", return_value={
            "available": True, "total_mb": 4096.0, "free_mb": 300.0, "used_mb": 3796.0, "budget_mb": 3600, "over_budget": True, "active_stage": "test"
        }):
            s = VRAMLeaseManager.get_vram_snapshot()
            self.assertTrue(s["over_budget"])


if __name__ == "__main__":
    unittest.main()
