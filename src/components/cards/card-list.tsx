"use client";

import Link from "next/link";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { CardZoomBar, useCardZoom } from "@/components/cards/card-zoom";
import type { CardListItem } from "@/db/queries";

const ZOOM_KEY = "dinotcg_database_zoom_v1";

export function CardList({ items }: { items: CardListItem[] }) {
  const { zoom, level, zoomOut, zoomIn } = useCardZoom(ZOOM_KEY);

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-line p-10 text-center text-sm text-mute">
        No cards match these filters.
      </p>
    );
  }

  return (
    <>
      <div className="mb-3">
        <CardZoomBar label="Card size" level={zoom} onOut={zoomOut} onIn={zoomIn} />
      </div>
      <ul className={`grid ${level.cols}`}>
      {items.map(({ card, dinosaur, features }) => (
        <li key={card.id}>
          <Link
            href={`/cards/${card.slug}`}
            className="group block transition-opacity hover:opacity-90"
            title={`${card.name} — ${dinosaur ? `${dinosaur.atk}/${dinosaur.def} · size ${dinosaur.size}` : card.rulesText ?? ""}`}
          >
            <div className="overflow-hidden rounded-md border border-line bg-panel transition group-hover:border-line-strong">
              <CardFaceSvg card={{ ...card, features, dinosaur } as CardFace} className="block w-full" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2 px-0.5">
              <p className="truncate text-xs font-medium text-ink">{card.name}</p>
              <span className="shrink-0 text-[11px] text-faint">{card.biomassCost}</span>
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