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
# DeepSeek on OpenRouter can be slow during peak hours — 300s gives enough headroom.
LLM_TIMEOUT_SECONDS = 300


# Fallback models list to try in order if the primary model fails or times out.
FALLBACK_MODELS = [
    "google/gemini-2.5-flash",
    "meta-llama/llama-3.3-70b-instruct",
    "meta-llama/llama-3.1-8b-instruct:free",
]


# Global flag to toggle local offline fallback
FORCE_OFFLINE_FALLBACK = False


def generate_local_fallback_response(query: str, context_shlokas: List[Dict[str, Any]]) -> str:
    """Generate a structured response using context shlokas from the local database."""
    if not context_shlokas:
        return (
            "This is an automated response from our local knowledge base.\n\n"
            "I'm sorry, but we could not find any relevant dance-related shlokas for your query in our database. "
            "Please try rephrasing your question or asking about topics like Drishti Bhedas, Shiro Bhedas, or mudras."
        )
    
    resp = "This is an automated response from our local knowledge base.\n\n"
    resp += "We found the following relevant Shlokas from our database:\n\n"
    for i, s in enumerate(context_shlokas, 1):
        sanskrit = s.get("sanskrit") or s.get("shloka_iast") or ""
        translation = s.get("translation") or ""
        explanation = s.get("explanation") or ""
        chapter = s.get("chapter") or ""
        category = s.get("category") or ""
        
        resp += f"### {i}. {category or 'Shloka'} ({chapter or 'Reference'})\n"
        if sanskrit:
            resp += f"**Sanskrit:** *{sanskrit}*\n"
        if translation:
            resp += f"**Translation:** {translation}\n"
        if explanation:
            resp += f"**Meaning & Explanation:** {explanation}\n"
        resp += "\n"
        
    return resp


def _make_client() -> AsyncOpenAI:
    return AsyncOpenAI(
        api_key=ai_settings.OPENROUTER_API_KEY,
        base_url=ai_settings.OPENROUTER_BASE_URL,
    )


async def generate_rag_response(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> str:
    """Generate a complete (non-streaming) RAG response via OpenRouter.
    
    Tries the primary model, then falls back to reliable alternatives if failures or timeouts occur.
    """
    global FORCE_OFFLINE_FALLBACK
    if FORCE_OFFLINE_FALLBACK:
        logger.info("force_offline_fallback_active_generating_local_response")
        return generate_local_fallback_response(query, context_shlokas)

    client = _make_client()
    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    models_to_try = [ai_settings.LLM_MODEL] + FALLBACK_MODELS
    last_error: Exception | None = None

    if ai_settings.GENERATION_LATENCY_DELAY > 0:
        logger.info("simulating_generation_latency", delay=ai_settings.GENERATION_LATENCY_DELAY)
        await asyncio.sleep(ai_settings.GENERATION_LATENCY_DELAY)

    for model in models_to_try:
        for attempt in range(2):  # try twice per model
            try:
                response = await asyncio.wait_for(
                    client.chat.completions.create(
                        model=model,
                        messages=messages,
                        max_tokens=2000,
                        temperature=0.3,
                    ),
                    timeout=ai_settings.LLM_REQUEST_TIMEOUT,
                )
                if response.choices and response.choices[0].message.content:
                    return response.choices[0].message.content
            except asyncio.TimeoutError as e:
                last_error = e
                logger.warning("openrouter_timeout", attempt=attempt + 1, model=model)
            except Exception as e:
                last_error = e
                logger.warning("openrouter_request_failed", attempt=attempt + 1, error=str(e), model=model)
            
            if attempt == 0:
                await asyncio.sleep(1)

    logger.error("openrouter_all_attempts_failed", error=str(last_error))
    logger.info("generating_local_fallback_response_due_to_failures")
    return generate_local_fallback_response(query, context_shlokas)


async def stream_explanation(query: str, context_shlokas: List[Dict[str, Any]], history: Optional[list] = None) -> AsyncGenerator[str, None]:
    """Stream the RAG explanation token-by-token via OpenRouter's streaming API, using fallbacks if startup fails."""
    global FORCE_OFFLINE_FALLBACK
    if FORCE_OFFLINE_FALLBACK:
        logger.info("force_offline_fallback_active_streaming_local_response")
        fallback_text = generate_local_fallback_response(query, context_shlokas)
        for chunk in [fallback_text[i:i+40] for i in range(0, len(fallback_text), 40)]:
            yield chunk
            await asyncio.sleep(0.005)
        return

    client = _make_client()
    context_str = build_context_string(context_shlokas)
    messages = build_messages(query, context_str, history)

    models_to_try = [ai_settings.LLM_MODEL] + FALLBACK_MODELS
    last_error = None
    started_streaming = False

    if ai_settings.GENERATION_LATENCY_DELAY > 0:
        logger.info("simulating_stream_generation_latency", delay=ai_settings.GENERATION_LATENCY_DELAY)
        await asyncio.sleep(ai_settings.GENERATION_LATENCY_DELAY)

    for model in models_to_try:
        try:
            stream = await asyncio.wait_for(
                client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=2000,
                    temperature=0.3,
                    stream=True,
                ),
                timeout=ai_settings.LLM_STREAM_TIMEOUT,
            )
            async for chunk in stream:
                if not chunk.choices:
                    continue
                delta = chunk.choices[0].delta
                if delta.content:
                    started_streaming = True
                    yield delta.content
            
            if started_streaming:
                return
        except asyncio.TimeoutError as e:
            last_error = e
            logger.warning("openrouter_stream_timeout", model=model)
        except Exception as e:
            last_error = e
            logger.warning("openrouter_stream_failed", error=str(e), model=model)
        
        # If we started yielding tokens, don't restart streaming with a new model
        if started_streaming:
            yield "\n[Error occurred mid-stream. Connection lost.]"
            return

    logger.error("openrouter_stream_all_attempts_failed", error=str(last_error))
    fallback_text = generate_local_fallback_response(query, context_shlokas)
    for chunk in [fallback_text[i:i+40] for i in range(0, len(fallback_text), 40)]:
        yield chunk
        await asyncio.sleep(0.005)
