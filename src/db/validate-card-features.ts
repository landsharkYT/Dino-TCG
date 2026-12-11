import { inArray } from "drizzle-orm";
import { db } from "./client";
import { features } from "./schema";
import type { CardDTO } from "@/lib/schemas";
import { validateRequiredFeatureValues } from "@/lib/card-validation";

export async function validateCardFeatures(selected: CardDTO["features"]) {
  if (!selected.length) return {};
  const definitions = await db.select({ id: features.id, slug: features.slug })
    .from(features).where(inArray(features.id, selected.map(feature => feature.featureId)));
  return validateRequiredFeatureValues(selected, definitions);
}
