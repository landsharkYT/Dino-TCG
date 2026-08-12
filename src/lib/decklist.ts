export const DECK_SIZE = 60;
export const COPY_LIMIT = 4;

export type DeckEntry = { slug: string; qty: number };

export type DeckState = Record<string, number>;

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