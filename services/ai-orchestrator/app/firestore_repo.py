"""Firestore data access for the orchestrator (memories).

All reads are scoped to a userId (tenant isolation). Vector recall uses
Firestore's KNN vector search when embeddings are wired; until then a recent +
keyword fallback keeps the assistant functional.
"""
from __future__ import annotations

import os
from typing import Any, Optional

from google.cloud import firestore


class MemoryRepo:
    def __init__(self) -> None:
        self.db = firestore.Client(project=os.getenv("FIREBASE_PROJECT_ID"))

    async def vector_recall(
        self, user_id: str, query_vec: list[float], *, top_k: int = 8,
        filters: Optional[dict] = None,
    ) -> list[dict[str, Any]]:
        from google.cloud.firestore_v1.vector import Vector
        from google.cloud.firestore_v1.base_vector_query import DistanceMeasure

        col = self.db.collection("memories")
        q = col.where("userId", "==", user_id).where("status", "==", "active")
        # KNN nearest-neighbour search on the embedding field.
        vq = q.find_nearest(
            vector_field="embedding",
            query_vector=Vector(query_vec),
            distance_measure=DistanceMeasure.COSINE,
            limit=top_k,
        )
        return [{"id": d.id, **d.to_dict()} for d in vq.stream()]

    async def recent_with_filter(
        self, user_id: str, *, query: str, top_k: int = 8,
        filters: Optional[dict] = None,
    ) -> list[dict[str, Any]]:
        """Fallback recall: most-recent active memories (optionally person-filtered).
        Used until the embedding model is wired (Phase 1.7)."""
        col = self.db.collection("memories")
        q = col.where("userId", "==", user_id).where("status", "==", "active")
        q = q.order_by("createdAt", direction=firestore.Query.DESCENDING).limit(50)
        docs = [{"id": d.id, **d.to_dict()} for d in q.stream()]

        # naive keyword pre-filter so the LLM gets the most relevant slice
        terms = [t for t in query.lower().split() if len(t) > 3]
        def score(m: dict) -> int:
            hay = f"{m.get('title','')} {m.get('body','')}".lower()
            return sum(1 for t in terms if t in hay)
        docs.sort(key=score, reverse=True)
        return docs[:top_k]

    async def write_memory(self, mem: dict[str, Any]) -> str:
        # provenance is required (anti-hallucination)
        if not mem.get("sourceSegmentId"):
            raise ValueError("memory.sourceSegmentId is required (provenance)")
        data = dict(mem)
        if data.get("embedding") is not None:
            from google.cloud.firestore_v1.vector import Vector

            data["embedding"] = Vector(data["embedding"])
        ref = self.db.collection("memories").document()
        ref.set(data)
        return ref.id

    async def write_task(self, task: dict[str, Any]) -> str:
        ref = self.db.collection("tasks").document()
        ref.set(task)
        return ref.id

    async def write_commitment(self, commitment: dict[str, Any]) -> str:
        ref = self.db.collection("commitments").document()
        ref.set(commitment)
        return ref.id
