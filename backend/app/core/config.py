import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root or backend/
_project_root = Path(__file__).resolve().parent.parent.parent.parent
_env_candidates = [
    _project_root / ".env",
    _project_root / "backend" / ".env",
]

for env_path in _env_candidates:
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=True)
        break


def _clean(val: str | None) -> str:
    if not val:
        return ""
    return val.strip().strip('"\'')


class Settings:
    """Backend-only settings — DB and Supabase configuration."""

    # Supabase
    SUPABASE_URL: str = _clean(os.getenv("SUPABASE_URL", ""))
    SUPABASE_ANON_KEY: str = _clean(os.getenv("SUPABASE_ANON_KEY", ""))
    SUPABASE_SERVICE_ROLE_KEY: str = _clean(os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""))
    DATABASE_URL: str = _clean(os.getenv("DATABASE_URL", ""))

    # Note: Groq/LLM and Embedding config has been moved to ai_core/config.py

settings = Settings()
