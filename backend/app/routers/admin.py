"""Admin API Router — Protected endpoints for platform management."""

from fastapi import APIRouter, Depends
from app.core.auth import require_admin
from app.services.database import execute_query
from app.services.cache_service import cache_service
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("admin")


@router.get("/stats")
async def get_stats(user: dict = Depends(require_admin)):
    """Overview stats for the admin dashboard."""
    try:
        shloka_count = execute_query("SELECT COUNT(*) as count FROM shlokas")
        feedback_data = execute_query(
            "SELECT COUNT(*) as total, SUM(CASE WHEN feedback = 1 THEN 1 ELSE 0 END) as positive FROM feedback_log"
        )

        total_shlokas = shloka_count[0]["count"] if shloka_count else 0
        total_feedback = feedback_data[0]["total"] if feedback_data else 0
        positive = feedback_data[0]["positive"] if feedback_data else 0
        approval_rate = round((positive / total_feedback * 100), 1) if total_feedback > 0 else 0

        return {
            "total_shlokas": total_shlokas,
            "total_feedback": total_feedback,
            "approval_rate": approval_rate,
        }
    except Exception as e:
        logger.error("stats_query_failed", error=str(e))
        return {"total_shlokas": 0, "total_feedback": 0, "approval_rate": 0}


@router.get("/feedback")
async def get_feedback_log(user: dict = Depends(require_admin), limit: int = 50):
    """Recent feedback entries."""
    rows = execute_query(
        "SELECT query_id, feedback, created_at FROM feedback_log ORDER BY created_at DESC LIMIT %s",
        (limit,),
    )
    return {"feedback": rows or []}


@router.post("/cache/clear")
async def clear_cache(user: dict = Depends(require_admin)):
    """Flush the Redis query cache."""
    try:
        await cache_service.clear_all()
        logger.info("cache_cleared", admin_user=user.get("id"))
        return {"status": "cache_cleared"}
    except Exception as e:
        logger.error("cache_clear_failed", error=str(e))
        return {"status": "error", "detail": str(e)}
