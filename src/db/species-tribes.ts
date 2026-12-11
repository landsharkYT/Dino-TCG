import { eq, sql } from "drizzle-orm";
import type { db } from "./client";
import { species, speciesFamilies } from "./schema";
import { canonicalTribe } from "../lib/card-tribes";

type SpeciesTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function upsertSpecies(tx: SpeciesTransaction, name: string, familyId: string): Promise<string> {
  const trimmed = name.trim();
  const [tribe] = await tx.select().from(speciesFamilies).where(eq(speciesFamilies.id, familyId));
  if (!tribe || !canonicalTribe(tribe.name)) throw new Error("Choose a valid tribe.");
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${trimmed.toLowerCase()}, 0))`);
  const [existing] = await tx.select().from(species)
    .where(eq(sql`lower(${species.name})`, trimmed.toLowerCase())).for("update");
  if (existing) {
    if (existing.speciesFamilyId !== familyId) {
      await tx.update(species).set({ speciesFamilyId: familyId, updatedAt: new Date() }).where(eq(species.id, existing.id));
    }
    return existing.id;
  }
  const [row] = await tx.insert(species).values({ name: trimmed, speciesFamilyId: familyId }).returning({ id: species.id });
  return row.id;
}

