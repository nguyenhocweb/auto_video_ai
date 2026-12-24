import json
import logging
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.core.config import settings
from src.core.engines.dubbing.json_repair_helper import parse_lenient_json
from src.core.engines.dubbing.vram_lease_manager import VRAMLeaseManager

logger = logging.getLogger("local_llm_client")


class LocalLLMClient:
    """
    Client giao tiếp mô hình ngôn ngữ cục bộ (Ollama / llama-server) hoàn toàn Offline (0 API Key).
    - Tự động tắt chế độ thinking cho Qwen3 (/no_think & think=False) để phản hồi nhanh, không rác.
    - Khóa context window (num_ctx=4096) và tự động đăng ký hàm xả VRAM với VRAMLeaseManager.
    - Hỗ trợ trích xuất JSON an toàn kèm chống lỗi markdown fence / thinking tags.
    """

    _releaser_registered: bool = False
    _ollama_skip_until: float = 0.0
    _last_endpoint_url: str = ""

    @classmethod
    def get_active_endpoint_url(cls, base_url: Optional[str] = None) -> str:
        """Trả về URL endpoint thực tế vừa gọi (managed llama-server port 11435 hoặc base_url cấu hình)."""
        if cls._last_endpoint_url:
            return cls._last_endpoint_url
        return cls.get_base_url(base_url)

    @classmethod
    def _ensure_releaser_registered(cls) -> None:
        if not cls._releaser_registered:
            VRAMLeaseManager.register_releaser("local_llm", cls.unload_model)
            cls._releaser_registered = True

    @classmethod
    def get_base_url(cls, base_url: Optional[str] = None) -> str:
        raw = (base_url or getattr(settings, "LOCAL_LLM_BASE_URL", "http://127.0.0.1:11434/v1")).strip()
        return raw.rstrip("/")

    @classmethod
    def is_ollama_endpoint(cls, base_url: Optional[str] = None) -> bool:
        url = cls.get_base_url(base_url)
        return ":11434" in url or "ollama" in url.lower()

    @classmethod
    def _ollama_root(cls, base_url: Optional[str] = None) -> str:
        url = cls.get_base_url(base_url)
        return url[:-3] if url.endswith("/v1") else url

    @classmethod
    def unload_model(cls, model_name: Optional[str] = None, base_url: Optional[str] = None) -> bool:
        """Ép runtime cục bộ giải phóng trọng số khỏi VRAM RTX 3050 4GB ngay lập tức."""
        ok_http = VRAMLeaseManager.unload_ollama_model(
            model_name=model_name or getattr(settings, "LOCAL_LLM_MODEL", "qwen3:4b"),
            base_url=cls.get_base_url(base_url),
        )
        ok_proc = False
        try:
            from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

            ok_proc = LocalLLMRunner.unload_in_process()
        except Exception:
            pass
        return ok_http or ok_proc

    @classmethod
    def health_check(cls, base_url: Optional[str] = None, timeout: float = 2.0) -> Dict[str, Any]:
        """Kiểm tra server Local LLM đang bật hay chưa và danh sách model khả dụng."""
        root = cls._ollama_root(base_url)
        probe_urls = [f"{root}/api/tags", f"{cls.get_base_url(base_url)}/models"]
        for probe in probe_urls:
            try:
                req = urllib.request.Request(probe, method="GET")
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    body = json.loads(resp.read().decode("utf-8", errors="ignore") or "{}")
                    models = [
                        m.get("name") or m.get("id")
                        for m in (body.get("models") or body.get("data") or [])
                        if isinstance(m, dict)
                    ]
                    if models:
                        cls._ollama_skip_until = 0.0
                        return {"online": True, "endpoint": probe, "models": models}
                    continue
            except Exception:
                continue

        if ":11434" in cls.get_base_url(base_url):
            cls._ollama_skip_until = time.time() + 3600.0

        try:
            from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

            gguf = LocalLLMRunner.find_gguf_model()
            if LocalLLMRunner.has_managed_llama_server() and gguf:
                return {"online": True, "endpoint": "managed://llama-server", "models": [gguf.name]}
            hf_dir, adapter_dir = LocalLLMRunner.find_inprocess_target()
            if adapter_dir:
                return {"online": True, "endpoint": "inprocess://vietsub-lora-4bit", "models": ["vietsub-qwen2.5-1.5b-lora (Trained GPU)"]}
            if hf_dir:
                m_name = Path(hf_dir).parts[-3].replace("models--", "").replace("--", "/")
                return {"online": True, "endpoint": "inprocess://transformers-4bit", "models": [f"{m_name} (4-bit Local GPU)"]}
        except Exception:
            pass

        return {"online": False, "endpoint": cls.get_base_url(base_url), "models": []}

    @classmethod
    def strip_thinking_tags(cls, text: str) -> str:
        """Loại bỏ thẻ <think>...</think> hoặc ```json fence bao quanh đầu ra LLM."""
        cleaned = re.sub(r"<think>.*?</think>", "", text or "", flags=re.DOTALL | re.IGNORECASE).strip()
        fence = re.search(r"```(?:json)?\s*(.*?)```", cleaned, flags=re.DOTALL | re.IGNORECASE)
        if fence:
            cleaned = fence.group(1).strip()
        return cleaned

    @classmethod
    def extract_json_payload(cls, raw_text: str) -> Any:
        """Parse an toàn JSON object hoặc JSON array từ văn bản trả về của model nhỏ (có tự sửa lỗi ngoặc)."""
        cleaned = cls.strip_thinking_tags(raw_text)
        if not cleaned:
            raise ValueError("Phản hồi Local LLM rỗng sau khi lọc thẻ thinking.")
        return parse_lenient_json(cleaned)

    @classmethod
    def _post_json(cls, url: str, payload: Dict[str, Any], timeout: float) -> Dict[str, Any]:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers = {"Content-Type": "application/json", "Authorization": "Bearer local-no-key"}
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8", errors="ignore") or "{}")

    @classmethod
    def is_slow_inprocess_active(cls, base_url: Optional[str] = None) -> bool:
        """Trả về True khi Ollama tắt và không có llama-server GGUF (đang chạy PyTorch in-process)."""
        if time.time() >= cls._ollama_skip_until:
            return False
        try:
            from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

            if LocalLLMRunner.has_managed_llama_server():
                return False
            return any(LocalLLMRunner.find_inprocess_target())
        except Exception:
            return False

    @classmethod
    def _fallback_local_runner(
        cls,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        max_tokens: int,
        ctx_size: int,
    ) -> Optional[str]:
        """Thử chạy llama-server quản lý hoặc in-process LoRA khi Ollama trống/tắt."""
        from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

        if LocalLLMRunner.has_managed_llama_server() and LocalLLMRunner.ensure_managed_llama_server(ctx_size=ctx_size):
            return None  # Cho phép rơi xuống nhánh openai_url (/v1/chat/completions)
        if any(LocalLLMRunner.find_inprocess_target()):
            return LocalLLMRunner.generate_in_process(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        raise ConnectionRefusedError("Không tìm thấy Ollama model hoặc Local Vietsub Brain khả dụng.")

    @classmethod
    def chat_completion(
        cls,
        system_prompt: str,
        user_prompt: str,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        temperature: float = 0.15,
        max_tokens: int = 1400,
        json_mode: bool = True,
        timeout: float = 45.0,
        keep_alive: str = "5m",
    ) -> str:
        """Gửi yêu cầu chat thuần cục bộ tới Ollama / llama-server (0 API Key bên thứ 3)."""
        cls._ensure_releaser_registered()
        target_model = (model or getattr(settings, "LOCAL_LLM_MODEL", "qwen3:4b")).strip()
        ctx_size = int(getattr(settings, "LOCAL_LLM_CTX_SIZE", 4096))

        effective_user = user_prompt
        if "qwen3" in target_model.lower() and "/no_think" not in effective_user:
            effective_user = f"{effective_user}\n/no_think"

        is_managed_running = False
        managed_base_url: Optional[str] = None
        try:
            from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner

            p = LocalLLMRunner._llama_proc
            is_managed_running = p is not None and p.poll() is None
            if is_managed_running:
                managed_base_url = LocalLLMRunner.get_managed_server_url()
        except Exception:
            pass

        if cls.is_ollama_endpoint(base_url) and not is_managed_running:
            if time.time() >= cls._ollama_skip_until:
                payload: Dict[str, Any] = {
                    "model": target_model,
                    "stream": False,
                    "keep_alive": keep_alive,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": effective_user},
                    ],
                    "options": {
                        "num_ctx": ctx_size,
                        "num_predict": max_tokens,
                        "temperature": temperature,
                        "repeat_penalty": 1.12,
                        "top_p": 0.9,
                    },
                }
                if "qwen3" in target_model.lower() or "r1" in target_model.lower():
                    payload["think"] = False
                if json_mode:
                    payload["format"] = "json"
                try:
                    chat_ep = f"{cls._ollama_root(base_url)}/api/chat"
                    cls._last_endpoint_url = chat_ep
                    res = cls._post_json(chat_ep, payload, timeout=timeout)
                    msg = res.get("message") or {}
                    return str(msg.get("content") or res.get("response") or "").strip()
                except OSError:
                    cls._ollama_skip_until = time.time() + 3600.0
            fb_out = cls._fallback_local_runner(system_prompt, user_prompt, temperature, max_tokens, ctx_size)
            if fb_out is not None:
                return fb_out
            try:
                from src.core.engines.dubbing.local_llm_runner import LocalLLMRunner
                managed_base_url = LocalLLMRunner.get_managed_server_url()
            except Exception:
                pass

        eff_openai_base = managed_base_url or cls.get_base_url(base_url)
        openai_url = f"{eff_openai_base}/chat/completions"
        cls._last_endpoint_url = eff_openai_base
        oai_payload: Dict[str, Any] = {
            "model": target_model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "repeat_penalty": 1.12,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": effective_user},
            ],
        }
        if json_mode:
            oai_payload["response_format"] = {"type": "json_object"}
        res = cls._post_json(openai_url, oai_payload, timeout=timeout)
        choices = res.get("choices") or []
        if choices and isinstance(choices[0], dict):
            return str((choices[0].get("message") or {}).get("content") or "").strip()
        return ""

    @classmethod
    def chat_json(
        cls,
        system_prompt: str,
        user_prompt: str,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
        temperature: float = 0.15,
        max_tokens: int = 1400,
        timeout: float = 45.0,
    ) -> Any:
        """Gọi Local LLM và parse bắt buộc thành JSON dict/list."""
        raw = cls.chat_completion(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            model=model,
            base_url=base_url,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
            timeout=timeout,
        )
        return cls.extract_json_payload(raw)
