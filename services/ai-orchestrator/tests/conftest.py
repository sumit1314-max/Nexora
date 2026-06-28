"""Fakes for the provider-abstracted clients + Firestore repo, so agent tests
never touch a real LLM/embedding API or Firestore."""
import json


class FakeLLM:
    """Returns a queued response per call; raises if more calls happen than queued."""

    def __init__(self, responses: list[str]):
        self._responses = list(responses)
        self.calls: list[tuple[str, str]] = []

    async def complete(self, system: str, user: str, *, max_tokens: int = 1024) -> str:
        self.calls.append((system, user))
        if not self._responses:
            raise AssertionError("FakeLLM called more times than responses were queued")
        return self._responses.pop(0)


class FakeEmbed:
    def __init__(self, vector: list[float] | None = None, wired: bool = True):
        self._vector = vector or [0.1, 0.2, 0.3]
        self._wired = wired

    async def embed(self, text: str) -> list[float]:
        if not self._wired:
            raise NotImplementedError("embedding not wired")
        return self._vector


class FakeRepo:
    def __init__(self, memories: list[dict] | None = None):
        self._memories = memories or []
        self.written_memories: list[dict] = []
        self.written_tasks: list[dict] = []
        self.written_commitments: list[dict] = []

    async def vector_recall(self, user_id, query_vec, *, top_k=8, filters=None):
        return self._memories

    async def recent_with_filter(self, user_id, *, query, top_k=8, filters=None):
        return self._memories

    async def write_memory(self, mem: dict) -> str:
        if not mem.get("sourceSegmentId"):
            raise ValueError("memory.sourceSegmentId is required (provenance)")
        memory_id = f"mem-{len(self.written_memories)}"
        self.written_memories.append(mem)
        return memory_id

    async def write_task(self, task: dict) -> str:
        self.written_tasks.append(task)
        return f"task-{len(self.written_tasks)}"

    async def write_commitment(self, commitment: dict) -> str:
        self.written_commitments.append(commitment)
        return f"commitment-{len(self.written_commitments)}"


def llm_json(obj: dict) -> str:
    return json.dumps(obj)
