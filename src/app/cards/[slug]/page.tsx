import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { getCardBySlug, getCatalogStats } from "@/db/queries";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PageProps<"/cards/[slug]">): Promise<Metadata> => {
  const { slug } = await params;
  const item = await getCardBySlug(slug);
  return { title: item ? item.card.name : "Card not found" };
};

export default async function CardPage({ params }: PageProps<"/cards/[slug]">) {
  const { slug } = await params;
  const item = await getCardBySlug(slug);
  if (!item) notFound();

  const { card, dinosaur, features } = item;
  const stats = await getCatalogStats();

  return (
    <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-4">
        <div className="rounded-lg border border-line bg-panel p-3">
          <CardFaceSvg card={{ ...card, features, dinosaur } as CardFace} className="block w-full" featureTips />
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-ink">{card.name}</h1>
        <div className="mt-1 text-sm text-mute">
          {card.cardType[0].toUpperCase() + card.cardType.slice(1)}
          {dinosaur && (
            <>
              {" · "}
              {dinosaur.speciesName} ({dinosaur.familyName})
            </>
          )}
        </div>

        {dinosaur && (
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["HP", dinosaur.hp],
                ["ATK", dinosaur.atk],
                ["DEF", dinosaur.def],
                ["Size", dinosaur.size],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded border border-line bg-panel p-3 text-center">
                <div className="text-xl font-bold text-ink">{value}</div>
                <div className="text-[10px] uppercase tracking-wide text-faint">{label}</div>
              </div>
            ))}
          </div>
        )}

        {card.rulesText && <p className="mt-5 text-sm leading-relaxed text-ink">{card.rulesText}</p>}
        {card.flavorText && <p className="mt-3 text-sm italic text-mute">{card.flavorText}</p>}

        {features.length > 0 && (
          <div className="mt-5">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-faint">Keywords &amp; traits</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {features.map((f) => (
                <span
                  key={f.slug}
                  className="rounded border border-line bg-panel px-2.5 py-1 text-xs text-ink"
                >
                  {f.name}
                  {f.value !== null && f.value !== undefined ? ` ${f.value}` : ""}
                </span>
              ))}
            </div>
          </div>
        )}

        {card.artUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.artUrl} alt={`Art for ${card.name}`} className="mt-5 w-full rounded border border-line" />
        )}
        {card.artist && <p className="mt-2 text-xs text-faint">Art by {card.artist}</p>}

        <p className="mt-6 text-xs text-faint">{stats.total} playable cards in the database</p>
      </div>
    </div>
  );
}