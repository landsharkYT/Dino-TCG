export const DECK_SIZE = 60;
export const COPY_LIMIT = 4;

export type DeckEntry = { slug: string; qty: number };

export type DeckState = Record<string, number>;

export type SavedDeck = {
  id: string;
  name: string;
  state: DeckState;
  updatedAt: number;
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

export function exportDeckJson(name: string, state: DeckState): string {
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
    if (slug && Number.isInteger(qty) && qty > 0 && qty <= COPY_LIMIT) {
      state[slug] = qty;
    }
  }
  return state;
}

export function validateDeck(state: DeckState, knownSlugs: Set<string>): DeckValidation {
  const errors: string[] = [];
  let total = 0;
  for (const [slug, qty] of Object.entries(state)) {
    if (qty <= 0) continue;
    total += qty;
    if (!knownSlugs.has(slug)) errors.push(`"${slug}" is no longer a public card`);
    if (qty > COPY_LIMIT) errors.push(`You can include at most ${COPY_LIMIT} copies of a card`);
  }
  return { total, errors, complete: total === DECK_SIZE };
}

export function addToDeck(state: DeckState, slug: string): DeckState {
  const qty = state[slug] ?? 0;
  if (qty >= COPY_LIMIT) return state;
  return { ...state, [slug]: qty + 1 };
}

export function removeFromDeck(state: DeckState, slug: string): DeckState {
  const qty = state[slug] ?? 0;
  if (qty <= 0) return state;
  const next = { ...state, [slug]: qty - 1 };
  if (next[slug] === 0) delete next[slug];
  return next;
}