"""
Script chưng cất dữ liệu song ngữ Douyin (ZH -> VI) 100% KHÔNG dùng API Key bên thứ 3.
Chạy trực tiếp trên Google Colab T4 (16GB) hoặc Kaggle P100/T4 x2 miễn phí với Open-Weight Model
(ví dụ: Qwen/Qwen2.5-14B-Instruct-AWQ hoặc Qwen/Qwen3-14B).

Cách chạy mẫu trên Kaggle/Colab:
    python open_teacher_distill.py --input raw_zh_batches.jsonl --output sft_distilled.jsonl
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict, List

GOLDEN_LOCALIZATION_GUIDE = """
Tuân thủ tuyệt đối 8 nguyên tắc biên kịch Vietsub giống người Việt:
1. Dịch thoát ý theo khẩu ngữ đời thường, CẤM dịch từng chữ word-by-word.
2. Khóa đúng cặp xưng hô (Anh-Em, Tao-Mày, Bố-Con, Ta-Ngươi, Bần đạo-Thí chủ), CẤM 'Tôi-Bạn' khi thân/cãi nhau.
3. Tránh từ Hán-Việt cứng ở phim hiện đại (không dùng 'y viện', 'hiện kim', 'tiêu thụ', 'loại chuyện này').
4. Cổ trang/Đạo sĩ giữ chuẩn Hán-Việt (Bổn tọa, Đạo hữu, Thiên sư, Thi biến).
5. Cắt từ đệm vô nghĩa để giữ tốc độ đọc <= 18 ký tự/giây và khớp thời lượng max_c.
6. Thành ngữ/lóng Douyin đổi sang câu cửa miệng Việt (画大饼 -> Hứa lèo, 破防 -> Cay cú, 社死 -> Quê độn thổ).
7. Dòng rác BGM/kêu gọi follow (谢谢大家, 点点关注, 你显示) -> [SKIP].
8. Xuất duy nhất JSON: {"translations": [{"id": 0, "vi": "..."}]}.
""".strip()


def load_batches(input_path: Path) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    with open(input_path, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                records.append(json.loads(line))
    return records


def run_open_teacher_distillation(
    input_path: Path,
    output_path: Path,
    model_id: str = "Qwen/Qwen2.5-14B-Instruct",
    max_new_tokens: int = 1200,
) -> None:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    print(f"[Teacher] Loading open-weight model: {model_id} (0 API Key)...")
    tokenizer = AutoTokenizer.from_pretrained(model_id)
    model = AutoModelForCausalLM.from_pretrained(
        model_id,
        torch_dtype=torch.float16,
        device_map="auto",
    )

    records = load_batches(input_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    written = 0

    with open(output_path, "w", encoding="utf-8") as out_fh:
        for idx, rec in enumerate(records):
            messages = [
                {"role": "system", "content": GOLDEN_LOCALIZATION_GUIDE},
                {"role": "user", "content": json.dumps(rec, ensure_ascii=False)},
            ]
            prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tokenizer([prompt], return_tensors="pt").to(model.device)
            with torch.no_grad():
                gen_ids = model.generate(
                    **inputs,
                    max_new_tokens=max_new_tokens,
                    temperature=0.15,
                    do_sample=True,
                )
            resp_ids = gen_ids[0][inputs["input_ids"].shape[1] :]
            text_out = tokenizer.decode(resp_ids, skip_special_tokens=True).strip()

            sft_sample = {
                "messages": [
                    {"role": "system", "content": "Bạn là Biên kịch Vietsub bản ngữ. Chỉ trả JSON."},
                    {"role": "user", "content": json.dumps(rec, ensure_ascii=False)},
                    {"role": "assistant", "content": text_out},
                ]
            }
            out_fh.write(json.dumps(sft_sample, ensure_ascii=False) + "\n")
            written += 1
            if (idx + 1) % 20 == 0:
                print(f"[Teacher] Đã chưng cất {idx + 1}/{len(records)} batches...")

    print(f"[Teacher] Hoàn tất! Tổng {written} mẫu lưu tại {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Offline Open-Weight Teacher Distillation (0 API Key)")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--model", type=str, default="Qwen/Qwen2.5-14B-Instruct")
    args = parser.parse_args()
    run_open_teacher_distillation(args.input, args.output, model_id=args.model)
