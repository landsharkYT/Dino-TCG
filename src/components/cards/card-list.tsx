import Link from "next/link";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import type { CardListItem } from "@/db/queries";

export function CardList({ items }: { items: CardListItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-line p-10 text-center text-sm text-mute">
        No cards match these filters.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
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
  );
}