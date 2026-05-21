"""
LLM Interaction Module
Handles OpenRouter API calls for both streaming and non-streaming responses.
Uses DeepSeek V3/3.1 as the default generation model via OpenRouter.
"""

import asyncio
from typing import List, Dict, Any, AsyncGenerator, Optional
from openai import AsyncOpenAI
from ai_core.config import ai_settings
from ai_core.prompts import build_context_string, build_messages
import structlog

logger = structlog.get_logger("llm")

# Maximum seconds to wait for a complete LLM response (non-streaming).
# OpenRouter can be slow on first token when the model is cold.
LLM_TIMEOUT_SECONDS = 90


def _make_client() -> AsyncOpenAI:
    return AsyncOpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL,
    )


async def generate_rag_response(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> str:
    """Generate a complete (non-streaming) RAG response via OpenRouter.
    
    Retries once on transient failure (rate-limit blips, network hiccups).
    Times out after LLM_TIMEOUT_SECONDS to avoid hanging the request forever.
    """
    client = _make_client()
    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    last_error: Exception | None = None
    for attempt in range(2):  # try twice before giving up
        try:
            response = await asyncio.wait_for(
                client.chat.completions.create(
                    model=ai_settings.LLM_MODEL,
                    messages=messages,
                    max_tokens=2000,
                    temperature=0.3,
                ),
                timeout=LLM_TIMEOUT_SECONDS,
            )
            return response.choices[0].message.content or ""
        except asyncio.TimeoutError as e:
            last_error = e
            logger.warning("openrouter_timeout", attempt=attempt + 1, model=ai_settings.LLM_MODEL)
        except Exception as e:
            last_error = e
            logger.warning("openrouter_request_failed", attempt=attempt + 1, error=str(e), model=ai_settings.LLM_MODEL)
        
        if attempt == 0:
            # Brief pause before retry so we don't immediately hammer the API again
            await asyncio.sleep(2)

    logger.error("openrouter_all_attempts_failed", error=str(last_error), model=ai_settings.LLM_MODEL)
    return "I apologize, but I am currently unable to generate a detailed explanation due to an external service error. Please try again in a moment."


async def stream_explanation(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> AsyncGenerator[str, None]:
    """Stream the RAG explanation token-by-token via OpenRouter's streaming API."""
    client = _make_client()
    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    try:
        stream = await asyncio.wait_for(
            client.chat.completions.create(
                model=ai_settings.LLM_MODEL,
                messages=messages,
                max_tokens=2000,
                temperature=0.3,
                stream=True,
            ),
            timeout=LLM_TIMEOUT_SECONDS,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content
    except asyncio.TimeoutError:
        logger.error("openrouter_stream_timeout", model=ai_settings.LLM_MODEL)
        yield "I apologize, but the response timed out. Please try again."
    except Exception as e:
        logger.error("openrouter_stream_failed", error=str(e), model=ai_settings.LLM_MODEL)
        yield "I apologize, but I am currently unable to generate a detailed explanation due to an external service error."
