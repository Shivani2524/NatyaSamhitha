# Natya Samhita — Complete Test Suite Rebuild

> **Goal**: Replace all 17 legacy test stubs with a production-grade, 3-tier testing architecture covering every component with worst-case edge scenarios.

## User Review Required

> [!IMPORTANT]
> This plan deletes all existing test files and creates ~20 new test files across 3 tiers. Please confirm before execution.

> [!WARNING]
> Backend/AI tests require mock fixtures for DB, Redis, Supabase Auth, and OpenRouter. No real API calls will be made during testing.

---

## Architecture Overview

```
tests/
├── ai_core/                    # Tier 1: Unit Tests (pytest)
│   ├── conftest.py
│   ├── test_embeddings.py
│   ├── test_retrieval.py
│   ├── test_llm.py
│   ├── test_prompts.py
│   ├── test_rag_pipeline.py
│   └── test_utils.py
├── backend/                    # Tier 2: Integration Tests (pytest + httpx)
│   ├── conftest.py
│   ├── test_query_router.py
│   ├── test_feedback_router.py
│   ├── test_shlokas_router.py
│   ├── test_community_router.py
│   ├── test_admin_router.py
│   ├── test_cache_service.py
│   ├── test_database_service.py
│   ├── test_auth.py
│   └── test_security.py
├── e2e/                        # Tier 3: E2E Tests (Playwright)
│   ├── auth.spec.ts
│   ├── search-rag.spec.ts
│   ├── community.spec.ts
│   ├── settings-profile.spec.ts
│   └── keyboard-shortcuts.spec.ts
├── playwright.config.ts
└── pytest.ini
```

---

## Tier 1: AI Core Unit Tests (pytest)

### [NEW] `tests/ai_core/conftest.py`
Shared fixtures: mock DB connection, mock OpenRouter client, mock HF client, sample shloka data, sample embeddings (768-dim zero vector).

---

### [NEW] `tests/ai_core/test_embeddings.py`
Tests for `ai_core/embeddings.py` — `get_query_embedding()` and `_get_api_embedding_helper()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Local mode returns 768-dim list | Happy path |
| 2 | API mode returns 768-dim list | Happy path |
| 3 | Local mode falls back to API on ImportError | Missing sentence-transformers |
| 4 | API mode falls back to local on network error | HF API down |
| 5 | Both modes fail → RuntimeError raised | Total failure |
| 6 | Empty query string handled | Boundary |
| 7 | Unicode/Devanagari query embedding works | i18n |
| 8 | API retry with exponential backoff (3 attempts) | Transient failure |
| 9 | HF token missing → ValueError | Config error |
| 10 | Extremely long query (>10K chars) truncated gracefully | Overflow |

---

### [NEW] `tests/ai_core/test_retrieval.py`
Tests for `ai_core/retrieval.py` — `search_shlokas()` and `cohere_rerank()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Returns top_k results from pgvector search | Happy path |
| 2 | Empty DB returns empty list | No data |
| 3 | Deduplication removes identical shloka_iast | Duplicate rows |
| 4 | Cohere rerank reorders results by relevance | Reranking |
| 5 | Cohere API failure falls back to vector-only | API down |
| 6 | Cohere timeout respects COHERE_REQUEST_TIMEOUT | Slow API |
| 7 | No COHERE_API_KEY → pure vector fallback | Config missing |
| 8 | Local reranker disabled returns vector results | Reranker off |
| 9 | SQL injection in query_str sanitized by parameterization | Security |
| 10 | Zero-vector embedding returns results (no crash) | Degenerate input |
| 11 | top_k=0 returns empty list | Boundary |
| 12 | Malformed embedding (wrong dimension) raises error | Bad input |

---

