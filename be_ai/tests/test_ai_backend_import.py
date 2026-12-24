import os
import sys

BE_AI_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BE_AI_ROOT not in sys.path:
    sys.path.insert(0, BE_AI_ROOT)

from src.main import app
from src.core.config import settings

if __name__ == "__main__":
    routes = sorted({r.path for r in app.routes if hasattr(r, "path")})
    assert "/api/v1/creator/dubbing/local-brain/status" in routes, "Missing /local-brain/status route!"
    assert settings.AI_TRANSLATION_MODE == "local_agent", f"Unexpected mode: {settings.AI_TRANSLATION_MODE}"
    print(f"SUCCESS: be_ai src.main loaded on port {settings.PORT}! Registered routes: {len(routes)}")
