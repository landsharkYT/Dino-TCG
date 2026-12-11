import { cardSchema, type CardDTO } from "./schemas";

export type CardFieldErrors = Record<string, string>;

type FeatureDefinition = { id: string; slug?: string };

export function validateRequiredFeatureValues(
  selected: CardDTO["features"], definitions: readonly FeatureDefinition[],
): CardFieldErrors {
  const crush = definitions.find(feature => feature.slug === "crush");
  if (!crush) return {};
  const link = selected.find(feature => feature.featureId === crush.id);
  if (!link || (link.value != null && Number.isInteger(link.value) && link.value > 0)) return {};
  return { [`feature-${crush.id}`]: "Enter a positive whole number for Crush." };
}

const FIELD_LABELS: Readonly<Record<string, string>> = {
  name: "Card name", cardType: "Card type", biomassCost: "Biomass cost",
  hp: "HP", atk: "ATK", def: "DEF", size: "Size",
  speciesName: "Species", speciesFamilyId: "Tribe",
  rulesText: "Rules text", flavorText: "Flavor text", artist: "Artist",
  cardColor: "Card color", cardPattern: "Card pattern", features: "Traits and keywords",
  artUrl: "Artwork URL", artCrop: "Artwork crop", artSize: "Artwork size", status: "Status",
};

export function validateCardInput(input: unknown, definitions: readonly FeatureDefinition[] = []):
  | { ok: true; data: CardDTO }
  | { ok: false; error: string; fieldErrors: CardFieldErrors } {
  const parsed = cardSchema.safeParse(input);
  if (parsed.success) {
    const fieldErrors = validateRequiredFeatureValues(parsed.data.features, definitions);
    return Object.keys(fieldErrors).length
      ? { ok: false, error: "Check the highlighted fields.", fieldErrors }
      : { ok: true, data: parsed.data };
  }
  const fieldErrors: CardFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = String(issue.path[0] ?? "card");
    if (fieldErrors[field]) continue;
    const label = FIELD_LABELS[field] ?? "Card";
    let message = `${label}: check this value.`;
    if (field === "features") message = "Keyword values must be positive whole numbers.";
    else if (field === "speciesFamilyId") message = "Choose a tribe.";
    else if (issue.code === "too_small" && issue.origin === "string") {
      message = field === "speciesName" ? "Enter a species name." : `Enter a ${label.toLowerCase()}.`;
    } else if (issue.code === "too_small" && issue.origin === "number") {
      message = `${label} must be at least ${issue.minimum}.`;
    } else if (issue.code === "too_big" && issue.origin === "number") {
      message = `${label} must be ${issue.maximum} or less.`;
    } else if (issue.code === "invalid_type" && ["biomassCost", "hp", "atk", "def", "size"].includes(field)) {
      message = `Enter a whole number for ${label}.`;
    }
    fieldErrors[field] = message;
  }
  return { ok: false, error: "Check the highlighted fields.", fieldErrors };
}
