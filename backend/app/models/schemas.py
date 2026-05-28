from pydantic import BaseModel, Field
from typing import List, Literal, Optional
from uuid import UUID


class QueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000, description="The user's search query")
    history: Optional[List[dict]] = []
    user_id: Optional[str] = Field(None, max_length=64, description="Anonymous user UUID")


class ShlokaResponse(BaseModel):
    id: str
    sanskrit: Optional[str] = None
    shloka_iast: Optional[str] = None
    transliteration: Optional[str] = None
    translation: Optional[str] = None
    explanation: Optional[str] = None
    application: Optional[str] = None
    chapter: Optional[str] = None
    category: Optional[str] = None


class QueryResponse(BaseModel):
    query_id: str
    shlokas: List[ShlokaResponse]
    explanation: str
    image_refs: Optional[List[str]] = []


class FeedbackRequest(BaseModel):
    query_id: str = Field(..., max_length=64, description="UUID of the query being rated")
    feedback: Literal[1, -1] = Field(..., description="1 for thumbs up, -1 for thumbs down")
    user_id: Optional[str] = Field(None, max_length=64, description="Anonymous user UUID")