### [NEW] `tests/ai_core/test_llm.py`
Tests for `ai_core/llm.py` — `generate_rag_response()`, `stream_explanation()`, `generate_local_fallback_response()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Non-streaming: returns LLM response string | Happy path |
| 2 | Non-streaming: primary model timeout → falls back to Gemini Flash | Fallback chain |
| 3 | Non-streaming: all models fail → local fallback response | Total API failure |
| 4 | Non-streaming: FORCE_OFFLINE_FALLBACK=True → immediate local response | Offline mode |
| 5 | Streaming: yields token chunks | Happy path |
| 6 | Streaming: mid-stream error appends error message | Connection drop |
| 7 | Streaming: all models fail → streams local fallback in 40-char chunks | Total failure |
| 8 | Streaming: FORCE_OFFLINE_FALLBACK → streams local | Offline mode |
| 9 | Local fallback with no shlokas → apologetic message | Empty context |
| 10 | Local fallback with shlokas → formatted markdown | Non-empty context |
| 11 | Retry logic: 2 attempts per model before moving to next | Retry behavior |
| 12 | GENERATION_LATENCY_DELAY simulated correctly | Latency sim |

---

### [NEW] `tests/ai_core/test_prompts.py`
Tests for `ai_core/prompts.py` — `build_context_string()`, `build_messages()`, `is_meta_query_simple()`, `get_search_query()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | build_context_string with full shloka data | Happy path |
| 2 | build_context_string with missing fields (no sanskrit, no chapter) | Partial data |
| 3 | build_context_string with empty list → empty string | No data |
| 4 | is_meta_query_simple: "give it in brief" → True | Meta query |
| 5 | is_meta_query_simple: "What is Abhinaya?" → False | Topic query |
| 6 | get_search_query: meta query + history → returns last topic | History rewrite |
| 7 | get_search_query: no history → returns original query | No context |
| 8 | build_messages: detail keyword → adds detail instruction | Conditional prompt |
| 9 | build_messages: "brief" → adds short format instruction | Short format |
| 10 | build_messages: "compare X vs Y" → adds table instruction | Comparison |
| 11 | build_messages: empty context → expert knowledge fallback text | No retrieval |
| 12 | build_messages: history included in message chain | Multi-turn |

---

