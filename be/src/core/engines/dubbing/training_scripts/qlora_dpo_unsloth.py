"""
Script Huấn Luyện Đầu Não AI Agent Vietsub (Stage 1: QLoRA SFT -> Stage 2: DPO -> Export Adapter / GGUF).
- Tự chọn backend:
  * `local_peft_4bit` (Windows RTX 3050 4GB VRAM: `peft` + `trl` + `bitsandbytes` NF4, lưu LoRA adapter gọn ~50MB).
  * `unsloth` (Kaggle T4/P100 hoặc Google Colab T4 16GB VRAM: xuất thẳng GGUF Q4_K_M).
"""
from __future__ import annotations

import argparse
import gc
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

BE_AI_ROOT = Path(__file__).resolve().parents[5]
if str(BE_AI_ROOT) not in sys.path:
    sys.path.insert(0, str(BE_AI_ROOT))

_SYS_TRANSLATOR = (
    "Bạn là Biên kịch phụ đề & lồng tiếng người Việt bản ngữ. "
    "Dịch 100% TIẾNG VIỆT THOÁT Ý theo khẩu ngữ tự nhiên đúng vai vế xưng hô, tuyệt đối KHÔNG dịch word-by-word, "
    "CHỈ dịch đúng nội dung câu gốc, TUYỆT ĐỐI KHÔNG bịa tên nhân vật lạ, KHÔNG sót chữ Trung hay tiếng Anh. "
    "Nếu câu gốc là rác BGM/follow hãy điền \"[SKIP]\". "
    "BẮT BUỘC trả về JSON Object dạng: {\"translations\": [{\"id\": 0, \"vi\": \"...\"}]}."
)


def resolve_local_base_model(base_model: str) -> str:
    """Ưu tiên snapshot Qwen2.5-1.5B-Instruct sẵn trên D:\\huggingface_cache khi chạy local."""
    if base_model not in ("auto", "local"):
        return base_model
    roots = [Path(r"D:\huggingface_cache\hub"), Path(os.environ.get("HF_HOME", "")) / "hub"]
    for root in roots:
        snaps = root / "models--Qwen--Qwen2.5-1.5B-Instruct" / "snapshots"
        if snaps.exists():
            for d in snaps.iterdir():
                if d.is_dir() and any(d.glob("*.safetensors")):
                    return str(d)
    return "Qwen/Qwen2.5-1.5B-Instruct"


def _load_local_4bit_model_and_tokenizer(base_path: str, adapter_dir: Optional[Path] = None):
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

    use_bf16 = torch.cuda.is_available() and torch.cuda.is_bf16_supported()
    comp_dtype = torch.bfloat16 if use_bf16 else torch.float16
    bnb_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=comp_dtype,
        bnb_4bit_use_double_quant=True,
    )
    is_local_dir = Path(base_path).exists()
    tok = AutoTokenizer.from_pretrained(base_path, local_files_only=is_local_dir)
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        base_path,
        quantization_config=bnb_cfg,
        device_map={"": 0} if torch.cuda.is_available() else "cpu",
        low_cpu_mem_usage=True,
        local_files_only=is_local_dir,
    )
    if adapter_dir and adapter_dir.exists() and (adapter_dir / "adapter_config.json").exists():
        model = PeftModel.from_pretrained(model, str(adapter_dir))
    return model, tok, use_bf16


