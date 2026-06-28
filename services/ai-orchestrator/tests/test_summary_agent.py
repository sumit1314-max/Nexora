"""Meeting summary provenance contract (Phase 1.9): segmentIds the model
didn't actually see must never appear in the output."""
from app.agents import SummaryAgent
from tests.conftest import FakeLLM, FakeEmbed, FakeRepo, llm_json

SEGMENTS = [
    {"id": "seg-1", "text": "Let's approve the budget increase.", "speaker": "Alice"},
    {"id": "seg-2", "text": "Agreed, I'll send the numbers Friday.", "speaker": "Bob"},
]


async def test_empty_segments_returns_none_without_calling_llm():
    llm = FakeLLM([])  # would raise if called
    agent = SummaryAgent(llm, FakeEmbed(), FakeRepo())
    result = await agent.summarize(user_id="u1", session_id="s1", segments=[{"id": "seg-1", "text": ""}])
    assert result["summary"] is None
    assert result["memoryId"] is None


async def test_strips_hallucinated_segment_ids_and_refuses_if_none_remain():
    raw = llm_json({
        "summary": "A summary based on segments that were never sent.",
        "keyPoints": [], "decisions": [], "actionItems": [],
        "segmentIds": ["seg-999"],
    })
    repo = FakeRepo()
    agent = SummaryAgent(FakeLLM([raw]), FakeEmbed(), repo)
    result = await agent.summarize(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert result["summary"] is None
    assert result["memoryId"] is None
    assert repo.written_memories == []


async def test_unparseable_output_refuses():
    repo = FakeRepo()
    agent = SummaryAgent(FakeLLM(["not json"]), FakeEmbed(), repo)
    result = await agent.summarize(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert result["summary"] is None


async def test_valid_summary_writes_a_provenance_backed_memory():
    raw = llm_json({
        "summary": "Alice and Bob approved a budget increase; Bob will send numbers Friday.",
        "keyPoints": ["Budget increase approved"],
        "decisions": ["Approved budget increase"],
        "actionItems": ["Bob to send numbers Friday"],
        "segmentIds": ["seg-1", "seg-2"],
    })
    repo = FakeRepo()
    agent = SummaryAgent(FakeLLM([raw]), FakeEmbed(), repo)
    result = await agent.summarize(user_id="u1", session_id="s1", segments=SEGMENTS)

    assert result["summary"] is not None
    assert result["memoryId"] is not None
    assert result["segmentIds"] == ["seg-1", "seg-2"]
    assert len(repo.written_memories) == 1
    mem = repo.written_memories[0]
    assert mem["type"] == "semantic"
    assert mem["sourceSegmentId"] == "seg-1"  # anchor = first contributing segment
    assert mem["payload"]["kind"] == "meeting_summary"
    assert mem["payload"]["segmentIds"] == ["seg-1", "seg-2"]


async def test_partial_hallucination_keeps_only_valid_segment_ids():
    raw = llm_json({
        "summary": "Partially valid summary.",
        "keyPoints": [], "decisions": [], "actionItems": [],
        "segmentIds": ["seg-1", "seg-999"],
    })
    repo = FakeRepo()
    agent = SummaryAgent(FakeLLM([raw]), FakeEmbed(), repo)
    result = await agent.summarize(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert result["segmentIds"] == ["seg-1"]
