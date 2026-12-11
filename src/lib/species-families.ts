import { CARD_TRIBES, TRIBE_NAMES, canonicalTribe } from "./card-tribes";

export const LEGACY_SPECIES_FAMILY_NAMES = [
  "Tyrannosaurid", "Spinosaurid", "Ornithomimid", "Therizinosaurid",
  "Abelisaurid", "Iguanodontid", "Stegosaurid", "Ankylosaurid",
  "Sauropoda", "Ceratopsid", "Dromaeosaurid", "Pachycephalosaurid",
  "Hadrosaurid", "Pterosaur", "Mosasaur", "Plesiosaur", "Ichthyosaur", "Crocodilian",
];

export const SPECIES_FAMILY_NAMES = TRIBE_NAMES;

export const SPECIES_FAMILY_CORRECTIONS: Readonly<Record<string, string>> = {
  Stegosorid: "Stegosaurid",
  Dromeasaur: "Dromaeosaurid",
  Pachycephasaurid: "Pachycephalosaurid",
  Ichtyosaur: "Ichthyosaur",
};

export function canonicalSpeciesFamilyName(name: string): string {
  return Object.entries(SPECIES_FAMILY_CORRECTIONS).find(([old]) => old.toLowerCase() === name.toLowerCase())?.[1] ?? name;
}

export function speciesFamilyIcon(name: string | null | undefined): string | null {
  if (!name) return null;
  const tribe = CARD_TRIBES.find(tribe => tribe.name === canonicalTribe(name));
  if (tribe) return `/species-family-icons/${tribe.icon}`;
  const canonical = LEGACY_SPECIES_FAMILY_NAMES.find((family) => family.toLowerCase() === name.toLowerCase());
  return canonical ? `/species-family-icons/${canonical.toLowerCase()}.svg` : null;
}
