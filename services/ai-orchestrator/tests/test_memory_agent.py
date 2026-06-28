"""Anti-hallucination contract for the Memory Agent (the assistant's RAG core).
An answer with no cited memory must never reach the user."""
from app.agents import MemoryAgent
from tests.conftest import FakeLLM, FakeEmbed, FakeRepo, llm_json


async def test_no_memories_returns_no_match():
    agent = MemoryAgent(FakeLLM([]), FakeEmbed(), FakeRepo(memories=[]))
    ans = await agent.answer(user_id="u1", query="what did I promise?", filters=None)
    assert ans.answer is None
    assert ans.reason == "no_matching_memory"
    assert ans.citations == []


async def test_llm_no_answer_sentinel_refuses():
    memories = [{"id": "m1", "title": "x", "body": "y", "sourceSegmentId": "s1"}]
    agent = MemoryAgent(FakeLLM(["NO_ANSWER"]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="anything", filters=None)
    assert ans.answer is None
    assert ans.reason == "no_matching_memory"


async def test_unparseable_model_output_refuses_rather_than_guesses():
    memories = [{"id": "m1", "title": "x", "body": "y", "sourceSegmentId": "s1"}]
    agent = MemoryAgent(FakeLLM(["not valid json at all"]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="anything", filters=None)
    assert ans.answer is None
    assert ans.reason == "unparseable_model_output"


async def test_answer_without_citation_is_rejected():
    """Even if the model fabricates an answer, citing a memory_id we never
    sent must not pass through as a real answer."""
    memories = [{"id": "m1", "title": "x", "body": "y", "sourceSegmentId": "s1"}]
    raw = llm_json({"answer": "made up answer", "memory_ids": ["does-not-exist"], "confidence": 0.9})
    agent = MemoryAgent(FakeLLM([raw]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="anything", filters=None)
    assert ans.answer is None
    assert ans.reason == "answer_without_citation"


async def test_model_returning_null_answer_directly_is_treated_as_no_match():
    memories = [{"id": "m1", "title": "x", "body": "y", "sourceSegmentId": "s1"}]
    raw = llm_json({"answer": None, "memory_ids": [], "confidence": 0.0})
    agent = MemoryAgent(FakeLLM([raw]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="anything", filters=None)
    assert ans.answer is None
    assert ans.reason == "no_matching_memory"


async def test_properly_cited_answer_succeeds():
    memories = [
        {"id": "m1", "title": "Bob promised report", "body": "send Friday", "sourceSegmentId": "seg-1", "occurredAt": None},
    ]
    raw = llm_json({"answer": "Bob will send the report Friday.", "memory_ids": ["m1"], "confidence": 0.9})
    agent = MemoryAgent(FakeLLM([raw]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="what did Bob promise?", filters=None)
    assert ans.answer == "Bob will send the report Friday."
    assert ans.reason is None
    assert len(ans.citations) == 1
    assert ans.citations[0].memory_id == "m1"
    assert ans.citations[0].segment_id == "seg-1"


async def test_falls_back_to_recent_with_filter_when_embeddings_not_wired():
    """EmbeddingClient.embed raising NotImplementedError must not crash the
    agent — it should fall back to the recency+keyword path."""
    memories = [{"id": "m1", "title": "x", "body": "y", "sourceSegmentId": "s1"}]
    raw = llm_json({"answer": "answer", "memory_ids": ["m1"], "confidence": 0.5})
    agent = MemoryAgent(FakeLLM([raw]), FakeEmbed(wired=False), FakeRepo(memories=memories))
    ans = await agent.answer(user_id="u1", query="anything", filters=None)
    assert ans.answer == "answer"
