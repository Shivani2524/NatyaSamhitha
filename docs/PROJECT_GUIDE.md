# Natya Samhita — Comprehensive Project Documentation & Technical Guide

Welcome to the comprehensive technical documentation for **Natya Samhita**, a state-of-the-art Sanskrit translation, search, and Retrieval-Augmented Generation (RAG) platform dedicated to the *Natya Shastra* and classical Indian dramatic treatises.

This document serves as the single source of truth for the system's architecture, database schema, data ingestion, pipeline workflows, backend APIs, design tokens, frontend features, and deployment configurations.

---

## 1. System Architecture Overview

Natya Samhita is designed as a decoupled, multi-tier system with modern cloud architectures, utilizing AI services for retrieval, vector search, and linguistic explanation.

### High-Level Architecture Block Diagram

```mermaid
graph TD
    subgraph Client Tier
        FE[User Search App: Next.js 16 / React 19]
        AP[Admin Portal UI: Next.js 16 / React 19]
    end

    subgraph Service Tier
        BE[API Backend: FastAPI / Python 3.11]
        REDIS[Cache & Rate Limiting: Upstash Redis]
    end

    subgraph Storage Tier
        DB[(Vector Store: Supabase PostgreSQL + pgvector)]
    end

    subgraph AI Foundation Tier
        HF[Embedding Engine: Hugging Face Inference API]
        CH[Reranker: Cohere Rerank API]
        OR[Linguistic Generative LLM: OpenRouter DeepSeek V3.1]
    end

    FE -->|JSON Requests / SSE| BE
    AP -->|Admin REST API| BE
    BE -->|Query Caching & TTL| REDIS
    BE -->|Vector Similarity & Metadata CRUD| DB
    BE -->|gte-Qwen2-1.5B-instruct| HF
    BE -->|rerank-english-v3.0| CH
    BE -->|DeepSeek V3.1 Prompting| OR
```

### Component Roles & Responsibilities

1. **`frontend` (Next.js 16 / React 19)**:
   - Client-facing application tailored for search queries, transliteration toggles (Devanagari $\leftrightarrow$ IAST), voice commands, and PDF report downloads.
   - Utilizes custom glassmorphic styling, smooth micro-interactions, and local state management via Zustand.
2. **`admin` (Next.js 16 / React 19)**:
   - Internal administration dashboard utilizing the premium "Sacred Charcoal and Antique Brass" theme.
   - Handles user access controls, shloka content updates, AI quality scanning, system cache management, and re-embedding triggers.
3. **`backend` (FastAPI / Python 3.11)**:
   - Asynchronous Python web framework handling query routers, caching abstractions, document processing pipelines, rate limiting, and administrative utilities.
4. **`ai_core` (Core Python Modules)**:
   - Encapsulates the RAG pipeline logic, embedding clients, vector retrieval queries, reranker APIs, fallback logic, and generative prompt formatting templates.

---

## 2. Retrieval-Augmented Generation (RAG) Pipeline

The RAG pipeline is the core intelligence of Natya Samhita. It is designed to ingest Sanskrit treatises, store them as high-dimensional vectors, retrieve relevant context, re-rank results, and generate linguistically accurate translations and explanations.

### Sequence Flow of RAG Querying

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant BE as FastAPI Backend
    participant Cache as Upstash Redis
    participant HF as Hugging Face (Embed)
    participant DB as PostgreSQL (pgvector)
    participant Cohere as Cohere API (Rerank)
    participant OR as OpenRouter (DeepSeek V3.1)

    User->>BE: POST /api/v1/query {query: "abhinaya"}
    BE->>Cache: Check cached response for "abhinaya"
    alt Cache Hit
        Cache-->>BE: Return cached JSON
        BE-->>User: Return response (Latency ~15ms)
    else Cache Miss
        BE->>HF: Generate 768d Embedding (gte-Qwen2-1.5B-instruct)
        HF-->>BE: Return vector array [768]
        BE->>DB: Perform Vector Search (Cosine distance <=>)
        DB-->>BE: Return top 15 Shlokas + metadata
        BE->>Cohere: Send query + 15 Shloka texts
        Note over BE,Cohere: Falling back to urllib post if cohere client fails
        Cohere-->>BE: Return re-ranked list (scores)
        Note over BE: Select top 5 Shlokas matching context threshold
        BE->>OR: Send engineered prompt + top 5 Shlokas
        OR-->>BE: Return markdown structured response
        BE->>Cache: Save response in cache (TTL 24h)
        BE-->>User: Return generated response + sources
    end
