import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { CARD_TRIBES } from "./card-tribes";

export const silhouetteSourceSchema = z.array(z.object({
  family: z.string(),
  file: z.string().regex(/^[a-z0-9-]+\.svg$/),
  title: z.string().min(1),
  sourceUrl: z.url().startsWith("https://www.phylopic.org/images/"),
  creator: z.string().min(1),
  license: z.string().min(1),
  licenseUrl: z.url().startsWith("https://creativecommons.org/"),
  svgUrl: z.url().startsWith("https://images.phylopic.org/images/"),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
}));

export async function getSilhouetteCredits() {
  const sourceText = await readFile(path.join(process.cwd(), "public/species-family-icons/licenses/sources.json"), "utf8");
  const sources = silhouetteSourceSchema.parse(JSON.parse(sourceText));
  return sources.map(source => ({
    ...source,
    sourceTitle: source.title,
    tribes: CARD_TRIBES.filter(tribe => tribe.icon === source.file).map(tribe => tribe.name),
  })).sort((a, b) => (a.tribes[0] ?? a.family).localeCompare(b.tribes[0] ?? b.family));
}
