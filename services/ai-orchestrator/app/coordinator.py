"""Coordinator — classifies intent and routes to the right specialist agent.

MVP routing is simple (almost everything → Memory Agent), but the structure
matches the multi-agent design (blueprint doc 06 §4) so new agents plug in
without re-architecting. Guardrails (tenant scope, citation-required) are
enforced inside the agents.
"""
from __future__ import annotations

from .agents import ExtractionAgent, MemoryAgent, SummaryAgent, CoachingAgent
from .clients import LLMClient, EmbeddingClient
from .firestore_repo import MemoryRepo
from .schemas import AssistantQuery, AssistantAnswer, ExtractRequest, SummarizeRequest


class Coordinator:
    def __init__(self) -> None:
        llm = LLMClient()
        embed = EmbeddingClient()
        repo = MemoryRepo()
        self.memory_agent = MemoryAgent(llm, embed, repo)
        self.extraction_agent = ExtractionAgent(llm, embed, repo)
        self.summary_agent = SummaryAgent(llm, embed, repo)
        self.coaching_agent = CoachingAgent()

    def _route(self, query: str) -> str:
        q = query.lower()
        if any(w in q for w in ("coach", "advice", "how am i doing", "improve")):
            return "coaching"   # Beta
        return "memory"

    async def handle_query(self, req: AssistantQuery) -> AssistantAnswer:
        intent = self._route(req.query)
        if intent == "coaching":
            # Beta — degrade gracefully to memory recall for MVP.
            pass
        filters = req.filters.model_dump(by_alias=True) if req.filters else None
        return await self.memory_agent.answer(
            user_id=req.userId, query=req.query, filters=filters
        )

    async def handle_extract(self, req: ExtractRequest) -> list[dict]:
        return await self.extraction_agent.extract(
            user_id=req.userId, session_id=req.sessionId, segments=req.segments
        )

    async def handle_summarize(self, req: SummarizeRequest) -> dict:
        return await self.summary_agent.summarize(
            user_id=req.userId, session_id=req.sessionId, segments=req.segments
        )
