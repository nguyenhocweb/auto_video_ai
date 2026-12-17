"""
Hợp nhất Vietsub LoRA adapter + Qwen2.5-1.5B-Instruct thành bản Safetensors FP16
và nạp trực tiếp vào Ollama Q4_K_M để chạy suy luận C++ siêu tốc trên RTX 3050 4GB.

Chạy từ thư mục be_ai/:
    python -m src.core.engines.dubbing.training_scripts.export_to_ollama
"""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

MERGED_DIR = Path(r"D:\video_ai_models\vietsub_merged_fp16")
MODEL_NAME = "vietsub-brain"


def export_adapter_to_ollama(model_name: str = MODEL_NAME) -> bool:
    """Merge LoRA adapter vào base FP16 trên CPU RAM rồi tạo model Ollama Q4_K_M."""
    _, adapter_dir = LocalLLMRunner.find_inprocess_target()
    adapter_path = Path(adapter_dir) if adapter_dir else LocalLLMRunner.find_trained_vietsub_adapter()
    if not adapter_path or not adapter_path.exists():
        raise FileNotFoundError("Chưa tìm thấy D:\\video_ai_models\\vietsub_lora_adapter đã train.")

    import json
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cfg = json.loads((adapter_path / "adapter_config.json").read_text(encoding="utf-8"))
    base_dir = str(cfg.get("base_model_name_or_path") or "").strip()
    if not base_dir or not Path(base_dir).exists():
        raise FileNotFoundError(f"Không tìm thấy base model tại {base_dir}")

    print(f"[Export] Merging base FP16 ({base_dir}) + LoRA ({adapter_path}) trên CPU...")
    tokenizer = AutoTokenizer.from_pretrained(base_dir, local_files_only=True)
    base_model = AutoModelForCausalLM.from_pretrained(
        base_dir,
        torch_dtype=torch.float16,
        device_map="cpu",
        local_files_only=True,
        low_cpu_mem_usage=True,
    )
    merged = PeftModel.from_pretrained(base_model, str(adapter_path)).merge_and_unload()

    if MERGED_DIR.exists():
        shutil.rmtree(MERGED_DIR, ignore_errors=True)
    MERGED_DIR.mkdir(parents=True, exist_ok=True)
    merged.save_pretrained(str(MERGED_DIR), safe_serialization=True)
    tokenizer.save_pretrained(str(MERGED_DIR))
    print(f"[Export] Đã xuất merged Safetensors tới {MERGED_DIR}")

    modelfile = MERGED_DIR / "Modelfile"
    modelfile.write_text(
        f"FROM {MERGED_DIR}\n"
        "PARAMETER temperature 0.15\n"
        "PARAMETER top_p 0.9\n"
        "PARAMETER repeat_penalty 1.08\n"
        "PARAMETER num_ctx 4096\n",
        encoding="utf-8",
    )

    if not shutil.which("ollama"):
        print("[Export] Không tìm thấy lệnh `ollama`, bỏ qua bước tạo model Ollama.")
        return False

    print(f"[Export] Đang tạo Ollama model '{model_name}' (int4 / q4_K_M)...")
    ok = False
    for quant in ("int4", "q4_K_M", "Q4_K_M"):
        proc = subprocess.run(
            ["ollama", "create", model_name, "-f", str(modelfile), "-q", quant],
            check=False,
        )
        if proc.returncode == 0:
            ok = True
            print(f"[Export] ollama create ({quant}) -> ok=True")
            break
    if not ok:
        print("[Export] ollama create -> ok=False")
    if ok and MERGED_DIR.exists():
        shutil.rmtree(MERGED_DIR, ignore_errors=True)
        print(f"[Export] Đã dọn dẹp thư mục trung gian {MERGED_DIR} để tiết kiệm ổ đĩa.")
    return ok


if __name__ == "__main__":
    export_adapter_to_ollama()
