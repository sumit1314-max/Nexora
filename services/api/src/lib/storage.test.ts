import { describe, it, expect, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import { saveAudioChunk, readAudioChunk, deleteUserAudio } from "./storage.js";

const TEST_DIR = path.resolve("./.data/audio-test");

describe("local storage backend", () => {
  afterEach(async () => {
    await fs.rm(TEST_DIR, { recursive: true, force: true }).catch(() => {});
  });

  it("round-trips a saved chunk", async () => {
    const data = Buffer.from("fake-audio-bytes");
    const stored = await saveAudioChunk("user1", "session1", "chunk1", data);
    expect(stored.backend).toBe("local");
    const readBack = await readAudioChunk(stored.ref);
    expect(readBack.equals(data)).toBe(true);
  });

  it("erasure deletes all of a user's audio", async () => {
    await saveAudioChunk("user1", "session1", "chunk1", Buffer.from("a"));
    await saveAudioChunk("user1", "session2", "chunk2", Buffer.from("b"));
    await deleteUserAudio("user1");
    const userDir = path.resolve(TEST_DIR, "user1");
    await expect(fs.access(userDir)).rejects.toThrow();
  });
});
