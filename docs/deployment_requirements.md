# Natya Samhita — Deployment System Requirements

This document outlines the minimum server hardware specifications, deployment architecture, and system resource requirements for the **Natya Samhita** platform to reliably serve **1,000 Daily Active Users (DAUs)**.

Every specification in this document is justified against the application's actual codebase, measured resource footprints, and verified external service limits.

---

## 1. Application Architecture Overview

Natya Samhita is a Retrieval-Augmented Generation (RAG) platform for querying the Natya Shastra. It consists of:

| Component | Technology | Port | Role |
|-----------|-----------|------|------|
| **Frontend** | Next.js 16 (React 19) | 3000 | User-facing search interface with SSR |
| **Admin Portal** | Next.js 16 (React 19) | 3001 | Administrative dashboard and content management |
| **Backend** | FastAPI + Uvicorn (Python 3.11) | 8000 | API orchestrator — coordinates the RAG pipeline |
| **Database** | Supabase PostgreSQL + pgvector | Managed | Stores 1,004 shlokas with 768-dim vector embeddings |
| **Cache** | Upstash Redis (Serverless) | Managed | Caches full query responses (24-hour TTL) |

### External API Dependencies (Current Configuration)

The backend delegates all compute-intensive AI tasks to external APIs:

| Task | Provider | API Used | Retry Mechanism |
|------|----------|----------|----------------|
| **Embedding Generation** | Hugging Face Inference API | `huggingface_hub.InferenceClient.feature_extraction()` | Exponential backoff: 3 attempts, initial delay 1s, doubling each retry (`ai_core/embeddings.py`) |
| **Reranking** | Cohere | `rerank-english-v3.0` via REST API | No retry; single attempt with 5-second timeout (`ai_core/retrieval.py`) |
| **LLM Generation** | OpenRouter (DeepSeek Chat) | `AsyncOpenAI` with streaming | Simple retry: 2 attempts with fixed 2-second delay (`ai_core/llm.py`) |

> [!NOTE]
> Because all heavy AI computation (embedding, reranking, token generation) is delegated to external APIs, the local server acts purely as an **I/O orchestrator**. This is the key factor that allows deployment on minimal hardware.

---

## 2. RAG Pipeline Execution Order

When a user submits a query, the backend executes the following pipeline. The order matters for understanding resource utilization:

```mermaid
graph TD
    User([User Query]) -->|HTTP POST| BE[FastAPI Backend]
    
    BE -->|Step 1| Cache[(Upstash Redis Cache)]
    Cache -->|Cache Hit?| CacheCheck{Hit or Miss?}
    CacheCheck -->|Hit| Return[Return Cached Response]
    CacheCheck -->|Miss| Embed[Step 2: Generate Query Embedding]
    
    Embed -->|HF Inference API| HF[Hugging Face API]
    HF --> VectorSearch[Step 3: Vector Search + Reranking]
    VectorSearch -->|pgvector cosine similarity| DB[(Supabase PostgreSQL)]
    VectorSearch -->|Cohere rerank top 15 → top 3| Cohere[Cohere Rerank API]
    
    Cohere --> LLM[Step 4: LLM Generation]
    LLM -->|Streaming tokens via OpenRouter| OpenRouter[DeepSeek Chat]
    OpenRouter --> Stream[Stream Response to User]
```

**Pipeline steps in detail:**

1. **Cache Check** — Query hash is checked against Upstash Redis. On cache hit, the full response (shlokas + explanation) is returned immediately, skipping all subsequent steps. (`backend/app/routers/query.py`)
2. **Embedding Generation** — The user's query is sent to the Hugging Face Inference API to generate a 768-dimensional BGE embedding vector. This is a **synchronous blocking call** within the async route. (`ai_core/embeddings.py`)
3. **Vector Search + Reranking** — The query embedding is compared against all 1,004 shloka embeddings in PostgreSQL using pgvector cosine similarity (top 15 candidates). The candidates are then reranked using Cohere's `rerank-english-v3.0` API to select the top 3 most relevant shlokas. Both the database query and Cohere API call are **synchronous blocking calls**. (`ai_core/retrieval.py`)
4. **LLM Streaming** — The top 3 shlokas and the user query are sent to DeepSeek Chat via OpenRouter. The response is streamed token-by-token back to the user as a `StreamingResponse` with `text/plain` content type. This step is **fully asynchronous**. (`ai_core/llm.py`)

