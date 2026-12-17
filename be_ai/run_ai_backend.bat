@echo off
chcp 65001 > nul
title Video AI - AI Engine ^& Media Worker (Port 8002)

echo ==============================================================================
echo                 VIDEO AI PLATFORM - AI ENGINE & MEDIA WORKER
echo               Khởi chạy cụm xử lý AI, Vietsub, Thuyết minh & Render
echo                              Cổng (Port): 8002
echo ==============================================================================

cd /d "%~dp0"
if exist "D:\video_ai_models\llama_bin\llama-server.exe" if exist "D:\video_ai_models\*.gguf" (
    echo [OK] Local AI Vietsub Brain san sang - Tu dong bat/tat llama-server GPU khi dich.
    goto :launch_uvicorn
)
if exist "D:\video_ai_models\vietsub_lora_adapter\adapter_config.json" (
    echo [OK] Dau nao Local AI Vietsub ^(Trained QLoRA Adapter^) da san sang tren RTX 3050!
    goto :launch_uvicorn
)
echo [!] Chua thay goi Qwen3-4B GGUF tai D:\video_ai_models (he thong van chay fallback Ollama/HF neu co).
choice /C YN /T 5 /D N /M "Tai tron bo Dau nao Local AI (~2.6GB, ho tro resume) ngay bay gio? (Tu bo qua sau 5s)"
if %errorlevel%==1 python -m src.core.engines.dubbing.training_scripts.setup_local_brain

:launch_uvicorn
python -m uvicorn src.main:app --host 127.0.0.1 --port 8002 --reload
pause
