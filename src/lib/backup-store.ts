import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";

import type { BackupPayload } from "@/lib/backup";

export type CheckpointMeta = {
  name: string;
  createdAt: Date;
  size: number;
  reason: string;
};

const dir = () => process.env.BACKUP_DIR ?? join(process.cwd(), ".data", "backups");

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function parseStamp(name: string): Date | null {
  const m = /^checkpoint-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(name);
  if (!m) return null;
  const [y, mo, d] = m[1].split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d, Number(m[2]), Number(m[3]), Number(m[4])));
  return Number.isNaN(t.getTime()) ? null : t;
}

/** Future remote mirror (R2 bucket or git); a no-op until configured. */
export const backupMirror = {
  sync: async (_payload: BackupPayload, _name: string): Promise<void> => {},
};

export function listCheckpoints(): CheckpointMeta[] {
  const d = dir();
  if (!existsSync(d)) return [];
  const metas: CheckpointMeta[] = [];
  for (const f of readdirSync(d)) {
    if (!f.endsWith(".json.gz")) continue;
    const name = f.slice(0, -".json.gz".length);
    const createdAt = parseStamp(name);
    if (!createdAt) continue;
    let size = 0;
    try {
      size = statSync(join(d, f)).size;
    } catch {
      continue;
    }
    let reason = name.slice("checkpoint-".length + 19);
    if (reason.startsWith("-")) reason = reason.slice(1);
    metas.push({ name, createdAt, size: Number((size / 1024).toFixed(1)), reason: reason || "auto" });
  }
  return metas.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** Read a checkpoint back into a validated backup payload. */
export function readCheckpoint(name: string): BackupPayload {
  const file = join(dir(), `${name}.json.gz`);
  if (!existsSync(file) || !/^checkpoint-[\d-]+T[\d-]+(-[\w-]+)?$/.test(name)) {
    throw new Error("Unknown checkpoint");
  }
  const text = gunzipSync(readFileSync(file)).toString("utf-8");
  return JSON.parse(text) as BackupPayload;
}

export function writeCheckpoint(payload: BackupPayload, reason: string): string {
  const d = dir();
  mkdirSync(d, { recursive: true });
  const name = `checkpoint-${stamp()}${reason && reason !== "auto" ? `-${reason}` : ""}`;
  writeFileSync(join(d, `${name}.json.gz`), gzipSync(JSON.stringify(payload), { level: 9 }));
  void backupMirror.sync(payload, name);
  pruneCheckpoints();
  return name;
}

/** Retention tiers: everything for 90 days, then one per week, then one per month. */
export function pruneCheckpoints(now = new Date()): number {
  const metas = listCheckpoints().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const keep = new Set<string>();
  const seenBuckets = new Set<string>();
  for (const m of metas) {
    const days = (now.getTime() - m.createdAt.getTime()) / 86_400_000;
    if (days <= 90) {
      keep.add(m.name);
      continue;
    }
    const key =
      days <= 365
        ? `w${Math.floor(m.createdAt.getTime() / 604_800_000)}`
        : `m${m.createdAt.getUTCFullYear()}-${m.createdAt.getUTCMonth()}`;
    if (!seenBuckets.has(key)) {
      seenBuckets.add(key);
      keep.add(m.name);
    }
  }
  let removed = 0;
  for (const m of metas) {
    if (!keep.has(m.name)) {
      rmSync(join(dir(), `${m.name}.json.gz`), { force: true });
      removed++;
    }
  }
  return removed;
}