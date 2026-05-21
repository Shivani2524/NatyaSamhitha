import os
import time
import structlog
from ai_core.config import ai_settings
from huggingface_hub import InferenceClient

logger = structlog.get_logger("ai_embeddings")

def get_query_embedding(query: str, max_retries: int = 3, initial_backoff: float = 1.0) -> list[float]:
    """
    Generate a normalized embedding for a search query using Hugging Face Inference API.
    Uses BGE instruction prefix for optimal retrieval quality.
    Includes exponential backoff retry logic for resilience against transient errors.
    """
    instruction = "Represent this sentence for searching relevant passages: "
    text = instruction + query
    
    # Use the model name from settings (e.g., BAAI/bge-base-en-v1.5)
    model_name = ai_settings.EMBEDDING_MODEL_NAME
    
    hf_token = os.getenv("HF_TOKEN")
    if not hf_token:
        raise ValueError("HF_TOKEN environment variable is not set. Please set it in .env")
        
    client = InferenceClient(api_key=hf_token)
    
    backoff = initial_backoff
    for attempt in range(1, max_retries + 1):
        try:
            result = client.feature_extraction(
                model=model_name,
                text=text
            )
            
            # InferenceClient returns a numpy array if numpy is installed
            import numpy as np
            if isinstance(result, np.ndarray):
                return result.tolist()
            elif isinstance(result, list):
                return result
            else:
                raise Exception(f"Unexpected response type from HF API: {type(result)}")
                
        except Exception as e:
            logger.warning(
                "hf_embedding_generation_failed",
                attempt=attempt,
                max_retries=max_retries,
                backoff_backoff=backoff,
                error=str(e)
            )
            if attempt == max_retries:
                raise Exception(f"Hugging Face API failed after {max_retries} attempts: {e}")
            time.sleep(backoff)
            backoff *= 2

    raise Exception("Failed to generate embedding: max_retries must be at least 1")

