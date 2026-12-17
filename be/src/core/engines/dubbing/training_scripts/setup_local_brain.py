"""
Script tải trọn gói llama-server Vulkan GPU (tương thích mọi driver NVIDIA RTX) + Qwen3-4B-Q4_K_M.gguf
(hỗ trợ resume -C -) vào D:\\video_ai_models.
Chạy trực tiếp: python -m src.core.engines.dubbing.training_scripts.setup_local_brain
"""
from __future__ import annotations

import subprocess
import zipfile
from pathlib import Path

MODELS_DIR = Path(r"D:\video_ai_models")
LLAMA_BIN_DIR = MODELS_DIR / "llama_bin"

DOWNLOAD_TARGETS = [
    (
        "llama-b13368-bin-win-vulkan-x64.zip",
        "https://github.com/ggml-org/llama.cpp/releases/download/b13368/llama-b13368-bin-win-vulkan-x64.zip",
    ),
    (
        "Qwen3-4B-Q4_K_M.gguf",
        "https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf",
    ),
]


def download_resumable(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"[Setup] Đang tải (hỗ trợ resume): {dest.name}...")
    cmd = ["curl.exe", "-L", "-C", "-", "--retry", "5", "--retry-delay", "3", "-o", str(dest), url]
    res = subprocess.run(cmd)
    if res.returncode != 0:
        raise RuntimeError(f"Tải thất bại ({res.returncode}): {url}")


def setup_local_gguf_stack() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    LLAMA_BIN_DIR.mkdir(parents=True, exist_ok=True)

    for fname, url in DOWNLOAD_TARGETS:
        target = MODELS_DIR / fname
        if fname == "Qwen3-4B-Q4_K_M.gguf" and target.exists() and target.stat().st_size > 2_400_000_000:
            print(f"[Setup] Đã có sẵn {fname}, bỏ qua tải lại.")
            continue
        download_resumable(url, target)
        if fname.endswith(".zip"):
            print(f"[Setup] Đang giải nén {fname} -> {LLAMA_BIN_DIR}...")
            with zipfile.ZipFile(target, "r") as zf:
                zf.extractall(LLAMA_BIN_DIR)

    exe_path = LLAMA_BIN_DIR / "llama-server.exe"
    gguf_path = MODELS_DIR / "Qwen3-4B-Q4_K_M.gguf"
    print(f"[Setup] llama-server.exe ready={exe_path.exists()} | Qwen3-4B GGUF ready={gguf_path.exists()}")


if __name__ == "__main__":
    setup_local_gguf_stack()
