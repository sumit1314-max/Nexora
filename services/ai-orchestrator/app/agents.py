"""Specialist agents. MVP ships the Memory Agent (RAG recall), the Extraction
Agent (salience filter + structured memory write), and a Coaching Agent stub.
Others (Safety/Health/Commerce/Finance/Learning) are reserved for later phases
(blueprint doc 06 §4).
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone

from .clients import LLMClient, EmbeddingClient
from .firestore_repo import MemoryRepo
from .schemas import AssistantAnswer, Citation

_ANSWER_SYSTEM = """You are NEXORA, the user's second brain.
Answer ONLY from the provided MEMORIES. Each memory has an id and the text/time it was captured.
Rules:
- If the memories do not contain the answer, reply EXACTLY with: NO_ANSWER
- Never invent facts. Cite the memory ids you used.
- Return strict JSON: {"answer": string|null, "memory_ids": string[], "confidence": number}
"""


class MemoryAgent:
    """RAG over the user's memories with a hard anti-hallucination contract."""

    def __init__(self, llm: LLMClient, embed: EmbeddingClient, repo: MemoryRepo) -> None:
        self.llm = llm
        self.embed = embed
        self.repo = repo

    async def answer(self, *, user_id: str, query: str, filters: dict | None) -> AssistantAnswer:
        # 1) retrieve candidate memories (vector recall when embeddings wired;
        #    falls back to recent + keyword filter until then).
        try:
            qvec = await self.embed.embed(query)
            memories = await self.repo.vector_recall(user_id, qvec, top_k=8, filters=filters)
        except NotImplementedError:
            memories = await self.repo.recent_with_filter(user_id, query=query, top_k=8, filters=filters)

        if not memories:
            return AssistantAnswer(answer=None, citations=[], confidence=0.0,
                                   reason="no_matching_memory")

        # 2) synthesize a CITED answer
        context = "\n".join(
            f"[{m['id']}] ({m.get('occurredAt','?')}) {m.get('title','')}: {m.get('body','')}"
            for m in memories
        )
        raw = await self.llm.complete(_ANSWER_SYSTEM, f"MEMORIES:\n{context}\n\nQUESTION: {query}")

        if "NO_ANSWER" in raw:
            return AssistantAnswer(answer=None, citations=[], confidence=0.0,
                                   reason="no_matching_memory")
        try:
            parsed = json.loads(_extract_json(raw))
        except Exception:
            # If the model didn't return valid JSON, refuse rather than risk a
            # fabricated/uncited answer (anti-hallucination contract).
            return AssistantAnswer(answer=None, citations=[], confidence=0.0,
                                   reason="unparseable_model_output")

        used = set(parsed.get("memory_ids", []))
        citations = [
            Citation(memory_id=m["id"], segment_id=m.get("sourceSegmentId"),
                     occurred_at=m.get("occurredAt"))
            for m in memories if m["id"] in used
        ]
        # An answer must cite at least one memory; otherwise treat as no-match.
        if parsed.get("answer") and not citations:
            return AssistantAnswer(answer=None, citations=[], confidence=0.0,
                                   reason="answer_without_citation")

        # Model returned {"answer": null, ...} instead of the NO_ANSWER sentinel.
        if not parsed.get("answer"):
            return AssistantAnswer(answer=None, citations=[], confidence=0.0,
                                   reason="no_matching_memory")

        return AssistantAnswer(
            answer=parsed.get("answer"),
            citations=citations,
            confidence=float(parsed.get("confidence", 0.5)),
        )


def _extract_json(text: str) -> str:
    start, end = text.find("{"), text.rfind("}")
    return text[start : end + 1] if start != -1 and end != -1 else text


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# Maps the extraction item's semantic type onto the memories.type enum, which
# (per firebase-schema.md) is fixed to episodic|semantic|task|relationship|habit.
# The original extraction type is preserved in payload.kind for filtering.
_MEMORY_TYPE = {"task": "task", "commitment": "episodic", "decision": "episodic", "fact": "semantic"}

