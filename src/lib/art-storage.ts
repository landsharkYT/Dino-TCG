import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { randomUUID } from "node:crypto";

const ART_DIR = path.join(process.cwd(), ".data", "art");

export const EXT_BY_TYPE: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

export function sanitizeExt(contentType: string): string | null {
  return EXT_BY_TYPE[contentType] ?? null;
}

export function artFileFor(name: string): string {
  return path.basename(name);
}

export async function storeArt(buffer: Buffer, ext: string): Promise<string> {
  await mkdir(ART_DIR, { recursive: true });
  const filename = `${randomUUID()}${ext}`;
  await writeFile(path.join(ART_DIR, filename), buffer);
  return filename;
}

export function artPath(filename: string): string {
  return path.join(ART_DIR, path.basename(filename));
}