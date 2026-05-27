# Natya Samhita

An AI-powered knowledge platform dedicated to exploring the wisdom of the **Natya Shastra** using a modern, production-grade RAG (Retrieval-Augmented Generation) pipeline.

## 📖 Comprehensive Documentation

For a detailed technical breakdown of the entire platform—from vector retrieval sequence flows and detailed database schemas to API routes, custom frontend/admin design tokens, and local Docker deployments—please refer to the main guide:

👉 **[Natya Samhita Comprehensive Project Guide (docs/PROJECT_GUIDE.md)](file:///run/media/bitla-umesh-kumar/Umesh/Projects/NatyaSamhita/docs/PROJECT_GUIDE.md)**

---

## Project Structure

This repository is split into four primary modules:

1. **`ai_core/`**: The standalone LLM and AI brain. Contains the RAG orchestration, vector embeddings, document chunker, and OpenRouter integration.
2. **`backend/`**: A FastAPI server that handles API routes, pgvector database queries, Upstash Redis caching, feedback logging, and admin controls.
3. **`frontend/`**: A Next.js 16/React 19 application providing the user interface for shloka search, script toggling, and PDF export.
4. **`admin/`**: An administration portal styled in a "Sacred Charcoal and Antique Brass" theme for system telemetry, content auditing, cache management, and re-embedding.

## Modern Tech Stack

| Component / Layer | Technology |
|---|---|
| **Programming Languages** | Python 3.11 (backend, RAG), TypeScript (frontend, admin) |
| **Web Frameworks** | FastAPI + Uvicorn (backend), Next.js 16 / React 19 (frontend & admin) |
| **Database & Vector Store** | Supabase PostgreSQL + `pgvector` index |
| **Embedding Engine** | Hugging Face Inference API (`Alibaba-NLP/gte-Qwen2-1.5B-instruct` - 768d) |
| **Reranking Engine** | Cohere Rerank API (`rerank-english-v3.0` / `rerank-multilingual-v3.0`) |
| **Linguistic Gen-AI LLM** | OpenRouter (DeepSeek V3.1) |
| **Caching & Rate Limiting** | Upstash Redis (TTL query cache) |
| **State Management** | Zustand (with browser hydration protection) |
| **UI Aesthetics** | shadcn/ui, Tailwind CSS, custom Gold double-border layouts |
| **Testing Suite** | Pytest (backend & RAG), Vitest (Next.js interfaces) |

---

## Getting Started (Local Development)

### 1. Database & AI Backend Setup

First, set up your Python environment and configuration for the backend services:

```bash
# Navigate to the backend
cd backend

# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install all dependencies (backend + ai_core)
pip install -r requirements.txt
pip install -r ../ai_core/requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env with your actual Supabase credentials, Upstash Redis, and API keys!
```

To run the backend server (starts on `http://localhost:8000`):
```bash
# From the project ROOT directory (important so ai_core is importable)
source backend/venv/bin/activate
PYTHONPATH=.:backend uvicorn backend.app.main:app --reload --port 8000
```

### 2. Frontend Setup

In a new terminal window, set up the Next.js frontend:

```bash
# Navigate to the frontend
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```

The frontend will run on [http://localhost:3000](http://localhost:3000).

### 3. Admin Portal Setup

In another terminal window, set up the Next.js admin portal:

```bash
# Navigate to the admin portal
cd admin

# Install dependencies
npm install

# Start the development server
npm run dev
```

The admin portal will run on [http://localhost:3001](http://localhost:3001).

---

## Data (OCR PDFs)

The OCR-processed PDFs of the Natya Shastra chapters are stored in `data/ocr-project/`. These are required if you want to run the ingestion pipeline (`ai_core/ingest.py`) to repopulate your vector database. For detailed information on data schemas and how text is chunked at the shloka level, consult the [Project Guide](file:///run/media/bitla-umesh-kumar/Umesh/Projects/NatyaSamhita/docs/PROJECT_GUIDE.md).

