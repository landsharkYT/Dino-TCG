"use client";

import Link from "next/link";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { CardZoomBar, useCardZoom } from "@/components/cards/card-zoom";
import type { CardListItem } from "@/db/queries";

const ZOOM_KEY = "dinotcg_database_zoom_v1";

export function CardList({ items, page, pageSize, total }: { items: CardListItem[]; page: number; pageSize: number; total: number }) {
  const { zoom, level, zoomOut, zoomIn } = useCardZoom(ZOOM_KEY, 1);


  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <CardZoomBar densityNames label="Card size" level={zoom} onOut={zoomOut} onIn={zoomIn} />
        <p className="text-xs text-mute">{total ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "0 cards"}</p>
      </div>
      {items.length === 0 && <p className="py-8 text-sm text-mute">No cards match these filters.</p>}
      <ul className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${level.minWidth}px), 1fr))` }}>
      {items.map(({ card, dinosaur, features }) => (
        <li key={card.id}>
          <Link
            href={`/cards/${card.slug}`}
            className="group block transition-opacity hover:opacity-90"
          >
            <div className="overflow-hidden">
              <CardFaceSvg card={{ ...card, features, dinosaur } as CardFace} className="block w-full" />
            </div>
            {dinosaur && (
              <p className="px-0.5 text-[10px] text-faint">
                HP {dinosaur.hp} · ATK {dinosaur.atk} · DEF {dinosaur.def}
              </p>
            )}
          </Link>
        </li>
      ))}
      </ul>
    </>
  );
}