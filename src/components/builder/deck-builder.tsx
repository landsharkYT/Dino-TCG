"use client";

import { useEffect, useMemo, useState } from "react";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { CARD_TYPES } from "@/lib/schemas";
import {
  COPY_LIMIT,
  DECK_SIZE,
  addToDeck,
  encodeDeck,
  parseDeck,
  removeFromDeck,
  validateDeck,
  type DeckState,
} from "@/lib/decklist";
import type { DeckCatalogCard } from "@/db/queries";

const STORAGE_KEY = "dinotcg_decklist_v1";
const ZOOM_KEY = "dinotcg_builder_zoom_v1";

const ZOOM_LEVELS = [
  { label: "100%", cols: "grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-5" },
  { label: "125%", cols: "grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" },
  { label: "175%", cols: "grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" },
  { label: "250%", cols: "grid-cols-1 gap-3 sm:grid-cols-2" },
];

const inputCls =
  "w-full rounded border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

export function DeckBuilder({ cards }: { cards: DeckCatalogCard[] }) {
  const bySlug = useMemo(() => new Map(cards.map((c) => [c.slug, c])), [cards]);
  const knownSlugs = useMemo(() => new Set(cards.map((c) => c.slug)), [cards]);

  const [deck, setDeck] = useState<DeckState>({});
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [fromLink, setFromLink] = useState(false);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(2);

  useEffect(() => {
    const raw = localStorage.getItem(ZOOM_KEY);
    if (raw != null) {
      const savedZoom = Number(raw);
      if (Number.isInteger(savedZoom) && savedZoom >= 0 && savedZoom < ZOOM_LEVELS.length) {
        setZoom(savedZoom);
      }
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const shareCode = url.searchParams.get("d");
    let loaded: DeckState = {};
    let source: "link" | "local" = "local";

    if (shareCode) {
      loaded = parseDeck(shareCode);
      source = "link";
    } else {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          loaded = JSON.parse(saved) as DeckState;
        } catch {
          loaded = {};
        }
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeck(loaded);
    setFromLink(source === "link");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(ZOOM_KEY, String(zoom));
  }, [zoom, ready]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
    const code = encodeDeck(deck);
    const url = new URL(window.location.href);
    if (code) url.searchParams.set("d", code);
    else url.searchParams.delete("d");
    window.history.replaceState(null, "", url);
  }, [deck, ready]);

  const validation = useMemo(() => validateDeck(deck, knownSlugs), [deck, knownSlugs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((c) => {
      if (typeFilter && c.cardType !== typeFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.rulesText ?? "").toLowerCase().includes(q);
    });
  }, [cards, query, typeFilter]);

  const deckRows = useMemo(() => {
    return Object.entries(deck)
      .filter(([, qty]) => qty > 0)
      .map(([slug, qty]) => ({ card: bySlug.get(slug), slug, qty }))
      .filter((r): r is { card: DeckCatalogCard; slug: string; qty: number } => !!r.card)
      .sort((a, b) => a.card.name.localeCompare(b.card.name));
  }, [deck, bySlug]);

  const copyLink = async () => {
    const url = new URL(window.location.href);
    const code = encodeDeck(deck);
    if (code) url.searchParams.set("d", code);
    else url.searchParams.delete("d");
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const status = validation.errors.length > 0 ? "invalid" : validation.total === DECK_SIZE ? "legal" : "unfinished";

  const stats = useMemo(() => {
    const byType = new Map<string, number>();
    const byCost = new Map<number, number>();
    let unique = 0;
    for (const [slug, qty] of Object.entries(deck)) {
      if (qty <= 0) continue;
      const card = bySlug.get(slug);
      if (!card) continue;
      unique += 1;
      byType.set(card.cardType, (byType.get(card.cardType) ?? 0) + qty);
      byCost.set(card.biomassCost, (byCost.get(card.biomassCost) ?? 0) + qty);
    }
    return { byType, byCost, unique };
  }, [deck, bySlug]);

  const maxCost = useMemo(() => Math.max(0, ...cards.map((c) => c.biomassCost)), [cards]);
  const maxCostBar = useMemo(
    () => Math.max(1, ...Array.from(stats.byCost.values()).filter((n) => n > 0)),
    [stats.byCost],
  );

  const typeLabels: Record<string, string> = {
    dinosaur: "Dinosaurs",
    instant: "Instants",
    adaptation: "Adaptations",
    phenomenon: "Phenomena",
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div>
        <div className="mb-3 grid grid-cols-2 gap-3">
          <input
            className={inputCls}
            placeholder="Search the pool…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {["", ...CARD_TYPES].map((t) => {
            const active = typeFilter === t;
            return (
              <button
                key={t || "all"}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={
                  active
                    ? "rounded bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#1d2126]"
                    : "rounded border border-line px-2.5 py-1 text-xs text-mute hover:bg-white/5 hover:text-ink"
                }
              >
                {t ? t[0].toUpperCase() + t.slice(1) : "All"}
              </button>
            );
          })}
        </div>

        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0, z - 1))}
              disabled={zoom === 0}
              aria-label="Make cards smaller"
              className="h-7 w-7 rounded border border-line text-sm text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
            >
              −
            </button>
            <span className="w-12 text-center text-xs font-semibold text-ink">{ZOOM_LEVELS[zoom].label}</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1))}
              disabled={zoom === ZOOM_LEVELS.length - 1}
              aria-label="Make cards bigger"
              className="h-7 w-7 rounded border border-line text-sm text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
            >
              +
            </button>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-faint">Card size</span>
        </div>

        <ul className={`grid ${ZOOM_LEVELS[zoom].cols}`}>
          {filtered.map((c) => {
            const qty = deck[c.slug] ?? 0;
            const atLimit = qty >= COPY_LIMIT;
            return (
              <li key={c.slug}>
                <div className="group">
                  <button
                    type="button"
                    onClick={() => setDeck((s) => addToDeck(s, c.slug))}
                    aria-label={`Add ${c.name}`}
                    aria-disabled={atLimit}
                    title={atLimit ? `${c.name} — 4 copies max` : `Add ${c.name}`}
                    className={`relative block w-full overflow-hidden rounded-md border bg-panel transition ${
                      atLimit ? "border-line opacity-50" : "border-line hover:border-line-strong"
                    }`}
                  >
                    <CardFaceSvg card={c as CardFace} className="block w-full" />
                    {qty > 0 && (
                      <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        ×{qty}
                      </span>
                    )}
                    {atLimit && (
                      <span className="absolute left-1 top-1 rounded bg-black/70 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                        max
                      </span>
                    )}
                  </button>
                  {qty > 0 && (
                    <button
                      type="button"
                      onClick={() => setDeck((s) => removeFromDeck(s, c.slug))}
                      aria-label={`Remove one ${c.name}`}
                      className="mt-1 w-full rounded border border-line py-0.5 text-[10px] text-mute hover:bg-white/5 hover:text-danger"
                    >
                      remove one
                    </button>
                  )}
                </div>
                <p className="mt-1 truncate px-0.5 text-[11px] text-ink">
                  {c.name} <span className="text-faint">· {c.biomassCost}</span>
                </p>
              </li>
            );
          })}
          {filtered.length === 0 && <p className="py-8 text-center text-sm text-mute">No cards match.</p>}
        </ul>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <div className="rounded-lg border border-line bg-panel p-3">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-faint">Decklist</p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                status === "legal"
                  ? "bg-accent/15 text-accent"
                  : status === "unfinished"
                    ? "bg-[#c9a227]/15 text-[#d8b53f]"
                    : "bg-danger/15 text-danger"
              }`}
            >
              {ready ? `${validation.total}/${DECK_SIZE}` : "…"}
            </span>
          </div>

          {ready && validation.errors.length > 0 && (
            <ul className="mb-3 space-y-1 rounded border border-danger/40 bg-danger/10 p-2 text-xs text-danger">
              {validation.errors.slice(0, 5).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
          {ready && validation.errors.length === 0 && (
            <p className="mb-3 text-xs text-faint">
              {validation.total === DECK_SIZE
                ? "Legal decklist — exactly 60 cards, no more than 4 of any card."
                : `Add ${DECK_SIZE - validation.total} more card${DECK_SIZE - validation.total === 1 ? "" : "s"} to reach 60.`}
            </p>
          )}

          {deckRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-mute">Your decklist is empty. Add cards from the pool.</p>
          ) : (
            <ul className="max-h-96 space-y-1 overflow-y-auto pr-1">
              {deckRows.map((r) => (
                <li key={r.slug} className="flex items-center gap-2 text-sm">
                  <span className="w-6 shrink-0 text-right text-mute">{r.qty}</span>
                  <button
                    onClick={() => setDeck((s) => addToDeck(s, r.slug))}
                    disabled={r.qty >= COPY_LIMIT}
                    aria-label={`Increase ${r.card.name}`}
                    className="text-faint hover:text-ink disabled:opacity-30"
                  >
                    +
                  </button>
                  <span className="min-w-0 flex-1 truncate text-ink">{r.card.name}</span>
                  <button
                    onClick={() => setDeck((s) => removeFromDeck(s, r.slug))}
                    aria-label={`Remove ${r.card.name}`}
                    className="text-faint hover:text-danger"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          {ready && deckRows.length > 0 && (
            <div className="mt-4 space-y-3 border-t border-line pt-4">
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-faint">
                  Card types · {stats.unique} unique
                </p>
                <ul className="space-y-1">
                  {CARD_TYPES.map((t) => {
                    const n = stats.byType.get(t) ?? 0;
                    if (n === 0 && stats.unique === 0) return null;
                    return (
                      <li key={t} className="flex items-center gap-2 text-xs">
                        <span className="w-24 shrink-0 text-mute">{typeLabels[t]}</span>
                        <div className="h-3 flex-1 overflow-hidden rounded bg-field">
                          <div
                            className={`h-full ${t === "dinosaur" ? "bg-emerald-600" : t === "instant" ? "bg-yellow-600" : t === "adaptation" ? "bg-sky-600" : "bg-purple-600"}`}
                            style={{ width: n === 0 ? "0%" : `${(n / DECK_SIZE) * 100}%` }}
                          />
                        </div>
                        <span className="w-6 text-right text-mute">{n}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-faint">Biomass curve</p>
                <div className="flex items-end gap-1">
                  {Array.from({ length: maxCost + 1 }, (_, cost) => {
                    const n = stats.byCost.get(cost) ?? 0;
                    return (
                      <div key={cost} className="flex flex-1 flex-col items-center gap-0.5" title={`${cost} biomass: ${n}`}>
                        <div
                          className={`w-full rounded-t ${n > 0 ? "bg-mute" : "bg-field"}`}
                          style={{ height: `${n === 0 ? 2 : Math.max(4, (n / maxCostBar) * 32)}px` }}
                        />
                        <span className="text-[9px] text-faint">{cost}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <button
            onClick={copyLink}
            className="mt-4 w-full rounded bg-[#d7dbe0] px-4 py-2 text-sm font-semibold text-[#1d2126] hover:bg-white"
          >
            {copied ? "Link copied" : "Copy share link"}
          </button>
          <p className="mt-2 text-center text-[10px] text-faint">
            {fromLink
              ? "This deck came from a link and is saved in this browser."
              : "Saved in this browser; the URL is your share link. Cards changed or hidden by the designer are dropped on load."}
          </p>
        </div>
      </div>
    </div>
  );
}