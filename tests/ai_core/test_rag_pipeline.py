"""
Tests for ai_core/rag_pipeline.py — process_query() and process_query_for_stream().
"""

import pytest
import uuid
import asyncio
from unittest.mock import patch, MagicMock, AsyncMock


class TestProcessQuery:
    @patch("ai_core.rag_pipeline.generate_rag_response", new_callable=AsyncMock)
    @patch("ai_core.rag_pipeline.format_shloka")
    @patch("ai_core.rag_pipeline.search_shlokas")
    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_full_pipeline_returns_expected_keys(
        self, mock_gsq, mock_gqe, mock_search, mock_format, mock_gen
    ):
        """Full pipeline returns dict with query_id, shlokas, explanation."""
        mock_gsq.return_value = "What is rasa?"
        mock_gqe.return_value = [0.1] * 768
        mock_search.return_value = [{"id": "123", "sanskrit": "test", "translation": "test"}]
        mock_format.return_value = {"id": "123", "sanskrit": "test", "translation": "test"}
        mock_gen.return_value = "Rasa is the aesthetic essence."

        from ai_core.rag_pipeline import process_query
        result = await process_query("What is rasa?")

        assert "query_id" in result
        assert "shlokas" in result
        assert "explanation" in result
        assert "image_refs" in result

    @patch("ai_core.rag_pipeline.generate_rag_response", new_callable=AsyncMock)
    @patch("ai_core.rag_pipeline.format_shloka")
    @patch("ai_core.rag_pipeline.search_shlokas")
    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_query_id_is_valid_uuid(
        self, mock_gsq, mock_gqe, mock_search, mock_format, mock_gen
    ):
        """query_id should be a valid UUID string."""
        mock_gsq.return_value = "test"
        mock_gqe.return_value = [0.1] * 768
        mock_search.return_value = []
        mock_gen.return_value = "response"

        from ai_core.rag_pipeline import process_query
        result = await process_query("test")
        # Should not raise
        uuid.UUID(result["query_id"])

    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_embedding_failure_propagates(self, mock_gsq, mock_gqe):
        """Embedding failure should propagate."""
        mock_gsq.return_value = "test"
        mock_gqe.side_effect = RuntimeError("Embedding failed")

        from ai_core.rag_pipeline import process_query
        with pytest.raises(RuntimeError):
            await process_query("test")

    @patch("ai_core.rag_pipeline.generate_rag_response", new_callable=AsyncMock)
    @patch("ai_core.rag_pipeline.search_shlokas")
    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_empty_retrieval_still_calls_llm(
        self, mock_gsq, mock_gqe, mock_search, mock_gen
    ):
        """Even with no retrieved shlokas, LLM should still be called."""
        mock_gsq.return_value = "test"
        mock_gqe.return_value = [0.1] * 768
        mock_search.return_value = []
        mock_gen.return_value = "Expert knowledge response"

        from ai_core.rag_pipeline import process_query
        result = await process_query("test")
        mock_gen.assert_called_once()
        assert result["explanation"] == "Expert knowledge response"

    @patch("ai_core.rag_pipeline.generate_rag_response", new_callable=AsyncMock)
    @patch("ai_core.rag_pipeline.search_shlokas")
    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_history_passed_through(
        self, mock_gsq, mock_gqe, mock_search, mock_gen
    ):
        """History should be passed to get_search_query and generate_rag_response."""
        history = [{"role": "user", "content": "previous"}]
        mock_gsq.return_value = "test"
        mock_gqe.return_value = [0.1] * 768
        mock_search.return_value = []
        mock_gen.return_value = "response"

        from ai_core.rag_pipeline import process_query
        await process_query("follow up", history=history)
        mock_gsq.assert_called_with("follow up", history)
        mock_gen.assert_called_with("follow up", [], history)


class TestProcessQueryForStream:
    @patch("ai_core.rag_pipeline.search_shlokas")
    @patch("ai_core.rag_pipeline.get_query_embedding")
    @patch("ai_core.rag_pipeline.get_search_query")
    async def test_returns_stream_data(self, mock_gsq, mock_gqe, mock_search):
        """Stream prep returns shlokas list."""
        mock_gsq.return_value = "test"
        mock_gqe.return_value = [0.1] * 768
        mock_search.return_value = [{"id": "1", "translation": "test"}]

        from ai_core.rag_pipeline import process_query_for_stream
        result = await process_query_for_stream("test")

        assert isinstance(result, list)
        assert len(result) == 1
        assert result[0]["translation"] == "test"
