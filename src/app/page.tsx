import Link from "next/link";

import { getCatalogStats } from "@/db/queries";

export const dynamic = "force-dynamic";

const typeNames: Record<string, string> = {
  dinosaur: "Dinosaurs",
  instant: "Instants",
  adaptation: "Adaptations",
  phenomenon: "Phenomena",
};

export default async function Home() {
  const stats = await getCatalogStats();

  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Dino TCG</h1>
      <p className="mt-4 text-lg text-mute">
        A strategy card game of four shared biomes, persistent damage, and the changing environment. Browse the
        public card database below.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(typeNames).map(([type, name]) => (
          <div key={type} className="rounded-lg border border-line bg-panel p-4">
            <div className="text-2xl font-bold text-ink">{String(stats.byType[type] ?? 0)}</div>
            <div className="text-xs text-mute">{name}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-faint">{stats.total} playable cards in the database</p>

      <Link
        href="/cards"
        className="mt-10 inline-block rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-ink hover:bg-white"
      >
        Browse the card database
      </Link>
    </div>
  );
}