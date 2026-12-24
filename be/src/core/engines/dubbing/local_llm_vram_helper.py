"""Helper đo VRAM an toàn, chọn GPU Vulkan rời và tối ưu cấu hình llama-server cho GPU 4GB."""
from __future__ import annotations

import logging
import subprocess
import sys
from pathlib import Path
from typing import List, Optional, Tuple

logger = logging.getLogger("local_llm_runner")

_CACHED_NV_VULKAN_DEV: Optional[str] = None
_CACHED_NV_VULKAN_PROBED: bool = False


def get_nvidia_smi_free_mb() -> Optional[float]:
    """Đọc dung lượng VRAM trống trực tiếp qua nvidia-smi (không tạo CUDA context)."""
    try:
        res = subprocess.run(
            ["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
            timeout=3,
        )
        if res.returncode == 0:
            raw = (res.stdout.strip().splitlines() or ["0"])[0].strip()
            return float(raw)
    except Exception:
        pass
    return None


def get_torch_free_vram_mb() -> Optional[float]:
    """Đọc VRAM trống qua PyTorch CUDA nếu torch đã nạp (tính cả CUDA pool reservation)."""
    torch_mod = sys.modules.get("torch")
    if torch_mod is None:
        return None
    try:
        if torch_mod.cuda.is_available():
            free_b, _total_b = torch_mod.cuda.mem_get_info(0)
            return round(free_b / (1024 * 1024), 1)
    except Exception:
        pass
    return None


def get_conservative_free_vram_mb() -> Optional[float]:
    """Lấy giá trị VRAM trống nhỏ hơn giữa nvidia-smi và CUDA để chống tràn Shared GPU Memory (WDDM)."""
    samples = [v for v in (get_nvidia_smi_free_mb(), get_torch_free_vram_mb()) if v is not None and v > 0]
    return min(samples) if samples else None


def compute_safe_ngl_and_ctx(requested_ctx: int = 4096) -> Tuple[int, int, Optional[float]]:
    """
    Tính (-ngl, -c, free_mb) an toàn trên GPU 4GB Windows WDDM:
    - Chừa sẵn >= 1050 MiB cho Vulkan compute buffers + KV cache + desktop WDDM khi free < 3550 MiB.
    - Giới hạn context 2048 và tối đa 20 layer GPU khi ở chế độ chia sẻ RAM để tránh nghẽn PCIe.
    """
    free_mb = get_conservative_free_vram_mb()
    if free_mb is None:
        return 16, min(requested_ctx, 2048), None
    if free_mb >= 3550:
        return 99, min(requested_ctx, 3072), free_mb
    ngl = max(6, min(20, int((free_mb - 1050.0) / 74.0)))
    eff_ctx = min(requested_ctx, 2048) if ngl < 24 else min(requested_ctx, 3072)
    return ngl, eff_ctx, free_mb


def detect_nvidia_vulkan_device(llama_exe: Path) -> Optional[str]:
    """Chọn đúng GPU rời NVIDIA và cache kết quả tránh chạy lại --list-devices mỗi job."""
    global _CACHED_NV_VULKAN_DEV, _CACHED_NV_VULKAN_PROBED
    if _CACHED_NV_VULKAN_PROBED:
        return _CACHED_NV_VULKAN_DEV
    try:
        res = subprocess.run([str(llama_exe), "--list-devices"], capture_output=True, text=True, timeout=5)
        for line in (res.stdout + "\n" + res.stderr).splitlines():
            if "nvidia" in line.lower() and ":" in line:
                dev = line.split(":", 1)[0].strip()
                if dev:
                    _CACHED_NV_VULKAN_DEV = dev
                    break
    except Exception:
        pass
    _CACHED_NV_VULKAN_PROBED = True
    return _CACHED_NV_VULKAN_DEV


def build_llama_server_cmd(
    llama_exe: Path,
    gguf: Path,
    port: int,
    ctx_size: int,
    ngl: int,
    nv_dev: Optional[str],
) -> List[str]:
    """Tạo lệnh llama-server với KV cache q8_0 + Flash Attention giảm ~50% VRAM KV cache."""
    cmd = [
        str(llama_exe),
        "-m", str(gguf),
        "--host", "127.0.0.1",
        "--port", str(port),
        "-c", str(ctx_size),
        "-ngl", str(ngl),
        "-np", "1",
        "-fa", "on",
        "-ctk", "q8_0",
        "-ctv", "q8_0",
        "--reasoning", "off",
        "--reasoning-budget", "0",
    ]
    if nv_dev:
        cmd.extend(["-dev", nv_dev, "-sm", "none"])
    return cmd
