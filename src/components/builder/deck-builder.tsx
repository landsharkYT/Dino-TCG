"use client";

import { useEffect, useMemo, useState } from "react";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { CardZoomBar, useCardZoom } from "@/components/cards/card-zoom";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dropdown } from "@/components/ui/dropdown";
import { DEFAULT_SORT, SORT_DEFAULT_DIR, SORT_KEYS, SORT_LABELS, flipDir, type SortKey } from "@/lib/card-sort";
import { CARD_TYPES } from "@/lib/schemas";
import {
  COPY_LIMIT,
  DECK_SIZE,
  MAX_DECK_NAME,
  MAX_IMPORT_BYTES,
  addToDeck,
  createDeckId,
  encodeDeck,
  exportDeckJson,
  normalizeDeckName,
  parseDeck,
  parseImportedDeck,
  removeFromDeck,
  sanitizeFilename,
  validateDeck,
  type DeckLibrary,
  type DeckState,
  type SavedDeck,
} from "@/lib/decklist";
import type { DeckCatalogCard } from "@/db/queries";

const STORAGE_KEY = "dinotcg_decks_v1";
const LEGACY_KEY = "dinotcg_decklist_v1";
const MARKER_KEY = "dinotcg_deck_marker";
const ZOOM_KEY = "dinotcg_builder_zoom_v1";

const inputCls =
  "w-full rounded border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

function sanitizeLibrary(raw: unknown): DeckLibrary {
  if (!raw || typeof raw !== "object") return emptyLibrary();
  const obj = raw as Record<string, unknown>;
  const decks = Array.isArray(obj.decks)
    ? obj.decks.filter(
        (d): d is SavedDeck =>
          !!d &&
          typeof d === "object" &&
          typeof (d as SavedDeck).id === "string" &&
          typeof (d as SavedDeck).name === "string" &&
          typeof (d as SavedDeck).state === "object" &&
          (d as SavedDeck).updatedAt === (d as SavedDeck).updatedAt,
      )
    : [];
  if (decks.length === 0) return emptyLibrary();
  const lastActive =
    typeof obj.lastActive === "string" && decks.some((d) => d.id === obj.lastActive) ? obj.lastActive : decks[0].id;
  return { decks, lastActive };
}

function emptyLibrary(): DeckLibrary {
  return {
    decks: [{ id: createDeckId(), name: "Untitled deck", state: {}, updatedAt: Date.now() }],
    lastActive: "",
  };
}

