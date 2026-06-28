# NEXORA AI Orchestrator

Python FastAPI multi-agent pipeline. MVP: **Coordinator + Memory Agent** (RAG recall with a hard anti-hallucination contract). Provider-abstracted LLM/STT/embeddings.

## Run
```bash
python -m venv .venv && .venv\Scripts\Activate.ps1   # Windows
pip install -r requirements.txt
cp .env.example .env        # fill ANTHROPIC_API_KEY / DEEPGRAM_API_KEY + Firebase creds
uvicorn app.main:app --reload --port 8000
```

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | liveness |
| GET | `/metrics` | Prometheus |
| POST | `/v1/assistant/query` | cited answer over the user's memories |

## Anti-hallucination contract
- Answers are produced ONLY from retrieved memories.
- No matching memory → `{ "answer": null, "reason": "no_matching_memory" }`.
- An answer with no citation is rejected (`reason: answer_without_citation`).
- Unparseable model output is refused, not guessed.

## Structure
```
app/
├── main.py            # FastAPI app + metrics
├── coordinator.py     # intent routing → agents
├── agents.py          # MemoryAgent (RAG), CoachingAgent (Beta stub)
├── clients.py         # LLM/STT/Embedding provider abstraction
├── firestore_repo.py  # memory reads (KNN vector recall + fallback) / writes
└── schemas.py         # pydantic models
```

## TODO (Phase 1 continued)
- Wire embedding model → enable real `vector_recall` (1.7)
- Extraction endpoint: salience filter + tasks/commitments/decisions with provenance (1.6)
- Meeting summaries (1.9)
- Whisper STT fallback; streaming STT path
- Golden-set AI evals (blueprint doc 15)
