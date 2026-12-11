import { eq } from "drizzle-orm";
import { db } from "./client";
import { species, speciesFamilies } from "./schema";
import { SPECIES_FAMILY_CORRECTIONS } from "../lib/species-families";

export async function fixFamilyNames() {
  return db.transaction(async (tx) => {
    let corrected = 0;
    for (const [oldName, name] of Object.entries(SPECIES_FAMILY_CORRECTIONS)) {
      const [old] = await tx.select().from(speciesFamilies).where(eq(speciesFamilies.name, oldName));
      if (!old) continue;
      const [existing] = await tx.select().from(speciesFamilies).where(eq(speciesFamilies.name, name));
      if (existing) {
        await tx.update(species).set({ speciesFamilyId: existing.id }).where(eq(species.speciesFamilyId, old.id));
        await tx.delete(speciesFamilies).where(eq(speciesFamilies.id, old.id));
      } else {
        await tx.update(speciesFamilies).set({ name }).where(eq(speciesFamilies.id, old.id));
      }
      corrected++;
    }
    return corrected;
  });
}
