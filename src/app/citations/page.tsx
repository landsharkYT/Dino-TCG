import { withBasePath } from "@/lib/base-path";
import type { Metadata } from "next";
import Image from "next/image";


import { ArtworkTable } from "@/components/citations/artwork-table";
import { SpeciesFamilyIcon } from "@/components/editor/species-family-icon";
import { getArtworkCitations } from "@/db/queries";
import { externalArtSource } from "@/lib/art-storage";
import { identifiedArtSource } from "@/lib/card-art-sources";
import { currentDesigner } from "@/lib/auth";
import { getSilhouetteCredits } from "@/lib/silhouette-credits";
import { getStatIconCredits } from "@/lib/stat-icon-credits";

export const metadata: Metadata = { title: "Citations" };

export default async function CitationsPage() {
  const session = await currentDesigner();
  const includeDrafts = Boolean(session);
  const [cards, credits, statCredits] = await Promise.all([
    getArtworkCitations({ includeDrafts }),
    getSilhouetteCredits(),
    getStatIconCredits(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-10">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Citations</h1>
        <p className="mt-2 text-sm text-mute">These are the sources and credits for the silhouettes, icons, card typography, and card artwork used in Dino TCG.</p>
      </header>
      <section aria-labelledby="sources-heading">
        <h2 id="sources-heading" className="mb-3 text-lg font-semibold">Sources</h2>
        <ul className="space-y-3 text-sm">
          <li><a href="https://www.phylopic.org/" className="font-medium underline underline-offset-4">PhyloPic</a><p className="mt-1 text-mute">Tribe silhouettes. Individual creator and license credits appear below.</p></li>
          <li><a href="https://game-icons.net/" className="font-medium underline underline-offset-4">Game-icons.net</a><p className="mt-1 text-mute">Game icon resources used for card stats.</p></li>
        </ul>
      </section>
      <section aria-labelledby="silhouettes-heading">
        <h2 id="silhouettes-heading" className="mb-2 text-lg font-semibold">Tribe silhouettes</h2>
        <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label="Silhouette credits" tabIndex={0}>
          <table className="w-full min-w-[600px] text-left text-sm">
            <caption className="sr-only">Tribe silhouette creators and licenses</caption>
            <thead className="border-b border-line bg-panel text-xs uppercase tracking-wide text-mute">
              <tr><th scope="col" className="px-4 py-3">Tribe</th><th scope="col" className="px-4 py-3">Original asset</th><th scope="col" className="px-4 py-3">Creator</th><th scope="col" className="px-4 py-3">License</th></tr>
            </thead>
            <tbody>
              {credits.map((credit) => (
                <tr key={credit.family} className="border-b border-line last:border-0 hover:bg-panel">
                  <th scope="row" className="px-4 py-2.5 font-medium"><span className="inline-flex items-center gap-3"><SpeciesFamilyIcon name={credit.tribes[0] ?? credit.family} decorative />{credit.tribes[0] ?? `Archived: ${credit.family}`}</span></th>
                  <td className="px-4 py-2.5">{credit.sourceUrl ? <a href={credit.sourceUrl} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">{credit.sourceTitle}</a> : <span className="text-mute">Not yet verified</span>}</td>
                  <td className="px-4 py-2.5 text-mute">{credit.creator}</td>
                  <td className="px-4 py-2.5">{credit.licenseUrl ? <a href={credit.licenseUrl} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">{credit.license}</a> : credit.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="stat-icons-heading">
        <h2 id="stat-icons-heading" className="mb-2 text-lg font-semibold">Card stat icons</h2>
        <p className="mb-4 text-sm text-mute">Icon colors and outlines have been adapted for the card design.</p>
        <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label="Card stat icon credits" tabIndex={0}>
          <table className="w-full min-w-[600px] text-left text-sm">
            <caption className="sr-only">Card stat icon creators and licenses</caption>
            <thead className="border-b border-line bg-panel text-xs uppercase tracking-wide text-mute">
              <tr><th scope="col" className="px-4 py-3">Icon</th><th scope="col" className="px-4 py-3">Original asset</th><th scope="col" className="px-4 py-3">Creator</th><th scope="col" className="px-4 py-3">License</th></tr>
            </thead>
            <tbody>
              {statCredits.map((credit) => (
                <tr key={credit.source} className="border-b border-line last:border-0 hover:bg-panel">
                  <th scope="row" className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-3"><Image src={withBasePath(credit.image)} width={24} height={24} alt="" />{credit.label}</span></th>
                  <td className="px-4 py-3"><a href={credit.sourceUrl} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">{credit.sourceTitle}</a></td>
                  <td className="px-4 py-3"><a href={credit.creatorUrl} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">{credit.creator}</a></td>
                  <td className="px-4 py-3"><a href={credit.licenseUrl} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">{credit.license}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="typography-heading">
        <h2 id="typography-heading" className="mb-2 text-lg font-semibold">Card typography</h2>
        <p className="text-sm text-mute"><a href="https://github.com/googlefonts/tinos" className="underline underline-offset-4">Tinos</a> was designed by Steve Matteson. Copyright 2026 The Tinos Project Authors. Licensed under the <a href={withBasePath("/fonts/tinos/OFL.txt")} className="underline underline-offset-4">SIL Open Font License 1.1</a>.</p>
      </section>
      <section aria-labelledby="artwork-heading">
        <h2 id="artwork-heading" className="mb-2 text-lg font-semibold">Card artwork</h2>
        <p className="mb-4 text-sm text-mute">Direct image links are shown for each card to show where I got them.</p>
        <ArtworkTable cards={cards.map((card) => {
          const sourceUrl = externalArtSource(card.artUrl);
          const identifiedSource = identifiedArtSource(sourceUrl);
          return {
            slug: card.slug,
            name: card.name,
            artist: card.artist || identifiedSource?.creator || null,
            sourceUrl,
            identifiedSource,
            draft: card.status === "draft",
          };
        })} />
      </section>
    </div>
  );
}
