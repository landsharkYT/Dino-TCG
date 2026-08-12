import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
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

export type StorageMode = "local" | "r2";

function storageMode(): StorageMode {
  const mode = (process.env.ART_STORAGE ?? "local").toLowerCase();
  return mode === "r2" ? "r2" : "local";
}

function isOwnedLocalUrl(url: string): boolean {
  return url.startsWith("/art/") && /^[a-f0-9-]+\.(png|jpg|webp)$/.test(url.slice(5));
}

function r2Env() {
  const account = process.env.R2_ACCOUNT_ID;
  const keyId = process.env.R2_ACCESS_KEY_ID;
  const secret = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!account || !keyId || !secret || !bucket) {
    throw new Error(
      "ART_STORAGE=r2 requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET",
    );
  }
  return { account, keyId, secret, bucket };
}

let r2Client: import("@aws-sdk/client-s3").S3Client | null = null;

async function getR2(): Promise<{
  s3: import("@aws-sdk/client-s3").S3Client;
  bucket: string;
  publicUrl: string | null;
}> {
  const { account, keyId, secret, bucket } = r2Env();
  if (!r2Client) {
    const { S3Client } = await import("@aws-sdk/client-s3");
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${account}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: keyId, secretAccessKey: secret },
    });
  }
  const publicUrl = process.env.R2_PUBLIC_URL?.trim() || null;
  return { s3: r2Client, bucket, publicUrl };
}

/**
 * Art storage adapter.
 * - local: blobs on the Pi disk under `.data/art`, served via the /art/[file] route.
 * - r2: blobs in a Cloudflare R2 bucket; links point at R2_PUBLIC_URL when set,
 *   otherwise the /art/[file] route streams from R2 so the app works with a private bucket.
 */
export async function storeArt(buffer: Buffer, ext: string): Promise<string> {
  const key = `${randomUUID()}${ext}`;
  if (storageMode() === "r2") {
    const { s3, bucket, publicUrl } = await getR2();
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: EXT_BY_TYPE[ext] }));
    return publicUrl ? `${publicUrl.replace(/\/$/, "")}/${key}` : `/art/${key}`;
  }
  await mkdir(ART_DIR, { recursive: true });
  await writeFile(path.join(ART_DIR, key), buffer);
  return `/art/${key}`;
}

export async function readArt(urlOrKey: string): Promise<Buffer | null> {
  if (storageMode() === "r2") {
    const key = artKeyFromUrl(urlOrKey);
    if (!key) return null;
    const { s3, bucket } = await getR2();
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    try {
      const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Buffer.from(await res.Body!.transformToByteArray());
    } catch {
      return null;
    }
  }
  try {
    return await readFile(artPath(urlOrKey));
  } catch {
    return null;
  }
}

export function deleteArt(key: string): Promise<void> {
  if (storageMode() === "r2") {
    return (async () => {
      const { s3, bucket } = await getR2();
      const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => {});
    })();
  }
  return unlink(path.join(ART_DIR, artFileFor(key))).catch(() => {});
}

/** Delete the blob behind a stored art URL, but only if it is one of ours. */
export function deleteOwnedArt(url: string): Promise<void> {
  if (storageMode() === "r2") {
    const key = artKeyFromUrl(url);
    return key ? deleteArt(key) : Promise.resolve();
  }
  return isOwnedLocalUrl(url) ? deleteArt(url.slice(5)) : Promise.resolve();
}

export function isOwnedArtUrl(url: string): boolean {
  return storageMode() === "r2" ? artKeyFromUrl(url) !== null : isOwnedLocalUrl(url);
}

function artKeyFromUrl(url: string): string | null {
  if (isOwnedLocalUrl(url)) return url.slice(5);
  const publicUrl = process.env.R2_PUBLIC_URL?.trim();
  if (!publicUrl) return null;
  const base = publicUrl.replace(/\/$/, "");
  if (!url.startsWith(base + "/")) return null;
  const key = url.slice(base.length + 1);
  return /^[a-f0-9-]+\.(png|jpg|webp)$/.test(key) ? key : null;
}

/** All storage keys ever written (used by the orphan sweep). */
export async function listArtKeys(): Promise<string[]> {
  if (storageMode() === "r2") {
    const { s3, bucket } = await getR2();
    const { ListObjectsV2Command } = await import("@aws-sdk/client-s3");
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const res = await s3.send(
        new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token as string | undefined }),
      );
      for (const obj of res.Contents ?? []) if (obj.Key) keys.push(obj.Key);
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);
    return keys;
  }
  try {
    return await readdir(ART_DIR);
  } catch {
    return [];
  }
}

export function artPath(filename: string): string {
  return path.join(ART_DIR, path.basename(filename));
}

/**
 * Delete every stored blob whose key is not in the referenced set. `referenced`
 * should be the distinct artUrl values currently stored on cards.
 * Returns the number of blobs removed.
 */
export async function cleanupOrphans(referenced: string[]): Promise<number> {
  const referencedKeys = new Set(referenced.map((u) => artKeyFromUrl(u)).filter((k): k is string => k !== null));
  const keys = await listArtKeys();
  let removed = 0;
  for (const key of keys) {
    if (!referencedKeys.has(key)) {
      await deleteArt(key);
      removed++;
    }
  }
  return removed;
}

export { storageMode };