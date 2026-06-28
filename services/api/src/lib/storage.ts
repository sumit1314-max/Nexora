import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";

/**
 * Storage abstraction. MVP uses the LOCAL disk backend (deviation D9);
 * a 'firebase' backend can be added later without changing call sites.
 * Audio is short-lived (≤7-day TTL) — a cleanup job prunes old files.
 */
export interface StoredObject {
  backend: "local" | "firebase";
  ref: string; // local path or gs:// URI
}

export async function saveAudioChunk(
  userId: string,
  sessionId: string,
  chunkId: string,
  data: Buffer,
  ext = "opus"
): Promise<StoredObject> {
  if (env.STORAGE_BACKEND === "local") {
    const dir = path.resolve(env.LOCAL_STORAGE_DIR, userId, sessionId);
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, `${chunkId}.${ext}`);
    await fs.writeFile(filePath, data);
    return { backend: "local", ref: filePath };
  }
  // 'firebase' backend — wired when we re-enable Cloud Storage (deviation D9).
  throw new Error("firebase storage backend not enabled in MVP (STORAGE_BACKEND=local)");
}

export async function readAudioChunk(ref: string): Promise<Buffer> {
  if (env.STORAGE_BACKEND === "local") return fs.readFile(ref);
  throw new Error("firebase storage backend not enabled in MVP");
}

/** Delete all stored audio for a user (used by the erasure flow). */
export async function deleteUserAudio(userId: string): Promise<void> {
  if (env.STORAGE_BACKEND === "local") {
    const dir = path.resolve(env.LOCAL_STORAGE_DIR, userId);
    await fs.rm(dir, { recursive: true, force: true });
    return;
  }
  throw new Error("firebase storage backend not enabled in MVP");
}
