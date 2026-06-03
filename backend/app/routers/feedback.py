from fastapi import APIRouter, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from app.models.schemas import FeedbackRequest
from app.services.database import execute_query
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("feedback")
limiter = Limiter(key_func=get_remote_address)


@router.post("")
@router.post("/")
@limiter.limit("10/minute")
async def submit_feedback(request: Request, body: FeedbackRequest):
    """Log user feedback (thumbs up/down) for a query response."""
    try:
        execute_query(
            """
            INSERT INTO feedback_log (query_id, feedback, user_id)
            VALUES (%s, %s, %s)
            """,
            (body.query_id, body.feedback, body.user_id),
            fetch=False
        )
        
        # Update query_logs feedback column to keep it in sync for admin query monitor
        try:
            execute_query(
                """
                UPDATE query_logs
                SET feedback = %s
                WHERE id = %s::uuid
                """,
                (body.feedback, body.query_id),
                fetch=False
            )
        except Exception as ue:
            logger.warning("failed_to_update_query_logs_feedback", error=str(ue), query_id=body.query_id)

        logger.info("feedback_logged", query_id=body.query_id, feedback=body.feedback, user_id=body.user_id)
        return {"status": "success"}
    except Exception as e:
        logger.error("feedback_failed", error=str(e), query_id=body.query_id)
        raise HTTPException(status_code=500, detail="Failed to log feedback")
