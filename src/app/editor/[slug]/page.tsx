import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardForm } from "@/components/editor/card-form";
import { Disclosure } from "@/components/ui/disclosure";
import { requireDesigner } from "@/lib/auth";
import { getCardForEdit, getCardVersions, getEditOptions } from "@/db/queries";

export const metadata: Metadata = { title: "Edit Card" };

export default async function EditCardPage({ params }: PageProps<"/editor/[slug]">) {
  await requireDesigner();
  const { slug } = await params;
  const [card, versions, options] = await Promise.all([
    getCardForEdit(slug),
    getCardVersions(slug),
    getEditOptions(),
  ]);
  if (!card) notFound();

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        Edit · <span className="text-mute">{card.card.name}</span>
      </h1>

      <CardForm
        mode="edit"
        initial={card}
        features={options.features}
        families={options.families}
        status={card.card.status}
        slug={card.card.slug}
      />

      {versions.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-mute">
            Version history ({versions.length})
          </h2>
          <div className="space-y-2">
            {versions.map((v) => (
              <Disclosure
                key={v.versionNumber}
                className="rounded-lg border border-line bg-panel px-4 py-2.5"
                summary={
                  <span className="text-sm text-ink">
                    <span className="font-semibold text-ink">v{v.versionNumber}</span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                      v.trigger === "status_transition"
                        ? "bg-amber-900/60 text-amber-200"
                        : "bg-panel-hi text-ink"
                    }`}
                  >
                    {v.trigger.replace("_", " ")}
                  </span>
                  {v.note && <span className="ml-2 text-mute">{v.note}</span>}
                  <span className="ml-2 text-xs text-faint">
                    {v.createdAt.toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  </span>
                }
              >
                <pre className="mt-2 max-h-64 overflow-auto rounded bg-field p-3 text-xs text-mute">
                  {JSON.stringify(v.data, null, 2)}
                </pre>
              </Disclosure>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}