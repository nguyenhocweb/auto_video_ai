import gc
import logging
import os
import socket
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger("local_llm_runner")


class LocalLLMRunner:
    """
    Trình quản lý suy luận Local 0 API Key không cần dịch vụ ngoài cài sẵn:
    1. Nếu tìm thấy llama-server.exe + file .gguf ở D:\\video_ai_models -> tự bật khi dịch & tự tắt để trả 0 MiB VRAM.
    2. Nếu chưa tải GGUF/Ollama -> chạy In-Process 4-bit Qwen (transformers + bitsandbytes + CUDA) từ ổ D:\\huggingface_cache.
    """

    _llama_proc: Optional[subprocess.Popen] = None
    _llama_port: int = 11435
    _hf_model: Any = None
    _hf_tokenizer: Any = None
    _hf_model_id: str = ""

    DEFAULT_MODELS_DIR = Path(r"D:\video_ai_models")
    DEFAULT_LLAMA_EXE = DEFAULT_MODELS_DIR / "llama_bin" / "llama-server.exe"
    DEFAULT_GGUF = DEFAULT_MODELS_DIR / "Qwen3-4B-Q4_K_M.gguf"
    DEFAULT_LORA_DIR = DEFAULT_MODELS_DIR / "vietsub_lora_adapter"

    @classmethod
    def find_gguf_model(cls) -> Optional[Path]:
        """Tìm file .gguf hợp lệ trong D:\\video_ai_models."""
        if cls.DEFAULT_GGUF.exists() and cls.DEFAULT_GGUF.stat().st_size > 100_000_000:
            return cls.DEFAULT_GGUF
        if cls.DEFAULT_MODELS_DIR.exists():
            for p in cls.DEFAULT_MODELS_DIR.glob("*.gguf"):
                if p.stat().st_size > 100_000_000:
                    return p
        return None

    @classmethod
    def has_managed_llama_server(cls) -> bool:
        return cls.DEFAULT_LLAMA_EXE.exists() and cls.find_gguf_model() is not None

    @classmethod
    def _detect_nvidia_vulkan_device(cls) -> Optional[str]:
        """Chọn đúng GPU rời NVIDIA (tránh llama-server bốc nhầm Intel Iris Xe Vulkan0)."""
        try:
            res = subprocess.run([str(cls.DEFAULT_LLAMA_EXE), "--list-devices"], capture_output=True, text=True, timeout=5)
            for line in (res.stdout + "\n" + res.stderr).splitlines():
                if "nvidia" in line.lower() and ":" in line:
                    dev = line.split(":", 1)[0].strip()
                    if dev:
                        return dev
        except Exception:
            pass
        return None

    @classmethod
    def get_managed_server_url(cls) -> str:
        return f"http://127.0.0.1:{cls._llama_port}/v1"

    @classmethod
    def _pick_free_port(cls, start_port: int = 11435) -> int:
        for cand in range(start_port, start_port + 8):
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                if s.connect_ex(("127.0.0.1", cand)) != 0:
                    return cand
        return start_port

    @classmethod
    def _compute_safe_ngl(cls) -> int:
        """Tự tính số layer GPU vừa khít VRAM trống qua nvidia-smi (0.05s, không tạo CUDA context thừa)."""
        try:
            res = subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=3)
            if res.returncode == 0:
                free_mb = float((res.stdout.strip().splitlines() or ["0"])[0].strip())
                return 99 if free_mb >= 3550 else max(8, min(22, int((free_mb - 750) / 72)))
        except Exception:
            pass
        return 18

    @classmethod
    def ensure_managed_llama_server(cls, port: int = 11435, ctx_size: int = 4096) -> bool:
        """Khởi động llama-server.exe cổng riêng + tự chống tràn VRAM + tắt thinking Qwen3."""
        gguf = cls.find_gguf_model()
        if not cls.DEFAULT_LLAMA_EXE.exists() or gguf is None:
            return False
        if cls._llama_proc is not None and cls._llama_proc.poll() is None:
            return True
        chosen_port = cls._pick_free_port(port)
        cls._llama_port = chosen_port
        ngl = cls._compute_safe_ngl()
        cmd = [
            str(cls.DEFAULT_LLAMA_EXE), "-m", str(gguf), "--host", "127.0.0.1",
            "--port", str(chosen_port), "-c", str(min(ctx_size, 2560)), "-ngl", str(ngl),
            "-np", "1", "-fa", "on", "--reasoning", "off", "--reasoning-budget", "0",
        ]
        nv_dev = cls._detect_nvidia_vulkan_device()
        if nv_dev:
            cmd.extend(["-dev", nv_dev, "-sm", "none"])
        logger.info(f"[LocalLLMRunner] Khởi động llama-server ({nv_dev or 'auto'}, ngl={ngl}) port={chosen_port}...")
        cls._llama_proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            if cls._llama_proc.poll() is not None:
                return False
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{chosen_port}/health", timeout=1.0) as r:
                    if r.status == 200:
                        return True
            except Exception:
                time.sleep(0.5)
        return False

    @classmethod
    def _find_snapshot_for_models(cls, model_names: tuple[str, ...]) -> Optional[str]:
        roots = (Path(r"D:\huggingface_cache\hub"), Path(os.environ.get("HF_HOME", "")) / "hub")
        for root in roots:
            if not root or not root.exists():
                continue
            for name in model_names:
                snaps_dir = root / name / "snapshots"
                if snaps_dir.exists():
                    for snap in snaps_dir.iterdir():
                        if snap.is_dir() and any(snap.glob("*.safetensors")):
                            return str(snap)
        return None

    @classmethod
    def find_cached_hf_qwen_dir(cls) -> Optional[str]:
        """Tìm bản Qwen Instruct hoàn chỉnh có sẵn trên D:\\huggingface_cache."""
        return cls._find_snapshot_for_models(("models--Qwen--Qwen3-4B-Instruct-2507", "models--Qwen--Qwen3-4B", "models--Qwen--Qwen2.5-3B-Instruct"))

    @classmethod
    def find_trained_vietsub_adapter(cls) -> Optional[Path]:
        """Kiểm tra thư mục LoRA adapter đã train xong tại D:\\video_ai_models\\vietsub_lora_adapter."""
        if cls.DEFAULT_LORA_DIR.exists() and (cls.DEFAULT_LORA_DIR / "adapter_config.json").exists():
            return cls.DEFAULT_LORA_DIR
        return None

    @classmethod
    def find_inprocess_target(cls) -> tuple[Optional[str], Optional[str]]:
        """Trả về (base_dir, adapter_dir) sẵn sàng chạy Local (ưu tiên model 3B-4B hoặc bản 1.5B đã train LoRA)."""
        hf_3b4b = cls.find_cached_hf_qwen_dir()
        if hf_3b4b:
            return hf_3b4b, None
        adapter_dir = cls.find_trained_vietsub_adapter()
        if not adapter_dir:
            return None, None
        try:
            import json
            base_cfg = str(json.loads((adapter_dir / "adapter_config.json").read_text(encoding="utf-8")).get("base_model_name_or_path") or "").strip()
            if base_cfg and Path(base_cfg).exists():
                return base_cfg, str(adapter_dir)
        except Exception:
            pass
        snap_15b = cls._find_snapshot_for_models(("models--Qwen--Qwen2.5-1.5B-Instruct",))
        return (snap_15b, str(adapter_dir)) if snap_15b else (None, None)

    @classmethod
    def _ensure_hf_model(cls, model_dir: str, adapter_dir: Optional[str] = None) -> None:
        cache_key = f"{model_dir}|{adapter_dir or ''}"
        if cls._hf_model is not None and cls._hf_model_id == cache_key:
            return

        cls.unload_in_process()
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        cls._hf_tokenizer = AutoTokenizer.from_pretrained(model_dir, local_files_only=True)
        if cls._hf_tokenizer.pad_token is None:
            cls._hf_tokenizer.pad_token = cls._hf_tokenizer.eos_token
        load_kwargs: Dict[str, Any] = {
            "local_files_only": True,
            "low_cpu_mem_usage": True,
            "device_map": {"": 0} if torch.cuda.is_available() else "cpu",
        }

        use_4bit = False
        if torch.cuda.is_available():
            try:
                torch.backends.cuda.matmul.allow_tf32 = True
                gc.collect()
                torch.cuda.empty_cache()
            except Exception:
                pass
            free_mb = 0.0
            try:
                free_b, _ = torch.cuda.mem_get_info()
                free_mb = free_b / (1024 * 1024)
            except Exception:
                pass
            load_kwargs["attn_implementation"] = "sdpa"
            # Với adapter 1.5B: nếu VRAM trống >= 3150MB -> ưu tiên FP16 + merge_and_unload() nhanh gấp 3x
            if adapter_dir and free_mb >= 3150:
                load_kwargs["torch_dtype"] = torch.float16
            else:
                try:
                    from transformers import BitsAndBytesConfig
                    import bitsandbytes  # noqa: F401

                    comp_dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
                    load_kwargs["quantization_config"] = BitsAndBytesConfig(
                        load_in_4bit=True,
                        bnb_4bit_compute_dtype=comp_dtype,
                        bnb_4bit_quant_type="nf4",
                        bnb_4bit_use_double_quant=True,
                    )
                    use_4bit = True
                except Exception as bnb_err:
                    logger.info(f"Bỏ qua 4-bit bitsandbytes ({bnb_err}), dùng float16...")
                    load_kwargs["torch_dtype"] = torch.float16

        logger.info(f"[LocalLLMRunner] Nạp Local Brain ({'4-bit NF4' if use_4bit else 'fp16'}): {Path(model_dir).parts[-3]} | adapter={bool(adapter_dir)}")
        try:
            base_m = AutoModelForCausalLM.from_pretrained(model_dir, **load_kwargs)
        except Exception:
            load_kwargs.pop("attn_implementation", None)
            base_m = AutoModelForCausalLM.from_pretrained(model_dir, **load_kwargs)
        if adapter_dir:
            from peft import PeftModel
            peft_m = PeftModel.from_pretrained(base_m, adapter_dir)
            base_m = peft_m.merge_and_unload() if not use_4bit else peft_m
        cls._hf_model = base_m
        cls._hf_model.eval()
        cls._hf_model_id = cache_key

    @classmethod
    def generate_in_process(cls, system_prompt: str, user_prompt: str, temperature: float = 0.15, max_tokens: int = 900) -> str:
        """Suy luận trực tiếp bằng đầu não Local trên ổ D: (ưu tiên LoRA Vietsub đã train, 0 API Key)."""
        import torch
        model_dir, adapter_dir = cls.find_inprocess_target()
        if not model_dir:
            raise RuntimeError("Không tìm thấy mô hình/adapter Local Vietsub nào trên D:\\huggingface_cache hoặc D:\\video_ai_models.")
        cls._ensure_hf_model(model_dir, adapter_dir=adapter_dir)
        messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
        prompt_txt = cls._hf_tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = cls._hf_tokenizer([prompt_txt], return_tensors="pt").to(cls._hf_model.device)
        do_sample = float(temperature) > 0.2
        gen_kwargs: Dict[str, Any] = {
            "max_new_tokens": max_tokens, "do_sample": do_sample, "num_beams": 1,
            "use_cache": True, "repetition_penalty": 1.08, "pad_token_id": cls._hf_tokenizer.eos_token_id,
        }
        if do_sample:
            gen_kwargs["temperature"] = float(temperature)
        with torch.inference_mode():
            gen_ids = cls._hf_model.generate(**inputs, **gen_kwargs)
        prompt_len = int(inputs["input_ids"].shape[1])
        out_txt = cls._hf_tokenizer.decode(gen_ids[0][prompt_len:], skip_special_tokens=True).strip()
        del inputs, gen_ids
        return out_txt

    @classmethod
    def unload_in_process(cls) -> bool:
        """Giải phóng hoàn toàn llama-server hoặc model HF khỏi VRAM RTX 3050."""
        did_unload = False
        if cls._llama_proc is not None:
            try:
                cls._llama_proc.terminate(); cls._llama_proc.wait(timeout=4)
            except Exception:
                try:
                    cls._llama_proc.kill()
                except Exception:
                    pass
            cls._llama_proc = None
            did_unload = True

        if cls._hf_model is not None or cls._hf_tokenizer is not None:
            model_ref = cls._hf_model
            cls._hf_model = None
            cls._hf_tokenizer = None
            cls._hf_model_id = ""
            if model_ref is not None:
                try:
                    from accelerate.hooks import remove_hook_from_module
                    remove_hook_from_module(model_ref, recurse=True)
                except Exception:
                    pass
                try:
                    for mod in list(model_ref.modules()):
                        mod._parameters.clear(); mod._buffers.clear(); mod._modules.clear()
                except Exception:
                    pass
                del model_ref
            gc.collect()
            try:
                import torch
                if torch.cuda.is_available():
                    torch.cuda.synchronize(); torch.cuda.empty_cache()
                    if hasattr(torch.cuda, "ipc_collect"):
                        torch.cuda.ipc_collect()
            except Exception:
                pass
            did_unload = True
        return did_unload
