import { z } from "zod";
import { accountEntrySchema, type AccountDeckEntry } from "./account-decks";
export const DECK_SIZE = 60;
type DeckCard = { slug: string; name: string; cardType: string };

export function deckCopyLimit(cardType: string): number {
  return cardType === "dinosaur" ? 4 : 1;
}

export type DeckEntry = { slug: string; qty: number };

export type DeckState = Record<string, number>;

export type SavedDeck = {
  id: string;
  name: string;
  state: DeckState;
  updatedAt: number;
  entries?: AccountDeckEntry[];
};

export type DeckLibrary = {
  decks: SavedDeck[];
  lastActive: string;
};

export const MAX_DECK_NAME = 40;
export const DECK_EXPORT_MARKER = "dinotcg-deck";
export const MAX_IMPORT_BYTES = 64 * 1024;

export function createDeckId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `deck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeDeckName(name: string): string {
  const trimmed = name.trim().slice(0, MAX_DECK_NAME);
  return trimmed.length > 0 ? trimmed : "Untitled deck";
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "deck";
}

export function exportDeckJson(name: string, state: DeckState, entries?: AccountDeckEntry[]): string {
  if (entries) return JSON.stringify({ type: DECK_EXPORT_MARKER, version: 2, name: normalizeDeckName(name), entries });
  return JSON.stringify({
    type: DECK_EXPORT_MARKER,
    version: 1,
    name: normalizeDeckName(name),
    deck: encodeDeck(state),
  });
}

export function parseImportedDeck(raw: string):
  | { ok: true; deck: SavedDeck }
  | { ok: false; error: string } {
  if (raw.length > MAX_IMPORT_BYTES) return { ok: false, error: "File too large." };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Not a JSON file." };
  }
  if (typeof data !== "object" || data === null) return { ok: false, error: "Not a deck file." };
  const obj = data as Record<string, unknown>;
  if (obj.type !== DECK_EXPORT_MARKER) return { ok: false, error: "Not a deck file." };
  if (obj.version === 2) {
    const parsed = z.object({name:z.string().max(40),entries:z.array(accountEntrySchema).max(500)}).safeParse(obj);
    if (!parsed.success) return {ok:false,error:"Not a deck file."};
    return {ok:true,deck:{id:createDeckId(),name:normalizeDeckName(parsed.data.name),state:Object.fromEntries(parsed.data.entries.map(e=>[e.cardId ? `card-${e.cardId}` : `missing-${e.slug}`,e.qty])),entries:parsed.data.entries,updatedAt:Date.now()}};
  }
  if (obj.version !== 1) return { ok: false, error: "Unsupported deck file version." };
  if (typeof obj.name !== "string" || typeof obj.deck !== "string") {
    return { ok: false, error: "Deck file is missing data." };
  }
  const name = normalizeDeckName(obj.name);
  const state = parseDeck(obj.deck);
  if (Object.keys(state).length === 0) return { ok: false, error: "Deck file is empty." };
  return { ok: true, deck: { id: createDeckId(), name, state, updatedAt: Date.now() } };
}

export type DeckValidation = {
  total: number;
  errors: string[];
  complete: boolean;
};

export function encodeDeck(state: DeckState): string {
  return Object.entries(state)
    .filter(([, qty]) => qty > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slug, qty]) => `${slug}:${qty}`)
    .join(",");
}

export function parseDeck(code: string | undefined | null): DeckState {
  const state: DeckState = {};
  if (!code) return state;
  for (const part of code.split(",")) {
    const [slug, qtyStr] = part.split(":");
    const qty = Number(qtyStr);
    if (slug && Number.isSafeInteger(qty) && qty > 0) {
      state[slug] = qty;
    }
  }
  return state;
}

export function validateDeck(state: DeckState, catalog: ReadonlyMap<string, DeckCard>): DeckValidation {
  const errors: string[] = [];
  let total = 0;
  for (const [slug, qty] of Object.entries(state)) {
    if (!Number.isSafeInteger(qty) || qty < 0) {
      errors.push(`"${slug}" has an invalid quantity`);
      continue;
    }
    if (qty <= 0) continue;
    total += qty;
    const card = catalog.get(slug);
    if (!card) {
      errors.push(`"${slug}" is no longer a public card`);
      continue;
    }
    const limit = deckCopyLimit(card.cardType);
    if (qty > limit) errors.push(`${card.name}: maximum ${limit} ${limit === 1 ? "copy" : "copies"}`);
  }
  if (total > DECK_SIZE) errors.push(`Decks cannot exceed ${DECK_SIZE} cards`);
  return { total, errors, complete: total === DECK_SIZE };
}

export function addToDeck(state: DeckState, card: Pick<DeckCard, "slug" | "cardType">): DeckState {
  const { slug } = card;
  const qty = state[slug] ?? 0;
  if (qty >= deckCopyLimit(card.cardType)) return state;
  return { ...state, [slug]: qty + 1 };
}

export function removeFromDeck(state: DeckState, slug: string): DeckState {
  const qty = state[slug] ?? 0;
  if (qty <= 0) return state;
  const next = { ...state, [slug]: qty - 1 };
  if (next[slug] === 0) delete next[slug];
  return next;
}