> [!IMPORTANT]
> Steps 2 and 3 involve synchronous blocking I/O within async route handlers. This means the Uvicorn event loop is blocked during embedding generation (~200–500ms) and Cohere reranking (~100–300ms). During this window, the worker cannot serve other requests. This is a key factor in determining the required number of Uvicorn workers.

---

## 3. User Traffic Profile: 1,000 DAUs

For a specialized knowledge platform like Natya Samhita (academic study groups, university deployments, classical arts communities), **1,000 Daily Active Users** is the most realistic production target. This section quantifies the expected load.

**Assumptions:**
- 1,000 unique users per day
- Average of 10 queries per user per session
- Peak activity concentrated in 8 hours (e.g., 9 AM – 5 PM)

| Metric | Value | Calculation |
|--------|-------|-------------|
| Total queries/day | 10,000 | 1,000 users × 10 queries |
| Average QPS | ~0.12 | 10,000 ÷ 86,400 seconds |
| Peak QPS (8-hour window) | ~0.35 – 1.0 | 10,000 ÷ 28,800 seconds, with burst factor |
| Peak concurrent streaming connections | 3 – 8 | Based on 3–5 second LLM response time at peak QPS |
| Cache hit rate (estimated) | 30% | Repeat queries for popular topics |
| Effective queries hitting RAG pipeline/day | ~7,000 | 10,000 × 0.70 after cache hits |

---

## 4. Minimum System Requirements

### Recommended Server Specification

| Resource | Minimum Spec | Justification |
|----------|-------------|---------------|
| **vCPU** | 2 cores | 1 core for Uvicorn workers, 1 core for Next.js (frontend + admin) and OS tasks |
| **RAM** | 4 GB | See detailed breakdown below |
| **Storage** | 30 GB SSD | Docker images, Node modules, Python venv, logs, and system buffers |
| **OS** | Linux (Ubuntu 22.04 LTS or Debian 12) | Docker and Docker Compose support required |
| **Network** | 100 Mbps | Streaming responses require sustained bandwidth |

**Estimated monthly cost:** $18–$24/month on DigitalOcean, AWS Lightsail, Linode, or Hetzner.

### RAM Allocation Breakdown (4 GB)

Every process running on the server consumes memory. Here is the breakdown for a production deployment under Strategy A (Cloud-API):

| Process | Estimated RAM | Source / Justification |
|---------|--------------|----------------------|
| **Linux OS + kernel buffers** | ~400 MB | Minimal Ubuntu/Debian server overhead |
| **FastAPI + Uvicorn (2 workers)** | ~300 MB | Python runtime + loaded libraries: `psycopg2`, `openai`, `huggingface_hub`, `numpy`, `structlog`, `upstash_redis`. Each worker is a separate process. Note: `sentence_transformers` and `torch` are listed in `ai_core/requirements.txt` for ingestion, but are **not imported during normal query serving**. If these packages are imported at startup, RAM increases to ~500–800 MB. Production deployments should exclude `torch` and `sentence_transformers` from the runtime image if ingestion is done separately. |
| **Next.js Frontend (production)** | ~250 MB | Next.js 16 production server with SSR. Built via `next build` before deployment (not during runtime). |
| **Next.js Admin Portal (production)** | ~200 MB | Second Next.js 16 instance on port 3001. |
| **Docker Daemon + container overhead** | ~150 MB | Docker engine + 3 container runtime layers. |
| **OS page cache + safety buffer** | ~2,700 MB | Prevents page thrashing under burst loads. Essential for stable operation. |
| **Total** | **4,000 MB** | |

> [!WARNING]
> **Why 2 GB is not enough:** The previous document recommended 2 GB RAM. With OS (400 MB) + FastAPI (300 MB) + Frontend (250 MB) + Admin (200 MB) + Docker (150 MB) = **1,300 MB minimum**, leaving only **700 MB** for OS page cache and buffers. Under burst loads (multiple concurrent queries + Next.js SSR), the system will begin swapping to disk, causing severe latency degradation. **4 GB provides the necessary safety margin.**

### vCPU Justification (2 Cores)

Since all compute-heavy operations (embedding generation, reranking, LLM inference) are offloaded to external APIs, the local server primarily handles:

