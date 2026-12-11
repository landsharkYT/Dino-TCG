import { withBasePath } from "@/lib/base-path";
import Link from "next/link";
import { EditorCatalog } from "@/components/editor/editor-catalog";

import { requireDesigner } from "@/lib/auth";
import { getEditorCatalog } from "@/db/queries";
import { FeatureForm } from "@/components/editor/feature-form";
import CheckpointButton from "@/components/editor/checkpoint-button";
import ImportBackup from "@/components/editor/import-backup";

export const metadata = { title: "Card editor" };

export default async function EditorPage() {
  await requireDesigner();
  const cards = await getEditorCatalog();

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Card editor</h1>
          <p className="mt-1 text-sm text-mute">{cards.length} cards</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={withBasePath("/api/export/backup")}
            className="shrink-0 rounded-md border border-line bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-panel-hi"
          >
            Export backup
          </a>
          <a
            href={withBasePath("/api/export/csv")}
            className="shrink-0 rounded-md border border-line bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-panel-hi"
          >
            Export CSV
          </a>
          <ImportBackup />
          <CheckpointButton />
          <Link
            href="/editor/new"
            className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-white"
          >
            New card
          </Link>
        </div>
      </div>

      <EditorCatalog cards={cards.map(card => ({ ...card, updatedLabel: card.updatedAt.toLocaleDateString(undefined, { month: "short", day: "numeric" }) }))} />

      <div className="mt-8 max-w-md rounded-xl border border-line bg-panel p-4">
        <h2 className="mb-1 text-sm font-medium uppercase tracking-wide text-mute">New keyword or trait</h2>
        <p className="mb-3 text-xs text-mute">
          Add keywords and traits here. They will appear as options on every card.
        </p>
        <FeatureForm />
      </div>
    </div>
  );
}
