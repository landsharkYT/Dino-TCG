import Link from "next/link";

import { requireDesigner } from "@/lib/auth";
import { getEditorCatalog } from "@/db/queries";
import { EditorRowActions } from "@/components/editor/editor-row-actions";
import { FeatureForm } from "@/components/editor/feature-form";
import CheckpointButton from "@/components/editor/checkpoint-button";
import ImportBackup from "@/components/editor/import-backup";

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

export const metadata = { title: "Editor" };

export default async function EditorPage() {
  await requireDesigner();
  const cards = await getEditorCatalog();

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Card Editor</h1>
          <p className="mt-1 text-sm text-mute">{cards.length} cards · drafts are invisible to the public</p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export/backup"
            className="rounded-md border border-line bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-panel-hi"
          >
            Export backup
          </a>
          <a
            href="/api/export/csv"
            className="rounded-md border border-line bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-panel-hi"
          >
            Export csv
          </a>
          <ImportBackup />
          <CheckpointButton />
          <Link
            href="/editor/new"
            className="rounded-md bg-[#d7dbe0] px-4 py-2 text-sm font-semibold text-[#1d2126] hover:bg-white"
          >
            New card
          </Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-panel text-xs uppercase tracking-wide text-mute">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {cards.map((c) => (
              <tr key={c.slug} className="border-b border-line hover:bg-panel">
                <td className="px-4 py-2.5">
                  <Link href={`/editor/${c.slug}`} className="font-medium text-ink hover:underline">
                    {c.name}
                  </Link>
                </td>
                <td className="px-4 py-2.5">
                  <span className={`rounded px-1.5 py-0.5 text-xs ${typeBadge[c.cardType]}`}>
                    {c.cardType[0].toUpperCase() + c.cardType.slice(1)}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-ink">{c.biomassCost}</td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${statusBadge[c.status]}`}>{c.status}</span>
                </td>
                <td className="px-4 py-2.5 text-mute">
                  {c.updatedAt.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <EditorRowActions slug={c.slug} name={c.name} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 max-w-md rounded-xl border border-line bg-panel p-4">
        <h2 className="mb-1 text-sm font-medium uppercase tracking-wide text-mute">New keyword or trait</h2>
        <p className="mb-3 text-xs text-mute">
          Grow the catalog here. Every keyword or trait you add becomes available on any card.
        </p>
        <FeatureForm />
      </div>
    </div>
  );
}