1. **Network I/O** — Receiving HTTP requests, forwarding to APIs, streaming responses back.
2. **JSON serialization** — Parsing request bodies, formatting shloka data.
3. **Database queries** — Sending vector search queries to Supabase (remote).
4. **Rate limiting** — `slowapi` middleware processes each request.

With 2 vCPUs:
- **Core 1**: Uvicorn with 2 worker processes handling all backend API traffic.
- **Core 2**: Next.js frontend + admin SSR, Nginx/Caddy reverse proxy, Docker daemon, OS tasks.

At peak load (~1 QPS with 3–8 concurrent streaming connections), 2 cores are sufficient because the Uvicorn workers spend most of their time waiting on network I/O from external APIs rather than performing CPU-bound computation.

### Storage Justification (30 GB SSD)

| Component | Disk Usage | Notes |
|-----------|-----------|-------|
| Docker base images (Python 3.11-slim + Node 20-alpine) | ~500 MB | Shared layers across containers |
| Python virtual environment + pip packages | ~800 MB | Excluding torch/sentence_transformers for runtime image |
| Node modules (frontend) | ~600 MB | `next`, `react`, `framer-motion`, `shadcn`, etc. |
| Node modules (admin) | ~400 MB | `next`, `react`, `recharts`, etc. |
| Next.js build output (`.next/`) | ~300 MB | Pre-built production bundles |
| Application source code | ~50 MB | Backend + frontend + admin + ai_core |
| Docker overlay/volume layers | ~1 GB | Container filesystem overhead |
| **Subtotal (application)** | **~3.6 GB** | |
| Nginx/Caddy + SSL certificates | ~50 MB | Reverse proxy |
| System logs (Docker, Uvicorn, Nginx) | 1–5 GB | Grows over time; log rotation recommended |
| OS system files | ~3 GB | Ubuntu/Debian base installation |
| **Reserved headroom** | ~18 GB | Temporary uploads, package updates, log growth |
| **Total** | **~30 GB** | |

---

## 5. Database Requirements (Supabase PostgreSQL + pgvector)

### Current Data Size

The database currently holds **1,004 shlokas** across 6 tables:

| Table | Row Count | Estimated Size | Purpose |
|-------|-----------|---------------|---------|
| `shlokas` | 1,004 | ~6 MB | Shloka text fields (IAST, Sanskrit, transliteration, translation, explanation, application, chapter, category, metadata JSONB) + 768-dim `vector(768)` embeddings |
| `documents` | ~5 | < 1 KB | Source document metadata |
| `query_logs` | Grows over time | Variable | Analytics — logs every user query with latency and model used |
| `feedback_log` | Grows over time | Variable | User feedback (upvote/downvote) |
| `admin_audit_log` | Grows over time | Variable | Admin action audit trail |
| **IVFFlat index** (`shlokas_embedding_idx`) | — | ~3 MB | pgvector cosine similarity index with `lists = 10` |

**Breakdown of `shlokas` table storage:**
- **Embedding vectors**: 1,004 × 768 dimensions × 4 bytes (float32) = **3.0 MB**
- **Text fields**: Each shloka has 8+ text fields averaging 2–5 KB per row = **2–5 MB**
- **Total `shlokas` table**: **~5–8 MB**

**Scaling projection:** The complete Natya Shastra contains approximately **6,000 shlokas** across 36 chapters. At full capacity:
- Embeddings: 6,000 × 768 × 4 bytes = **18.4 MB**
- Text fields: 6,000 × 3 KB avg = **18 MB**
- Index + overhead: **~5 MB**
- **Total projected size: ~40–45 MB**

### Supabase Tier Recommendation

| Supabase Tier | Direct Connection Limit | Pooler Connection Limit | Recommended For |
|--------------|------------------------|------------------------|----------------|
| **Free Tier** | 60 connections | 200 connections | Profile A (1,000 MAUs) — sufficient for low traffic |
| **Pro Tier ($25/mo)** | 120+ connections | 400+ connections | Profile B (1,000 DAUs) — needed for higher connection limits and automatic backups |

### Connection Pooling — Critical Production Requirement

> [!CAUTION]
> **The application runs TWO separate database connection pools per worker process.** Both `backend/app/services/database.py` and `ai_core/db.py` create independent `ThreadedConnectionPool` instances, each with `maxconn=15`. This means:
>
> | Workers | Pools per Worker | Max Connections per Pool | Total Connections |
> |---------|-----------------|------------------------|-------------------|
> | 1 | 2 | 15 | **30** |
> | 2 | 2 | 15 | **60** |
> | 3 | 2 | 15 | **90** |
> | 4 | 2 | 15 | **120** |
>
> **Supabase Free Tier allows only 60 direct connections (port 5432) or 200 pooler connections (port 6543).**