```

### Key RAG Phases

#### A. Chunking & Ingestion
- Document ingestion (`ai_core/ingest.py`) parses Sanskrit text files.
- It performs semantic boundary detection using regex patterns to split files at shloka breaks (`॥` or `\n\n`).
- Each chunk preserves metadata such as `document_id`, `chapter`, `verse_number`, and both Sanskrit Devanagari and English transliterated blocks.

#### B. Embedding Generation (`ai_core/embeddings.py`)
- Employs the `Alibaba-NLP/gte-Qwen2-1.5B-instruct` model via the Hugging Face Inference API.
- Generates `768-dimensional` embeddings.
- Incorporates robust HTTP request headers and an exponential backoff decorator (`tenacity`) to mitigate Hugging Face rate limits or transient downtime.

#### C. Vector Retrieval (`ai_core/retrieval.py`)
- Employs pgvector's cosine distance operator (`<=>`) to fetch candidate vectors.
- Filters matches using a similarity threshold (minimum 0.6) and limits initial recall to the top 15 items to balance precision and API payload size.

#### D. Neural Reranking (`ai_core/retrieval.py`)
- Standardizes the retrieved results using a second-stage reranker (`rerank-english-v3.0` or `rerank-multilingual-v3.0` via the Cohere Rerank API).
- Features a zero-dependency `urllib`-based HTTP fallback handler. If the official SDK is missing or encounters issues, it manually constructs the JSON POST request to `https://api.cohere.com/v1/rerank`.
- Selects the top 5 reranked chunks to inject into the LLM system context.

#### E. Generative Prompt Engineering (`ai_core/prompts.py`)
- Constructs structured prompts for OpenRouter targeting **DeepSeek V3.1**.
- Instructs the model to generate responses strictly bound to the supplied shlokas, avoiding hallucinated commentary.
- Enforces a rigorous parser output structure requiring Sanskrit/English terms to be marked as follows:
  - Sanskrit Terms: `[S|sanskrit_word|transliteration|meaning]`
  - English Translation / Difficult Phrases: `[E|phrase|explanation]`
- Enforces strict layout tagging:
  - `**SHLOKA REFERENCE**`
  - `**OVERVIEW**`
  - `**KEY POINTS**`
  - `**PRACTICAL APPLICATION**`
  - `**RELATED CONCEPTS**`
  - `**ADDITIONAL NOTES**`
  - `---RELATED---` (followed by three relevant follow-up questions).

---

## 3. Database Schema & Vector Store

Natya Samhita utilizes a Postgres instance hosted on Supabase. Vector operations are enabled via the `pgvector` extension.

### Database Tables and DDL

#### Table: `documents`
Stores details of the ingested dramatic treatises.
```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255),
    total_shlokas INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', -- draft, published, archived
    file_path VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

#### Table: `shlokas`
Stores individual verse chunks, translations, and their vector embeddings.
```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE shlokas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    chapter VARCHAR(100) NOT NULL,
    verse_number VARCHAR(50) NOT NULL,
    text_sanskrit TEXT NOT NULL,
    text_english TEXT,
    translation TEXT,
    explanation TEXT,
    embedding vector(768), -- Alibaba-NLP/gte-Qwen2-1.5B-instruct 768d vector
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indexing for optimized vector retrieval
CREATE INDEX shlokas_embedding_cosine_idx ON shlokas USING hnsw (embedding vector_cosine_ops);
```

#### Table: `query_logs`
Logs user interactions, metrics, and tokens to build system telemetry dashboards.
```sql
CREATE TABLE query_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id VARCHAR(100),
    query_text TEXT NOT NULL,
    response_text TEXT,
    latency_ms INTEGER, 
    tokens_used INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

#### Table: `feedback_log`
Tracks upvotes, downvotes, and written commentary on generated explanations.
```sql
CREATE TABLE feedback_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_log_id UUID REFERENCES query_logs(id) ON DELETE CASCADE,
    feedback_type VARCHAR(20) CHECK (feedback_type IN ('upvote', 'downvote')),
    comments TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

#### Table: `admin_audit_log`
Ensures traceability of administrative interventions.
```sql
CREATE TABLE admin_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_email VARCHAR(255) NOT NULL,
    action_type VARCHAR(100) NOT NULL, -- cache_clear, user_ban, shloka_update, re_embed
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

### Connection Management
- FastAPI connects to Supabase using SQLModel and asyncpg.
- Transaction pooling is recommended for API routers (running on port `6543`), while migrations and heavy scripts utilize the direct connection (port `5432`).

---

## 4. API Route Reference

The backend is built with FastAPI and organized into routers located in the `backend/routers` directory.

### Query Routers

#### POST `/api/v1/query`
- **Description**: Standard synchronous query execution.
- **Request Body**:
  ```json
  {
    "query": "What are the four types of abhinaya?",
    "session_id": "optional-uuid"
  }
  ```
- **Response**:
  ```json
  {
    "query_id": "uuid-here",
    "answer": "Generated markdown explanation...",
    "shlokas": [
      {
        "chapter": "8",
        "verse_number": "12",
        "text_sanskrit": "आङ्गिको वाचिकश्चैव...",
        "text_english": "Āṅgiko vācikaścaiva..."
      }
    ]
  }
  ```

