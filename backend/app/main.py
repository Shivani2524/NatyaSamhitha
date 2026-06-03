import sys
import os

# Add the project root and backend folder to sys.path to allow importing ai_core and app
_current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(_current_dir, "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.join(_current_dir, "..")))


from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware
from app.routers import query, shlokas, feedback, admin, community
from app.core.logging import setup_logging, get_logger

# Initialize structured logging
setup_logging(log_level="INFO")
logger = get_logger("natya_samhita")

# Rate limiter — keyed by client IP address
limiter = Limiter(key_func=get_remote_address)


# ── Security Headers Middleware ─────────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Injects standard security headers into every HTTP response.
    These protect against clickjacking, MIME sniffing, and info leakage.
    """

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        # Remove server identification headers
        if "server" in response.headers:
            del response.headers["server"]
        if "x-powered-by" in response.headers:
            del response.headers["x-powered-by"]
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle hook."""
    logger.info("server_started", version="0.2.0", docs="/docs")
    try:
        from app.services.database import execute_query
        execute_query("UPDATE community_profiles SET username = LOWER(username)", fetch=False)
        logger.info("db_usernames_lowercased_on_startup")
    except Exception as e:
        logger.error("db_usernames_lowercase_startup_failed", error=str(e))

    # Spawn automated self-healing worker loop
    import asyncio
    from app.services.auto_heal import self_healing_worker_loop
    healing_task = asyncio.create_task(self_healing_worker_loop())

    yield

    logger.info("cancelling_self_healing_worker")
    healing_task.cancel()
    try:
        await healing_task
    except asyncio.CancelledError:
        pass
    logger.info("server_shutdown")


app = FastAPI(
    title="Natya Samhita API",
    description="Backend API for the Natya Samhita Platform",
    version="0.2.0",
    redirect_slashes=False,
    lifespan=lifespan,
)

# Attach limiter to app state (required by slowapi)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]

# Security headers — applied to every response
app.add_middleware(SecurityHeadersMiddleware)

# CORS — allow the Next.js dev server and common local origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",      # Frontend dev
        "http://127.0.0.1:3000",
        "http://localhost:3001",      # Admin portal dev
        "http://127.0.0.1:3001",
    ],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(query.router, prefix="/api/v1/query", tags=["Query"])
app.include_router(shlokas.router, prefix="/api/v1/shlokas", tags=["Shlokas"])
app.include_router(feedback.router, prefix="/api/v1/feedback", tags=["Feedback"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(community.router, prefix="/api/v1/community", tags=["Community"])


# ── Global exception handler — prevent stack traces from leaking ──
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(
        "unhandled_exception",
        path=request.url.path,
        method=request.method,
        error=str(exc),
        exc_info=True,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
