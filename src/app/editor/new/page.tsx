import type { Metadata } from "next";

import { CardForm } from "@/components/editor/card-form";
import { requireDesigner } from "@/lib/auth";
import { getEditOptions } from "@/db/queries";

export const metadata: Metadata = { title: "New Card" };

export default async function NewCardPage() {
  await requireDesigner();
  const options = await getEditOptions();

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">New Card</h1>
      <CardForm
        mode="create"
        initial={null}
        features={options.features}
        families={options.families}
        cardType="dinosaur"
      />
    </div>
  );
}