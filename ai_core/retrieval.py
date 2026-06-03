"""
Retrieval Module
Handles vector similarity search against the pgvector-enabled shlokas table.
"""

from typing import List, Dict, Any
from ai_core.db import execute_query
from ai_core.config import ai_settings
import structlog

logger = structlog.get_logger("retrieval")

import urllib.request
import urllib.error
import json

# Reranker disabled due to disk quota limits
_reranker_model = None


def get_reranker():
    """Lazy-load and cache the CrossEncoder reranker model.
    Disabled to avoid installing heavy dependencies due to disk quota.
    """
    logger.warning("reranker_disabled", reason="Missing dependencies (sentence_transformers)")
    return None


def cohere_rerank(query: str, documents: List[str], cohere_api_key: str) -> List[float]:
    """
    Rerank a query against a list of document strings using Cohere's Rerank API.
    Returns a list of scores corresponding to the original document order.
    """
    url = "https://api.cohere.ai/v1/rerank"
    headers = {
        "Authorization": f"Bearer {cohere_api_key}",
        "Content-Type": "application/json"
    }
    data = {
        "model": "rerank-english-v3.0",
        "query": query,
        "documents": documents
    }
    
    req_body = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(url, data=req_body, headers=headers, method="POST")
    
    try:
        with urllib.request.urlopen(req, timeout=ai_settings.COHERE_REQUEST_TIMEOUT) as response:
            resp_body = response.read().decode("utf-8")
            resp_json = json.loads(resp_body)
            
            scores = [0.0] * len(documents)
            for res in resp_json.get("results", []):
                idx = res.get("index")
                score = res.get("relevance_score")
                if idx is not None and 0 <= idx < len(documents) and score is not None:
                    scores[idx] = float(score)
            return scores
    except Exception as e:
        logger.error("cohere_rerank_failed", error=str(e))
        raise e


def search_shlokas(query_str: str, query_embedding: list[float], top_k: int = 5) -> List[Dict[str, Any]]:
    """
    Perform a two-stage retrieval:
      1. Cosine similarity search on the shlokas table using pgvector (top 15).
      2. Neural reranking using Cohere Rerank API or local CrossEncoder (top_k).
         Falls back to pure vector similarity if no reranker is available.

    Args:
        query_str: The raw user query.
        query_embedding: The query vector (768-dim BGE embedding).
        top_k: Number of final top results to return.

    Returns:
        List of shloka dicts with similarity scores.
    """
    # Format embedding for pgvector
    embedding_str = "[" + ",".join(str(v) for v in query_embedding) + "]"

    # Stage 1: Fast Vector Search (Recall) - fetch 25 candidates for wider coverage
    candidate_k = 25
    query = """
    SELECT s.id, s.shloka_index, s.shloka_iast, s.sanskrit, s.transliteration,
           s.translation, s.explanation, s.application, s.chapter, s.category,
           1 - (s.embedding <=> %s::vector) as similarity
    FROM shlokas s
    JOIN documents d ON s.document_id = d.id
    ORDER BY s.embedding <=> %s::vector
    LIMIT %s;
    """
    
    results = execute_query(query, (embedding_str, embedding_str, candidate_k))

    if not results:
        return []

    # Deduplicate by shloka text to avoid showing the same verse twice
    # and to save reranking time on identical rows
    seen = set()
    dedup_results = []
    for r in results:
        text = (r.get('shloka_iast') or '').strip()
        if text and text not in seen:
            seen.add(text)
            dedup_results.append(r)
        elif not text:
            # If no IAST text, include it
            dedup_results.append(r)
            
    results = dedup_results

    # Stage 2: Reranking
    rerank_scores = None
    if ai_settings.COHERE_API_KEY:
        try:
            documents = []
            for r in results:
                # Combine relevant text fields for reranking context
                context = f"{r.get('shloka_iast', '')} {r.get('translation', '')} {r.get('explanation', '')}"
                documents.append(context)
            
            rerank_scores = cohere_rerank(query_str, documents, ai_settings.COHERE_API_KEY)
        except Exception as e:
            logger.warning("cohere_rerank_failed_falling_back", error=str(e))
            rerank_scores = None

    if rerank_scores is not None:
        for i, r in enumerate(results):
            r['rerank_score'] = rerank_scores[i]
        results.sort(key=lambda x: x.get('rerank_score', 0.0), reverse=True)
        return [dict(r) for r in results[:top_k]]

    # Local reranker fallback
    reranker = get_reranker()
    if not reranker:
        # Fallback to pure vector search if reranker failed to load / is disabled
        return [dict(r) for r in results[:top_k]]

    pairs = []
    for r in results:
        context = f"{r.get('shloka_iast', '')} {r.get('translation', '')} {r.get('explanation', '')}"
        pairs.append([query_str, context])

    # Predict scores
    scores = reranker.predict(pairs)

    # Assign new scores and sort
    for i, r in enumerate(results):
        r['rerank_score'] = float(scores[i])

    results.sort(key=lambda x: x['rerank_score'], reverse=True)

    return [dict(r) for r in results[:top_k]]