def run_local_peft_training(
    base_model: str,
    sft_files: List[str],
    dpo_file: str,
    output_dir: Path,
    eval_file: Optional[Path] = None,
    max_length: int = 768,
    sft_epochs: int = 2,
    dpo_epochs: int = 1,
    skip_baseline: bool = False,
    resume_adapter: Optional[Path] = None,
) -> Dict[str, Any]:
    """Huấn luyện QLoRA SFT + DPO trực tiếp trên RTX 3050 4GB VRAM với checkpoint cleanup."""
    import torch
    from datasets import concatenate_datasets, load_dataset
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from trl import DPOConfig, DPOTrainer, SFTConfig, SFTTrainer
    from src.core.engines.dubbing.eval_harness import VietsubEvalHarness

    base_path = resolve_local_base_model(base_model)
    output_dir.mkdir(parents=True, exist_ok=True)
    tmp_ckpt = output_dir / "_tmp_ckpt"
    if torch.cuda.is_available():
        torch.cuda.reset_peak_memory_stats()

    from peft import PeftModel
    model, tok, use_bf16 = _load_local_4bit_model_and_tokenizer(base_path)
    report: Dict[str, Any] = {"base_model": base_path, "output_dir": str(output_dir)}

    if eval_file and eval_file.exists() and not skip_baseline:
        print("[Eval-Before] Chấm điểm Baseline trước khi train...", flush=True)
        report["eval_before"] = VietsubEvalHarness.evaluate_hf_model_on_set(model, tok, golden_path=eval_file)

    model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True, gradient_checkpointing_kwargs={"use_reentrant": False})
    model.config.use_cache = False
    if resume_adapter and resume_adapter.exists() and (resume_adapter / "adapter_config.json").exists():
        print(f"[Resume] Nạp tiếp LoRA adapter: {resume_adapter}", flush=True)
        model = PeftModel.from_pretrained(model, str(resume_adapter), is_trainable=True)
    else:
        lora_cfg = LoraConfig(
            r=16, lora_alpha=32, lora_dropout=0.05, bias="none", task_type="CAUSAL_LM",
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        )
        model = get_peft_model(model, lora_cfg)
    model.print_trainable_parameters()

    # --- STAGE 1: SFT (completion_only_loss=True chỉ học JSON assistant) ---
    if sft_epochs > 0:
        sft_parts = [load_dataset("json", data_files=f, split="train") for f in sft_files if Path(f).exists()]
        if not sft_parts:
            raise FileNotFoundError("Không tìm thấy file JSONL SFT hợp lệ.")
        sft_raw = concatenate_datasets(sft_parts).shuffle(seed=42)
        sft_ds = sft_raw.map(
            lambda b: {
                "prompt": [tok.apply_chat_template(m[:-1], tokenize=False, add_generation_prompt=True) for m in b["messages"]],
                "completion": [str(m[-1]["content"]) + (tok.eos_token or "") for m in b["messages"]],
            },
            batched=True,
            remove_columns=sft_raw.column_names,
        )
        print(f"[Stage 1 SFT] Bắt đầu train {len(sft_ds)} batches x {sft_epochs} epochs (max_len={max_length})...")
        sft_trainer = SFTTrainer(
            model=model,
            processing_class=tok,
            train_dataset=sft_ds,
            args=SFTConfig(
                output_dir=str(tmp_ckpt / "sft"),
                max_length=max_length,
                completion_only_loss=True,
                per_device_train_batch_size=1,
                gradient_accumulation_steps=4,
                num_train_epochs=sft_epochs,
                learning_rate=1.8e-4,
                warmup_steps=10,
                logging_steps=10,
                save_strategy="no",
                optim="paged_adamw_8bit",
                lr_scheduler_type="cosine",
                bf16=use_bf16,
                fp16=not use_bf16,
                gradient_checkpointing=True,
                gradient_checkpointing_kwargs={"use_reentrant": False},
                report_to="none",
            ),
        )
        sft_res = sft_trainer.train()
        report["sft_train_loss"] = round(float(sft_res.training_loss), 4)
        model.save_pretrained(str(output_dir))
        tok.save_pretrained(str(output_dir))
        print(f"[Stage 1 SFT] Hoàn tất (loss={report['sft_train_loss']}), đã lưu checkpoint adapter.", flush=True)
        del sft_trainer
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    # --- STAGE 2: DPO (Củng cố bản ngữ & tẩy dịch máy) ---
    if dpo_file and Path(dpo_file).exists():
        dpo_raw = load_dataset("json", data_files=dpo_file, split="train").shuffle(seed=42)
        dpo_ds = dpo_raw.map(
            lambda b: {
                "prompt": [tok.apply_chat_template([{"role": "system", "content": _SYS_TRANSLATOR}, {"role": "user", "content": p}], tokenize=False, add_generation_prompt=True) for p in b["prompt"]],
                "chosen": [c + (tok.eos_token or "") for c in b["chosen"]],
                "rejected": [r + (tok.eos_token or "") for r in b["rejected"]],
            },
            batched=True,
            remove_columns=dpo_raw.column_names,
        )
        print(f"[Stage 2 DPO] Bắt đầu train {len(dpo_ds)} cặp Chosen vs Rejected...")
        dpo_trainer = DPOTrainer(
            model=model,
            ref_model=None,
            processing_class=tok,
            train_dataset=dpo_ds,
            args=DPOConfig(
                output_dir=str(tmp_ckpt / "dpo"),
                max_length=384,
                per_device_train_batch_size=1,
                gradient_accumulation_steps=4,
                beta=0.15,
                num_train_epochs=dpo_epochs,
                learning_rate=1e-5,
                logging_steps=10,
                save_strategy="no",
                optim="paged_adamw_8bit",
                bf16=use_bf16,
                fp16=not use_bf16,
                gradient_checkpointing=True,
                gradient_checkpointing_kwargs={"use_reentrant": False},
                report_to="none",
            ),
        )
        dpo_res = dpo_trainer.train()
        report["dpo_train_loss"] = round(float(dpo_res.training_loss), 4)
        if "ref" in getattr(model, "peft_config", {}):
            model.delete_adapter("ref")
        del dpo_trainer
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

    model.config.use_cache = True
    model.save_pretrained(str(output_dir))
    tok.save_pretrained(str(output_dir))
    shutil.rmtree(tmp_ckpt, ignore_errors=True)

    if eval_file and eval_file.exists():
        print("[Eval-After] Chấm điểm Sau Huấn Luyện trên Held-Out Set...")
        report["eval_after"] = VietsubEvalHarness.evaluate_hf_model_on_set(model, tok, golden_path=eval_file)

    if torch.cuda.is_available():
        report["peak_vram_mb"] = round(torch.cuda.max_memory_allocated() / 1024**2, 1)
    (output_dir / "training_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def run_unsloth_pipeline(base_model: str, sft_files: List[str], dpo_file: str, output_dir: Path, max_seq_len: int = 3072, sft_epochs: int = 2, dpo_epochs: int = 1, quantization: str = "q4_k_m") -> None:
    """Pipeline Unsloth + Export GGUF Q4_K_M cho Kaggle/Colab 16GB VRAM."""
    from datasets import concatenate_datasets, load_dataset
    from trl import DPOConfig, DPOTrainer, SFTConfig, SFTTrainer
    from unsloth import FastLanguageModel, PatchDPOTrainer

    output_dir.mkdir(parents=True, exist_ok=True)
    model, tok = FastLanguageModel.from_pretrained(model_name=base_model, max_seq_length=max_seq_len, dtype=None, load_in_4bit=True)
    model = FastLanguageModel.get_peft_model(model, r=32, target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"], lora_alpha=64, lora_dropout=0.0, bias="none", use_gradient_checkpointing="unsloth", random_state=42)
    sft_parts = [load_dataset("json", data_files=f, split="train") for f in sft_files if Path(f).exists()]
    sft_raw = concatenate_datasets(sft_parts).shuffle(seed=42)
    sft_ds = sft_raw.map(lambda b: {"prompt": [tok.apply_chat_template(m[:-1], tokenize=False, add_generation_prompt=True) for m in b["messages"]], "completion": [str(m[-1]["content"]) + (tok.eos_token or "") for m in b["messages"]]}, batched=True, remove_columns=sft_raw.column_names)
    SFTTrainer(model=model, processing_class=tok, train_dataset=sft_ds, args=SFTConfig(output_dir=str(output_dir / "sft_ckpt"), max_length=max_seq_len, completion_only_loss=True, per_device_train_batch_size=2, gradient_accumulation_steps=4, num_train_epochs=sft_epochs, learning_rate=1.5e-4, optim="adamw_8bit", report_to="none")).train()
    if dpo_file and Path(dpo_file).exists():
        PatchDPOTrainer()
        dpo_ds = load_dataset("json", data_files=dpo_file, split="train")
        DPOTrainer(model=model, ref_model=None, processing_class=tok, train_dataset=dpo_ds, args=DPOConfig(output_dir=str(output_dir / "dpo_ckpt"), per_device_train_batch_size=2, gradient_accumulation_steps=4, beta=0.1, num_train_epochs=dpo_epochs, learning_rate=5e-6, max_length=max_seq_len, optim="adamw_8bit", report_to="none")).train()
    model.save_pretrained_gguf(str(output_dir / "gguf_export"), tok, quantization_method=quantization)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="QLoRA SFT + DPO Trainer cho Đầu não Vietsub")
    p.add_argument("--backend", choices=["auto", "local", "unsloth"], default="auto")
    p.add_argument("--base-model", type=str, default="auto")
    p.add_argument("--sft-files", nargs="*", default=[str(BE_AI_ROOT / "storage" / "dubbing_training" / "train_sft_clean.jsonl")])
    p.add_argument("--dpo-file", type=str, default=str(BE_AI_ROOT / "storage" / "dubbing_training" / "train_dpo_clean.jsonl"))
    p.add_argument("--eval-file", type=Path, default=BE_AI_ROOT / "storage" / "dubbing_training" / "heldout_eval_30.json")
    p.add_argument("--output-dir", type=Path, default=Path(r"D:\video_ai_models\vietsub_lora_adapter"))
    p.add_argument("--sft-epochs", type=int, default=3)
    p.add_argument("--dpo-epochs", type=int, default=2)
    p.add_argument("--skip-baseline", action="store_true")
    p.add_argument("--eval-only", action="store_true")
    p.add_argument("--adapter-dir", type=Path, default=None)
    args = p.parse_args()

    if args.eval_only:
        from src.core.engines.dubbing.eval_harness import VietsubEvalHarness
        m, tk, _ = _load_local_4bit_model_and_tokenizer(resolve_local_base_model(args.base_model), args.adapter_dir)
        res = VietsubEvalHarness.evaluate_hf_model_on_set(m, tk, golden_path=args.eval_file)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    elif args.backend == "unsloth":
        run_unsloth_pipeline("unsloth/Qwen3-4B-Instruct-2507-bnb-4bit" if args.base_model == "auto" else args.base_model, args.sft_files, args.dpo_file, args.output_dir, sft_epochs=args.sft_epochs, dpo_epochs=args.dpo_epochs)
    else:
        use_unsloth = False
        if args.backend == "auto":
            try:
                import unsloth  # noqa: F401
                use_unsloth = True
            except Exception:
                use_unsloth = False
        if use_unsloth:
            run_unsloth_pipeline("unsloth/Qwen3-4B-Instruct-2507-bnb-4bit" if args.base_model == "auto" else args.base_model, args.sft_files, args.dpo_file, args.output_dir, sft_epochs=args.sft_epochs, dpo_epochs=args.dpo_epochs)
        else:
            out = run_local_peft_training(args.base_model, args.sft_files, args.dpo_file, args.output_dir, eval_file=args.eval_file, sft_epochs=args.sft_epochs, dpo_epochs=args.dpo_epochs, skip_baseline=args.skip_baseline, resume_adapter=args.adapter_dir)
            print(json.dumps(out, ensure_ascii=False, indent=2))
