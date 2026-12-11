"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SpeciesFamilyIcon } from "./species-family-icon";
import { EditorRowActions } from "./editor-row-actions";
import { StatusHelp } from "./status-help";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { bulkCardAction } from "@/db/bulk-card-actions";
import type { getEditorCatalog } from "@/db/queries";
import type { BulkCardsInput } from "@/lib/bulk-cards";

type Catalog = Awaited<ReturnType<typeof getEditorCatalog>>;
type Operation = { operation: "duplicate" } | { operation: "delete" } | { operation: "status"; target: "draft" | "playtest" | "final" };
const button = "rounded-md border border-line px-3 py-2 text-sm text-ink hover:bg-panel-hi disabled:opacity-40";

const typeBadge: Record<string, string> = {
  dinosaur: "bg-emerald-900/60 text-emerald-300",
  instant: "bg-amber-900/60 text-amber-300",
  adaptation: "bg-sky-900/60 text-sky-300",
  phenomenon: "bg-violet-900/60 text-violet-300",
};

const statusBadge: Record<string, string> = {
  draft: "bg-panel-hi text-mute",
  playtest: "bg-amber-900/60 text-amber-200",
  final: "bg-emerald-900/60 text-emerald-300",
};

export function EditorCatalog({ cards }: { cards: (Catalog[number] & { updatedLabel: string })[] }) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [retry, setRetry] = useState<BulkCardsInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const disabled = sending || refreshing || retry !== null;
  const chosen = cards.filter(card => selected.has(card.id));
  const toggle = (id: string) => {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setMessage(null); setError(null);
  };
  const submit = async (input: BulkCardsInput) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true); setRetry(null); setError(null); setMessage(null);
    try {
      const result = await bulkCardAction(input);
      if (!result.ok) {
        setError(result.error);
        if (result.code === "uncertain") setRetry(input);
        if (result.code === "stale") { setSelected(new Set()); startRefresh(() => router.refresh()); }
        return;
      }
      setSelected(new Set(result.selectedIds));
      const noun = result.affected === 1 ? "card" : "cards";
      setMessage(input.operation === "status"
        ? `${result.affected} ${noun} changed to ${input.target}.${result.skipped ? ` ${result.skipped} already at that status.` : ""}`
        : `${result.affected} ${noun} ${input.operation === "duplicate" ? "duplicated" : "deleted"}.`);
      startRefresh(() => router.refresh());
    } catch {
      setRetry(input);
      setError("The result could not be confirmed. Retry this same request to check its result without repeating the action.");
    } finally { setSending(false); inFlight.current = false; }
  };
  const run = (operation: Operation) => {
    if (disabled || !chosen.length) return;
    const selection = chosen.map(card => ({ id: card.id, revision: card.revision }));
    void submit({ ...operation, requestId: crypto.randomUUID(), selection });
  };

  return <div>
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={selecting} disabled={disabled} className={button} onClick={() => { setSelecting(!selecting); setSelected(new Set()); setError(null); setMessage(null); }}>{selecting ? "Done selecting" : "Select cards"}</button>
      {selecting && <>
        <button type="button" className={button} disabled={disabled || !cards.length} onClick={() => { setSelected(new Set(cards.map(card => card.id))); setMessage(null); setError(null); }}>Select all</button>
        <button type="button" className={button} disabled={disabled || !selected.size} onClick={() => { setSelected(new Set()); setError(null); setMessage(null); }}>Clear selection</button>
      </>}
    </div>
    {message && <p role="status" className="mb-3 rounded-md border border-line bg-panel p-3 text-sm text-emerald-300">{message}</p>}
    {error && <div role="alert" className="mb-3 rounded-md border border-red-900 bg-red-950/60 p-3 text-sm text-red-300"><p>{error}</p>{retry && <button type="button" disabled={sending} className={`${button} mt-2`} onClick={() => void submit(retry)}>Retry same request</button>}</div>}
    <div className={selecting ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_240px]" : ""}>
      {selecting && <aside aria-label="Bulk card actions" className="rounded-xl border border-line bg-panel p-4 lg:sticky lg:top-6 lg:order-2">
        <p className="mb-3 font-semibold text-ink" aria-live="polite">{selected.size} selected</p>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Bulk card actions</legend>
          <button type="button" disabled={disabled || !chosen.length} className={button} onClick={() => run({ operation: "duplicate" })}>Duplicate selected</button>
          <p className="mt-2 text-xs text-mute">Change status</p>
          {(["draft", "playtest", "final"] as const).map(target => <div key={target} className="flex items-center gap-2"><button type="button" disabled={disabled || !chosen.length} className={`${button} flex-1`} onClick={() => run({ operation: "status", target })}>Set to {target}</button><StatusHelp status={target} /></div>)}
          <button type="button" disabled={disabled || !chosen.length} className={`${button} mt-2 text-red-300`} onClick={() => setConfirming(true)}>Delete selected</button>
        </fieldset>
        {sending && <p role="status" className="mt-3 text-sm text-mute">Applying action…</p>}
      </aside>}
      <div className="min-w-0 lg:order-1">
      <div
        className="overflow-x-auto rounded-xl border border-line"
        role="region"
        aria-label="Card list"
        tabIndex={0}
      >
        <table className="min-w-[700px] w-full text-left text-sm">
          <colgroup>
            {selecting && <col className="w-12" />}
            <col />
            <col className="w-36" />
            <col className="w-20" />
            <col className="w-24" />
            <col className="w-28" />
            <col className="w-24" />
            {!selecting && <col className="w-44" />}
          </colgroup>
          <thead className="border-b border-line bg-panel text-xs uppercase tracking-wide text-mute">
            <tr>
              {selecting && <th className="px-3 py-3"><span className="sr-only">Select</span></th>}
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-3 py-3">Biomass<br />cost</th>
              <th className="px-3 py-3 text-center">Tribe</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Updated</th>
              {!selecting && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {cards.map((c) => (
              <tr key={c.id} className={`border-b border-line hover:bg-panel ${selected.has(c.id) ? "bg-panel" : ""}`}>
                {selecting && <td className="px-3 py-2.5"><input type="checkbox" aria-label={`Select ${c.name}`} checked={selected.has(c.id)} disabled={disabled} onChange={() => toggle(c.id)} className="h-4 w-4 accent-primary" /></td>}
                <td className="px-4 py-2.5">
                  <Link href={`/editor/${c.slug}`} onClick={event => { if (disabled) event.preventDefault(); }} className="font-medium text-ink hover:underline">
                    {c.name}
                  </Link>
                </td>
                <td className="px-4 py-2.5">
                  <span className={`rounded px-1.5 py-0.5 text-xs ${typeBadge[c.cardType]}`}>
                    {c.cardType[0].toUpperCase() + c.cardType.slice(1)}
                  </span>
                </td>
                <td className="px-3 py-2.5 tabular-nums text-ink">{c.biomassCost}</td>
                <td className="px-3 py-2.5 text-center text-ink">
                  {c.cardType === "dinosaur" && <SpeciesFamilyIcon name={c.familyName} />}
                </td>
                <td className="px-4 py-2.5">
                  <StatusHelp status={c.status} badgeClassName={`rounded-full px-2 py-0.5 text-xs ${statusBadge[c.status]}`} />
                </td>
                <td className="px-4 py-2.5 text-mute">
                  {c.updatedLabel}
                </td>
                {!selecting && <td className="px-4 py-2.5 text-right">
                  <EditorRowActions slug={c.slug} name={c.name} />
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      </div>
    </div>
    <ConfirmDialog open={confirming} title={`Delete ${chosen.length} cards`} confirmLabel={`Delete ${chosen.length} cards`} onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); run({ operation: "delete" }); }} message={<>
      <p>Permanently delete these {chosen.length} cards and their saved versions?</p>
      <ul className="my-3 max-h-56 overflow-y-auto text-left">{chosen.map(card => <li key={card.id} className="py-1">{card.name}</li>)}</ul>
      <p>Deleted cards may disappear from saved decks. This cannot be undone.</p>
    </>} />
  </div>;
}
