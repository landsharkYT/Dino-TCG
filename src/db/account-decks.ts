import { and, eq, ne, inArray, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { accountDecks, cards, users } from "./deferred-account-schema";
import {
  MAX_ACCOUNT_DECKS,
  normalizedAccountDraft,
  accountDraftFingerprint,
  type AccountDeckDraft,
} from "@/lib/account-decks";

export class DeckWriteError extends Error {
  constructor(public code: "conflict" | "missing" | "capacity" | "duplicate") {
    super(code);
  }
}
export function accountDeckStore<TResult extends PgQueryResultHKT>(
  db: PgDatabase<TResult>,
) {
  return {
    async list(userId: string) {
      return db
        .select()
        .from(accountDecks)
        .where(eq(accountDecks.userId, userId))
        .orderBy(accountDecks.updatedAt);
    },
    async save(userId: string, input: AccountDeckDraft) {
      const draft = normalizedAccountDraft(input);
      return db.transaction(async (tx) => {
        await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, userId))
          .for("update");
        const lookupId = draft.id ?? draft.createId;
        const existing = lookupId
          ? (
              await tx
                .select()
                .from(accountDecks)
                .where(
                  and(
                    eq(accountDecks.id, lookupId),
                    eq(accountDecks.userId, userId),
                  ),
                )
                .for("update")
            )[0]
          : undefined;
        if (draft.id && !existing) throw new DeckWriteError("missing");
        if (existing && draft.id && existing.revision !== draft.revision)
          throw new DeckWriteError("conflict");
        if (!existing) {
          const [{ count }] = await tx
            .select({ count: sql<number>`count(*)::int` })
            .from(accountDecks)
            .where(eq(accountDecks.userId, userId));
          if (count >= MAX_ACCOUNT_DECKS) throw new DeckWriteError("capacity");
        }
        const ids = draft.entries.flatMap((e) => (e.cardId ? [e.cardId] : []));
        const current = ids.length
          ? await tx
              .select({ id: cards.id, slug: cards.slug, name: cards.name })
              .from(cards)
              .where(and(inArray(cards.id, ids), ne(cards.status, "draft")))
          : [];
        const byId = new Map(current.map((card) => [card.id, card]));
        const entries = draft.entries.map((entry) => {
          const card = entry.cardId ? byId.get(entry.cardId) : undefined;
          return card ? { ...entry, slug: card.slug, name: card.name } : entry;
        });
        if (existing && !draft.id) {
          if (
            existing.revision === 1 &&
            accountDraftFingerprint({
              ...draft,
              entries,
              id: undefined,
              revision: undefined,
            }) ===
              accountDraftFingerprint({
                ...existing,
                id: undefined,
                revision: undefined,
              })
          )
            return existing;
          throw new DeckWriteError("conflict");
        }
        if (existing)
          return (
            await tx
              .update(accountDecks)
              .set({
                name: draft.name,
                entries,
                revision: existing.revision + 1,
                updatedAt: new Date(),
              })
              .where(eq(accountDecks.id, existing.id))
              .returning()
          )[0];
        return (
          await tx
            .insert(accountDecks)
            .values({
              id: draft.createId,
              userId,
              name: draft.name,
              entries,
              sourceId: draft.sourceId,
            })
            .returning()
        )[0];
      });
    },
    async import(
      userId: string,
      drafts: AccountDeckDraft[],
      allowCopies: boolean,
    ) {
      return db.transaction(async (tx) => {
        await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, userId))
          .for("update");
        const existing = await tx
          .select({ sourceId: accountDecks.sourceId })
          .from(accountDecks)
          .where(eq(accountDecks.userId, userId));
        if (existing.length + drafts.length > MAX_ACCOUNT_DECKS)
          throw new DeckWriteError("capacity");
        if (
          !allowCopies &&
          drafts.some(
            (d) =>
              d.sourceId && existing.some((e) => e.sourceId === d.sourceId),
          )
        )
          throw new DeckWriteError("duplicate");
        return tx
          .insert(accountDecks)
          .values(
            drafts.map((d) => ({
              userId,
              name: normalizedAccountDraft(d).name,
              entries: d.entries,
              sourceId: d.sourceId,
            })),
          )
          .returning();
      });
    },
    async remove(userId: string, id: string) {
      const deleted = await db
        .delete(accountDecks)
        .where(and(eq(accountDecks.id, id), eq(accountDecks.userId, userId)))
        .returning({ id: accountDecks.id });
      if (!deleted.length) throw new DeckWriteError("missing");
    },
  };
}
