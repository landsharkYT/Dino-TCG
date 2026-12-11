import { randomUUID } from "node:crypto";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./client";
import { cardBulkOperations, cardFeatures, cards, cardVersions, dinosaurCards, features } from "./schema";
import { cardRevision } from "./card-revision";
import type { BulkCardsInput, BulkCardsResult, BulkCardsSuccess } from "@/lib/bulk-cards";

class StaleSelection extends Error {}
class InvalidRequest extends Error {}
function databaseCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  if ("code" in error && typeof error.code === "string") return error.code;
  return "cause" in error ? databaseCode(error.cause) : null;
}

export async function executeBulkCards(userId: string, input: BulkCardsInput): Promise<BulkCardsResult> {
  const request = { ...input, selection: [...input.selection].sort((a, b) => a.id.localeCompare(b.id)) };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.transaction(async tx => {
        await tx.execute(sql`SET LOCAL synchronous_commit = on`);
        const inserted = await tx.insert(cardBulkOperations).values({ id: request.requestId, userId, request }).onConflictDoNothing().returning({ id: cardBulkOperations.id });
        if (!inserted.length) {
          const [prior] = await tx.select().from(cardBulkOperations).where(eq(cardBulkOperations.id, request.requestId));
          if (!prior || prior.userId !== userId || JSON.stringify(prior.request.selection) !== JSON.stringify(request.selection) || prior.request.operation !== request.operation || (prior.request.operation === "status" && (request.operation !== "status" || prior.request.target !== request.target))) throw new InvalidRequest("This request ID was already used for another action.");
          if (!prior.result) throw new Error("Incomplete bulk action record");
          return prior.result;
        }
        const ids = request.selection.map(row => row.id);
        const locked = await tx.select().from(cards).where(inArray(cards.id, ids)).orderBy(asc(cards.id)).for("update");
        const revisions = await tx.select({ id: cards.id, revision: cardRevision }).from(cards).where(inArray(cards.id, ids));
        if (locked.length !== ids.length || request.selection.some(row => revisions.find(current => current.id === row.id)?.revision !== row.revision)) throw new StaleSelection("A selected card changed or was deleted. Review the refreshed list and select the cards again. Nothing was changed.");

        const selectedIds: string[] = [];
        let affected = 0;
        let skipped = 0;
        if (request.operation === "delete") {
          await tx.delete(cards).where(inArray(cards.id, ids));
          affected = locked.length;
        } else {
          for (const source of locked) {
            if (request.operation === "status" && source.status === request.target) { skipped++; selectedIds.push(source.id); continue; }
            const [dinosaur] = await tx.select().from(dinosaurCards).where(eq(dinosaurCards.cardId, source.id));
            const links = await tx.select().from(cardFeatures).where(eq(cardFeatures.cardId, source.id));
            if (request.operation === "duplicate") {
              const { id: sourceId, createdAt, updatedAt, ...content } = source;
              void sourceId; void createdAt; void updatedAt;
              const [copy] = await tx.insert(cards).values({ ...content, name: `${source.name} (copy)`, slug: `${source.slug}-copy-${randomUUID()}`, status: "draft" }).returning({ id: cards.id });
              if (dinosaur) await tx.insert(dinosaurCards).values({ ...dinosaur, cardId: copy.id });
              if (links.length) await tx.insert(cardFeatures).values(links.map(link => ({ ...link, cardId: copy.id })));
              selectedIds.push(copy.id);
            } else {
              const faceFeatures = await tx.select({ name: features.name, value: cardFeatures.value }).from(cardFeatures).innerJoin(features, eq(cardFeatures.featureId, features.id)).where(eq(cardFeatures.cardId, source.id));
              const [number] = await tx.select({ value: sql<number>`coalesce(max(${cardVersions.versionNumber}), 0) + 1` }).from(cardVersions).where(eq(cardVersions.cardId, source.id));
              await tx.insert(cardVersions).values({ cardId: source.id, versionNumber: number.value, trigger: "status_transition", note: `${source.status} → ${request.target}`, data: { ...source, dinosaur: dinosaur ?? null, features: faceFeatures } });
              await tx.update(cards).set({ status: request.target, updatedAt: new Date() }).where(eq(cards.id, source.id));
              selectedIds.push(source.id);
            }
            affected++;
          }
        }
        const result: BulkCardsSuccess = { ok: true, operation: request.operation, affected, skipped, selectedIds };
        await tx.update(cardBulkOperations).set({ result }).where(eq(cardBulkOperations.id, request.requestId));
        return result;
      }, { isolationLevel: "serializable" });
    } catch (error) {
      if (error instanceof StaleSelection) return { ok: false, code: "stale", error: error.message };
      if (error instanceof InvalidRequest) return { ok: false, code: "invalid", error: error.message };
      const code = databaseCode(error);
      if (["40001", "40P01", "23505"].includes(code ?? "") && attempt < 2) continue;
      if (!code || !(code.startsWith("23") || code.startsWith("42") || ["40001", "40P01", "P0001"].includes(code))) {
        return { ok: false, code: "uncertain", error: "The database result could not be confirmed. Retry the same request to safely check its result." };
      }
      return { ok: false, code: "failed", error: "The batch could not complete. Nothing was changed. Try again." };
    }
  }
  return { ok: false, code: "failed", error: "The batch could not complete. Nothing was changed." };
}
