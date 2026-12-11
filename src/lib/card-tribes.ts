import tribes from "./card-tribes.json";
import legacySpecies from "./legacy-species-tribes.json";

export const CARD_TRIBES = tribes;
export const TRIBE_NAMES = tribes.map(tribe => tribe.name);

export function canonicalTribe(name: string): string | undefined {
  const key = name.trim().toLowerCase();
  if (key === "squid") return "Cephalopods";
  return TRIBE_NAMES.find(tribe => tribe.toLowerCase() === key);
}

export function displayTribe(name: string): string {
  return canonicalTribe(name) ?? name;
}

export function tribeFilterNames(name: string): string[] {
  const canonical = displayTribe(name).trim().toLowerCase();
  return canonical === "cephalopods" ? ["cephalopods", "squid"] : [canonical];
}

export function tribeForSpecies(name: string): string | undefined {
  const key = name.trim().toLowerCase();
  return tribes.find(tribe => tribe.members.some(member => member.species.toLowerCase() === key))?.name
    ?? legacySpecies.find(record => record.species.toLowerCase() === key)?.tribe;
}

export type TribeConversion = { species: string; old: string; next: string };

type ClassificationBackup = {
  exportedAt: string;
  speciesFamilies: { name: string; createdAt: string; updatedAt: string }[];
  species: { name: string; speciesFamily: string; createdAt: string; updatedAt: string }[];
};

export function normalizeBackupTribes<T extends ClassificationBackup>(backup: T) {
  const conversions: TribeConversion[] = [];
  const species = backup.species.map(record => {
    const next = canonicalTribe(record.speciesFamily) ?? tribeForSpecies(record.name);
    if (!next) throw new Error(`No tribe mapping for species "${record.name}" with legacy classification "${record.speciesFamily}". Assign a tribe before importing this backup.`);
    if (record.speciesFamily !== next) conversions.push({ species: record.name, old: record.speciesFamily, next });
    return { ...record, speciesFamily: next };
  });
  const speciesFamilies = TRIBE_NAMES.map(name => {
    const existing = backup.speciesFamilies.find(record => record.name === name)
      ?? backup.speciesFamilies.find(record => canonicalTribe(record.name) === name);
    return existing ? { ...existing, name } : { name, createdAt: backup.exportedAt, updatedAt: backup.exportedAt };
  });
  return { payload: { ...backup, speciesFamilies, species }, conversions };
}
