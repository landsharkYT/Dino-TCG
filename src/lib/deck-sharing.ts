import { z } from "zod";
import { accountEntrySchema, type AccountDeckEntry } from "./account-decks";
import { normalizeDeckName, type DeckState } from "./decklist";

export const SHARE_LIMIT = 128 * 1024;
export const SHARE_PENDING_KEY = "dinotcg_pending_share_v2";
export const INVALID_SHARE = "This share link is invalid or incomplete.";
export const LARGE_SHARE =
  "This deck is too large to share. Export it as JSON instead.";
const snapshotSchema = z
  .object({
    version: z.literal(2),
    name: z.string().max(40),
    entries: z.array(accountEntrySchema).min(1).max(500),
  })
  .refine(
    ({ entries }) => new Set(entries.map(entryKey)).size === entries.length,
  );
export type SharedDeck = Pick<
  z.infer<typeof snapshotSchema>,
  "name" | "entries"
>;
type PublicCard = { id: string; slug: string; name: string; cardType: string };
export type ShareResult =
  { ok: true; deck: SharedDeck } | { ok: false; error: string };
export function entryKey(entry: AccountDeckEntry) {
  return entry.cardId ? `card-${entry.cardId}` : `missing-${entry.slug}`;
}
export function encodeShare(deck: SharedDeck): string {
  const clean = snapshotSchema.parse({
    version: 2,
    name: normalizeDeckName(deck.name),
    entries: deck.entries,
  });
  const bytes = new TextEncoder().encode(JSON.stringify(clean));
  if (bytes.length > SHARE_LIMIT) throw new Error(LARGE_SHARE);
  const code =
    "v2." +
    btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  if (code.length > SHARE_LIMIT) throw new Error(LARGE_SHARE);
  return code;
}
export function decodeShare(
  code: string,
  cards: readonly PublicCard[],
): ShareResult {
  try {
    if (!code || code.length > SHARE_LIMIT) throw new Error();
    if (code.startsWith("v2.")) {
      const encoded = code.slice(3);
      if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error();
      const json = new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(
          atob(encoded.replaceAll("-", "+").replaceAll("_", "/")),
          (char) => char.charCodeAt(0),
        ),
      );
      const parsed = snapshotSchema.parse(JSON.parse(json));
      return { ok: true, deck: { name: parsed.name, entries: parsed.entries } };
    }
    const bySlug = new Map(cards.map((card) => [card.slug, card]));
    const parts = code.split(",");
    if (parts.length > 500) throw new Error();
    const entries = parts.map((part) => {
      const match = /^([A-Za-z0-9_-]{1,200}):([1-9][0-9]{0,2})$/.exec(part);
      if (!match) throw new Error();
      const card = bySlug.get(match[1]);
      return {
        cardId: card?.id ?? null,
        slug: match[1],
        name: card?.name ?? match[1],
        qty: Number(match[2]),
      };
    });
    const parsed = snapshotSchema.parse({
      version: 2,
      name: "Untitled deck",
      entries,
    });
    return { ok: true, deck: { name: parsed.name, entries: parsed.entries } };
  } catch {
    return { ok: false, error: INVALID_SHARE };
  }
}
export function resolvedShare(
  deck: SharedDeck,
  cards: readonly PublicCard[],
): SharedDeck {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return {
    name: deck.name,
    entries: deck.entries.map((entry) => {
      const card = entry.cardId ? byId.get(entry.cardId) : undefined;
      return card ? { ...entry, slug: card.slug, name: card.name } : entry;
    }),
  };
}
export function guestShareState(
  deck: SharedDeck,
  cards: readonly PublicCard[],
): DeckState {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return Object.fromEntries(
    deck.entries.map((entry) => {
      const card = entry.cardId ? byId.get(entry.cardId) : undefined;
      return [card?.slug ?? entryKey(entry), entry.qty];
    }),
  );
}
export function snapshotFromState(
  name: string,
  state: DeckState,
  cards: readonly PublicCard[],
  preserved: readonly AccountDeckEntry[] = [],
): SharedDeck {
  const byKey = new Map(
    cards.flatMap((card) => [
      [card.slug, card],
      [`card-${card.id}`, card],
    ]),
  );
  const old = new Map<string, AccountDeckEntry>();
  for (const entry of preserved) {
    old.set(entryKey(entry), entry);
    const current = entry.cardId
      ? cards.find((card) => card.id === entry.cardId)
      : undefined;
    if (current) old.set(current.slug, entry);
  }
  return {
    name: normalizeDeckName(name),
    entries: Object.entries(state)
      .filter(([, qty]) => qty > 0)
      .map(([key, qty]) => {
        const prior = old.get(key);
        const current = prior?.cardId
          ? cards.find((card) => card.id === prior.cardId)
          : byKey.get(key);
        if (prior)
          return current
            ? { ...prior, name: current.name, slug: current.slug, qty }
            : { ...prior, qty };
        return {
          cardId: current?.id ?? null,
          slug: current?.slug ?? key.replace(/^missing-/, ""),
          name: current?.name ?? key,
          qty,
        };
      }),
  };
}
export function shareURL(
  origin: string,
  basePath: string,
  deck: SharedDeck,
): string {
  const url = new URL(`${basePath}/builder`, origin);
  url.hash = "deck=" + encodeShare(deck);
  return url.href;
}
export function shareCodeAt(url: URL): string | null {
  const fragment = new URLSearchParams(url.hash.slice(1));
  return fragment.has("deck")
    ? fragment.get("deck")
    : url.searchParams.has("d")
      ? url.searchParams.get("d")
      : null;
}
export function shareReturnPath(): string | null {
  try {
    const code = sessionStorage.getItem(SHARE_PENDING_KEY);
    return code ? "/builder#deck=" + encodeURIComponent(code) : null;
  } catch {
    return null;
  }
}
