import sys
import os

# Add the project root to sys.path to allow importing ai_core
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from app.routers import query, shlokas, feedback, admin, community
from app.core.logging import setup_logging, get_logger

# Initialize structured logging
setup_logging(log_level="INFO")
logger = get_logger("natya_samhita")

# Rate limiter — keyed by client IP address
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle hook."""
    logger.info("server_started", version="0.2.0", docs="/docs")
    yield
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
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(query.router, prefix="/api/v1/query", tags=["Query"])
app.include_router(shlokas.router, prefix="/api/v1/shlokas", tags=["Shlokas"])
app.include_router(feedback.router, prefix="/api/v1/feedback", tags=["Feedback"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(community.router, prefix="/api/v1/community", tags=["Community"])


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


