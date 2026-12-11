"use client";

import Link from "next/link";
import { useState } from "react";
import type { identifiedArtSource } from "@/lib/card-art-sources";

type ArtworkCitation = {
  slug: string;
  name: string;
  artist: string | null;
  sourceUrl: string | null;
  identifiedSource: ReturnType<typeof identifiedArtSource>;
  draft: boolean;
};

export function ArtworkTable({ cards }: { cards: ArtworkCitation[] }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const filtered = cards.filter((card) =>
    [card.name, card.artist, card.sourceUrl, card.identifiedSource?.title, card.identifiedSource?.sourceUrl].some((value) => value?.toLowerCase().includes(term)),
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex w-full flex-col gap-1 text-sm text-mute sm:max-w-md">
          Search card artwork
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Card name, artist, or source URL"
            className="rounded-md border border-line bg-field px-3 py-2 text-ink placeholder:text-faint"
          />
        </label>
        <p role="status" className="text-xs text-mute">{filtered.length} of {cards.length} cards</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label="Card artwork citations" tabIndex={0}>
        <table className="w-full min-w-[560px] table-fixed text-left text-sm">
          <caption className="sr-only">Card artists and original external artwork URLs</caption>
          <colgroup><col className="w-[28%]" /><col className="w-[24%]" /><col className="w-[48%]" /></colgroup>
          <thead className="border-b border-line bg-panel text-xs uppercase tracking-wide text-mute">
            <tr>
              <th scope="col" className="px-4 py-3">Card</th>
              <th scope="col" className="px-4 py-3">Artist</th>
              <th scope="col" className="px-4 py-3">Artwork source URL</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((card) => (
              <tr key={card.slug} className="border-b border-line align-top last:border-0 hover:bg-panel">
                <th scope="row" className="px-4 py-3 font-medium [overflow-wrap:anywhere]">
                  <Link href={card.draft ? `/editor/${card.slug}` : `/cards/${card.slug}`} className="text-ink hover:underline">{card.name}</Link>
                  {card.draft && <span className="ml-2 text-xs font-normal text-mute">Draft</span>}
                </th>
                <td className="px-4 py-3 text-mute [overflow-wrap:anywhere]">{card.artist}</td>
                <td className="px-4 py-3 [overflow-wrap:anywhere]">
                  {card.sourceUrl && <a href={card.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">{card.sourceUrl}</a>}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-mute">{cards.length ? "No matching cards." : "No cards to cite yet."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
