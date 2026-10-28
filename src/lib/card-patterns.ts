export const CARD_PATTERNS = ["none", "herbivore", "carnivore", "omnivore", "flying", "aquatic"] as const;

export type CardPattern = (typeof CARD_PATTERNS)[number];

export const CARD_PATTERN_ART: Record<Exclude<CardPattern, "none">, { src: string; opacity: number }> = {
  herbivore: { src: "/card-patterns/herbivore-botanical-v1.webp", opacity: 0.45 },
  carnivore: { src: "/card-patterns/carnivore.svg", opacity: 1 },
  omnivore: { src: "/card-patterns/omnivore.svg", opacity: 1 },
  flying: { src: "/card-patterns/flying.svg", opacity: 1 },
  aquatic: { src: "/card-patterns/aquatic.svg", opacity: 1 },
};