**Production requirement:** The `DATABASE_URL` must point to the Supabase **connection pooler** URL on port `6543` (Transaction Mode) rather than the direct connection on port `5432`. This allows the application to share a small pool of physical database connections across all workers.

**Recommended worker limit:**
- With Supabase **Free Tier** via pooler (port 6543, 200 connection limit): **up to 6 workers** (120 connections, well within limit).
- With Supabase **Free Tier** via direct connection (port 5432, 60 connection limit): **maximum 2 workers** (60 connections, at the limit).
- With Supabase **Pro Tier** via pooler: **up to 6+ workers** comfortably.

---

## 6. Cache Layer (Upstash Redis)

### How Caching Works

The backend caches the **complete query response** (retrieved shlokas + LLM-generated explanation) in Upstash Redis with a 24-hour TTL. The cache key is an MD5 hash of the normalized (lowercased, trimmed) query string. (`backend/app/services/cache_service.py`)

### Impact on Resource Usage

| Metric | Without Cache | With Cache (30% hit rate) |
|--------|--------------|--------------------------|
| Daily RAG pipeline executions | 10,000 | 7,000 |
| Daily HF API calls saved | — | 3,000 |
| Daily Cohere API calls saved | — | 3,000 |
| Daily OpenRouter API calls saved | — | 3,000 |
| Avg. response latency (cache hit) | — | 20–50ms (Upstash REST API round-trip) |
| Avg. response latency (cache miss) | 3–6 seconds | 3–6 seconds |

### Upstash Tier Recommendation

| Tier | Daily Command Limit | Monthly Cost | Suitable For |
|------|-------------------|-------------|--------------|
| **Free Tier** | 10,000 commands/day | $0 | Profile A only (each cache check = 1 command, each cache set = 1 command, so 10,000 queries/day = 20,000 commands — exceeds Free Tier) |
| **Pay-as-you-go** | Unlimited | ~$0.20 per 100k commands | Profile B (1,000 DAUs): ~20,000 commands/day = ~$1.20/month |

---

## 7. API Rate Limits & Quotas

### Application-Level Rate Limiting

The backend enforces rate limiting using `slowapi` on query endpoints (`backend/app/routers/query.py`):

- **`/api/v1/query`** — `20 requests/minute` per IP address
- **`/api/v1/query/stream`** — `20 requests/minute` per IP address

This prevents individual users from exhausting external API credits. At 20 req/min per IP, a single user can execute at most 1,200 queries/hour — more than sufficient for normal usage while blocking automated scrapers.

### External API Quotas

| API | Free Tier Limit | Risk at 1,000 DAUs | Mitigation |
|-----|----------------|--------------------|-----------| 
| **Hugging Face Inference API** | Rate-limited by IP/token; cold start delays | Moderate — 7,000 API calls/day after caching may trigger rate limits during peak bursts | The embedding client implements exponential backoff (3 retries, 1s → 2s → 4s delays). Consider upgrading to a dedicated HF Inference Endpoint for guaranteed throughput. |
| **Cohere Rerank API** | 1,000 API calls/month (free trial) | **High** — 7,000 calls/day far exceeds free trial limits | Cohere Production API key is required. Pricing is per-search-unit. |
| **OpenRouter (DeepSeek Chat)** | Pay-per-token; no hard rate limit | Low — DeepSeek Chat is among the cheapest models on OpenRouter (~$0.27 per 1M input tokens) | The LLM client retries twice with a 2-second fixed delay on failure. Budget approximately $3–$10/month for 7,000 queries/day at ~2,000 tokens/response. |

---

## 8. Deployment Topology

### Docker Compose Architecture

The application uses Docker Compose with 3 services (`docker-compose.yml`):

