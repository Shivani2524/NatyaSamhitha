"""
Tests for ai_core/embeddings.py — get_query_embedding() and fallback logic.
"""

import pytest
from unittest.mock import patch, MagicMock
import numpy as np

class TestGetQueryEmbedding:
    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_local_mode_returns_768_dim(self, mock_settings, mock_get_local):
        """Local embedding model returns correct dimension vector."""
        mock_settings.EMBEDDING_MODE = "local"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        
        mock_model = MagicMock()
        mock_model.encode.return_value = np.array([[0.1] * 768])
        mock_get_local.return_value = mock_model

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("What is rasa?")

        assert len(result) == 768
        mock_model.encode.assert_called_once()

    @patch("huggingface_hub.InferenceClient")
    @patch("ai_core.embeddings.ai_settings")
    def test_api_mode_returns_768_dim(self, mock_settings, mock_client_class):
        """API mode returns 768-dim embedding from HuggingFace."""
        mock_settings.EMBEDDING_MODE = "api"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        mock_settings.HF_TOKEN = "test-token"

        mock_client = MagicMock()
        mock_client.feature_extraction.return_value = [[0.02] * 768]
        mock_client_class.return_value = mock_client

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("What is rasa?")

        assert len(result) == 768
        mock_client.feature_extraction.assert_called_once()

    @patch("huggingface_hub.InferenceClient")
    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_local_fallback_on_import_error(self, mock_settings, mock_get_local, mock_client_class):
        """When local model fails, falls back to API."""
        mock_settings.EMBEDDING_MODE = "local"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        mock_settings.HF_TOKEN = "test-token"
        
        mock_get_local.side_effect = RuntimeError("sentence-transformers not installed")
        
        mock_client = MagicMock()
        mock_client.feature_extraction.return_value = [[0.02] * 768]
        mock_client_class.return_value = mock_client

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("test query")
        
        assert len(result) == 768
        mock_client.feature_extraction.assert_called_once()

    @patch("huggingface_hub.InferenceClient")
    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_api_network_error_raises(self, mock_settings, mock_get_local, mock_client_class):
        """Network failure in API mode raises exception if local fallback also fails."""
        mock_settings.EMBEDDING_MODE = "api"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        mock_settings.HF_TOKEN = "test-token"

        mock_get_local.side_effect = RuntimeError("Local fallback failed")

        mock_client = MagicMock()
        mock_client.feature_extraction.side_effect = Exception("Network unreachable")
        mock_client_class.return_value = mock_client

        from ai_core.embeddings import get_query_embedding
        with pytest.raises(Exception):
            get_query_embedding("test", max_retries=1)

    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_empty_query_handled(self, mock_settings, mock_get_local):
        """Empty string query doesn't crash."""
        mock_settings.EMBEDDING_MODE = "local"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        
        mock_model = MagicMock()
        mock_model.encode.return_value = np.array([[0.0] * 768])
        mock_get_local.return_value = mock_model

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("")
        assert len(result) == 768

    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_unicode_devanagari_query(self, mock_settings, mock_get_local):
        """Devanagari text is embedded without errors."""
        mock_settings.EMBEDDING_MODE = "local"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        
        mock_model = MagicMock()
        mock_model.encode.return_value = np.array([[0.05] * 768])
        mock_get_local.return_value = mock_model

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("नाट्यशास्त्र क्या है?")
        assert len(result) == 768

    @patch("huggingface_hub.InferenceClient")
    @patch("ai_core.embeddings.ai_settings")
    def test_api_retry_on_503(self, mock_settings, mock_client_class):
        """503 from HF API should trigger retry logic."""
        mock_settings.EMBEDDING_MODE = "api"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        mock_settings.HF_TOKEN = "test-token"

        mock_client = MagicMock()
        # Fail first, then succeed
        mock_client.feature_extraction.side_effect = [
            Exception("Model loading"),
            [[0.01] * 768]
        ]
        mock_client_class.return_value = mock_client

        from ai_core.embeddings import get_query_embedding
        result = get_query_embedding("test", max_retries=2, initial_backoff=0.01)
        assert len(result) == 768

    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_long_query_handled(self, mock_settings, mock_get_local):
        """10K+ char query doesn't crash."""
        mock_settings.EMBEDDING_MODE = "local"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        
        mock_model = MagicMock()
        mock_model.encode.return_value = np.array([[0.01] * 768])
        mock_get_local.return_value = mock_model

        from ai_core.embeddings import get_query_embedding
        long_query = "a" * 10000
        result = get_query_embedding(long_query)
        assert len(result) == 768

    @patch("os.getenv")
    @patch("ai_core.embeddings._get_local_model")
    @patch("ai_core.embeddings.ai_settings")
    def test_missing_hf_token_api_mode(self, mock_settings, mock_get_local, mock_getenv):
        """No HF_TOKEN in API mode should fail gracefully."""
        mock_settings.EMBEDDING_MODE = "api"
        mock_settings.EMBEDDING_MODEL_NAME = "BAAI/bge-base-en-v1.5"
        mock_settings.HF_TOKEN = ""
        mock_getenv.return_value = ""
        
        mock_get_local.side_effect = RuntimeError("Local fallback failed")

        from ai_core.embeddings import get_query_embedding
        with pytest.raises(Exception):
            get_query_embedding("test")
