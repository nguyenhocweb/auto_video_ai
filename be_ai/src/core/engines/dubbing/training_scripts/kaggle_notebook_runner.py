"""
Trình đóng gói 1-lệnh Gói Huấn luyện Kaggle / Google Colab 16GB VRAM:
- Tự động build mới `train_scene_sft_3k.jsonl` + `train_context_dpo_2k.jsonl` (đã gồm human feedback).
- Tạo Jupyter Notebook `train_vietsub_pro_kaggle_colab.ipynb` (chạy 1 nút -> xuất GGUF Q4_K_M).
- Nén gọn thành `storage/dubbing_training/kaggle_vietsub_bundle.zip`.
"""
from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path
from typing import Any, Dict

BE_AI_ROOT = Path(__file__).resolve().parents[5]
if str(BE_AI_ROOT) not in sys.path:
    sys.path.insert(0, str(BE_AI_ROOT))

from src.core.config import settings
from src.core.engines.dubbing.scene_sft_builder import SceneSFTBuilder


def build_colab_kaggle_notebook() -> Dict[str, Any]:
    """Sinh file .ipynb chuẩn Jupyter v4 cho Kaggle (T4 x2 / P100) hoặc Google Colab T4."""
    cells = [
        {
            "cell_type": "markdown",
            "metadata": {},
            "source": [
                "# Vietsub AI Editor Pro — Qwen3-4B QLoRA + DPO (16GB VRAM)\n",
                "Upload file `kaggle_vietsub_bundle.zip` rồi bấm **Run All** để train và xuất `Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf`.",
            ],
        },
        {
            "cell_type": "code",
            "execution_count": None,
            "metadata": {},
            "outputs": [],
            "source": [
                "!pip install -q --upgrade unsloth trl datasets accelerate bitsandbytes\n",
                "!unzip -o kaggle_vietsub_bundle.zip -d /kaggle/working/vietsub_work || unzip -o kaggle_vietsub_bundle.zip -d ./vietsub_work",
            ],
        },
        {
            "cell_type": "code",
            "execution_count": None,
            "metadata": {},
            "outputs": [],
            "source": [
                "import os\n",
                "work = '/kaggle/working/vietsub_work' if os.path.exists('/kaggle/working/vietsub_work') else './vietsub_work'\n",
                "!python {work}/unsloth_scene_trainer.py --sft-file {work}/train_scene_sft_3k.jsonl --dpo-file {work}/train_context_dpo_2k.jsonl --output-dir {work}/out --dry-run-schema\n",
                "!python {work}/unsloth_scene_trainer.py --sft-file {work}/train_scene_sft_3k.jsonl --dpo-file {work}/train_context_dpo_2k.jsonl --output-dir {work}/out --sft-epochs 2 --dpo-epochs 1",
            ],
        },
        {
            "cell_type": "markdown",
            "metadata": {},
            "source": [
                "## Tải file GGUF về máy Windows\n",
                "Copy `out/Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf` vào `D:\\video_ai_models\\Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf` rồi khởi động lại `run_be_ai.bat`.",
            ],
        },
    ]
    return {
        "cells": cells,
        "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}},
        "nbformat": 4,
        "nbformat_minor": 5,
    }


def package_kaggle_bundle(output_dir: Path | None = None) -> Dict[str, Any]:
    out_dir = output_dir or (settings.STORAGE_DIR / "dubbing_training")
    ds_info = SceneSFTBuilder.build_scene_datasets(output_dir=out_dir)

    trainer_path = Path(__file__).resolve().parent / "unsloth_scene_trainer.py"
    nb_path = out_dir / "train_vietsub_pro_kaggle_colab.ipynb"
    nb_path.write_text(json.dumps(build_colab_kaggle_notebook(), ensure_ascii=False, indent=2), encoding="utf-8")

    zip_path = out_dir / "kaggle_vietsub_bundle.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(ds_info["train_scene_sft_file"], arcname="train_scene_sft_3k.jsonl")
        zf.write(ds_info["train_context_dpo_file"], arcname="train_context_dpo_2k.jsonl")
        zf.write(trainer_path, arcname="unsloth_scene_trainer.py")
        zf.write(nb_path, arcname="train_vietsub_pro_kaggle_colab.ipynb")

    return {
        **ds_info,
        "notebook_file": str(nb_path),
        "bundle_zip": str(zip_path),
        "bundle_size_mb": round(zip_path.stat().st_size / (1024 * 1024), 2),
    }


if __name__ == "__main__":
    print(json.dumps(package_kaggle_bundle(), ensure_ascii=False, indent=2))
