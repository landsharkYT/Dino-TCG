import type { Metadata } from "next";

import { SharedDeckPreview } from "@/components/builder/shared-deck-preview";
import { DeckBuilder } from "@/components/builder/deck-builder";
import { getDeckCatalog } from "@/db/queries";

export const metadata: Metadata = {
  title: "Deck builder",
};

export const dynamic = "force-dynamic";

export default async function BuilderPage() {
  const cards = await getDeckCatalog();

  return (
    <div className="mx-auto w-full max-w-[1800px]">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Deck builder</h1>
        <p className="mt-1 text-sm text-mute">
          You can build a deck of exactly 60 cards. Up to 4 of each dinosaur and 1 of each other card.
        </p>
      </div>

      <SharedDeckPreview cards={cards}><DeckBuilder cards={cards} /></SharedDeckPreview>
    </div>
  );
}
