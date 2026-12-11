import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardForm } from "@/components/editor/card-form";
import { requireDesigner } from "@/lib/auth";
import { getCardForEdit, getCardVersions, getEditOptions } from "@/db/queries";

export const metadata: Metadata = { title: "Edit card" };

export default async function EditCardPage({ params, searchParams }: PageProps<"/editor/[slug]">) {
  await requireDesigner();
  const { slug } = await params;
  const query = await searchParams;
  const [card, versions, options] = await Promise.all([
    getCardForEdit(slug),
    getCardVersions(slug),
    getEditOptions(),
  ]);
  if (!card) notFound();

  return (
    <div className="mx-auto max-w-7xl">
      <CardForm
        key={card.card.slug}
        initialVersions={versions}
        justCreated={query.created === "1"}
        initial={card}
        features={options.features}
        families={options.families}
        status={card.card.status}
        slug={card.card.slug}
      />

    </div>
  );
}
