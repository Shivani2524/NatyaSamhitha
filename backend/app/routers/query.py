from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.models.schemas import QueryRequest, QueryResponse
from app.services.query_service import process_query, process_query_for_stream, stream_explanation
from app.services.cache_service import cache_service
from app.services.database import execute_query as db_execute
from app.core.logging import get_logger
import json
import asyncio
import time
from ai_core.utils import format_shloka
from ai_core.config import ai_settings
import uuid
import re

router = APIRouter()
logger = get_logger("query")
limiter = Limiter(key_func=get_remote_address)

# ── Suspicious prompt-injection patterns (case-insensitive) ──
_SUSPICIOUS_PATTERNS = re.compile(
    r"ignore\s+(all\s+)?previous\s+instructions"
    r"|you\s+are\s+now\s+(a|an)\b"
    r"|system\s*:\s*"
    r"|<\s*script"
    r"|javascript\s*:",
    re.IGNORECASE,
)


def sanitize_query(raw: str) -> str:
    """Clean and validate user input before it reaches the LLM pipeline."""
    # Strip ASCII control characters (keep newlines and tabs)
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", raw)
    # Truncate to max length
    cleaned = cleaned[:2000].strip()
    # Log (but don't block) suspicious patterns
    if _SUSPICIOUS_PATTERNS.search(cleaned):
        logger.warning("suspicious_query_pattern", query_preview=cleaned[:120])
    return cleaned


@router.post("", response_model=QueryResponse)
@router.post("/", response_model=QueryResponse)
@limiter.limit("20/minute")
async def submit_query(request: Request, body: QueryRequest):
    """Execute the RAG pipeline and return structured results."""
    start_time = time.time()
    body.query = sanitize_query(body.query)
    logger.info("query_received", query=body.query[:100], has_history=bool(body.history))

    cached = await cache_service.get_cached_query(body.query)
    if cached:
        cache_latency_ms = int((time.time() - start_time) * 1000)
        logger.info("cache_hit", query=body.query[:50], latency_ms=cache_latency_ms)
        cache_query_id = str(uuid.uuid4())
        # Log cached hit to query_logs with actual measured latency
        try:
            db_execute(
                """INSERT INTO query_logs (id, query_text, response_text, latency_ms, model_used, user_id)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (cache_query_id, body.query, cached.get("explanation", "")[:2000], cache_latency_ms, ai_settings.LLM_MODEL, body.user_id),
                fetch=False
            )
        except Exception as e:
            logger.warning("query_log_insert_failed", error=str(e))
        return QueryResponse(
            query_id=cache_query_id,
            shlokas=cached.get("shlokas", []),
            explanation=cached.get("explanation", ""),
            image_refs=cached.get("image_refs", [])
        )

    result = await process_query(body.query, history=body.history)
    latency_ms = int((time.time() - start_time) * 1000)
    
    await cache_service.set_cached_query(body.query, {
        "shlokas": result["shlokas"],
        "explanation": result["explanation"],
        "image_refs": result["image_refs"]
    })

    # Log to query_logs for admin analytics
    try:
        shloka_ids = [s["id"] for s in result["shlokas"] if isinstance(s, dict) and "id" in s] if result["shlokas"] else []
        db_execute(
            """INSERT INTO query_logs (id, query_text, response_text, latency_ms, model_used, user_id)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            (result["query_id"], body.query, result["explanation"][:2000], latency_ms, ai_settings.LLM_MODEL, body.user_id),
            fetch=False
        )
    except Exception as e:
        logger.warning("query_log_insert_failed", error=str(e))

    logger.info("query_completed", query=body.query[:50], shloka_count=len(result["shlokas"]))

    return QueryResponse(
        query_id=result["query_id"],
        shlokas=result["shlokas"],
        explanation=result["explanation"],
        image_refs=result["image_refs"]
    )


@router.post("/stream")
@limiter.limit("20/minute")
async def stream_query(request: Request, body: QueryRequest):
    """
    Stream the RAG explanation as plain text chunks.
    Rate limited to 20 requests per minute per IP.
    """
    stream_start = time.time()
    query_id = str(uuid.uuid4())
    body.query = sanitize_query(body.query)
    logger.info("stream_query_received", query=body.query[:100], query_id=query_id)

    cached = await cache_service.get_cached_query(body.query)
    if cached:
        logger.info("stream_cache_hit", query=body.query[:50])

        # Measure cache retrieval latency before streaming simulation begins
        cache_latency_ms = int((time.time() - stream_start) * 1000)

        async def generate_cached():
            yield f"---QUERY_ID---\n{query_id}\n"
            yield "---SHLOKAS---\n"
            yield json.dumps(cached.get("shlokas", []))
            yield "\n---EXPLANATION---\n"
            
            explanation = cached.get("explanation", "")
            chunk_size = 100
            for i in range(0, len(explanation), chunk_size):
                yield explanation[i:i+chunk_size]
                await asyncio.sleep(0.002)

            # Log cached hit with actual server processing time (excludes simulated streaming delay)
            try:
                db_execute(
                    """INSERT INTO query_logs (id, query_text, response_text, latency_ms, model_used, user_id)
                       VALUES (%s, %s, %s, %s, %s, %s)""",
                    (query_id, body.query, explanation[:2000], cache_latency_ms, ai_settings.LLM_MODEL, body.user_id),
                    fetch=False
                )
            except Exception as e:
                logger.warning("query_log_insert_failed", error=str(e))

        return StreamingResponse(
            generate_cached(),
            media_type="text/plain",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
        )

    # Retrieve relevant shlokas for context
    retrieved_shlokas = await process_query_for_stream(body.query, history=body.history)
    formatted_shlokas = [format_shloka(s) for s in retrieved_shlokas]

    async def generate():
        yield f"---QUERY_ID---\n{query_id}\n"
        yield "---SHLOKAS---\n"
        yield json.dumps(formatted_shlokas)
        yield "\n---EXPLANATION---\n"
        
        full_explanation = ""
        last_chunk_time = stream_start
        async for chunk in stream_explanation(body.query, retrieved_shlokas, history=body.history):
            last_chunk_time = time.time()  # Track when each LLM chunk arrives (before yielding to client)
            full_explanation += chunk
            yield chunk

        # Save to cache after streaming finishes
        await cache_service.set_cached_query(
            body.query, 
            {
                "shlokas": formatted_shlokas, 
                "explanation": full_explanation,
                "image_refs": []
            }
        )

        # Log server-side processing time only (excludes client transfer overhead)
        try:
            latency_ms = int((last_chunk_time - stream_start) * 1000)
            db_execute(
                """INSERT INTO query_logs (id, query_text, response_text, latency_ms, model_used, user_id)
                   VALUES (%s, %s, %s, %s, %s, %s)""",
                (query_id, body.query, full_explanation[:2000], latency_ms, ai_settings.LLM_MODEL, body.user_id),
                fetch=False
            )
        except Exception as e:
            logger.warning("query_log_insert_failed", error=str(e))

        logger.info("stream_completed", query=body.query[:50], query_id=query_id, latency_ms=int((last_chunk_time - stream_start) * 1000), explanation_length=len(full_explanation))

    return StreamingResponse(
        generate(),
        media_type="text/plain",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        }
    )