_EXTRACT_SYSTEM = """You extract structured memory items from a conversation transcript for NEXORA, a personal memory assistant.

You are given transcript SEGMENTS, each with an id and text. Extract items ONLY when clearly present in the text — never invent or infer beyond what is said.

Item types:
- "task": something the user (or someone else) needs to do
- "commitment": a promise made by one party to another (e.g. "I'll send it Friday")
- "decision": a decision that was made
- "fact": a durable fact worth remembering (preference, relationship detail, date)

Rules:
- "source_segment_id" MUST be exactly one of the given segment ids — the segment containing the evidence. Never invent an id.
- "salience" is 0.0-1.0: how important/memorable this is (small talk = near 0; a deadline or promise = high).
- Skip small talk and filler entirely.

Return STRICT JSON: {"items": [{"type": "task|commitment|decision|fact", "title": "...", "payload": {}, "source_segment_id": "...", "confidence": 0.0-1.0, "salience": 0.0-1.0}]}
If nothing is worth extracting, return {"items": []}.
"""


class ExtractionAgent:
    """Turns raw transcript segments into provenance-backed memories.
    Anti-hallucination contract mirrors the Memory Agent: any item whose
    source_segment_id isn't one of the segments we actually sent is dropped,
    and unparseable model output yields zero items rather than a guess."""

    def __init__(self, llm: LLMClient, embed: EmbeddingClient, repo: MemoryRepo) -> None:
        self.llm = llm
        self.embed = embed
        self.repo = repo
        self.salience_threshold = float(os.getenv("EXTRACTION_SALIENCE_THRESHOLD", "0.3"))

    async def extract(self, *, user_id: str, session_id: str, segments: list[dict]) -> list[dict]:
        valid_ids = {s["id"] for s in segments}
        context = "\n".join(f"[{s['id']}] {s.get('speaker') or '?'}: {s['text']}" for s in segments if s.get("text"))
        if not context.strip():
            return []

        raw = await self.llm.complete(_EXTRACT_SYSTEM, f"SEGMENTS:\n{context}")
        try:
            parsed = json.loads(_extract_json(raw))
        except Exception:
            return []  # refuse to guess — same anti-hallucination posture as the Memory Agent

        written: list[dict] = []
        for item in parsed.get("items", []):
            src = item.get("source_segment_id")
            salience = float(item.get("salience", 0) or 0)
            item_type = item.get("type")
            if src not in valid_ids or salience < self.salience_threshold or item_type not in _MEMORY_TYPE:
                continue  # reject hallucinated provenance, low-salience noise, or unknown type

            title = item.get("title", "").strip()
            if not title:
                continue
            payload = item.get("payload") or {}

            try:
                vec = await self.embed.embed(title)
            except NotImplementedError:
                vec = None

            memory_id = await self.repo.write_memory({
                "userId": user_id,
                "type": _MEMORY_TYPE[item_type],
                "title": title,
                "body": title,
                "payload": {**payload, "kind": item_type},
                "personId": None,
                "sourceSegmentId": src,
                "salience": salience,
                "confidence": float(item.get("confidence", 0.5) or 0.5),
                "status": "active",
                "occurredAt": None,
                "embedding": vec,
                "createdAt": _now(),
                "updatedAt": _now(),
            })

            if item_type == "task":
                await self.repo.write_task({
                    "userId": user_id, "memoryId": memory_id, "title": title,
                    "owner": payload.get("owner", "user"),
                    "dueAt": payload.get("dueAt"),
                    "status": "open", "completedAt": None, "createdAt": _now(),
                })
            elif item_type == "commitment":
                await self.repo.write_commitment({
                    "userId": user_id, "memoryId": memory_id, "text": title,
                    "promisor": payload.get("promisor", "user"),
                    "promisee": payload.get("promisee"),
                    "dueAt": payload.get("dueAt"),
                    "status": "open", "evidenceSegmentId": src, "createdAt": _now(),
                })

            written.append({
                "memory_id": memory_id, "type": item_type, "title": title,
                "source_segment_id": src, "confidence": float(item.get("confidence", 0.5) or 0.5),
                "salience": salience,
            })
        return written


