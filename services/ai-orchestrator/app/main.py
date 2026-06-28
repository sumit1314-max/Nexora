"""NEXORA AI Orchestrator — FastAPI entrypoint.

Exposes the assistant query endpoint (RAG over memories, cited answers) and an
extraction endpoint (tasks/commitments/decisions with provenance). Health +
Prometheus metrics for observability.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Query, Request, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest

from .clients import STTClient
from .coordinator import Coordinator
from .schemas import (
    AssistantQuery,
    AssistantAnswer,
    ExtractRequest,
    ExtractResponse,
    SummarizeRequest,
    SummarizeResponse,
    TranscribeResponse,
)

load_dotenv()

QUERY_LATENCY = Histogram("nexora_assistant_query_seconds", "Assistant query latency")
QUERY_COUNT = Counter("nexora_assistant_queries_total", "Assistant queries", ["result"])
STT_LATENCY = Histogram("nexora_stt_seconds", "Speech-to-text latency")
EXTRACT_LATENCY = Histogram("nexora_extract_seconds", "Extraction latency")
EXTRACT_COUNT = Counter("nexora_extract_items_total", "Extracted items", ["type"])
SUMMARY_LATENCY = Histogram("nexora_summary_seconds", "Summary latency")
SUMMARY_COUNT = Counter("nexora_summaries_total", "Summaries generated", ["result"])

stt_client: STTClient | None = None

coordinator: Coordinator | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global coordinator, stt_client
    coordinator = Coordinator()
    stt_client = STTClient()
    yield


app = FastAPI(title="NEXORA AI Orchestrator", version="0.1.0", lifespan=lifespan)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ai-orchestrator"}


@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/v1/assistant/query", response_model=AssistantAnswer)
async def assistant_query(req: AssistantQuery):
    assert coordinator is not None
    with QUERY_LATENCY.time():
        ans = await coordinator.handle_query(req)
    QUERY_COUNT.labels(result="answered" if ans.answer else (ans.reason or "no_answer")).inc()
    return ans


@app.post("/v1/stt/transcribe", response_model=TranscribeResponse)
async def stt_transcribe(request: Request, language: str | None = Query(default=None)):
    """Accepts raw audio bytes (any content-type Deepgram supports, e.g. audio/opus,
    audio/wav) in the request body and returns the transcript."""
    assert stt_client is not None
    audio_bytes = await request.body()
    with STT_LATENCY.time():
        result = await stt_client.transcribe(audio_bytes, language=language)
    return TranscribeResponse(**result)


@app.post("/v1/extract", response_model=ExtractResponse)
async def extract(req: ExtractRequest):
    """Salience-filtered extraction: turns transcript segments into provenance-
    backed memories (+ tasks/commitments rows). Items below the salience
    threshold, or with a source_segment_id we didn't send, are dropped."""
    assert coordinator is not None
    with EXTRACT_LATENCY.time():
        items = await coordinator.handle_extract(req)
    for item in items:
        EXTRACT_COUNT.labels(type=item["type"]).inc()
    return ExtractResponse(items=items)


@app.post("/v1/summarize", response_model=SummarizeResponse)
async def summarize(req: SummarizeRequest):
    """Meeting/session summary (Phase 1.9): overview + key points + decisions
    + action items, written as a 'semantic' memory with provenance."""
    assert coordinator is not None
    with SUMMARY_LATENCY.time():
        result = await coordinator.handle_summarize(req)
    SUMMARY_COUNT.labels(result="summarized" if result["summary"] else "nothing_substantive").inc()
    return SummarizeResponse(**result)