function deckTotal(state: DeckState): number {
  return Object.values(state).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export function DeckBuilder({ cards }: { cards: DeckCatalogCard[] }) {
  const bySlug = useMemo(() => new Map(cards.map((c) => [c.slug, c])), [cards]);
  const knownSlugs = useMemo(() => new Set(cards.map((c) => c.slug)), [cards]);

  const [library, setLibrary] = useState<DeckLibrary | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [unsavedDeck, setUnsavedDeck] = useState<DeckState | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [clearedWarning, setClearedWarning] = useState(false);
  const [importError, setImportError] = useState("");
  const [confirm, setConfirm] = useState<null | "delete" | "discard">(null);
  const [dragOver, setDragOver] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [poolSort, setPoolSort] = useState<SortKey>(DEFAULT_SORT);
  const [poolInverted, setPoolInverted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const { zoom, level, zoomOut, zoomIn } = useCardZoom(ZOOM_KEY);

  useEffect(() => {
    const url = new URL(window.location.href);
    const shareCode = url.searchParams.get("d");

    let lib: DeckLibrary | null = null;
    let storedDeckCount = -1;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as unknown;
        storedDeckCount = Array.isArray((parsed as Record<string, unknown> | null)?.decks)
          ? ((parsed as { decks: unknown[] }).decks.length)
          : 0;
        lib = sanitizeLibrary(parsed);
      } catch {
        storedDeckCount = 0;
      }
    }

    if (!lib) {
      let migrated: DeckState = {};
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        try {
          const parsed = JSON.parse(legacy) as unknown;
          if (parsed && typeof parsed === "object") migrated = parsed as DeckState;
        } catch {
          migrated = {};
        }
      }
      localStorage.removeItem(LEGACY_KEY);
      const hasCards = Object.keys(migrated).length > 0;
      lib = {
        decks: [{ id: createDeckId(), name: hasCards ? "First deck" : "Untitled deck", state: migrated, updatedAt: Date.now() }],
        lastActive: "",
      };
    }

    if (document.cookie.includes(`${MARKER_KEY}=1`) && storedDeckCount <= 0) setClearedWarning(true);

    if (shareCode) {
      const linkDeck = parseDeck(shareCode);
      setActiveId(null);
      setUnsavedDeck(Object.keys(linkDeck).length > 0 ? linkDeck : {});
    } else {
      const active = lib.decks.find((d) => d.id === lib.lastActive) ?? lib.decks[0];
      setActiveId(active.id);
      setUnsavedDeck(null);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLibrary(lib);
    setReady(true);
  }, []);

  const activeDeck = useMemo(() => {
    if (!library) return {} as DeckState;
    if (activeId === null) return unsavedDeck ?? {};
    return library.decks.find((d) => d.id === activeId)?.state ?? {};
  }, [library, activeId, unsavedDeck]);

  const activeDeckRawName = useMemo(() => {
    if (!library || activeId === null) return "";
    return library.decks.find((d) => d.id === activeId)?.name ?? "";
  }, [library, activeId]);

  const activeDeckName = normalizeDeckName(activeDeckRawName);

  useEffect(() => {
    if (!ready || !library) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    document.cookie = `${MARKER_KEY}=1; path=/; max-age=63072000; samesite=lax`;
    const code = encodeDeck(activeDeck);
    const url = new URL(window.location.href);
    if (code) url.searchParams.set("d", code);
    else url.searchParams.delete("d");
    window.history.replaceState(null, "", url);
  }, [library, activeDeck, ready]);

  const mutateDeck = (fn: (s: DeckState) => DeckState) => {
    if (activeId === null) {
      const id = createDeckId();
      setLibrary((lib) => ({
        decks: [...(lib ?? { decks: [], lastActive: "" }).decks, { id, name: "Untitled deck", state: fn(unsavedDeck ?? {}), updatedAt: Date.now() }],
        lastActive: id,
      }));
      setActiveId(id);
      setUnsavedDeck(null);
    } else {
      setLibrary((lib) => ({
        ...lib,
        decks: (lib ?? { decks: [], lastActive: "" }).decks.map((d) => (d.id === activeId ? { ...d, state: fn(d.state), updatedAt: Date.now() } : d)),
        lastActive: activeId,
      }));
    }
  };

  const setNameRaw = (raw: string) => {
    const name = raw.slice(0, MAX_DECK_NAME);
    if (activeId === null) {
      const id = createDeckId();
      setLibrary((lib) => ({
        decks: [...(lib ?? { decks: [], lastActive: "" }).decks, { id, name, state: unsavedDeck ?? {}, updatedAt: Date.now() }],
        lastActive: id,
      }));
      setActiveId(id);
      setUnsavedDeck(null);
    } else if (library) {
      setLibrary((lib) => ({
        ...lib,
        decks: (lib ?? { decks: [], lastActive: "" }).decks.map((d) => (d.id === activeId ? { ...d, name } : d)),
        lastActive: activeId,
      }));
    }
  };

  const selectDeck = (id: string) => {
    setActiveId(id);
    setUnsavedDeck(null);
    setLibrary((lib) => ({ ...(lib ?? { decks: [], lastActive: "" }), lastActive: id }));
    setMenuOpen(false);
  };

  const newDeck = () => {
    const id = createDeckId();
    setLibrary((lib) => ({
      decks: [...(lib ?? { decks: [], lastActive: "" }).decks, { id, name: "Untitled deck", state: {}, updatedAt: Date.now() }],
      lastActive: id,
    }));
    setActiveId(id);
    setUnsavedDeck(null);
    setMenuOpen(false);
  };

  const duplicateDeck = () => {
    const id = createDeckId();
    const copyName = normalizeDeckName(`Copy of ${activeDeckName}`);
    setLibrary((lib) => ({
      decks: [...(lib ?? { decks: [], lastActive: "" }).decks, { id, name: copyName, state: { ...activeDeck }, updatedAt: Date.now() }],
      lastActive: id,
    }));
    setActiveId(id);
    setUnsavedDeck(null);
    setMenuOpen(false);
  };

  const deleteDeck = () => {
    if (!library) return;
    setConfirm(activeId === null ? "discard" : "delete");
  };

  const discardLinkDeck = () => {
    if (!library) return;
    setUnsavedDeck(null);
    setActiveId(library.decks.find((d) => d.id === library.lastActive)?.id ?? library.decks[0].id);
  };

  const doDeleteDeck = () => {
    if (!library) return;
    let decks = library.decks.filter((d) => d.id !== activeId);
    if (decks.length === 0) decks = [{ id: createDeckId(), name: "Untitled deck", state: {}, updatedAt: Date.now() }];
    const nextActive =
      library.lastActive === activeId
        ? decks[decks.length - 1].id
        : (decks.find((d) => d.id === library.lastActive)?.id ?? decks[0].id);
    setActiveId(nextActive);
    setLibrary({ decks, lastActive: nextActive });
  };

  const exportDeck = () => {
    const json = exportDeckJson(activeDeckName, activeDeck);
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${sanitizeFilename(activeDeckName)}.dinodeck.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError("File too large (max 64 KB).");
      return;
    }
    const parsed = parseImportedDeck(await file.text());
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setImportError("");
    setLibrary((lib) => ({ decks: [...(lib ?? { decks: [], lastActive: "" }).decks, parsed.deck], lastActive: parsed.deck.id }));
    setActiveId(parsed.deck.id);
    setUnsavedDeck(null);
    setMenuOpen(false);
  };

  const onDropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void importFile(e.dataTransfer.files?.[0]);
  };

  const effDir = poolInverted ? flipDir(SORT_DEFAULT_DIR[poolSort]) : SORT_DEFAULT_DIR[poolSort];

  const validation = useMemo(() => validateDeck(activeDeck, knownSlugs), [activeDeck, knownSlugs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const k = effDir === "asc" ? 1 : -1;
    const miss = effDir === "asc" ? 9999 : 0;
    const num = (c: DeckCatalogCard, key: "size" | "atk" | "hp") => c.dinosaur?.[key] ?? miss;
    return cards
      .filter((c) => {
        if (typeFilter && c.cardType !== typeFilter) return false;
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || (c.rulesText ?? "").toLowerCase().includes(q);
      })
      .sort((a, b) => {
        switch (poolSort) {
          case "name":
            return k * a.name.localeCompare(b.name);
          case "type":
            return k * a.cardType.localeCompare(b.cardType);
          case "cost":
            return k * (a.biomassCost - b.biomassCost);
          case "created":
            return k * (+new Date(a.createdAt) - +new Date(b.createdAt));
          case "edited":
            return k * (+new Date(a.updatedAt) - +new Date(b.updatedAt));
          case "size":
          case "atk":
          case "hp":
            return k * (num(a, poolSort) - num(b, poolSort));
          default:
            return 0;
        }
      });
  }, [cards, query, typeFilter, poolSort, effDir]);

  const deckRows = useMemo(() => {
    return Object.entries(activeDeck)
      .filter(([, qty]) => qty > 0)
      .map(([slug, qty]) => ({ card: bySlug.get(slug), slug, qty }))
      .filter((r): r is { card: DeckCatalogCard; slug: string; qty: number } => !!r.card)
      .sort((a, b) => a.card.name.localeCompare(b.card.name));
  }, [activeDeck, bySlug]);

  const copyLink = async () => {
    const url = new URL(window.location.href);
    const code = encodeDeck(activeDeck);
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
    for (const [slug, qty] of Object.entries(activeDeck)) {
      if (qty <= 0) continue;
      const card = bySlug.get(slug);
      if (!card) continue;
      unique += 1;
      byType.set(card.cardType, (byType.get(card.cardType) ?? 0) + qty);
      byCost.set(card.biomassCost, (byCost.get(card.biomassCost) ?? 0) + qty);
    }
    return { byType, byCost, unique };
  }, [activeDeck, bySlug]);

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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-4 lg:self-start">
        <div
          data-dropzone="deck"
          className="relative rounded-lg border border-line bg-panel p-3"
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragOver) setDragOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
          }}
          onDrop={onDropFile}
        >
          {dragOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-lg border-2 border-dashed border-line-strong bg-canvas/70">
              <p className="rounded-md bg-panel px-3 py-2 text-sm font-semibold text-ink">Drop to import a deck</p>
            </div>
          )}
          {clearedWarning && (
            <div className="mb-3 flex items-start justify-between gap-2 rounded border border-amber-900/60 bg-amber-900/30 px-3 py-2 text-xs text-amber-200">
              <span>
                Your saved decks are gone. Clearing cookies or site data erased them, because decks exist only in your
                browser.
              </span>
              <button type="button" onClick={() => setClearedWarning(false)} className="text-amber-200/70 hover:text-amber-200">
                Dismiss
              </button>
            </div>
          )}

          <div className="relative mb-3">
            <Dropdown
              open={menuOpen}
              onOpenChange={setMenuOpen}
              value={activeId ?? ""}
              onChange={selectDeck}
              title="Saved decks"
              options={(library?.decks ?? []).map((d) => ({
                value: d.id,
                label: (
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="truncate">{normalizeDeckName(d.name)}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[10px] text-faint">{deckTotal(d.state)} cards</span>
                      {d.id === activeId && (
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                      )}
                    </span>
                  </span>
                ),
              }))}
              footer={
                <div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={newDeck}
                      className="flex-1 rounded px-2 py-1 text-xs text-mute hover:bg-field hover:text-ink"
                    >
                      New deck
                    </button>
                  </div>
                  <p className="px-2 pb-1 text-[10px] text-faint">Import: drop a deck file on this panel</p>
                </div>
              }
            />
            {importError && <p className="mt-1 text-xs text-danger">{importError}</p>}
          </div>

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-faint">Name</p>
          <input
            value={activeId === null ? "" : activeDeckRawName}
            onChange={(e) => setNameRaw(e.target.value)}
            placeholder="Untitled deck"
            maxLength={MAX_DECK_NAME}
            aria-label="Deck name"
            className={`${inputCls} mb-3`}
          />

          <div className="mb-3 flex gap-1.5">
            <button
              type="button"
              onClick={duplicateDeck}
              className="flex-1 rounded border border-line px-2 py-1 text-xs text-mute hover:bg-white/5 hover:text-ink"
            >
              Duplicate
            </button>
            <button
              type="button"
              onClick={deleteDeck}
              className="flex-1 rounded border border-line px-2 py-1 text-xs text-mute hover:bg-white/5 hover:text-danger"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={exportDeck}
              className="flex-1 rounded border border-line px-2 py-1 text-xs text-mute hover:bg-white/5 hover:text-ink"
            >
              Export
            </button>
          </div>

          <div className="mb-3 flex items-center justify-between">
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
                    onClick={() => mutateDeck((s) => addToDeck(s, r.slug))}
                    disabled={r.qty >= COPY_LIMIT}
                    aria-label={`Increase ${r.card.name}`}
                    className="text-faint hover:text-ink disabled:opacity-30"
                  >
                    +
                  </button>
                  <span className="min-w-0 flex-1 truncate text-ink">{r.card.name}</span>
                  <button
                    onClick={() => mutateDeck((s) => removeFromDeck(s, r.slug))}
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
                      <div key={cost} className="flex flex-1 flex-col items-center gap-0.5" data-tip={`${cost} biomass: ${n}`}>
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
            className="mt-4 w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-white"
          >
            {copied ? "Link copied" : "Copy share link"}
          </button>
          <p className="mt-2 text-center text-[10px] text-faint">
            {activeId === null
              ? "This deck came from a share link. Edit it to save it here."
              : "The URL is this deck's share link. Cards the designer changed or hid are removed from the deck on load."}
          </p>
          <p className="mt-1 text-center text-[10px] text-faint">
            Decks are stored in your browser, and clearing cookies or site data deletes them. Export a copy or keep the
            share link.
          </p>
        </div>
      </div>
      <div>
        <div className="mb-3 flex items-center gap-3">
          <input
            className={inputCls}
            placeholder="Search the pool…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="flex shrink-0 items-center gap-1.5">
            <Dropdown
              value={poolSort}
              onChange={(v) => {
                setPoolSort(v as SortKey);
                setPoolInverted(false);
              }}
              options={SORT_KEYS.map((k) => ({ value: k, label: SORT_LABELS[k] }))}
              title="Sort cards"
              triggerClassName="flex w-40 items-center justify-between gap-2 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink hover:bg-panel-hi"
            />
            <button
              type="button"
              onClick={() => setPoolInverted((v) => !v)}
              aria-label="Reverse sort direction"
              data-tip="Reverse sort direction"
              className="shrink-0 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-mute hover:bg-panel-hi hover:text-ink"
            >
              {effDir === "asc" ? "↓" : "↑"}
            </button>
          </div>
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
                    ? "rounded bg-white/90 px-2.5 py-1 text-xs font-semibold text-primary-ink"
                    : "rounded border border-line px-2.5 py-1 text-xs text-mute hover:bg-white/5 hover:text-ink"
                }
              >
                {t ? t[0].toUpperCase() + t.slice(1) : "All"}
              </button>
            );
          })}
        </div>

        <div className="mb-6"><CardZoomBar label="Card size" level={zoom} onOut={zoomOut} onIn={zoomIn} /></div>

        <ul className={`grid ${level.cols}`}>
          {filtered.map((c) => {
            const qty = activeDeck[c.slug] ?? 0;
            const atLimit = qty >= COPY_LIMIT;
            return (
              <li key={c.slug}>
                <div className="group">
                  <button
                    type="button"
                    onClick={() => mutateDeck((s) => addToDeck(s, c.slug))}
                    aria-label={`Add ${c.name}`}
                    aria-disabled={atLimit}
                    data-tip={atLimit ? `${c.name} — 4 copies max` : `Add ${c.name}`}
                    className={`relative block w-full overflow-hidden rounded-md border bg-panel transition ${
                      atLimit ? "border-line opacity-50" : "border-line hover:border-line-strong"
                    }`}
                  >
                    <CardFaceSvg card={c as CardFace} className="block w-full" featureTips />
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
                      onClick={() => mutateDeck((s) => removeFromDeck(s, c.slug))}
                      aria-label={`Remove one ${c.name}`}
                      className="mt-1 w-full rounded border border-line py-0.5 text-[10px] text-mute hover:bg-white/5 hover:text-danger"
                    >
                      remove one
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {filtered.length === 0 && <p className="py-8 text-center text-sm text-mute">No cards match.</p>}
        </ul>
      </div>

      <ConfirmDialog
        open={confirm === "delete"}
        title="Delete deck"
        message={
          <>Delete <span className="font-semibold text-ink">{activeDeckName === "Untitled deck" ? "this deck" : `“${activeDeckName}”`}</span>? This can't be undone.</>
        }
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          doDeleteDeck();
        }}
      />
      <ConfirmDialog
        open={confirm === "discard"}
        title="Discard link deck"
        message="This deck came from a link and isn't saved yet. Discard it?"
        confirmLabel="Discard"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          discardLinkDeck();
        }}
      />
    </div>
  );
}