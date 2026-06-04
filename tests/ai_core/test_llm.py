"""
Tests for ai_core/llm.py — generate_rag_response(), stream_explanation(),
generate_local_fallback_response().
"""

import pytest
import asyncio
from unittest.mock import patch, MagicMock, AsyncMock
from tests.ai_core.conftest import SAMPLE_SHLOKA_ROW


class TestGenerateRagResponse:
    @patch("ai_core.llm._make_client")
    @patch("ai_core.llm.ai_settings")
    async def test_non_streaming_returns_response(self, mock_settings, mock_make_client):
        """Happy path: LLM returns a response string."""
        mock_settings.LLM_MODEL = "deepseek/deepseek-chat"
        mock_settings.FORCE_OFFLINE_FALLBACK = False
        mock_settings.GENERATION_LATENCY_DELAY = 0
        mock_settings.LLM_REQUEST_TIMEOUT = 30

        mock_client = MagicMock()
        mock_chat = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = "Rasa is the aesthetic essence..."
        mock_chat.create.return_value = mock_response
        mock_client.chat.completions = mock_chat
        mock_make_client.return_value = mock_client

        from ai_core.llm import generate_rag_response
        result = await generate_rag_response("What is rasa?", [])

        assert "Rasa" in result or "rasa" in result.lower()

    @patch("ai_core.llm._make_client")
    @patch("ai_core.llm.ai_settings")
    @patch("ai_core.llm.asyncio.sleep", new_callable=AsyncMock)
    async def test_primary_model_timeout_falls_back(self, mock_sleep, mock_settings, mock_make_client):
        """Primary model timeout → tries fallback model."""
        mock_settings.LLM_MODEL = "primary-model"
        mock_settings.FORCE_OFFLINE_FALLBACK = False
        mock_settings.GENERATION_LATENCY_DELAY = 0
        mock_settings.LLM_REQUEST_TIMEOUT = 30

        mock_client = MagicMock()
        mock_chat = AsyncMock()
        
        success_resp = MagicMock()
        success_resp.choices = [MagicMock()]
        success_resp.choices[0].message.content = "Fallback response."
        
        # raise TimeoutError twice (for the 2 attempts of primary-model), then return success_resp
        mock_chat.create.side_effect = [
            asyncio.TimeoutError("Timeout 1"),
            asyncio.TimeoutError("Timeout 2"),
            success_resp
        ]
        mock_client.chat.completions = mock_chat
        mock_make_client.return_value = mock_client

        from ai_core.llm import generate_rag_response
        result = await generate_rag_response("test", [])
        assert result == "Fallback response."

    @patch("ai_core.llm._make_client")
    @patch("ai_core.llm.ai_settings")
    @patch("ai_core.llm.asyncio.sleep", new_callable=AsyncMock)
    async def test_all_models_fail_returns_local_fallback(self, mock_sleep, mock_settings, mock_make_client):
        """All API models fail → returns local fallback response."""
        mock_settings.LLM_MODEL = "primary-model"
        mock_settings.FORCE_OFFLINE_FALLBACK = False
        mock_settings.GENERATION_LATENCY_DELAY = 0
        mock_settings.LLM_REQUEST_TIMEOUT = 5

        mock_client = MagicMock()
        mock_chat = AsyncMock()
        mock_chat.create.side_effect = Exception("API Down")
        mock_client.chat.completions = mock_chat
        mock_make_client.return_value = mock_client

        from ai_core.llm import generate_rag_response
        result = await generate_rag_response("test", [])
        assert "automated response" in result

    @patch("ai_core.llm.ai_settings")
    async def test_force_offline_fallback(self, mock_settings):
        """FORCE_OFFLINE_FALLBACK=True → immediate local response, no API call."""
        import ai_core.llm
        ai_core.llm.FORCE_OFFLINE_FALLBACK = True
        mock_settings.GENERATION_LATENCY_DELAY = 0

        try:
            from ai_core.llm import generate_rag_response
            result = await generate_rag_response("What is abhinaya?", [])
            assert "automated response" in result
        finally:
            ai_core.llm.FORCE_OFFLINE_FALLBACK = False