_SUMMARY_SYSTEM = """You summarize a conversation/meeting transcript for NEXORA, a personal memory assistant.

You are given transcript SEGMENTS, each with an id and text. Summarize ONLY what is actually said —
never invent attendees, decisions, or action items not evidenced in the text.

Return STRICT JSON:
{
  "summary": "2-4 sentence overview",
  "keyPoints": ["..."],
  "decisions": ["..."],
  "actionItems": ["..."],
  "segmentIds": ["the segment ids that informed this summary"]
}
"segmentIds" MUST be a subset of the given segment ids — never invent one.
If the transcript has nothing substantive (pure small talk / too short), return:
{"summary": null, "keyPoints": [], "decisions": [], "actionItems": [], "segmentIds": []}
"""


class SummaryAgent:
    """Meeting/session summaries (Phase 1.9). Same anti-hallucination posture
    as extraction: segmentIds not in the input are stripped, and unparseable
    output yields a null summary rather than a guess."""

    def __init__(self, llm: LLMClient, embed: EmbeddingClient, repo: MemoryRepo) -> None:
        self.llm = llm
        self.embed = embed
        self.repo = repo

    async def summarize(self, *, user_id: str, session_id: str, segments: list[dict]) -> dict:
        valid_ids = {s["id"] for s in segments}
        context = "\n".join(f"[{s['id']}] {s.get('speaker') or '?'}: {s['text']}" for s in segments if s.get("text"))
        if not context.strip():
            return {"summary": None, "keyPoints": [], "decisions": [], "actionItems": [], "segmentIds": [], "memoryId": None}

        raw = await self.llm.complete(_SUMMARY_SYSTEM, f"SEGMENTS:\n{context}")
        try:
            parsed = json.loads(_extract_json(raw))
        except Exception:
            return {"summary": None, "keyPoints": [], "decisions": [], "actionItems": [], "segmentIds": [], "memoryId": None}

        segment_ids = [s for s in parsed.get("segmentIds", []) if s in valid_ids]
        summary_text = (parsed.get("summary") or "").strip()
        if not summary_text or not segment_ids:
            return {"summary": None, "keyPoints": [], "decisions": [], "actionItems": [], "segmentIds": [], "memoryId": None}

        key_points = parsed.get("keyPoints", [])
        decisions = parsed.get("decisions", [])
        action_items = parsed.get("actionItems", [])

        try:
            vec = await self.embed.embed(summary_text)
        except NotImplementedError:
            vec = None

        memory_id = await self.repo.write_memory({
            "userId": user_id,
            "type": "semantic",
            "title": f"Meeting summary — session {session_id[:8]}",
            "body": summary_text,
            "payload": {
                "kind": "meeting_summary",
                "sessionId": session_id,
                "keyPoints": key_points,
                "decisions": decisions,
                "actionItems": action_items,
                "segmentIds": segment_ids,
            },
            "personId": None,
            # schema requires a single sourceSegmentId; the full span is in payload.segmentIds
            "sourceSegmentId": segment_ids[0],
            "salience": 0.7,
            "confidence": 0.8,
            "status": "active",
            "occurredAt": None,
            "embedding": vec,
            "createdAt": _now(),
            "updatedAt": _now(),
        })

        return {
            "summary": summary_text,
            "keyPoints": key_points,
            "decisions": decisions,
            "actionItems": action_items,
            "segmentIds": segment_ids,
            "memoryId": memory_id,
        }


class CoachingAgent:
    """Stub — activated in Beta (blueprint doc 02 module F)."""

    async def advise(self, *, user_id: str) -> str:
        raise NotImplementedError("Coaching agent is Beta-phase")
