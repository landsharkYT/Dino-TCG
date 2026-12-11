import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "./client";
import { cards, editorArtSessions } from "./schema";
import { EDITOR_ART_LEASE_MS } from "@/lib/editor-art-session";

type ArtTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockArtStorage(tx: ArtTransaction, mode: "upload" | "cleanup") {
  await tx.execute(mode === "upload"
    ? sql`SELECT pg_advisory_xact_lock_shared(66840222)`
    : sql`SELECT pg_advisory_xact_lock(66840222)`);
}

export async function protectEditorArt(userId: string, sessionId: string, urls: string[], writer: Pick<typeof db, "insert"> = db) {
  const expiresAt = new Date(Date.now() + EDITOR_ART_LEASE_MS);
  const [row] = await writer.insert(editorArtSessions).values({ id: sessionId, userId, urls, expiresAt })
    .onConflictDoUpdate({
      target: editorArtSessions.id,
      set: { urls: sql`ARRAY(SELECT DISTINCT value FROM unnest(${editorArtSessions.urls} || ${sql.param(urls)}::text[]) AS value)`, expiresAt },
      setWhere: eq(editorArtSessions.userId, userId),
    }).returning({ expiresAt: editorArtSessions.expiresAt });
  if (!row) throw new Error("This editing session belongs to another account.");
  return row.expiresAt.getTime();
}
export async function endEditorArtSession(userId: string, sessionId: string) {
  await db.delete(editorArtSessions).where(and(eq(editorArtSessions.id, sessionId), eq(editorArtSessions.userId, userId)));
}
export async function protectedArtUrls(tx: ArtTransaction) {
  const now = new Date();
  await tx.delete(editorArtSessions).where(lt(editorArtSessions.expiresAt, now));
  const sessions = await tx.select({ urls: editorArtSessions.urls }).from(editorArtSessions).where(gt(editorArtSessions.expiresAt, now));
  const rows = await tx.select({ url: cards.artUrl }).from(cards);
  return [...new Set([...sessions.flatMap(row => row.urls), ...rows.flatMap(row => row.url ? [row.url] : [])])];
}
