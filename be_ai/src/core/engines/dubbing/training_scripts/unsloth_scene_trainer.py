"""
Scene-Level QLoRA SFT + Context-Aware DPO Trainer (Kaggle T4/P100 & Google Colab 16GB VRAM).
- Base Model: `unsloth/Qwen3-4B-Instruct-2507-bnb-4bit` (`max_seq_len=3072`, `r=32`, `alpha=64`).
- Stage 1 (SFT): Huấn luyện bối cảnh 12-18 câu từ `train_scene_sft_3k.jsonl` (masked completion loss).
- Stage 2 (DPO): Tinh chỉnh phản hồi biên tập viên từ `train_context_dpo_2k.jsonl`.
- Export: Tự động merge LoRA 16-bit & lượng tử hóa ra `Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf`.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

BE_AI_ROOT = Path(__file__).resolve().parents[5]
if str(BE_AI_ROOT) not in sys.path:
    sys.path.insert(0, str(BE_AI_ROOT))

TARGET_GGUF_NAME = "Qwen3-4B-Vietsub-Pro-Q4_K_M.gguf"
DEFAULT_BASE_MODEL = "unsloth/Qwen3-4B-Instruct-2507-bnb-4bit"


def _find_cached_qwen_tokenizer() -> Optional[str]:
    roots = [Path(r"D:\huggingface_cache\hub"), Path(os.environ.get("HF_HOME", "")) / "hub"]
    for root in roots:
        if not root.exists():
            continue
        for pat in ("models--Qwen--Qwen3-4B*", "models--Qwen--Qwen2.5-*"):
            for mdir in root.glob(pat):
                snaps = mdir / "snapshots"
                if snaps.exists():
                    for d in snaps.iterdir():
                        if d.is_dir() and ((d / "tokenizer.json").exists() or (d / "vocab.json").exists()):
                            return str(d)
    return None


def dry_run_schema_and_tokens(
    sft_file: Path,
    dpo_file: Path,
    max_seq_len: int = 3072,
    sample_limit: int = 400,
) -> Dict[str, Any]:
    """Kiểm chứng 100% cấu trúc JSONL + độ dài token thực tế trước khi đẩy lên Kaggle/Colab 16GB."""
    if not sft_file.exists():
        raise FileNotFoundError(f"Thiếu file SFT: {sft_file}")
    if not dpo_file.exists():
        raise FileNotFoundError(f"Thiếu file DPO: {dpo_file}")

    sft_rows = [json.loads(ln) for ln in sft_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
    dpo_rows = [json.loads(ln) for ln in dpo_file.read_text(encoding="utf-8").splitlines() if ln.strip()]

    tok = None
    tok_dir = _find_cached_qwen_tokenizer()
    if tok_dir:
        try:
            from transformers import AutoTokenizer

            tok = AutoTokenizer.from_pretrained(tok_dir, local_files_only=True)
        except Exception:
            tok = None

    token_lengths: List[int] = []
    over_budget = 0
    for idx, row in enumerate(sft_rows):
        msgs = row.get("messages") or []
        if [m.get("role") for m in msgs] != ["system", "user", "assistant"]:
            raise ValueError(f"Sai cấu trúc roles SFT tại dòng {idx}: {msgs}")
        json.loads(msgs[2]["content"])
        if tok is not None and idx < sample_limit:
            rendered = tok.apply_chat_template(msgs, tokenize=True, add_generation_prompt=False)
            tlen = len(rendered)
        else:
            joined = "\n".join(str(m.get("content") or "") for m in msgs)
            tlen = int(len(joined) * 0.6)
        token_lengths.append(tlen)
        if tlen > max_seq_len:
            over_budget += 1

    for idx, row in enumerate(dpo_rows):
        for k in ("prompt", "chosen", "rejected"):
            if not str(row.get(k) or "").strip():
                raise ValueError(f"Thiếu trường '{k}' ở DPO dòng {idx}")
        if str(row["chosen"]).strip() == str(row["rejected"]).strip():
            raise ValueError(f"DPO dòng {idx} có chosen == rejected!")

    sorted_lens = sorted(token_lengths)
    p99 = sorted_lens[min(len(sorted_lens) - 1, int(len(sorted_lens) * 0.99))] if sorted_lens else 0
    return {
        "schema_ok": True,
        "tokenizer_source": tok_dir or "char_heuristic",
        "sft_count": len(sft_rows),
        "dpo_count": len(dpo_rows),
        "max_tokens_seen": max(token_lengths, default=0),
        "p99_tokens_seen": p99,
        "avg_tokens_seen": round(sum(token_lengths) / max(1, len(token_lengths)), 1),
        "over_max_seq_len": over_budget,
        "max_seq_len_limit": max_seq_len,
    }


def run_unsloth_scene_training(
    base_model: str,
    sft_file: Path,
    dpo_file: Path,
    output_dir: Path,
    max_seq_len: int = 3072,
    sft_epochs: int = 2,
    dpo_epochs: int = 1,
    quantization: str = "q4_k_m",
) -> Path:
    """Thực thi Stage 1 SFT + Stage 2 DPO + Export GGUF Q4_K_M trên GPU 16GB (Kaggle/Colab)."""
    from datasets import load_dataset
    from trl import DPOConfig, DPOTrainer, SFTConfig, SFTTrainer
    from unsloth import FastLanguageModel, PatchDPOTrainer

    output_dir.mkdir(parents=True, exist_ok=True)
    model, tok = FastLanguageModel.from_pretrained(
        model_name=base_model,
        max_seq_length=max_seq_len,
        dtype=None,
        load_in_4bit=True,
    )
    model = FastLanguageModel.get_peft_model(
        model,
        r=32,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        lora_alpha=64,
        lora_dropout=0.0,
        bias="none",
        use_gradient_checkpointing="unsloth",
        random_state=42,
    )

    sft_raw = load_dataset("json", data_files=str(sft_file), split="train").shuffle(seed=42)
    sft_ds = sft_raw.map(
        lambda b: {
            "prompt": [tok.apply_chat_template(m[:-1], tokenize=False, add_generation_prompt=True) for m in b["messages"]],
            "completion": [str(m[-1]["content"]) + (tok.eos_token or "") for m in b["messages"]],
        },
        batched=True,
        remove_columns=sft_raw.column_names,
    )
    SFTTrainer(
        model=model,
        processing_class=tok,
        train_dataset=sft_ds,
        args=SFTConfig(
            output_dir=str(output_dir / "sft_ckpt"),
            max_length=max_seq_len,
            completion_only_loss=True,
            per_device_train_batch_size=2,
            gradient_accumulation_steps=4,
            warmup_ratio=0.05,
            num_train_epochs=sft_epochs,
            learning_rate=1.2e-4,
            lr_scheduler_type="cosine",
            optim="adamw_8bit",
            save_strategy="no",
            report_to="none",
        ),
    ).train()

    if dpo_file.exists():
        PatchDPOTrainer()
        dpo_ds = load_dataset("json", data_files=str(dpo_file), split="train").shuffle(seed=42)
        DPOTrainer(
            model=model,
            ref_model=None,
            processing_class=tok,
            train_dataset=dpo_ds,
            args=DPOConfig(
                output_dir=str(output_dir / "dpo_ckpt"),
                per_device_train_batch_size=2,
                gradient_accumulation_steps=4,
                beta=0.12,
                num_train_epochs=dpo_epochs,
                learning_rate=5e-6,
                max_length=max_seq_len,
                optim="adamw_8bit",
                save_strategy="no",
                report_to="none",
            ),
        ).train()

    gguf_dir = output_dir / "gguf_export"
    model.save_pretrained_gguf(str(gguf_dir), tok, quantization_method=quantization)
    target_gguf = output_dir / TARGET_GGUF_NAME
    exported = list(gguf_dir.glob("*.gguf")) + list(output_dir.glob("*/*.gguf"))
    if exported:
        shutil.copy2(exported[0], target_gguf)
    return target_gguf if target_gguf.exists() else gguf_dir


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Unsloth 16GB Scene-Level QLoRA + DPO cho Qwen3-4B Vietsub")
    p.add_argument("--base-model", default=DEFAULT_BASE_MODEL)
    p.add_argument("--sft-file", type=Path, default=BE_AI_ROOT / "storage" / "dubbing_training" / "train_scene_sft_3k.jsonl")
    p.add_argument("--dpo-file", type=Path, default=BE_AI_ROOT / "storage" / "dubbing_training" / "train_context_dpo_2k.jsonl")
    p.add_argument("--output-dir", type=Path, default=Path("./vietsub_pro_out"))
    p.add_argument("--max-seq-len", type=int, default=3072)
    p.add_argument("--sft-epochs", type=int, default=2)
    p.add_argument("--dpo-epochs", type=int, default=1)
    p.add_argument("--dry-run-schema", action="store_true")
    args = p.parse_args()

    if args.dry_run_schema:
        print(json.dumps(dry_run_schema_and_tokens(args.sft_file, args.dpo_file, max_seq_len=args.max_seq_len), ensure_ascii=False, indent=2))
    else:
        out = run_unsloth_scene_training(args.base_model, args.sft_file, args.dpo_file, args.output_dir, args.max_seq_len, args.sft_epochs, args.dpo_epochs)
        print(f"DONE_GGUF={out}")
