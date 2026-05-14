from fastapi import APIRouter, HTTPException
from app.models.schemas import FeedbackRequest
from app.services.database import execute_query
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger("feedback")


@router.post("")
@router.post("/")
async def submit_feedback(request: FeedbackRequest):
    """Log user feedback (thumbs up/down) for a query response."""
    try:
        execute_query(
            """
            INSERT INTO feedback_log (query_id, feedback)
            VALUES (%s, %s)
            """,
            (request.query_id, request.feedback),
            fetch=False
        )
        logger.info("feedback_logged", query_id=request.query_id, feedback=request.feedback)
        return {"status": "success"}
    except Exception as e:
        logger.error("feedback_failed", error=str(e), query_id=request.query_id)
        raise HTTPException(status_code=500, detail="Failed to log feedback")
