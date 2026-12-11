import type { Metadata } from "next";

import { CardForm } from "@/components/editor/card-form";
import { requireDesigner } from "@/lib/auth";
import { getEditOptions } from "@/db/queries";

export const metadata: Metadata = { title: "New card" };

export default async function NewCardPage() {
  await requireDesigner();
  const options = await getEditOptions();

  return (
    <div className="mx-auto max-w-7xl">
      <CardForm
        initial={null}
        features={options.features}
        families={options.families}
        cardType="dinosaur"
      />
    </div>
  );
}
