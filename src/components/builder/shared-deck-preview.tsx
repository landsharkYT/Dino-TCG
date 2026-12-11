"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { DeferredControl } from "@/components/auth/deferred-control";
import { useRouter } from "next/navigation";
import { z } from "zod";
import type { DeckCatalogCard } from "@/db/queries";
import { deckReplySchema, type AccountDeck } from "@/lib/account-decks";
import { createDeckId, validateDeck } from "@/lib/decklist";
import {
  decodeShare,
  entryKey,
  guestShareState,
  resolvedShare,
  SHARE_PENDING_KEY,
  shareCodeAt,
  type ShareResult,
} from "@/lib/deck-sharing";
import { withBasePath } from "@/lib/base-path";
import { ShareLinkButton } from "./share-link-button";

export function SharedDeckPreview({
  cards,
  account,
  onSaved,
  children,
}: {
  cards: DeckCatalogCard[];
  account?: { id: string; verified: boolean };
  onSaved?: (deck: AccountDeck) => void;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const createId = useRef<string>(undefined);
  useEffect(() => {
    const load = () => {
      let code = shareCodeAt(new URL(location.href));
      try {
        if (code === null && account)
          code = sessionStorage.getItem(SHARE_PENDING_KEY);
      } catch {
        /* Direct links remain usable when session storage is unavailable. */
      }
      const next = code === null ? null : decodeShare(code, cards);
      try {
        if (next?.ok) sessionStorage.setItem(SHARE_PENDING_KEY, code ?? "");
        else if (next) sessionStorage.removeItem(SHARE_PENDING_KEY);
      } catch {
        /* Direct links remain usable without session storage. */
      }
      setResult(next);
      setLoaded(true);
      setSaved(false);
      setMessage("");
      createId.current = createDeckId();
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
    // The receiving route mounts once; card resolution below stays current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!loaded) return null;
  if (!result) return children ?? null;
  const dismiss = () => {
    try {
      sessionStorage.removeItem(SHARE_PENDING_KEY);
    } catch {
      /* The URL can still be cleared. */
    }
    const url = new URL(location.href);
    url.hash = "";
    url.searchParams.delete("d");
    history.replaceState(null, "", url);
    setResult(null);
  };
  if (!result.ok)
    return (
      <section className="mb-6 border-y border-line py-5">
        <p role="alert">{result.error}</p>
        <button className="mt-3 underline" onClick={dismiss}>
          Skip
        </button>
      </section>
    );
  const deck = resolvedShare(result.deck, cards);
  const byId = new Map(cards.map((card) => [card.id, card]));
  const validation = validateDeck(
    Object.fromEntries(
      deck.entries.map((entry) => [entryKey(entry), entry.qty]),
    ),
    new Map(cards.map((card) => [`card-${card.id}`, card])),
  );
  return (
    <section
      aria-label="Shared deck"
      className="mb-8 border-y border-line py-5"
    >
      <h2 className="text-xl font-semibold">Shared deck</h2>
      <h3 className="mt-3 font-semibold">{deck.name}</h3>
      <p className="mt-2 text-sm">Save a copy to edit this deck.</p>
      <p className="mt-1 text-sm text-mute">
        {account
          ? "Saved copies appear in My decks."
          : "Saved copies stay in this browser."}
      </p>
      <ul className="my-4 divide-y divide-line">
        {deck.entries.map((entry) => (
          <li key={entryKey(entry)} className="py-2 text-sm">
            {entry.qty} × {entry.name}
            {(!entry.cardId || !byId.has(entry.cardId)) && (
              <span className="ml-2 text-mute">Unavailable</span>
            )}
          </li>
        ))}
      </ul>
      <p className="text-sm">
        {validation.total}/60 ·{" "}
        {validation.errors.length
          ? "Needs changes"
          : validation.complete
            ? "Legal"
            : "Incomplete"}
      </p>
      {validation.errors.length > 0 && (
        <ul className="my-2 text-sm text-mute">
          {validation.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      {message && (
        <p role="status" className="my-3 text-sm">
          {message}
        </p>
      )}
      {account && !account.verified && (
        <p className="my-3 text-sm">
          Verify your email before saving decks to your account.{" "}
          <Link className="underline" href="/auth/verify-email">
            Resend email
          </Link>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-4">
        <button
          disabled={busy || saved || Boolean(account && !account.verified)}
          className="rounded bg-primary px-3 py-2 text-sm text-primary-ink disabled:opacity-50"
          onClick={async () => {
            if (saving.current || saved) return;
            saving.current = true;
            setBusy(true);
            setMessage("");
            try {
              if (account) {
                const response = await fetch(withBasePath("/api/decks"), {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    op: "save",
                    deck: { ...deck, createId: createId.current },
                  }),
                });
                const raw: unknown = await response.json();
                if (!response.ok) {
                  const error = z.object({ error: z.string() }).safeParse(raw);
                  setMessage(
                    error.success
                      ? error.data.error
                      : "Something went wrong. Try again.",
                  );
                  return;
                }
                const reply = deckReplySchema.parse(raw);
                if (!("deck" in reply)) throw new Error();
                onSaved?.(reply.deck);
              } else {
                const raw: unknown = JSON.parse(
                  localStorage.getItem("dinotcg_decks_v1") ??
                    '{"decks":[],"lastActive":""}',
                );
                const library = z
                  .object({
                    decks: z.array(z.unknown()),
                    lastActive: z.string().optional(),
                  })
                  .parse(raw);
                const id = createId.current;
                localStorage.setItem(
                  "dinotcg_decks_v1",
                  JSON.stringify({
                    decks: [
                      ...library.decks,
                      {
                        id,
                        name: deck.name,
                        state: guestShareState(deck, cards),
                        entries: deck.entries,
                        updatedAt: Date.now(),
                      },
                    ],
                    lastActive: id,
                  }),
                );
              }
              setSaved(true);
              setMessage("Deck saved.");
              try {
                sessionStorage.removeItem(SHARE_PENDING_KEY);
              } catch {
                /* Saving does not require session storage. */
              }
            } catch {
              setMessage(
                navigator.onLine
                  ? "Something went wrong. Try again."
                  : "You are offline. Your changes are stored in this browser. Save again when connected.",
              );
            } finally {
              saving.current = false;
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Save a copy"}
        </button>
        <button className="text-sm underline" onClick={dismiss}>
          Skip
        </button>
        {!account && (
          <>
            <Link className="text-sm underline" href="/auth/login">
              Log in
            </Link>
            <DeferredControl className="text-sm underline">Create account</DeferredControl>
          </>
        )}
        {saved && (
          <Link
            className="text-sm underline"
            href={account ? "/my-decks" : "/builder"}
            onClick={() => {
              dismiss();
              router.refresh();
            }}
          >
            {account ? "Back to my decks" : "Deck builder"}
          </Link>
        )}
      </div>
      <ShareLinkButton deck={deck} />
    </section>
  );
}
