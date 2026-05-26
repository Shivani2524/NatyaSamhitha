from fastapi import APIRouter, HTTPException
from app.models.schemas import ShlokaResponse
from app.services.database import execute_query

router = APIRouter()


@router.get("/{id}", response_model=ShlokaResponse)
async def get_shloka(id: str):
    """Fetch a single shloka by its UUID from the database."""
    results = execute_query(
        """
        SELECT s.id, s.shloka_iast, s.sanskrit, s.transliteration, s.translation,
               s.explanation, s.application, s.chapter, s.category
        FROM shlokas s
        JOIN documents d ON s.document_id = d.id
        WHERE s.id = %s AND LOWER(d.source_type) != 'pdf'
        """,
        (id,)
    )

    if not results:
        raise HTTPException(status_code=404, detail="Shloka not found")

    row = results[0]
    return ShlokaResponse(
        id=str(row["id"]),
        shloka_iast=row.get("shloka_iast"),
        sanskrit=row.get("sanskrit"),
        transliteration=row.get("transliteration"),
        translation=row.get("translation"),
        explanation=row.get("explanation"),
        application=row.get("application"),
        chapter=row.get("chapter"),
        category=row.get("category"),
    )