#### POST `/api/v1/query/stream`
- **Description**: Streams the generative answer token-by-token using Server-Sent Events (SSE). Useful for low perceived latency in user interfaces.

### Shlokas & Feedback Routers

#### GET `/api/v1/shlokas`
- **Description**: Paginated lookup of all available verses.

#### POST `/api/v1/feedback`
- **Description**: Logs user reviews of retrieval quality.
- **Request Body**:
  ```json
  {
    "query_log_id": "uuid",
    "feedback_type": "upvote",
    "comments": "Very detailed explanation of Angika Abhinaya."
  }
  ```

### Admin Routers

#### GET `/api/v1/admin/stats`
- Retrieves dashboard telemetry (Total Users, System Latency, Cache Hit Ratio, Token Consumption, Total Shlokas Ingested).

#### GET `/api/v1/admin/queries`
- Returns queries flagged as slow (latency > 3s) or popular to help refine prompt contexts.

#### POST `/api/v1/admin/cache/clear`
- Clears Upstash Redis caching namespaces.

#### POST `/api/v1/admin/re-embed`
- Triggers a background Celery/asynchronous task to reconstruct embeddings for shloka entries.

#### GET `/api/v1/admin/quality-scan`
- Inspects shlokas with missing values, empty embeddings, or outdated vector lengths.

---

## 5. Frontend & Admin Design Systems

### Frontend Visual System (Palm-Leaf & Warm Slate)
- **Base Concept**: Evokes classical Indian manuscripts written on palm leaves (Tala-patra).
- **Core CSS Colorway**:
  - Background: Warm Paper `#fbf9f4`
  - Text Color: Sacred Ash Charcoal `#1c1917`
  - Accent Color: Terracotta Copper `#b45309`
- **Script Toggle**: Dynamic Zustand state that toggles between Devanagari Sanskrit rendering and standard IAST (International Alphabet of Sanskrit Transliteration) reading patterns.
- **Offline Indicator**: A lightweight React hook monitoring client network status and showing warning banners using Lucide icons.
- **Zustand Caching**: Implements local session history hydration with window guards to avoid SSR (Server-Side Rendering) compilation mismatches.

### Admin Portal UI (Sacred Charcoal & Antique Brass)
Designed for internal administrators, using a striking, dark-mode-first aesthetic.

- **Theme Palette**:
  - Background (Charcoal): Primary `#121212`, Accent Surface `#1E1E1E`
  - Foregrounds / Accents (Antique Brass): Primary `#D4AF37`, Hover State `#C5A028`
  - Borders: Gold borders (`border-[#D4AF37]/30`) combined with double-border layouts for a premium manuscript effect.
- **Custom Components**:
  - **Brass Cards**: Built with `backdrop-filter: blur(8px)` and subtle gold corners.
  - **Decorative Corners**: Absolute-positioned SVG brackets on card nodes referencing classical motifs.
  - **Mandala Telemetry**: A custom spinning mandala SVG on the dashboard, performance-tuned via CSS translation transforms to avoid CPU spikes.
  - **Sanskrit Path Alignment**: Uses SVG `<textPath>` components corrected for conjunct glyphems, preventing rendering distortions in Chromium-based browsers.

---

## 6. Deployment, Operations, & Caching

### Docker Configuration
The application is preconfigured with a multi-container `docker-compose.yml` defining four main nodes:
- `backend`: Runs FastAPI on port 8000.
- `frontend`: Exposes the search application on port 3000.
- `admin`: Exposes the administrative panel on port 3001.
- `postgres`: Spins up a local database with `pgvector` pre-installed for local development or CI pipelines.

### Upstash Redis Cache Architecture
- Utilizes Upstash Redis to cache full RAG query responses.
- Caching logic hashes the query string and user settings (e.g., transliteration scripts) into a key `query_cache:<hash>`.
- Cache items have a default TTL of **24 hours**. This reduces overall API consumption cost (DeepSeek tokens + Cohere reranks) and speeds up retrieval from seconds to milliseconds.

### API Quotas and Mitigations
- Ingestion pipelines run in batches of 50 chunks to prevent rate limits on the Hugging Face Inference API.
- All HTTP requests to external endpoints (OpenRouter, Cohere, Hugging Face) have custom timeout limits (10s) and retry thresholds to maintain service availability if third-party providers face high traffic.

---

## 7. Testing & Quality Assurance

### Backend Tests (pytest)
- Tests are located in `backend/tests/` and `ai_core/tests/`.
- Heavy integration calls are bypassed using pytest decorators and `unittest.mock` configurations to intercept Cohere and OpenRouter responses.

### Frontend & Admin Tests (Vitest)
- Automated frontend tests run mock API routers using Mock Service Worker (MSW) or direct Jest/Vitest spy mock triggers to validate form submissions, transliteration toggles, and PDF builds.

---
*Natya Samhita Technical Guide — Last Updated: May 2026.*
