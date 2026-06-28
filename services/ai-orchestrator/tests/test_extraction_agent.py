"""Extraction must reject hallucinated provenance and low-salience noise —
this is the salience filter + anti-hallucination contract for Phase 1.6."""
from app.agents import ExtractionAgent
from tests.conftest import FakeLLM, FakeEmbed, FakeRepo, llm_json

SEGMENTS = [
    {"id": "seg-1", "text": "Can you finish the report by Friday?", "speaker": "Alice"},
    {"id": "seg-2", "text": "Sure, I'll send it Friday.", "speaker": "Bob"},
]


async def test_rejects_item_with_hallucinated_segment_id():
    raw = llm_json({"items": [
        {"type": "task", "title": "fake task", "payload": {}, "source_segment_id": "seg-999",
         "confidence": 0.9, "salience": 0.9},
    ]})
    repo = FakeRepo()
    agent = ExtractionAgent(FakeLLM([raw]), FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert items == []
    assert repo.written_memories == []


async def test_rejects_low_salience_item():
    raw = llm_json({"items": [
        {"type": "fact", "title": "nice weather today", "payload": {}, "source_segment_id": "seg-1",
         "confidence": 0.5, "salience": 0.05},
    ]})
    repo = FakeRepo()
    agent = ExtractionAgent(FakeLLM([raw]), FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert items == []


async def test_unparseable_llm_output_yields_no_items():
    repo = FakeRepo()
    agent = ExtractionAgent(FakeLLM(["garbage, not json"]), FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert items == []


async def test_empty_segments_short_circuits_without_calling_llm():
    llm = FakeLLM([])  # no responses queued — would raise if called
    repo = FakeRepo()
    agent = ExtractionAgent(llm, FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=[{"id": "seg-1", "text": ""}])
    assert items == []


async def test_accepts_valid_task_and_commitment_with_provenance():
    raw = llm_json({"items": [
        {"type": "task", "title": "Finish the report", "payload": {"owner": "user"},
         "source_segment_id": "seg-1", "confidence": 0.9, "salience": 0.8},
        {"type": "commitment", "title": "Bob will send the report Friday",
         "payload": {"promisor": "Bob", "dueAt": "Friday"}, "source_segment_id": "seg-2",
         "confidence": 0.95, "salience": 0.85},
    ]})
    repo = FakeRepo()
    agent = ExtractionAgent(FakeLLM([raw]), FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=SEGMENTS)

    assert len(items) == 2
    assert {i["type"] for i in items} == {"task", "commitment"}
    assert len(repo.written_memories) == 2
    assert len(repo.written_tasks) == 1
    assert len(repo.written_commitments) == 1
    # provenance must be preserved exactly as given
    assert repo.written_memories[0]["sourceSegmentId"] == "seg-1"
    assert repo.written_memories[1]["sourceSegmentId"] == "seg-2"


async def test_unknown_item_type_is_dropped():
    raw = llm_json({"items": [
        {"type": "rumor", "title": "x", "payload": {}, "source_segment_id": "seg-1",
         "confidence": 0.9, "salience": 0.9},
    ]})
    repo = FakeRepo()
    agent = ExtractionAgent(FakeLLM([raw]), FakeEmbed(), repo)
    items = await agent.extract(user_id="u1", session_id="s1", segments=SEGMENTS)
    assert items == []
