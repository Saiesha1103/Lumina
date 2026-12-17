import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

/**
 * Pluggable object storage. Keys are always `<userId>/<random>.<ext>` so ownership can be
 * checked from the key alone. Files are served through `/api/files/<key>` which enforces it.
 *
 * Drivers: "local" (development; files under `.uploads/`, git-ignored). An S3/R2 driver
 * with the same interface is added in Phase 4 for production.
 */
export interface StorageDriver {
  put(key: string, data: Buffer, mimeType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
}

const LOCAL_ROOT = path.join(process.cwd(), ".uploads");

function localPath(key: string) {
  const full = path.resolve(LOCAL_ROOT, key);
  if (!full.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Invalid storage key");
  return full;
}

const localDriver: StorageDriver = {
  async put(key, data) {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  async get(key) {
    try {
      return await readFile(localPath(key));
    } catch {
      return null;
    }
  },
  async delete(key) {
    await rm(localPath(key), { force: true });
  },
  async deletePrefix(prefix) {
    await rm(localPath(prefix), { recursive: true, force: true });
  },
};

export function storage(): StorageDriver {
  if (env.STORAGE_DRIVER === "s3") {
    throw new Error("S3 storage driver is not configured yet (Phase 4). Use STORAGE_DRIVER=local.");
  }
  return localDriver;
}

// ── Image validation ─────────────────────────────────────────────────────────

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/gif", ext: "gif", test: (b) => b.subarray(0, 4).toString("ascii") === "GIF8" },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
];

/** Detect the real image type from its bytes (never trust the client's MIME type). */
export function sniffImage(data: Buffer) {
  return SIGNATURES.find((s) => data.length > 12 && s.test(data)) ?? null;
}

export function newImageKey(userId: string, ext: string) {
  return `${userId}/${randomBytes(16).toString("hex")}.${ext}`;
}

export function fileUrl(key: string) {
  return `/api/files/${key}`;
}

export function keyFromFileUrl(url: string) {
  return url.startsWith("/api/files/") ? url.slice("/api/files/".length) : null;
}
