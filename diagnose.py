#!/usr/bin/env python3
"""
Diagnostic script for NatyaSamhita backend.
Run from project root: python diagnose.py
"""
import sys, os, asyncio

sys.path.insert(0, ".")
sys.path.insert(0, "backend")

PASS = "\033[92m✓\033[0m"
FAIL = "\033[91m✗\033[0m"
INFO = "\033[94m→\033[0m"

print("\n" + "="*55)
print("  NatyaSamhita Backend Diagnostics")
print("="*55 + "\n")

# ── 1. Config & API Keys ──────────────────────────────────────
print(f"{INFO} [1/5] Checking config & environment variables...")
try:
    from ai_core.config import ai_settings
    api_key_ok = bool(ai_settings.OPENROUTER_API_KEY)
    db_url_ok  = bool(ai_settings.DATABASE_URL)
    print(f"  {PASS if api_key_ok else FAIL} OPENROUTER_API_KEY: {'present (' + ai_settings.OPENROUTER_API_KEY[:12] + '...)' if api_key_ok else 'MISSING'}")
    print(f"  {PASS if db_url_ok  else FAIL} DATABASE_URL: {'present' if db_url_ok else 'MISSING'}")
    print(f"  {INFO} LLM_MODEL: {ai_settings.LLM_MODEL}")
    print(f"  {INFO} EMBEDDING_MODE: {ai_settings.EMBEDDING_MODE}")
except Exception as e:
    print(f"  {FAIL} Config import FAILED: {e}")
    sys.exit(1)

# ── 2. Database Connection ────────────────────────────────────
print(f"\n{INFO} [2/5] Testing database connection...")
try:
    from ai_core.db import execute_query
    results = execute_query("SELECT COUNT(*) as cnt FROM shlokas", fetch=True)
    cnt = results[0]['cnt'] if results else 0
    print(f"  {PASS} DB connected. Shloka count: {cnt}")
    if cnt == 0:
        print(f"  \033[93m⚠ WARNING: shlokas table is EMPTY — queries will have no context!\033[0m")
except Exception as e:
    print(f"  {FAIL} DB connection FAILED: {e}")

# ── 3. Embedding Model ────────────────────────────────────────
print(f"\n{INFO} [3/5] Loading embedding model (may take 30s on first run)...")
try:
    from ai_core.embeddings import get_query_embedding
    emb = get_query_embedding("What are the Drishti Bhedas?")
    print(f"  {PASS} Embedding model loaded. Vector dim: {len(emb)}")
except Exception as e:
    print(f"  {FAIL} Embedding model FAILED: {e}")

# ── 4. OpenRouter LLM API ─────────────────────────────────────
print(f"\n{INFO} [4/5] Testing OpenRouter LLM call...")
async def test_llm():
    try:
        from ai_core.llm import generate_rag_response
        result = await generate_rag_response("What are Drishti Bhedas?", [], history=None)
        if result and len(result) > 20:
            print(f"  {PASS} LLM responded ({len(result)} chars). Preview: {result[:80]}...")
        else:
            print(f"  {FAIL} LLM returned empty/short response: {result!r}")
    except Exception as e:
        print(f"  {FAIL} LLM call FAILED: {e}")

asyncio.run(test_llm())

# ── 5. HTTP Backend Reachability ─────────────────────────────
print(f"\n{INFO} [5/5] Testing HTTP backend on localhost:8000...")
try:
    import urllib.request, json
    with urllib.request.urlopen("http://localhost:8000/health", timeout=5) as r:
        data = json.loads(r.read())
        print(f"  {PASS} /health OK: {data}")
except Exception as e:
    print(f"  {FAIL} Backend NOT reachable: {e}")

try:
    import urllib.request, json
    body = json.dumps({"query": "What are Drishti Bhedas?", "history": []}).encode()
    req  = urllib.request.Request(
        "http://localhost:8000/api/v1/query",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.loads(r.read())
        expl = data.get("explanation", "")
        print(f"  {PASS} /api/v1/query OK. Explanation ({len(expl)} chars): {expl[:80]}...")
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f"  {FAIL} /api/v1/query returned HTTP {e.code}: {body[:300]}")
except Exception as e:
    print(f"  {FAIL} /api/v1/query FAILED: {e}")

print("\n" + "="*55)
print("  Diagnostics complete.")
print("="*55 + "\n")
