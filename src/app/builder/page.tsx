import type { Metadata } from "next";

import { DeckBuilder } from "@/components/builder/deck-builder";
import { getDeckCatalog } from "@/db/queries";

export const metadata: Metadata = {
  title: "Deck Builder",
};

export const dynamic = "force-dynamic";

export default async function BuilderPage() {
  const cards = await getDeckCatalog();

  return (
    <div className="mx-auto w-full max-w-[1800px]">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Deck Builder</h1>
        <p className="mt-1 text-sm text-mute">
          Build a decklist of exactly 60 cards, with no more than 4 of any single card.
          Saved in this browser; the URL is your share link.
        </p>
      </div>

      <DeckBuilder cards={cards} />
    </div>
  );
}