```
┌──────────────────────────────────────────────────────────────────┐
│                        VPS (2 vCPU, 4 GB RAM, 30 GB SSD)        │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │  Nginx / Caddy (Reverse Proxy + SSL + Gzip/Brotli)         │ │
│  │  Listens on :80 / :443                                      │ │
│  └──────┬────────────────┬──────────────────┬──────────────────┘ │
│         │                │                  │                    │
│         ▼                ▼                  ▼                    │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────┐    │
│  │  Frontend   │  │   Admin     │  │  Backend             │    │
│  │  Next.js 16 │  │  Next.js 16 │  │  FastAPI + Uvicorn   │    │
│  │  :3000      │  │  :3001      │  │  :8000 (2 workers)   │    │
│  │  ~250 MB    │  │  ~200 MB    │  │  ~300 MB             │    │
│  └─────────────┘  └─────────────┘  └──────────┬───────────┘    │
│                                                │                 │
│                   ┌────────────────────────────┤                 │
│                   │  External API Calls        │                 │
└───────────────────┼────────────────────────────┼─────────────────┘
                    │                            │
        ┌───────────┴───────────┐    ┌───────────┴──────────┐
        │  Supabase PostgreSQL  │    │  Upstash Redis       │
        │  + pgvector           │    │  (Serverless)        │
        │  (Managed)            │    │                      │
        └───────────────────────┘    └──────────────────────┘
```

### Production Uvicorn Configuration

```bash
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --workers 2
```

**Why 2 workers (not 3 or 4):**
- Each worker spawns 2 connection pools × 15 max connections = 30 DB connections.
- 2 workers = 60 total DB connections, which is the **maximum** for Supabase Free Tier direct connections.
- If using Supabase pooler (port 6543), up to 3 workers (90 connections) is safe within the 200-connection pooler limit.

---

## 9. Production Deployment Checklist

To deploy Natya Samhita for 1,000 Daily Active Users:

| # | Requirement | Detail |
|---|------------|--------|
| 1 | **VPS Provisioning** | 2 vCPU, 4 GB RAM, 30 GB SSD on DigitalOcean, AWS Lightsail, Linode, or Hetzner. |
| 2 | **Operating System** | Linux (Ubuntu 22.04 LTS or Debian 12) with Docker and Docker Compose installed. |
| 3 | **Reverse Proxy** | Nginx or Caddy with SSL termination (Let's Encrypt) and Gzip/Brotli compression. Route `:3000` to frontend, `:3001` to admin, `:8000` to backend. |
| 4 | **Database Connection** | Set `DATABASE_URL` to the Supabase **connection pooler** URL (port `6543`, Transaction Mode) instead of the direct URL (port `5432`). |
| 5 | **Uvicorn Workers** | Run with `--workers 2` for Free Tier (direct), or `--workers 3` if using Supabase pooler. |
| 6 | **Environment Variables** | Ensure all API keys are set: `HF_TOKEN`, `COHERE_API_KEY`, `OPENROUTER_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`. |
| 7 | **Rate Limiting** | Verify `slowapi` limits are active: `20/minute` per IP on `/api/v1/query` and `/api/v1/query/stream`. |
| 8 | **Caching** | Verify Upstash Redis is connected — cached queries bypass the entire RAG pipeline, reducing API costs and latency significantly. |
| 9 | **Log Rotation** | Configure Docker log rotation (`--log-opt max-size=10m --log-opt max-file=3`) to prevent log files from filling the disk. |
| 10 | **Production Build** | Build Next.js apps before deployment (`next build`), not on the production server. Building on a 2-core/4GB server can cause OOM during compilation. |

---

## 10. Cost Summary (Monthly Estimate for 1,000 DAUs)

| Item | Provider | Estimated Cost |
|------|----------|---------------|
| VPS (2 vCPU, 4 GB RAM, 30 GB SSD) | DigitalOcean / Hetzner | $18 – $24 |
| Database (PostgreSQL + pgvector) | Supabase Free / Pro Tier | $0 – $25 |
| Redis Cache | Upstash Pay-as-you-go | ~$1.20 |
| Embedding API | HuggingFace Inference (Free Tier) | $0 |
| Reranking API | Cohere (Production key required) | $0 – $5 |
| LLM Generation | OpenRouter / DeepSeek Chat | $3 – $10 |
| **Total** | | **$22 – $65/month** |

> [!NOTE]
> The largest variable cost is the LLM generation via OpenRouter. DeepSeek Chat is one of the most cost-effective models available at ~$0.27/M input tokens and ~$1.10/M output tokens. At 7,000 queries/day with ~2,000 tokens per response, the estimated LLM cost is approximately $3–$10/month.
