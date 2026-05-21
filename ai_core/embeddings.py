"""
Embedding Module
Handles embedding generation using Hugging Face Inference API.
Avoids installing heavy dependencies like torch and sentence-transformers due to disk quota limits.
"""

import os
from ai_core.config import ai_settings
from huggingface_hub import InferenceClient

def get_query_embedding(query: str) -> list[float]:
    """
    Generate a normalized embedding for a search query using Hugging Face Inference API.
    Uses BGE instruction prefix for optimal retrieval quality.
    """
    instruction = "Represent this sentence for searching relevant passages: "
    text = instruction + query
    
    # Use the model name from settings (e.g., BAAI/bge-base-en-v1.5)
    model_name = ai_settings.EMBEDDING_MODEL_NAME
    
    hf_token = os.getenv("HF_TOKEN")
    if not hf_token:
        raise ValueError("HF_TOKEN environment variable is not set. Please set it in .env")
        
    client = InferenceClient(api_key=hf_token)
    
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
        raise Exception(f"Hugging Face API failed: {e}")