### [NEW] `tests/ai_core/test_rag_pipeline.py`
Tests for `ai_core/rag_pipeline.py` — `process_query()` and `process_query_for_stream()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Full pipeline returns query_id, shlokas, explanation | Happy path |
| 2 | Pipeline with history passes to get_search_query | Multi-turn |
| 3 | Embedding failure propagates as error | Embedding crash |
| 4 | Retrieval returns empty → LLM still called | No matches |
| 5 | process_query_for_stream returns raw shloka dicts | Stream prep |
| 6 | RETRIEVAL_LATENCY_DELAY applied correctly | Latency sim |
| 7 | query_id is valid UUID format | Format check |

---

### [NEW] `tests/ai_core/test_utils.py`
Tests for `ai_core/utils.py` — `normalize_iast()` and `format_shloka()`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | normalize_iast preserves diacritics (ā, ś, ṭ) | i18n |
| 2 | format_shloka maps all fields correctly | Happy path |
| 3 | format_shloka with missing fields → None values | Partial data |
| 4 | format_shloka converts UUID id to string | Type safety |

---

## Tier 2: Backend Integration Tests (pytest + httpx TestClient)

### [NEW] `tests/backend/conftest.py`
Shared fixtures: FastAPI TestClient, mocked `execute_query`, mocked `cache_service`, mocked `get_current_user` (returns configurable user dict with roles), mocked Supabase admin API.

---

### [NEW] `tests/backend/test_query_router.py`
Tests for `/api/v1/query` — POST `/`, POST `/stream`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | POST / returns QueryResponse with shlokas + explanation | Happy path |
| 2 | POST / with cache hit returns cached response | Cache hit |
| 3 | POST / sanitizes control characters from query | Input sanitization |
| 4 | POST / truncates query at 2000 chars | Length limit |
| 5 | POST / logs suspicious prompt injection patterns | Security |
| 6 | POST / with empty query → 422 validation error | Empty input |
| 7 | POST / rate limit exceeded → 429 | Rate limiting |
| 8 | POST / logs to query_logs table on success | Audit trail |
| 9 | POST / query_log insert failure doesn't crash request | Graceful degradation |
| 10 | POST /stream returns streaming text/plain response | Happy path |
| 11 | POST /stream with cache hit streams cached explanation | Cache hit |
| 12 | POST /stream saves to cache after completion | Cache write |
| 13 | Prompt injection: "ignore all previous instructions" logged but processed | Security |
| 14 | Prompt injection: `<script>` tag in query sanitized | XSS prevention |
| 15 | POST / with history array passed to pipeline | Multi-turn |

---

### [NEW] `tests/backend/test_feedback_router.py`
Tests for `/api/v1/feedback` — POST `/`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Submit feedback=1 (thumbs up) → success | Happy path |
| 2 | Submit feedback=-1 (thumbs down) → success | Happy path |
| 3 | Invalid feedback value (0, 2, "yes") → 422 | Validation |
| 4 | Missing query_id → 422 | Missing field |
| 5 | DB insert failure → 500 with "Failed to log feedback" | DB error |
| 6 | Updates query_logs.feedback column in sync | Cross-table sync |
| 7 | query_logs update failure doesn't crash main insert | Graceful degradation |
| 8 | Rate limit: 10/minute exceeded → 429 | Rate limiting |

---

### [NEW] `tests/backend/test_shlokas_router.py`
Tests for `/api/v1/shlokas/{id}` — GET.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Valid UUID returns ShlokaResponse | Happy path |
| 2 | Non-existent UUID → 404 | Not found |
| 3 | Invalid UUID format → 404 or 500 | Bad input |
| 4 | PDF source_type shlokas excluded from results | Filter logic |
| 5 | Response has all optional fields (can be null) | Partial data |
| 6 | Rate limit: 60/minute exceeded → 429 | Rate limiting |
| 7 | SQL injection in id parameter → safe (parameterized) | Security |

---

### [NEW] `tests/backend/test_community_router.py`
Tests for `/api/v1/community/*` — the largest router (948 lines, 8 modules).

**Channels**
| # | Test |
|---|------|
| 1 | GET /channels returns list of channels |
| 2 | GET /channels with empty DB → empty list |

**Profile**
| # | Test | Edge Case |
|---|------|-----------|
| 3 | GET /profile/sync creates profile if missing | Auto-create |
| 4 | GET /profile/sync returns existing profile | Existing user |
| 5 | PUT /profile/update changes username | Happy path |
| 6 | PUT /profile/update duplicate username → 400 | Uniqueness |
| 7 | PUT /profile/update with no changes → success | No-op |
| 8 | GET /username/check available → true | Available |
| 9 | GET /username/check taken → false | Taken |
| 10 | Profile auto-creates with sanitized username (special chars removed) | Sanitization |
| 11 | Username deduplication appends UUID suffix | Collision |

**Posts CRUD**
| # | Test | Edge Case |
|---|------|-----------|
| 12 | POST /posts creates post with valid data | Happy path |
| 13 | POST /posts with custom channel creates new channel | Dynamic channel |
| 14 | POST /posts with invalid channel → 404 | Bad channel |
| 15 | POST /posts title too short (<3 chars) → 422 | Validation |
| 16 | POST /posts content too short (<10 chars) → 422 | Validation |
| 17 | GET /posts returns posts with star state | Happy path |
| 18 | GET /posts filter=trending sorts by weighted score | Sorting |
| 19 | GET /posts filter=saved without auth → 401 | Auth required |
| 20 | GET /posts search by title/content/hashtag | Search |
| 21 | GET /posts/{id} returns threaded replies | Detail view |
| 22 | GET /posts/{id} non-existent → 404 | Not found |
| 23 | PUT /posts/{id} by non-owner → 403 | Authorization |
| 24 | DELETE /posts/{id} by owner → success | Happy path |
| 25 | DELETE /posts/{id} by admin → success | Admin override |
| 26 | DELETE /posts/{id} by non-owner non-admin → 403 | Authorization |

**Replies**
| # | Test | Edge Case |
|---|------|-----------|
| 27 | POST /posts/{id}/replies creates reply | Happy path |
| 28 | Nested reply with valid parent_reply_id | Threading |
| 29 | Nested reply with invalid parent → 404 | Bad parent |
| 30 | Reply on non-existent post → 404 | Bad post |
| 31 | Reply triggers notification to post owner | Notification |
| 32 | Self-reply does NOT trigger notification | No self-notify |
| 33 | PUT /replies/{id} by non-owner → 403 | Authorization |
| 34 | DELETE /replies/{id} decrements replies_count | Counter sync |

**Stars**
| # | Test | Edge Case |
|---|------|-----------|
| 35 | POST /posts/{id}/star toggles star on | Star |
| 36 | POST /posts/{id}/star toggles star off | Unstar |
| 37 | Star non-existent post → 404 | Bad post |
| 38 | Reply star toggle works | Reply star |

**Best Answer**
| # | Test | Edge Case |
|---|------|-----------|
| 39 | Mark best answer by post owner → success | Happy path |
| 40 | Mark best answer by non-owner → 403 | Authorization |
| 41 | Mark best answer resets previous best | Single best |

**Chat & Notifications**
| # | Test | Edge Case |
|---|------|-----------|
| 42 | GET /chat/{room_id} returns messages | Happy path |
| 43 | POST /chat/{room_id} posts message | Happy path |
| 44 | GET /notifications returns user's notifications | Happy path |
| 45 | POST /notifications/{id}/read marks as read | Happy path |
| 46 | Mark notification owned by other user → 404 | Authorization |

---

### [NEW] `tests/backend/test_admin_router.py`
Tests for `/api/v1/admin/*` — role-protected endpoints.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | GET /dashboard returns stats object (any_admin) | Happy path |
| 2 | GET /dashboard without auth → 401 | No token |
| 3 | GET /dashboard as regular user → 403 | Wrong role |
| 4 | GET /users returns paginated user list | Happy path |
| 5 | GET /users with search filter | Search |
| 6 | POST /users/{id}/role as super_admin → success | Role change |
| 7 | POST /users/{id}/role as admin → 403 | Insufficient role |
| 8 | POST /users/{id}/role invalid role → 400 | Bad input |
| 9 | POST /users/{id}/ban as super_admin → success | Ban |
| 10 | DELETE /users/{id} as super_admin → success | Delete |
| 11 | GET /shlokas paginated with search/filter | Content mgmt |
| 12 | PUT /shlokas/{id} updates allowed fields only | Field whitelist |
| 13 | PUT /shlokas/{id} with no valid fields → 400 | Empty update |
| 14 | GET /queries with filter_type=slow | Query monitoring |
| 15 | GET /feedback/summary returns aggregates | Analytics |
| 16 | POST /cache/clear clears L1+L2 cache | System ops |
| 17 | POST /export/shlokas returns CSV stream | Export |
| 18 | GET /audit-log as super_admin → success | Audit |
| 19 | GET /audit-log as admin → 403 | Role gate |
| 20 | POST /shlokas/{id}/embed regenerates embedding | Re-embed |
| 21 | POST /quality/scan returns rule-based scores | Quality |
| 22 | All admin actions create audit log entries | Audit trail |

---

### [NEW] `tests/backend/test_cache_service.py`
Tests for `backend/app/services/cache_service.py`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | L1 cache hit returns data (sub-ms) | Memory cache |
| 2 | L1 cache expired → evicted, falls to L2 | TTL expiry |
| 3 | L2 Redis hit hydrates L1 cache | Cache promotion |
| 4 | Cache miss returns None | Miss |
| 5 | set_cached_query stores in both L1 and L2 | Write-through |
| 6 | clear_all empties L1 dict and flushes Redis | Flush |
| 7 | Redis disabled → L1-only mode works | No Redis |
| 8 | Redis connection error → graceful None return | Redis down |
| 9 | Key generation is deterministic (case-insensitive, trimmed) | Normalization |
| 10 | L1 cache returns deep copy (mutation safety) | Immutability |

---

### [NEW] `tests/backend/test_auth.py`
Tests for `backend/app/core/auth.py`.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | Valid Bearer token → returns user dict | Happy path |
| 2 | Missing Authorization header → 401 | No auth |
| 3 | Malformed token (no "Bearer " prefix) → 401 | Bad format |
| 4 | Expired/invalid token → 401 (Supabase rejects) | Token expiry |
| 5 | require_role allows matching role | RBAC pass |
| 6 | require_role rejects insufficient role → 403 | RBAC fail |
| 7 | has_permission respects role hierarchy | Hierarchy |
| 8 | Role hierarchy: super_admin > admin > moderator > user | Ordering |

---

### [NEW] `tests/backend/test_security.py`
Cross-cutting security tests.

| # | Test | Edge Case |
|---|------|-----------|
| 1 | SecurityHeadersMiddleware adds X-Content-Type-Options | Headers |
| 2 | SecurityHeadersMiddleware adds X-Frame-Options: DENY | Clickjacking |
| 3 | SecurityHeadersMiddleware removes "server" header | Info leak |
| 4 | CORS allows localhost:3000 | Allowed origin |
| 5 | CORS blocks random external origin | Blocked origin |
| 6 | Global exception handler returns 500 without stack trace | Error masking |
| 7 | /health endpoint returns {"status": "healthy"} | Health check |
| 8 | SQL injection via path params is parameterized | SQL injection |

---

## Tier 3: Frontend E2E Tests (Playwright)

### [NEW] `tests/playwright.config.ts`
- Base URL: `http://localhost:3000`
- Browsers: Chromium (primary), Firefox, WebKit
- Retries: 2 on CI, 0 local
- Screenshots on failure
- Video recording on failure
- 30s default timeout

---

### [NEW] `tests/e2e/auth.spec.ts`
| # | Test | Edge Case |
|---|------|-----------|
| 1 | Login page renders with email/password fields | UI render |
| 2 | Successful login redirects to dashboard | Happy path |
| 3 | Invalid credentials shows error toast | Bad credentials |
| 4 | Empty email/password shows validation error | Empty fields |
| 5 | Google OAuth button present and clickable | OAuth UI |
| 6 | Logout clears session and redirects | Logout |
| 7 | Protected routes redirect to /login when unauthenticated | Route guard |
| 8 | Token refresh on expiry (mock 401 → re-auth) | Session expiry |

---

### [NEW] `tests/e2e/search-rag.spec.ts`
| # | Test | Edge Case |
|---|------|-----------|
| 1 | Search bar visible on home page | UI render |
| 2 | Typing query and pressing Enter navigates to results | Happy path |
| 3 | Streaming response renders progressively | SSE streaming |
| 4 | Result cards show shloka, translation, explanation | Content display |
| 5 | Feedback thumbs up/down sends API call | Feedback |
| 6 | Empty query shows validation message | Empty input |
| 7 | Network error during stream shows error state | Stream failure |
| 8 | Recent searches appear in sidebar | History |
| 9 | Script toggle switches Devanagari ↔ IAST | Script mode |
| 10 | Bookmark button saves item to store | Saved items |
| 11 | Multi-turn conversation maintains context | Chat history |
| 12 | Very long query (2000 chars) accepted | Boundary |

---

### [NEW] `tests/e2e/community.spec.ts`
| # | Test | Edge Case |
|---|------|-----------|
| 1 | Community page loads channel list | UI render |
| 2 | Create new post with title + content | Happy path |
| 3 | Post appears in feed after creation | Optimistic UI |
| 4 | Reply to post updates reply count | Replies |
| 5 | Star/unstar post toggles state | Interaction |
| 6 | Search posts by keyword | Search |
| 7 | Filter posts by channel | Filtering |
| 8 | Delete own post removes from feed | CRUD |
| 9 | Unauthenticated user cannot create post | Auth gate |

---

### [NEW] `tests/e2e/settings-profile.spec.ts`
| # | Test | Edge Case |
|---|------|-----------|
| 1 | Settings page renders all preference controls | UI render |
| 2 | Theme toggle dark ↔ light applies CSS | Theme |
| 3 | Font size change persists across reload | Persistence |
| 4 | Script preference saved to Zustand store | Store sync |
| 5 | Daily shloka toggle works | Preference |

---

### [NEW] `tests/e2e/keyboard-shortcuts.spec.ts`
| # | Test | Edge Case |
|---|------|-----------|
| 1 | Ctrl+N opens new chat (navigates to /) | Shortcut |
| 2 | Ctrl+K focuses search bar | Shortcut |
| 3 | Ctrl+/ toggles script mode | Shortcut |
| 4 | Ctrl+D toggles theme | Shortcut |
| 5 | Ctrl+, opens settings | Shortcut |
| 6 | ? opens shortcuts modal | Shortcut |
| 7 | Escape closes sidebar | Shortcut |
| 8 | Shortcuts don't fire when typing in input field | Input guard |

---

## How to Run Tests (Step-by-Step)

> [!NOTE]
> All test reports are saved to `tests/reports/`. Open the `.html` files in your browser to inspect results, failures, screenshots, and videos.

### Report Output Structure
```
tests/reports/
├── pytest-report.html              ← AI Core + Backend results (interactive)
├── pytest-report.xml               ← Machine-readable (for CI/GitHub Actions)
├── coverage-html/
│   └── index.html                  ← Line-by-line code coverage
└── playwright-report/
    ├── index.html                  ← E2E results (interactive)
    ├── data/                       ← Screenshots on failure
    └── trace/                      ← Trace files (step-by-step replay)
```

---

### Step 0: Prerequisites (One-Time Setup)

```bash
# Navigate to project root
cd /mnt/projects/Projects/NatyaSamhita

# 1. Install Python test dependencies
pip install pytest pytest-html pytest-cov pytest-asyncio httpx

# 2. Install Playwright + browsers
cd frontend
npm install -D @playwright/test
npx playwright install chromium
cd ..

# 3. Create the reports directory
mkdir -p tests/reports
```

---

### Step 1: Run AI Core Unit Tests (Tier 1)

These test the RAG pipeline, embeddings, retrieval, LLM, and prompts in isolation. **No servers needed.**

```bash
# Run all AI Core tests with verbose output + HTML report
python -m pytest tests/ai_core/ -v --tb=long \
  --html=tests/reports/pytest-report.html \
  --self-contained-html

# Run a single test file (e.g., just embeddings)
python -m pytest tests/ai_core/test_embeddings.py -v --tb=long

# Run a single specific test by name
python -m pytest tests/ai_core/test_llm.py -k "test_fallback_chain" -v
```

**What to check**: Open `tests/reports/pytest-report.html` in browser → see pass/fail per test, click any failure to see the full traceback.

---

### Step 2: Run Backend Integration Tests (Tier 2)

These test all API endpoints using a mock FastAPI TestClient. **No servers needed.**

```bash
# Run all backend tests with verbose output + HTML report
python -m pytest tests/backend/ -v --tb=long \
  --html=tests/reports/pytest-report.html \
  --self-contained-html

# Run a specific router's tests
python -m pytest tests/backend/test_community_router.py -v --tb=long

# Run only tests matching a keyword
python -m pytest tests/backend/ -k "admin" -v
```

**What to check**: Same HTML report — failures show the HTTP status code, response body, and assertion diff.

---

### Step 3: Run Both Python Tiers Together + Coverage

```bash
# Full Python test suite with coverage report
python -m pytest tests/ai_core/ tests/backend/ -v --tb=long \
  --html=tests/reports/pytest-report.html \
  --self-contained-html \
  --cov=ai_core --cov=backend/app \
  --cov-report=html:tests/reports/coverage-html \
  --cov-report=term-missing \
  --junitxml=tests/reports/pytest-report.xml
```

**What to check**:
1. **Terminal** → shows pass/fail count + coverage percentage per file
2. **`tests/reports/pytest-report.html`** → interactive failure details
3. **`tests/reports/coverage-html/index.html`** → click any file to see which lines are covered (green) vs uncovered (red)
4. **`tests/reports/pytest-report.xml`** → use in CI pipelines (GitHub Actions, etc.)

---

### Step 4: Run Frontend E2E Tests (Tier 3)

> [!IMPORTANT]
> E2E tests require both the frontend (`localhost:3000`) and backend (`localhost:8000`) to be running.

```bash
# Terminal 1: Start the backend
cd /mnt/projects/Projects/NatyaSamhita/backend
uvicorn app.main:app --reload --port 8000

# Terminal 2: Start the frontend
cd /mnt/projects/Projects/NatyaSamhita/frontend
npm run dev

# Terminal 3: Run Playwright tests
cd /mnt/projects/Projects/NatyaSamhita
npx playwright test tests/e2e/ --reporter=html
```

```bash
# Run a single E2E test file
npx playwright test tests/e2e/auth.spec.ts --reporter=html

# Run in headed mode (watch the browser live)
npx playwright test tests/e2e/auth.spec.ts --headed

# Run with debug mode (step through each action)
npx playwright test tests/e2e/auth.spec.ts --debug

# Run only tests matching a keyword
npx playwright test -g "login" --reporter=html
```

**What to check**:
1. Run `npx playwright show-report tests/reports/playwright-report` → opens interactive report in browser
2. Click any failed test → see the **screenshot** at point of failure
3. Click **Trace** → step through DOM snapshots, network requests, and console logs frame-by-frame

---

### Step 5: Run Everything (Full Suite)

```bash
cd /mnt/projects/Projects/NatyaSamhita

# Python tests (Tier 1 + 2)
python -m pytest tests/ai_core/ tests/backend/ -v --tb=long \
  --html=tests/reports/pytest-report.html \
  --self-contained-html \
  --cov=ai_core --cov=backend/app \
  --cov-report=html:tests/reports/coverage-html \
  --junitxml=tests/reports/pytest-report.xml

# E2E tests (Tier 3) — requires servers running
npx playwright test tests/e2e/ --reporter=html
```

---

### Quick Reference: Common Commands

| What you want | Command |
|--------------|---------|
| Run everything (Python) | `python -m pytest tests/ai_core/ tests/backend/ -v` |
| Run one test file | `python -m pytest tests/backend/test_auth.py -v` |
| Run one specific test | `python -m pytest tests/ai_core/test_llm.py -k "test_fallback" -v` |
| Run with coverage | Add `--cov=ai_core --cov=backend/app --cov-report=term-missing` |
| Run failed tests only | `python -m pytest --lf` (last failed) |
| Run E2E (headless) | `npx playwright test tests/e2e/` |
| Run E2E (watch browser) | `npx playwright test tests/e2e/ --headed` |
| Run E2E (debug step-by-step) | `npx playwright test tests/e2e/ --debug` |
| Open E2E report | `npx playwright show-report tests/reports/playwright-report` |
| Open Python report | Open `tests/reports/pytest-report.html` in browser |
| Open coverage report | Open `tests/reports/coverage-html/index.html` in browser |

---

### How to Read a Failed Test

**pytest (Python)**:
```
FAILED tests/backend/test_auth.py::test_expired_token - AssertionError
  >   assert response.status_code == 401
  E   assert 200 == 401
```
→ Tells you the file, test name, what was expected vs what happened.

**Playwright (E2E)**:
```
  1) auth.spec.ts:15 › Login › should redirect to dashboard
     Error: expect(page).toHaveURL('/dashboard')
     Expected: "/dashboard"
     Received: "/login"
     Screenshot: tests/reports/playwright-report/data/screenshot-1.png
```
→ Tells you the file, line, what was expected, and provides a screenshot.

---

### Test Counts
| Tier | File Count | Test Count |
|------|-----------|------------|
| AI Core | 6 | ~57 |
| Backend | 8 | ~100 |
| E2E | 5 | ~42 |
| **Total** | **19** | **~199** |

### Coverage Targets
- **AI Core**: 90%+ line coverage on all modules
- **Backend Routers**: 95%+ endpoint coverage (every route hit)
- **Frontend**: All critical user flows covered
