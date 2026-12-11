import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const sourceSchema = z.array(z.object({
  source: z.string(),
  title: z.string(),
  sourceUrl: z.string().url().startsWith("https://game-icons.net/"),
}));

const STAT_ICONS = [
  { source: "health", label: "HP / health", image: "/hp.svg" },
  { source: "attack", label: "ATK / attack", image: "/attack.svg" },
  { source: "shield", label: "DEF / shield", image: "/defense.svg" },
  { source: "size", label: "Size", image: "/size.svg" },
];

export async function getStatIconCredits() {
  const [text, sourceText] = await Promise.all([
    readFile(path.join(process.cwd(), "public/card-svg credits/credits.txt"), "utf8"),
    readFile(path.join(process.cwd(), "public/card-svg credits/sources.json"), "utf8"),
  ]);
  const sources = sourceSchema.parse(JSON.parse(sourceText));
  const byIcon = new Map<string, { creator: string; creatorUrl: string; license: string; licenseUrl: string }>();
  for (const line of text.split(/\r?\n/).filter((line) => line.trim())) {
    const match = line.trim().match(/^([^:]+):\s*name:?\s+(.+?)\s+(https?:\/\/\S+)\s+(https:\/\/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)\/)$/);
    if (!match) throw new Error("Unrecognized card stat icon credit");
    const credit = {
      creator: match[2],
      creatorUrl: match[3],
      license: `CC ${match[5].toUpperCase()} ${match[6]}`,
      licenseUrl: match[4],
    };
    for (const name of match[1].split(",").map((name) => name.trim()).filter(Boolean)) {
      byIcon.set(name, credit);
    }
  }
  return STAT_ICONS.map((icon) => {
    const credit = byIcon.get(icon.source);
    if (!credit) throw new Error(`Missing credit for ${icon.source}`);
    const source = sources.find((source) => source.source === icon.source);
    if (!source) throw new Error(`Missing original source for ${icon.source}`);
    return { ...icon, ...credit, sourceTitle: source.title, sourceUrl: source.sourceUrl };
  });
}
