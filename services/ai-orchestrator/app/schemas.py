"""Pydantic request/response models for the orchestrator."""
from __future__ import annotations

from typing import Any, Optional
from pydantic import BaseModel, Field


class AssistantFilters(BaseModel):
    person: Optional[str] = None
    from_: Optional[str] = Field(default=None, alias="from")
    to: Optional[str] = None

    class Config:
        populate_by_name = True


class AssistantQuery(BaseModel):
    userId: str
    query: str
    filters: Optional[AssistantFilters] = None
    speak: bool = False


class Citation(BaseModel):
    memory_id: str
    segment_id: Optional[str] = None
    occurred_at: Optional[str] = None
    speaker: Optional[str] = None


class AssistantAnswer(BaseModel):
    answer: Optional[str]
    citations: list[Citation] = []
    confidence: float = 0.0
    reason: Optional[str] = None  # e.g. "no_matching_memory"


class ExtractRequest(BaseModel):
    userId: str
    sessionId: str
    segments: list[dict[str, Any]]  # {id, text, speaker, startMs, endMs}


class ExtractedItem(BaseModel):
    type: str                 # task | commitment | decision | fact
    title: str
    payload: dict[str, Any] = {}
    source_segment_id: str    # provenance (REQUIRED)
    confidence: float


class TranscribeResponse(BaseModel):
    text: str
    confidence: float = 0.0
    language: str = "en"
    words: list[dict[str, Any]] = []


class ExtractResultItem(BaseModel):
    memory_id: str
    type: str
    title: str
    source_segment_id: str
    confidence: float
    salience: float


class ExtractResponse(BaseModel):
    items: list[ExtractResultItem] = []


class SummarizeRequest(BaseModel):
    userId: str
    sessionId: str
    segments: list[dict[str, Any]]  # {id, text, speaker, startMs, endMs}


class SummarizeResponse(BaseModel):
    summary: Optional[str]
    keyPoints: list[str] = []
    decisions: list[str] = []
    actionItems: list[str] = []
    segmentIds: list[str] = []
    memoryId: Optional[str] = None