class TestGenerateLocalFallbackResponse:
    def test_with_shlokas(self):
        """Local fallback with shloka context → formatted response."""
        from ai_core.llm import generate_local_fallback_response
        context_shlokas = [SAMPLE_SHLOKA_ROW.copy()]
        result = generate_local_fallback_response("What is this?", context_shlokas)
        assert isinstance(result, str)
        assert len(result) > 50

    def test_without_shlokas(self):
        """Local fallback with no shlokas → apologetic message."""
        from ai_core.llm import generate_local_fallback_response
        result = generate_local_fallback_response("What is rasa?", [])
        assert isinstance(result, str)
        assert len(result) > 20

    def test_includes_shloka_content(self):
        """Fallback should include content from provided shlokas."""
        from ai_core.llm import generate_local_fallback_response
        shloka = SAMPLE_SHLOKA_ROW.copy()
        result = generate_local_fallback_response("test", [shloka])
        # Should contain the translation or sanskrit from the shloka
        assert shloka["translation"] in result or "Natya Shastra" in result


class TestStreamExplanation:
    @patch("ai_core.llm._make_client")
    @patch("ai_core.llm.ai_settings")
    @patch("ai_core.llm.asyncio.sleep", new_callable=AsyncMock)
    async def test_streaming_yields_chunks(self, mock_sleep, mock_settings, mock_make_client):
        """Streaming mode yields text chunks."""
        mock_settings.LLM_MODEL = "deepseek/deepseek-chat"
        mock_settings.FORCE_OFFLINE_FALLBACK = False
        mock_settings.GENERATION_LATENCY_DELAY = 0
        mock_settings.LLM_STREAM_TIMEOUT = 30

        mock_client = MagicMock()
        mock_chat = AsyncMock()
        
        chunk1 = MagicMock()
        chunk1.choices = [MagicMock()]
        chunk1.choices[0].delta.content = "Hello "
        
        chunk2 = MagicMock()
        chunk2.choices = [MagicMock()]
        chunk2.choices[0].delta.content = "world"

        async def mock_stream_gen():
            yield chunk1
            yield chunk2

        mock_chat.create.return_value = mock_stream_gen()
        mock_client.chat.completions = mock_chat
        mock_make_client.return_value = mock_client

        from ai_core.llm import stream_explanation
        chunks = []
        async for chunk in stream_explanation("test", []):
            chunks.append(chunk)
            
        full_text = "".join(chunks)
        assert "Hello world" in full_text

    @patch("ai_core.llm.ai_settings")
    async def test_streaming_offline_fallback(self, mock_settings):
        """FORCE_OFFLINE_FALLBACK in streaming → yields local fallback chunks."""
        import ai_core.llm
        ai_core.llm.FORCE_OFFLINE_FALLBACK = True
        mock_settings.GENERATION_LATENCY_DELAY = 0

        try:
            from ai_core.llm import stream_explanation
            chunks = []
            async for chunk in stream_explanation("What is rasa?", context_shlokas=[]):
                chunks.append(chunk)
            full_text = "".join(chunks)
            assert "automated response" in full_text
        finally:
            ai_core.llm.FORCE_OFFLINE_FALLBACK = False

    @patch("ai_core.llm._make_client")
    @patch("ai_core.llm.ai_settings")
    @patch("ai_core.llm.asyncio.sleep", new_callable=AsyncMock)
    async def test_streaming_mid_stream_error(self, mock_sleep, mock_settings, mock_make_client):
        """Connection drop mid-stream should not crash, should yield error info."""
        mock_settings.LLM_MODEL = "primary-model"
        mock_settings.FORCE_OFFLINE_FALLBACK = False
        mock_settings.GENERATION_LATENCY_DELAY = 0
        mock_settings.LLM_STREAM_TIMEOUT = 5

        mock_client = MagicMock()
        mock_chat = AsyncMock()

        async def mock_stream_gen():
            chunk = MagicMock()
            chunk.choices = [MagicMock()]
            chunk.choices[0].delta.content = "Start "
            yield chunk
            raise ConnectionError("Stream broken")

        mock_chat.create.return_value = mock_stream_gen()
        mock_client.chat.completions = mock_chat
        mock_make_client.return_value = mock_client

        from ai_core.llm import stream_explanation
        chunks = []
        async for chunk in stream_explanation("test", []):
            chunks.append(chunk)
            
        full_text = "".join(chunks)
        assert "Start " in full_text
        assert "Error occurred mid-stream" in full_text
