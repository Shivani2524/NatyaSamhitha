import os
import time
import structlog
from ai_core.config import ai_settings

logger = structlog.get_logger("ai_embeddings")

# Cached local model to avoid reloading on every request
_local_model = None


def _get_local_model():
    """Lazy-load and cache the local sentence-transformers model."""
    global _local_model
    if _local_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            logger.info("loading_local_embedding_model", model=ai_settings.EMBEDDING_MODEL_NAME)
            _local_model = SentenceTransformer(ai_settings.EMBEDDING_MODEL_NAME, device="cpu")
            logger.info("local_embedding_model_loaded", model=ai_settings.EMBEDDING_MODEL_NAME)
        except ImportError:
            raise RuntimeError(
                "sentence-transformers is not installed. "
                "Run: pip install sentence-transformers"
            )
    return _local_model


def get_query_embedding(query: str, max_retries: int = 3, initial_backoff: float = 1.0) -> list[float]:
    """
    Generate a normalized embedding for a search query.

    Mode is controlled by the EMBEDDING_MODE environment variable:
      - 'local'  : Use local sentence-transformers model (no API key needed, no rate limits).
      - 'api'    : Use Hugging Face Inference API (requires HF_TOKEN).

    Uses BGE instruction prefix for optimal retrieval quality.
    """
    instruction = "Represent this sentence for searching relevant passages: "
    text = instruction + query

    mode = ai_settings.EMBEDDING_MODE.strip().lower()
    hf_token = ai_settings.HF_TOKEN or os.getenv("HF_TOKEN") or ""

    errors = []

    if mode == "local":
        try:
            model = _get_local_model()
            import numpy as np
            result = model.encode([text], normalize_embeddings=True)[0]
            if isinstance(result, np.ndarray):
                return result.tolist()
            return list(result)
        except Exception as e:
            logger.warning("local_embedding_failed_trying_api_fallback", error=str(e))
            errors.append(f"Local error: {e}")
            if hf_token:
                try:
                    return _get_api_embedding_helper(text, hf_token, max_retries, initial_backoff)
                except Exception as api_err:
                    errors.append(f"API fallback error: {api_err}")
            raise RuntimeError(f"Embedding generation failed: {'; '.join(errors)}")

    else:  # api mode
        try:
            return _get_api_embedding_helper(text, hf_token, max_retries, initial_backoff)
        except Exception as e:
            logger.warning("api_embedding_failed_trying_local_fallback", error=str(e))
            errors.append(f"API error: {e}")
            try:
                model = _get_local_model()
                import numpy as np
                result = model.encode([text], normalize_embeddings=True)[0]
                if isinstance(result, np.ndarray):
                    return result.tolist()
                return list(result)
            except Exception as local_err:
                errors.append(f"Local fallback error: {local_err}")
            raise RuntimeError(f"Embedding generation failed: {'; '.join(errors)}")


def _get_api_embedding_helper(text: str, hf_token: str, max_retries: int, initial_backoff: float) -> list[float]:
    if not hf_token:
        raise ValueError("HF_TOKEN is not set.")

    from huggingface_hub import InferenceClient
    
    # Try token and fallback to api_key depending on huggingface_hub version
    try:
        client = InferenceClient(token=hf_token)
    except TypeError:
        client = InferenceClient(api_key=hf_token)

    model_name = ai_settings.EMBEDDING_MODEL_NAME
    backoff = initial_backoff
    for attempt in range(1, max_retries + 1):
        try:
            result = client.feature_extraction(model=model_name, text=text)

            import numpy as np
            if isinstance(result, np.ndarray):
                return result.tolist()
            elif isinstance(result, list):
                if result and isinstance(result[0], list):
                    return result[0]
                return result
            else:
                raise Exception(f"Unexpected response type from HF API: {type(result)}")

        except Exception as e:
            logger.warning(
                "hf_embedding_generation_failed",
                attempt=attempt,
                max_retries=max_retries,
                backoff=backoff,
                error=str(e),
            )
            if attempt == max_retries:
                raise Exception(f"Hugging Face API failed after {max_retries} attempts: {e}")
            time.sleep(backoff)
            backoff *= 2

    raise Exception("Failed to generate embedding: max_retries must be at least 1")
