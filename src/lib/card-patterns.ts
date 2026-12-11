export const CARD_PATTERNS = ["none", "herbivore", "carnivore", "omnivore", "flying", "aquatic", "amphibious", "ectotherm", "endotherm"] as const;

export type CardPattern = (typeof CARD_PATTERNS)[number];

export const CARD_PATTERN_ART: Record<Exclude<CardPattern, "none">, { src: string; opacity: number }> = {
  herbivore: { src: "/card-patterns/herbivore.webp", opacity: 0.45 },
  carnivore: { src: "/card-patterns/carnivore.webp", opacity: 0.45 },
  omnivore: { src: "/card-patterns/omnivore.webp", opacity: 0.45 },
  flying: { src: "/card-patterns/flying.webp", opacity: 0.45 },
  aquatic: { src: "/card-patterns/aquatic.webp", opacity: 0.45 },
  amphibious: { src: "/card-patterns/amphibious.webp", opacity: 0.45 },
  ectotherm: { src: "/card-patterns/ectotherm.webp", opacity: 0.45 },
  endotherm: { src: "/card-patterns/endotherm.webp", opacity: 0.45 },
};
