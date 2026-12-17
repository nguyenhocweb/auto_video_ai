@echo off
chcp 65001 >nul
title Video AI - AI Engine ^& Vietsub Worker (Port 8002)

echo =====================================================================
echo    KHOI DONG SERVER AI: VIETSUB, THUYET MINH, OMNIVOICE ^& RENDER
echo                          Cong (Port): 8002
echo =====================================================================
echo.
echo Chon che do khoi dong server AI:
echo   [1] AI Backend + Ngrok Tunnel (giant-drudge-pastime.ngrok-free.dev - Khuyen dung)
echo   [2] AI Backend + Cloudflare Tunnel (Cong 8002)
echo   [3] Chi chay AI Backend Local (Cong 8002)
echo.
set "choice=1"
set /p "choice=Nhap lua chon (1, 2 hoac 3, nhan Enter de chon [1]): "

if "%choice%"=="1" goto start_ngrok
if "%choice%"=="2" goto start_cloudflare
goto start_backend

:start_ngrok
echo.
echo [*] Dang khoi chay Ngrok Tunnel tinh tai cong 8002...
start "Video AI - AI Ngrok Tunnel 8002" cmd /k "ngrok http --domain=giant-drudge-pastime.ngrok-free.dev 8002"
echo [*] Da mo cua so Ngrok Tunnel: https://giant-drudge-pastime.ngrok-free.dev
goto start_backend

:start_cloudflare
echo.
echo [*] Dang khoi tao Cloudflare Tunnel tai cong 8002...
start "Video AI - AI Cloudflare Tunnel 8002" cmd /k "cloudflared tunnel --url http://localhost:8002"
echo [*] Da mo cua so Cloudflare Tunnel.
goto start_backend

:start_backend
echo.
if exist "D:\video_ai_models\ffmpeg_bin\ffmpeg.exe" set "PATH=D:\video_ai_models\ffmpeg_bin;%PATH%"
echo [*] Dang khoi dong AI Backend (OmniVoice, Whisper, Local AI Vietsub Brain) tai cong 8002...
cd /d "%~dp0be_ai"
if exist "D:\video_ai_models\llama_bin\llama-server.exe" if exist "D:\video_ai_models\*.gguf" (
    echo [OK] Local AI Vietsub Brain san sang - Tu dong bat/tat llama-server GPU khi dich.
    goto launch_uvicorn
)
if exist "D:\video_ai_models\vietsub_lora_adapter\adapter_config.json" (
    echo [OK] Dau nao Local AI Vietsub ^(Trained QLoRA Adapter^) da san sang tren RTX 3050!
    goto launch_uvicorn
)
echo [!] Chua thay goi Qwen3-4B GGUF tai D:\video_ai_models (he thong van chay fallback Ollama/HF neu co).
choice /C YN /T 5 /D N /M "Tai tron bo Dau nao Local AI (~2.6GB, ho tro resume) ngay bay gio? (Tu bo qua sau 5s)"
if %errorlevel%==1 python -m src.core.engines.dubbing.training_scripts.setup_local_brain

:launch_uvicorn
echo [*] Dang nap PyTorch, FastAPI ^& AI Engines (vui long doi 15-30s)...
python -m uvicorn src.main:app --host 0.0.0.0 --port 8002
pause
