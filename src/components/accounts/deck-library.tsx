"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { SharedDeckPreview } from "@/components/builder/shared-deck-preview";
import { DeckBuilder } from "@/components/builder/deck-builder";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAccountDraftGuard } from "@/components/auth/account-draft-provider";
import { downloadAccountFile } from "@/lib/account-files";
import { buttonCls } from "@/components/auth/shared";
import { withBasePath } from "@/lib/base-path";
import {
  accountDraftKey,
  accountDraftFingerprint,
  deckReplySchema,
  accountDeckSchema,
  accountEntrySchema,
  deckDraftSchema,
  deckEntriesToState,
  type AccountDeck,
  type AccountDeckDraft,
  type AccountDeckEntry,
} from "@/lib/account-decks";
import {
  parseImportedDeck,
  validateDeck,
  type SavedDeck,
} from "@/lib/decklist";
import type { DeckCatalogCard } from "@/db/queries";

const browserLibrarySchema = z.object({
  decks: z.array(
    z.object({
      id: z.string(),
      name: z.string().max(40),
      state: z.record(z.string(), z.number().int().min(1).max(999)),
      entries: z.array(accountEntrySchema).max(500).optional(),
    }),
  ),
});
export function AccountDeckLibrary({
  userId,
  verified,
  cards,
  initialDecks,
}: {
  userId: string;
  verified: boolean;
  cards: DeckCatalogCard[];
  initialDecks: AccountDeck[];
}) {
  const [decks, setDecks] = useState(initialDecks);
  const [editing, setEditing] = useState<AccountDeckDraft | null>(null);
  const [draft, setDraft] = useState<AccountDeckDraft | null>(null);
  const [generation, setGeneration] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [remove, setRemove] = useState<AccountDeck | null>(null);
  const [importSource, setImportSource] = useState<
    "browser" | "json" | "share"
  >("browser");
  const [imports, setImports] = useState<AccountDeckDraft[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [allowCopies, setAllowCopies] = useState(false);
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const bySlug = useMemo(() => new Map(cards.map((c) => [c.slug, c])), [cards]);
  const legacyEntries = useCallback(
    (state: Record<string, number>): AccountDeckEntry[] => {
      return Object.entries(state).map(([slug, qty]) => {
        const card = bySlug.get(slug);
        return {
          cardId: card?.id ?? null,
          slug,
          name: card?.name ?? slug,
          qty,
        };
      });
    },
    [bySlug],
  );
  const importFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        setMessage("This file is not a supported deck export.");
        return;
      }
      setImportSource("json");
      setAllowCopies(false);
      try {
        const raw = await file.text();
        const data: unknown = JSON.parse(raw);
        const bundle = z
          .object({ decks: z.array(deckDraftSchema).min(1).max(1000) })
          .safeParse(data);
        if (bundle.success) {
          setImports(
            bundle.data.decks.map((d) => ({
              name: d.name,
              entries: d.entries,
            })),
          );
          setSelected([]);
        } else {
          const parsed = parseImportedDeck(raw);
          if (!parsed.ok) {
            setMessage("This file is not a supported deck export.");
            return;
          }
          setImports([
            {
              name: parsed.deck.name,
              entries: parsed.deck.entries ?? legacyEntries(parsed.deck.state),
            },
          ]);
          setSelected([]);
        }
      } catch {
        setMessage("This file is not a supported deck export.");
      }
    },
    [legacyEntries],
  );
  const dirty = Boolean(
    draft &&
    accountDraftFingerprint(draft) !== accountDraftFingerprint(editing),
  );
  const request = async (body: unknown) => {
    const response = await fetch(withBasePath("/api/decks"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const raw: unknown = await response.json();
    const result = z
      .object({ error: z.string(), code: z.string().optional() })
      .safeParse(raw);
    if (!response.ok) {
      setMessage(
        result.success ? result.data.error : "Something went wrong. Try again.",
      );
      if (
        result.success &&
        (result.data.code === "conflict" || result.data.code === "missing")
      )
        setConflict(true);
      if (result.success && result.data.code === "duplicate")
        setAllowCopies(true);
      return null;
    }
    return deckReplySchema.parse(raw);
  };
  async function save(asNew = false): Promise<boolean> {
    if (!draft) return true;
    setBusy(true);
    try {
      const next = asNew
        ? {
            ...draft,
            id: undefined,
            revision: undefined,
            createId: crypto.randomUUID(),
          }
        : draft;
      if (asNew) setDraft(next);
      const result = await request({ op: "save", deck: next });
      if (!result || !("deck" in result)) return false;
      const saved: AccountDeck = result.deck;
      setDecks((current) => [
        ...current.filter((d) => d.id !== saved.id),
        saved,
      ]);
      setEditing(saved);
      setDraft(saved);
      setGeneration((g) => g + 1);
      setConflict(false);
      localStorage.removeItem(accountDraftKey(userId));
      setMessage("Deck saved.");
      return true;
    } catch {
      setMessage(
        navigator.onLine
          ? "Something went wrong. Try again."
          : "You are offline. Your changes are stored in this browser. Save again when connected.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  useAccountDraftGuard(dirty, save);
  useEffect(() => {
    void Promise.resolve()
      .then(() => {
        const raw = localStorage.getItem(accountDraftKey(userId));
        if (raw) {
          const parsed = deckDraftSchema.safeParse(JSON.parse(raw));
          if (parsed.success) {
            setEditing(
              parsed.data.id
                ? (initialDecks.find((d) => d.id === parsed.data.id) ?? {
                    ...parsed.data,
                    name: "Untitled deck",
                    entries: [],
                  })
                : null,
            );
            setDraft(parsed.data);
            if (!parsed.data.id)
              setEditing({
                ...parsed.data,
                entries: [],
                name: "Untitled deck",
              });
            setGeneration((g) => g + 1);
          }
        }
      })
      .catch(() =>
        setMessage(
          "Your browser could not store this draft. Export it before leaving.",
        ),
      );
    // The authenticated account determines the cache namespace for this mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  useEffect(() => {
    if (!dirty || !draft) return;
    try {
      localStorage.setItem(accountDraftKey(userId), JSON.stringify(draft));
    } catch {
      queueMicrotask(() =>
        setMessage(
          "Your browser could not store this draft. Export it before leaving.",
        ),
      );
    }
  }, [draft, dirty, userId]);
  const change = useCallback(
    (deck: SavedDeck) => {
      setDraft((previous) => {
        if (!previous) return previous;
        const original = new Map(
          previous.entries.map((e) => [
            e.cardId ? `card-${e.cardId}` : `missing-${e.slug}`,
            e,
          ]),
        );
        const entries = Object.entries(deck.state)
          .filter(([, qty]) => qty > 0)
          .map(([key, qty]) => {
            const card = key.startsWith("card-")
              ? byId.get(key.slice(5))
              : undefined;
            return card
              ? { cardId: card.id, slug: card.slug, name: card.name, qty }
              : {
                  ...(original.get(key) ?? {
                    cardId: null,
                    slug: key.replace(/^missing-/, ""),
                    name: key,
                  }),
                  qty,
                };
          });
        const next = { ...previous, name: deck.name, entries };
        return accountDraftFingerprint(previous) ===
          accountDraftFingerprint(next)
          ? previous
          : next;
      });
    },
    [byId],
  );
  const builderCards = useMemo(
    () => cards.map((card) => ({ ...card, slug: `card-${card.id}` })),
    [cards],
  );
  const accountMode = useMemo(
    () =>
      editing
        ? {
            initial: {
              id: editing.id ?? "new",
              name: draft?.name ?? editing.name,
              state: deckEntriesToState(draft?.entries ?? editing.entries),
              updatedAt: 0,
            },
            onChange: change,
            onImport: (file: File) => {
              void importFile(file);
            },
            entries: draft?.entries ?? editing.entries,
            slugs: Object.fromEntries([
              ...editing.entries.map((entry) => [
                entry.cardId ? `card-${entry.cardId}` : `missing-${entry.slug}`,
                entry.slug,
              ]),
              ...cards.map((c) => [`card-${c.id}`, c.slug]),
            ]),
          }
        : undefined,
    // Changes are emitted by the mounted builder; a deliberate remount loads a saved version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing, generation, change, cards, importFile],
  );
  function leave(action: () => void) {
    if (dirty) setPendingLeave(() => action);
    else action();
  }
  function open(deck: AccountDeckDraft) {
    leave(() => {
      localStorage.removeItem(accountDraftKey(userId));
      const next = {
        ...deck,
        createId: deck.id ? undefined : (deck.createId ?? crypto.randomUUID()),
      };
      setEditing(next);
      setDraft(next);
      setConflict(false);
      setGeneration((g) => g + 1);
      setMessage("");
    });
  }
  const status = (deck: AccountDeckDraft) => {
    const available = new Map(
      cards.map((c) => [`card-${c.id}`, { ...c, slug: `card-${c.id}` }]),
    );
    const result = validateDeck(deckEntriesToState(deck.entries), available);
    return result.errors.length
      ? "Needs changes"
      : result.complete
        ? "Legal"
        : "Incomplete";
  };
  return (
    <div className="mx-auto max-w-[1800px]">
      <SharedDeckPreview cards={cards} account={{id:userId,verified}} onSaved={deck=>setDecks(current=>[...current.filter(d=>d.id!==deck.id),deck])} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My decks</h1>
          <p className="text-sm text-mute">{decks.length} of 100 decks</p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <button
            disabled={busy || dirty}
            onClick={() => {
              setImportSource("browser");
              setAllowCopies(false);
              try {
                const parsed = browserLibrarySchema.safeParse(
                  JSON.parse(localStorage.getItem("dinotcg_decks_v1") ?? "{}"),
                );
                if (!parsed.success) {
                  setMessage("You have no saved decks.");
                  return;
                }
                setImports(
                  parsed.data.decks.map((d) => ({
                    name: d.name,
                    entries: d.entries ?? legacyEntries(d.state),
                    sourceId: d.id,
                  })),
                );
                setSelected([]);
              } catch {
                setMessage("This file is not a supported deck export.");
              }
            }}
          >
            Import browser decks
          </button>
          <label className="cursor-pointer underline">
            Import JSON
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(event) => void importFile(event.target.files?.[0])}
            />
          </label>
          <button
            onClick={() =>
              downloadAccountFile(
                "dinotcg-decks.json",
                JSON.stringify({ decks }),
              )
            }
          >
            Export decks
          </button>
          <button
            disabled={busy}
            className={buttonCls}
            onClick={() => open({ name: "Untitled deck", entries: [] })}
          >
            New deck
          </button>
        </div>
      </div>
      {!verified && (
        <p className="mb-4 text-sm">
          Verify your email before saving decks to your account.{" "}
          <Link className="underline" href="/auth/verify-email">
            Resend email
          </Link>
        </p>
      )}
      {message && (
        <p role="status" className="mb-5 border-l-2 border-line pl-3 text-sm">
          {message}
        </p>
      )}
      {imports.length > 0 && (
        <section className="mb-8 border-y border-line py-5">
          <h2 className="font-semibold">
            {importSource === "browser"
              ? "Import browser decks"
              : importSource === "json"
                ? "Import JSON"
                : "Save a copy"}
          </h2>
          <p className="my-3 text-sm">
            Choose decks to copy into your account.
            {importSource === "browser"
              ? " The originals will stay in this browser."
              : ""}
          </p>
          <button
            className="text-sm underline"
            onClick={() =>
              setSelected(
                selected.length === imports.length
                  ? []
                  : imports.map((_, i) => i),
              )
            }
          >
            Select all/Clear Selection
          </button>
          {imports.map((deck, i) => (
            <label className="my-3 block text-sm" key={i}>
              <input
                type="checkbox"
                checked={selected.includes(i)}
                onChange={() =>
                  setSelected((s) =>
                    s.includes(i) ? s.filter((n) => n !== i) : [...s, i],
                  )
                }
              />{" "}
              {deck.name} · {deck.entries.reduce((sum, e) => sum + e.qty, 0)}{" "}
              cards · {status(deck)}
              <span className="block text-xs text-mute">
                {deck.entries.map((e) => e.name).join(", ")}
              </span>
            </label>
          ))}
          <div className="flex gap-3">
            <button
              disabled={busy || !selected.length || !verified}
              className={buttonCls}
              onClick={async () => {
                setBusy(true);
                try {
                  const result = await request({
                    op: "import",
                    decks: selected.map((i) => imports[i]),
                    allowCopies,
                  });
                  if (result && "decks" in result) {
                    setDecks([...decks, ...result.decks]);
                    setImports([]);
                    setMessage(`Imported ${result.decks.length} decks.`);
                    setAllowCopies(false);
                  }
                } catch {
                  setMessage("No decks were imported. Try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {allowCopies ? "Import copies" : "Import selected"}
            </button>
            <button
              onClick={() => {
                setImports([]);
                setAllowCopies(false);
              }}
            >
              Skip
            </button>
          </div>
        </section>
      )}
      {editing && draft && accountMode ? (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-4">
            <button
              disabled={busy || !verified}
              className={buttonCls}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Save deck"}
            </button>
            <span className="text-sm text-mute">
              {dirty ? "Unsaved changes" : "Saved"}
            </span>
            <button
              disabled={busy}
              className="text-sm underline"
              onClick={() => {
                leave(() => {
                  localStorage.removeItem(accountDraftKey(userId));
                  setEditing(null);
                  setDraft(null);
                });
              }}
            >
              Back to my decks
            </button>
            <button
              className="text-sm underline"
              onClick={() =>
                downloadAccountFile(
                  "dinotcg-deck.json",
                  JSON.stringify({ decks: [draft] }),
                )
              }
            >
              Export JSON
            </button>
          </div>
          {conflict && (
            <div className="mb-5 border-l-2 border-line pl-4">
              <h2 className="font-semibold">
                This deck changed on another device
              </h2>
              <p className="my-2 text-sm">
                Your changes have not been saved. Save them as a new deck or
                load the latest saved version.
              </p>
              <button
                className={`${buttonCls} mr-3`}
                onClick={() => void save(true)}
              >
                Save as new deck
              </button>
              <button
                onClick={async () => {
                  try {
                    const response = await fetch(withBasePath("/api/decks"));
                    if (!response.ok) throw new Error();
                    const data = z
                      .object({ decks: z.array(accountDeckSchema) })
                      .parse(await response.json());
                    const latest = data.decks.find(
                      (deck) => deck.id === (draft.id ?? draft.createId),
                    );
                    if (latest) open(latest);
                    else setMessage("You do not have permission to do this.");
                  } catch {
                    setMessage("Something went wrong. Try again.");
                  }
                }}
              >
                Load latest
              </button>
            </div>
          )}
          {draft.entries
            .filter((e) => !e.cardId || !byId.has(e.cardId))
            .map((e) => (
              <p className="mb-3 text-sm text-red-300" key={e.cardId ?? e.slug}>
                {e.name} is unavailable. Replace or remove it to make this deck
                legal.{" "}
                <button
                  className="underline"
                  onClick={() => {
                    const next = {
                      ...draft,
                      entries: draft.entries.filter((entry) => entry !== e),
                    };
                    setDraft(next);
                    setGeneration((g) => g + 1);
                  }}
                >
                  Delete
                </button>
              </p>
            ))}
          <DeckBuilder
            key={`${editing.id ?? "new"}:${generation}`}
            cards={builderCards}
            accountMode={accountMode}
          />
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-mute">
              <tr>
                {["Name", "Cards", "Status", "Updated", "Actions"].map(
                  (label) => (
                    <th className="border-b border-line py-3 pr-4" key={label}>
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {decks.map((deck) => (
                <tr key={deck.id}>
                  <td className="border-b border-line py-4 pr-4">
                    {deck.name}
                  </td>
                  <td className="border-b border-line pr-4">
                    {deck.entries.reduce((sum, e) => sum + e.qty, 0)}
                  </td>
                  <td className="border-b border-line pr-4">{status(deck)}</td>
                  <td className="border-b border-line pr-4">
                    {deck.updatedAt.slice(0, 10)}
                  </td>
                  <td className="border-b border-line">
                    <div className="flex flex-wrap gap-3 py-3">
                      <button onClick={() => open(deck)}>Open</button>
                      <button onClick={() => open(deck)}>Rename</button>
                      <button
                        onClick={() =>
                          open({ name: deck.name, entries: deck.entries })
                        }
                      >
                        Duplicate
                      </button>
                      <button
                        onClick={() =>
                          downloadAccountFile(
                            "dinotcg-deck.json",
                            JSON.stringify({ decks: [deck] }),
                          )
                        }
                      >
                        Export JSON
                      </button>
                      <button
                        className="text-red-300"
                        onClick={() => setRemove(deck)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!decks.length && (
            <p className="py-8 text-sm text-mute">You have no saved decks.</p>
          )}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingLeave)}
        title="Unsaved changes"
        message="Your deck has unsaved changes. Are you sure you want to leave?"
        confirmLabel="Discard changes"
        cancelLabel="Stay"
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          const action = pendingLeave;
          setPendingLeave(null);
          action?.();
        }}
      />
      <ConfirmDialog
        open={Boolean(remove)}
        title={`Delete “${remove?.name ?? ""}”?`}
        message="This removes the deck from your account."
        confirmLabel="Delete deck"
        onCancel={() => setRemove(null)}
        onConfirm={async () => {
          if (!remove) return;
          const result = await request({ op: "delete", id: remove.id });
          if (result) {
            setDecks(decks.filter((d) => d.id !== remove.id));
            setMessage("Deck deleted.");
          }
          setRemove(null);
        }}
      />
    </div>
  );
}
