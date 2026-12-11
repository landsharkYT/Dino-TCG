import { canonicalFeatureOrder } from "@/lib/feature-order";
import { displayTribe } from "@/lib/card-tribes";
import { buildBackup } from "@/lib/backup";
import { requireDesigner } from "@/lib/auth";

const HEADERS = [
  "slug",
  "name",
  "type",
  "cost",
  "status",
  "updated",
  "rules text",
  "flavor text",
  "artist",
  "card color",
  "card pattern",
  "art link",
  "HP",
  "ATK",
  "DEF",
  "Size",
  "Species",
  "Tribe",
  "Features",
];

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const payload = await buildBackup();
  const tribes = new Map(payload.species.map(species => [species.name.toLowerCase(), displayTribe(species.speciesFamily)]));
  const definitions = new Map(payload.features.map((feature) => [feature.slug, feature]));

  const rows = payload.cards.map((c) => [
    c.slug,
    c.name,
    c.cardType,
    c.biomassCost,
    c.status,
    c.updatedAt,
    c.rulesText,
    c.flavorText,
    c.artist,
    c.cardColor,
    c.cardPattern,
    c.artUrl,
    c.dinosaur?.hp ?? "",
    c.dinosaur?.atk ?? "",
    c.dinosaur?.def ?? "",
    c.dinosaur?.size ?? "",
    c.dinosaur?.species ?? "",
    c.dinosaur ? tribes.get(c.dinosaur.species.toLowerCase()) ?? "" : "",
    canonicalFeatureOrder(c.features.map(link => ({ ...definitions.get(link.slug), ...link, name: definitions.get(link.slug)?.name ?? link.slug }))).map(feature => `${feature.name}${feature.value != null ? " " + feature.value : ""}`).join("; "),
  ]);

  const csv = [HEADERS, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  const filename = `dinotcg-cards-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
