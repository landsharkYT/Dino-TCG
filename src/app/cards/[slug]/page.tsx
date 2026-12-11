import { canonicalFeatureOrder } from "@/lib/feature-order";
import { withBasePath } from "@/lib/base-path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CardFaceSvg, type CardFace } from "@/components/cards/card-face";
import { FeatureReference } from "@/components/cards/feature-reference";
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
    <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[350px_minmax(0,1fr)] lg:gap-16 lg:items-start">
      <div className="lg:sticky lg:top-4">
        <div className="mx-auto max-w-[350px]">
          <CardFaceSvg card={{ ...card, features, dinosaur } as CardFace} className="block w-full" />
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
          <dl className="my-7 flex justify-between gap-6 sm:justify-start sm:gap-11">
            {(
              [
                ["HP", dinosaur.hp],
                ["ATK", dinosaur.atk],
                ["DEF", dinosaur.def],
                ["Size", dinosaur.size],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse gap-1">
                <dt className="text-sm text-mute">{label}</dt>
                <dd className="m-0 text-2xl font-bold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {card.rulesText && <p className="mt-5 text-sm leading-relaxed text-ink">{card.rulesText}</p>}
        {card.flavorText && <p className="mt-3 text-sm italic text-mute">{card.flavorText}</p>}

        {features.length > 0 && (
          <section className="mt-6 border-t border-line pt-5">
            <h2 className="text-base font-semibold text-ink">Traits and keywords</h2>
            <p className="mt-3 text-sm leading-relaxed">
              {canonicalFeatureOrder(features).map((f, index) => (
                <span
                  key={f.slug}
                  className="text-ink"
                >
                  {index > 0 ? ", " : ""}{f.name}
                  {f.value !== null && f.value !== undefined ? ` ${f.value}` : ""}
                </span>
              ))}
            </p>
          </section>
        )}

        <FeatureReference features={features} />

        {card.artUrl && (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm text-mute">Original artwork</summary>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={withBasePath(card.artUrl)} alt={`Art for ${card.name}`} className="mt-3 w-full" />
          </details>
        )}
        {card.artist && <p className="mt-2 text-xs text-mute">Art by {card.artist}</p>}

        <p className="mt-6 text-xs text-faint">{stats.total} cards in database</p>
      </div>
    </div>
  );
}
