import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildBackup } from "@/lib/backup";
import { writeCheckpoint } from "@/lib/backup-store";

export const BACKUP_DEBOUNCE_MS = 10 * 60_000;

const dirtyFile = () => {
  const d = process.env.BACKUP_DIR ?? join(process.cwd(), ".data", "backups");
  return join(d, ".dirty");
};

/**
 * Store the dirty flag on disk. Next.js can load server actions and route
 * handlers in separate module instances, and the file survives restarts.
 */
function isDirty(): boolean {
  return existsSync(dirtyFile());
}

let timer: NodeJS.Timeout | null = null;
let initialized = false;

/** Mark a designer change and schedule the debounced automatic checkpoint. */
export function markBackupDirty(): void {
  initBackupRuntime();
  mkdirSync(join(process.env.BACKUP_DIR ?? join(process.cwd(), ".data", "backups")), { recursive: true });
  writeFileSync(dirtyFile(), String(Date.now()));
  if (timer) return;
  timer = setTimeout(() => {
    void (async () => {
      timer = null;
      if (!isDirty()) return;
      try {
        await saveCheckpoint("auto");
      } catch (err) {
        console.error("auto-checkpoint failed:", err);
      }
    })();
  }, BACKUP_DEBOUNCE_MS);
}

export type CheckpointResult =
  | { ok: true; written: boolean; name?: string; cards: number; reason: string }
  | { ok: false; error: string };

/** Write a manual or automatic checkpoint only when content changed. */
export async function saveCheckpoint(reason: string): Promise<CheckpointResult> {
  if (reason !== "auto" && !isDirty()) {
    return { ok: false, error: "no_changes" };
  }
  try {
    const payload = await buildBackup({ fullVersionHistory: false });
    const name = writeCheckpoint(payload, reason);
    rmSync(dirtyFile(), { force: true });
    return { ok: true, written: true, name, cards: payload.cards.length, reason };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Prune old checkpoints once when the server process starts. */
export function initBackupRuntime(): void {
  if (initialized) return;
  initialized = true;
  try {
    void import("@/lib/backup-store").then(({ pruneCheckpoints }) => {
      const removed = pruneCheckpoints();
      if (removed > 0) console.log(`backup store: pruned ${removed} checkpoint(s)`);
    });
  } catch {
    /* non-fatal */
  }
}
