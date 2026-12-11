import { z } from "zod";
import { normalizeDeckName, type DeckState } from "./decklist";

export const MAX_ACCOUNT_DECKS = 100;
export const accountEntrySchema = z.object({
  cardId: z.uuid().nullable(),
  slug: z.string().min(1).max(200),
  name: z.string().min(1).max(300),
  qty: z.number().int().min(1).max(999),
});
export type AccountDeckEntry = z.infer<typeof accountEntrySchema>;
export const deckDraftSchema = z.object({
  id: z.uuid().optional(),
  createId: z.uuid().optional(),
  revision: z.number().int().positive().optional(),
  name: z.string().max(40),
  entries: z
    .array(accountEntrySchema)
    .max(500)
    .refine(
      (entries) =>
        new Set(entries.map((entry) => entry.cardId ?? `missing:${entry.slug}`))
          .size === entries.length,
    ),
  sourceId: z.string().max(100).nullish(),
});
export type AccountDeckDraft = z.infer<typeof deckDraftSchema>;
export const accountDeckSchema = deckDraftSchema.extend({
  id: z.uuid(),
  revision: z.number().int().positive(),
  updatedAt: z.iso.datetime(),
  sourceId: z.string().nullable(),
});
export type AccountDeck = z.infer<typeof accountDeckSchema>;
export const deckReplySchema = z.union([
  z.object({ deck: accountDeckSchema }),
  z.object({ decks: z.array(accountDeckSchema) }),
  z.object({ ok: z.literal(true) }),
]);
export function deckEntriesToState(entries: AccountDeckEntry[]): DeckState {
  return Object.fromEntries(
    entries.map((entry) => [
      entry.cardId ? `card-${entry.cardId}` : `missing-${entry.slug}`,
      entry.qty,
    ]),
  );
}
export function accountDraftKey(userId: string) {
  return `dinotcg_account_draft:${userId}`;
}
export function normalizedAccountDraft(draft: AccountDeckDraft) {
  return { ...draft, name: normalizeDeckName(draft.name) };
}

export function accountDraftFingerprint(
  draft: AccountDeckDraft | null,
): string {
  if (!draft) return "";
  return JSON.stringify([
    draft.id ?? null,
    draft.revision ?? null,
    normalizeDeckName(draft.name),
    draft.entries
      .map((entry) => [entry.cardId, entry.slug, entry.name, entry.qty])
      .sort((a, b) => String(a[0] ?? a[1]).localeCompare(String(b[0] ?? b[1]))),
  ]);
}
