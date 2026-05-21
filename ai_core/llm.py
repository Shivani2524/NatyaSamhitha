"""
LLM Interaction Module
Handles OpenRouter API calls for both streaming and non-streaming responses.
Uses Google Gemini 2.5 Pro Preview as the default generation model via OpenRouter.
"""

from typing import List, Dict, Any, AsyncGenerator, Optional
from openai import AsyncOpenAI
from ai_core.config import ai_settings
from ai_core.prompts import build_context_string, build_messages
import structlog

logger = structlog.get_logger("llm")


async def generate_rag_response(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> str:
    """Generate a complete (non-streaming) RAG response via OpenRouter."""
    client = AsyncOpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL
    )

    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    try:
        response = await client.chat.completions.create(
            model=ai_settings.LLM_MODEL,
            messages=messages,
            max_tokens=300,
            temperature=0.3
        )
        return response.choices[0].message.content or ""
    except Exception as e:
        logger.error("openrouter_request_failed", error=str(e), model=ai_settings.LLM_MODEL)
        return "I apologize, but I am currently unable to generate a detailed explanation due to an external service error."


async def stream_explanation(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> AsyncGenerator[str, None]:
    """Stream the RAG explanation token-by-token via OpenRouter's streaming API."""
    client = AsyncOpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL
    )

    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    try:
        stream = await client.chat.completions.create(
            model=ai_settings.LLM_MODEL,
            messages=messages,
            max_tokens=300,
            temperature=0.3,
            stream=True
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content
    except Exception as e:
        logger.error("openrouter_stream_failed", error=str(e), model=ai_settings.LLM_MODEL)
        yield "I apologize, but I am currently unable to generate a detailed explanation due to an external service error."
