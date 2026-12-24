import asyncio
import gc
import json
import logging
import sys
import urllib.request
from contextlib import asynccontextmanager
from typing import Any, Callable, Dict, Optional
from weakref import WeakKeyDictionary

from src.core.config import settings

logger = logging.getLogger("vram_lease_manager")


class VRAMLeaseManager:
    """
    Bộ điều phối thuê-trả VRAM tuần tự cho GPU giới hạn dung lượng (RTX 3050 4GB).
    - Đảm bảo tại 1 thời điểm chỉ 1 pha GPU nặng (ASR/OCR, Local LLM, OmniVoice, NVENC) giữ VRAM.
    - Tự động giải phóng model cache và gọi torch.cuda.empty_cache() giữa các pha.
    - Không hard-import torch/CUDA ở top-level để tương thích tuyệt đối với VPS Core.
    """

    _loop_locks: "WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Lock]" = WeakKeyDictionary()
    _custom_releasers: Dict[str, Callable[[], None]] = {}
    _active_stage: Optional[str] = None

    @classmethod
    def _get_lock(cls) -> asyncio.Lock:
        """Lấy Lock gắn với event loop hiện tại (tránh lỗi cross-loop khi chạy test)."""
        loop = asyncio.get_running_loop()
        lock = cls._loop_locks.get(loop)
        if lock is None:
            lock = asyncio.Lock()
            cls._loop_locks[loop] = lock
        return lock

    @classmethod
    def register_releaser(cls, name: str, fn: Callable[[], None]) -> None:
        """Đăng ký hàm giải phóng bộ nhớ cho engine ngoài (ví dụ Local LLM server)."""
        if name and callable(fn):
            cls._custom_releasers[name] = fn

    @classmethod
    def unregister_releaser(cls, name: str) -> None:
        """Hủy đăng ký hàm giải phóng bộ nhớ theo tên."""
        cls._custom_releasers.pop(name, None)

    @classmethod
    def get_vram_snapshot(cls) -> Dict[str, Any]:
        """Đọc dung lượng VRAM GPU hiện tại qua PyTorch CUDA nếu khả dụng."""
        budget_mb = int(getattr(settings, "GPU_VRAM_BUDGET_MB", 3600))
        torch_mod = sys.modules.get("torch")
        if torch_mod is None:
            try:
                import torch as torch_mod  # type: ignore
            except ImportError:
                return {
                    "available": False,
                    "total_mb": 0.0,
                    "free_mb": 0.0,
                    "used_mb": 0.0,
                    "budget_mb": budget_mb,
                    "over_budget": False,
                    "active_stage": cls._active_stage,
                }

        try:
            if not torch_mod.cuda.is_available():
                return {
                    "available": False,
                    "total_mb": 0.0,
                    "free_mb": 0.0,
                    "used_mb": 0.0,
                    "budget_mb": budget_mb,
                    "over_budget": False,
                    "active_stage": cls._active_stage,
                }
            free_bytes, total_bytes = torch_mod.cuda.mem_get_info(0)
            total_mb = round(total_bytes / (1024 * 1024), 1)
            free_mb = round(free_bytes / (1024 * 1024), 1)
            used_mb = round(max(0.0, total_mb - free_mb), 1)
            over_budget = used_mb > budget_mb
            if over_budget:
                logger.warning(
                    f"[VRAM Watchdog] Mức VRAM sử dụng {used_mb} MiB vượt ngưỡng an toàn {budget_mb} MiB "
                    f"(Stage: {cls._active_stage or 'idle'})."
                )
            return {
                "available": True,
                "total_mb": total_mb,
                "free_mb": free_mb,
                "used_mb": used_mb,
                "budget_mb": budget_mb,
                "over_budget": over_budget,
                "active_stage": cls._active_stage,
            }
        except Exception as exc:
            logger.debug(f"Không thể đọc thông số CUDA VRAM: {exc}")
            return {
                "available": False,
                "total_mb": 0.0,
                "free_mb": 0.0,
                "used_mb": 0.0,
                "budget_mb": budget_mb,
                "over_budget": False,
                "active_stage": cls._active_stage,
            }

    @classmethod
    def release_torch_module_tree(cls, model_ref: Any) -> None:
        """Gỡ hook và tham chiếu tensor PyTorch trước khi gc để thu hồi VRAM tối đa."""
        if model_ref is None:
            return
        try:
            from accelerate.hooks import remove_hook_from_module
            remove_hook_from_module(model_ref, recurse=True)
        except Exception:
            pass
        modules_fn = getattr(model_ref, "modules", None)
        if callable(modules_fn):
            try:
                for mod in list(modules_fn()):
                    for attr in ("_parameters", "_buffers", "_modules"):
                        bucket = getattr(mod, attr, None)
                        if isinstance(bucket, dict):
                            bucket.clear()
            except Exception:
                pass
        for inner_attr in ("model", "vocoder", "text_tokenizer"):
            if hasattr(model_ref, inner_attr):
                try:
                    setattr(model_ref, inner_attr, None)
                except Exception:
                    pass

    @classmethod
    def purge_torch_vram(cls) -> None:
        """Thu gom rác Python và ép PyTorch trả vùng nhớ CUDA chưa sử dụng."""
        gc.collect()
        torch_mod = sys.modules.get("torch")
        if torch_mod is None:
            return
        try:
            if torch_mod.cuda.is_available():
                torch_mod.cuda.synchronize()
                torch_mod.cuda.empty_cache()
                if hasattr(torch_mod.cuda, "ipc_collect"):
                    torch_mod.cuda.ipc_collect()
        except Exception as exc:
            logger.debug(f"Bỏ qua lỗi nhẹ khi purge CUDA cache: {exc}")

    @classmethod
    def _release_loaded_module_engine(cls, module_path: str, class_name: str, released: list[str]) -> None:
        """Chỉ giải phóng engine nếu module đã thực sự được import trong sys.modules."""
        mod = sys.modules.get(module_path)
        if mod is None:
            return
        target_cls = getattr(mod, class_name, None)
        release_fn = getattr(target_cls, "release_model", None) if target_cls else None
        if callable(release_fn):
            try:
                release_fn()
                released.append(f"{class_name}")
            except Exception as exc:
                logger.warning(f"Lỗi khi giải phóng {class_name}: {exc}")

    @classmethod
    def unload_ollama_model(cls, model_name: Optional[str] = None, base_url: Optional[str] = None) -> bool:
        """Yêu cầu Ollama local giải phóng ngay model khỏi VRAM (keep_alive=0) nếu đang chạy."""
        target_model = (model_name or getattr(settings, "LOCAL_LLM_MODEL", "")).strip()
        endpoint_base = (base_url or getattr(settings, "LOCAL_LLM_BASE_URL", "")).strip().rstrip("/")
        if not target_model or not endpoint_base or "/v1" not in endpoint_base and "11434" not in endpoint_base:
            return False

        ollama_api = endpoint_base[:-3] if endpoint_base.endswith("/v1") else endpoint_base
        url = f"{ollama_api}/api/generate"
        payload = json.dumps({"model": target_model, "prompt": "", "keep_alive": 0}).encode("utf-8")
        try:
            req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=3):
                return True
        except Exception:
            return False

    @classmethod
    def release_all_gpu_models(cls, reason: str = "") -> Dict[str, Any]:
        """Xả toàn bộ model đang cache trên GPU và ghi nhận lượng VRAM giải phóng."""
        before = cls.get_vram_snapshot()
        released: list[str] = []

        cls._release_loaded_module_engine("src.core.engines.dubbing.transcriber", "DubbingTranscriber", released)
        cls._release_loaded_module_engine("src.core.engines.dubbing.sensevoice_engine", "SenseVoiceEngine", released)
        cls._release_loaded_module_engine("src.modules.shared.voice.service", "OmniVoiceService", released)

        for name, fn in list(cls._custom_releasers.items()):
            try:
                fn()
                released.append(name)
            except Exception as exc:
                logger.warning(f"Lỗi releaser '{name}': {exc}")

        cls.purge_torch_vram()
        after = cls.get_vram_snapshot()
        freed_mb = round(max(0.0, before.get("used_mb", 0.0) - after.get("used_mb", 0.0)), 1)
        logger.info(
            f"[VRAM Lease] Xả GPU hoàn tất ({reason or 'stage_cleanup'}): "
            f"engines={released or ['none']}, before={before.get('used_mb')}MiB -> after={after.get('used_mb')}MiB "
            f"(freed={freed_mb}MiB)."
        )
        return {
            "released_engines": released,
            "vram_before_mb": before.get("used_mb", 0.0),
            "vram_after_mb": after.get("used_mb", 0.0),
            "freed_mb": freed_mb,
        }

    @classmethod
    @asynccontextmanager
    async def lease(
        cls,
        stage_name: str,
        release_before: bool = True,
        release_after: bool = True,
    ):
        """
        Cấp quyền sử dụng GPU độc quyền theo pha (Sequential VRAM Lease).
        Giúp nhiều job song song không bao giờ tranh chấp hoặc làm tràn VRAM 4GB.
        """
        lock = cls._get_lock()
        async with lock:
            cls._active_stage = stage_name
            if release_before:
                cls.release_all_gpu_models(reason=f"before:{stage_name}")
            snap_in = cls.get_vram_snapshot()
            logger.info(
                f"[VRAM Lease] Bắt đầu pha GPU '{stage_name}' "
                f"(VRAM used={snap_in.get('used_mb')}MiB / free={snap_in.get('free_mb')}MiB)."
            )
            try:
                yield snap_in
            finally:
                if release_after:
                    cls.release_all_gpu_models(reason=f"after:{stage_name}")
                else:
                    cls.purge_torch_vram()
                cls._active_stage = None
