"""Provider-abstracted LLM / STT / embedding clients.

Keeps the rest of the codebase independent of any single vendor so we can switch
on price/quality and self-host at scale (blueprint doc 07 §4). MVP defaults:
Claude (LLM) + Deepgram (STT). All providers behind one interface.
"""
from __future__ import annotations

import os
from typing import Optional


class LLMClient:
    def __init__(self) -> None:
        self.provider = os.getenv("LLM_PROVIDER", "anthropic")

    async def complete(self, system: str, user: str, *, max_tokens: int = 1024) -> str:
        if self.provider == "anthropic":
            return await self._anthropic(system, user, max_tokens)
        if self.provider == "openai":
            return await self._openai(system, user, max_tokens)
        raise NotImplementedError(f"LLM provider '{self.provider}' not wired (use anthropic|openai)")

    async def _anthropic(self, system: str, user: str, max_tokens: int) -> str:
        from anthropic import AsyncAnthropic

        client = AsyncAnthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        # Default to a current, capable Claude model; override via env.
        model = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6")
        msg = await client.messages.create(
            model=model,
            max_tokens=max_tokens,
            system=system,
            messages=[{"role": "user", "content": user}],
        )
        return "".join(block.text for block in msg.content if block.type == "text")

    async def _openai(self, system: str, user: str, max_tokens: int) -> str:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        resp = await client.chat.completions.create(
            model=model,
            max_tokens=max_tokens,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        )
        return resp.choices[0].message.content or ""


class STTClient:
    """Speech-to-text. MVP: Deepgram. Fallback: self-hosted Whisper (TODO)."""

    def __init__(self) -> None:
        self.provider = os.getenv("STT_PROVIDER", "deepgram")

    async def transcribe(self, audio_bytes: bytes, *, language: Optional[str] = None) -> dict:
        """Returns {text, confidence, language, words[]} — the segment-ready shape."""
        if self.provider == "deepgram":
            return await self._deepgram(audio_bytes, language)
        raise NotImplementedError("Only deepgram wired in MVP; whisper fallback TODO")

    async def _deepgram(self, audio_bytes: bytes, language: Optional[str]) -> dict:
        # Minimal prerecorded transcription; streaming handled separately.
        from deepgram import DeepgramClient, PrerecordedOptions

        dg = DeepgramClient(os.environ["DEEPGRAM_API_KEY"])
        opts = PrerecordedOptions(model="nova-2", smart_format=True, diarize=True,
                                  language=language or "en")
        resp = dg.listen.prerecorded.v("1").transcribe_file({"buffer": audio_bytes}, opts)
        # The SDK's response is a typed object graph, not plain dicts — convert
        # once via to_dict() so the rest of this method uses normal dict access.
        data = resp.to_dict() if hasattr(resp, "to_dict") else resp
        alt = data["results"]["channels"][0]["alternatives"][0]
        return {
            "text": alt.get("transcript", "") or "",
            "confidence": alt.get("confidence", 0.0) or 0.0,
            "language": language or "en",
            "words": alt.get("words", []),
        }


class EmbeddingClient:
    """Embeddings for memory recall. MVP: OpenAI (cheap, no self-host infra).
    Swap to a self-hosted model (e.g. sentence-transformers) at scale."""

    def __init__(self) -> None:
        self.dim = int(os.getenv("EMBEDDING_DIM", "1024"))
        self.provider = os.getenv("EMBEDDING_PROVIDER", "openai")

    async def embed(self, text: str) -> list[float]:
        if self.provider == "openai":
            return await self._openai(text)
        raise NotImplementedError(f"Embedding provider '{self.provider}' not wired")

    async def _openai(self, text: str) -> list[float]:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
        model = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
        # text-embedding-3-* supports native dimension truncation — keep it
        # equal to EMBEDDING_DIM so it matches the Firestore vector index.
        resp = await client.embeddings.create(model=model, input=text, dimensions=self.dim)
        return resp.data[0].embedding
