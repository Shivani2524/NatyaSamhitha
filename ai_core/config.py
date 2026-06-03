"""
AI Core Configuration
Standalone config for the AI/LLM module — no imports from backend.
Loads environment variables from the project root .env file.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root (NatyaSamhita/.env) or backend/.env
_project_root = Path(__file__).resolve().parent.parent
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


class AISettings:
    """Settings for the AI/LLM pipeline — fully independent from backend config."""

    # Database (needed for vector search + ingestion)
    DATABASE_URL: str = _clean(os.getenv("DATABASE_URL", ""))

    # OpenRouter LLM (Generation)
    OPENROUTER_API_KEY: str = _clean(os.getenv("OPENROUTER_API_KEY", ""))
    OPENROUTER_BASE_URL: str = _clean(os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"))
    LLM_MODEL: str = _clean(os.getenv("LLM_MODEL", "deepseek/deepseek-chat"))

    # OpenRouter LLM (OCR / Vision — used for PDF ingestion only)
    OCR_MODEL: str = _clean(os.getenv("OCR_MODEL", "anthropic/claude-sonnet-4"))

    # Upstash Redis Cache
    UPSTASH_REDIS_REST_URL: str = _clean(os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("UPSTASH_REDIS_URL") or "")
    UPSTASH_REDIS_REST_TOKEN: str = _clean(os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("UPSTASH_REDIS_TOKEN") or "")

    # Cohere API Key for Reranking
    COHERE_API_KEY: str = _clean(os.getenv("COHERE_API_KEY", ""))

    # Hugging Face Token (API mode embeddings)
    HF_TOKEN: str = _clean(os.getenv("HF_TOKEN", ""))

    # Embedding Model
    EMBEDDING_MODE: str = _clean(os.getenv("EMBEDDING_MODE", "local"))
    EMBEDDING_MODEL_NAME: str = "BAAI/bge-base-en-v1.5"
    EMBEDDING_DIMENSION: int = 768
    RERANKER_MODEL_NAME: str = "BAAI/bge-reranker-base"

    # Simulated Latency (seconds)
    RETRIEVAL_LATENCY_DELAY: float = float(_clean(os.getenv("RETRIEVAL_LATENCY_DELAY", "0.0")) or "0.0")
    GENERATION_LATENCY_DELAY: float = float(_clean(os.getenv("GENERATION_LATENCY_DELAY", "0.0")) or "0.0")

    # Request timeouts (seconds)
    LLM_REQUEST_TIMEOUT: int = int(_clean(os.getenv("LLM_REQUEST_TIMEOUT", "45")) or "45")
    LLM_STREAM_TIMEOUT: int = int(_clean(os.getenv("LLM_STREAM_TIMEOUT", "30")) or "30")
    COHERE_REQUEST_TIMEOUT: int = int(_clean(os.getenv("COHERE_REQUEST_TIMEOUT", "30")) or "30")

ai_settings = AISettings()
