import { eq, sql } from "drizzle-orm";
import { db } from "./client";
import { species, speciesFamilies } from "./schema";
import { TRIBE_NAMES, canonicalTribe, tribeForSpecies } from "../lib/card-tribes";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function preservationHashes(tx: Tx) {
  const tables = await tx.execute<{ name: string }>(sql`select tablename as name from pg_tables where schemaname = 'public' and tablename not in ('species', 'species_families') order by tablename`);
  const hashes: Record<string, string> = {};
  for (const { name } of tables.rows) {
    const result = await tx.execute<{ hash: string }>(sql`select md5(coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text)::text, '[]')) as hash from ${sql.identifier(name)} t`);
    hashes[name] = result.rows[0].hash;
  }
  const identity = await tx.execute<{ hash: string }>(sql`select md5(coalesce(jsonb_agg(to_jsonb(s) - 'species_family_id' - 'updated_at' order by s.id)::text, '[]')) as hash from species s`);
  hashes.speciesIdentity = identity.rows[0].hash;
  return hashes;
}

export async function migrateCardTribes(apply = false) {
  return db.transaction(async tx => {
    await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
    await tx.execute(sql`SET LOCAL statement_timeout = '30s'`);
    if (apply) {
      await tx.execute(sql`SET LOCAL synchronous_commit = on`);
      await tx.execute(sql`LOCK TABLE cards, dinosaur_cards, species, species_families IN SHARE ROW EXCLUSIVE MODE`);
    } else await tx.execute(sql`SET TRANSACTION READ ONLY`);
    const identity = await tx.execute<{ database: string; cards: number; dinosaurs: number; species: number }>(sql`select current_database() as database, (select count(*)::int from cards) as cards, (select count(*)::int from dinosaur_cards) as dinosaurs, (select count(*)::int from species) as species`);
    const rows = await tx.execute<{ id: string; species: string; old: string; cards: number }>(sql`
      select s.id, s.name as species, f.name as old, count(d.card_id)::int as cards
      from species s join species_families f on f.id = s.species_family_id
      left join dinosaur_cards d on d.species_id = s.id
      group by s.id, s.name, f.name order by s.name
    `);
    const assignments = rows.rows.map(row => {
      const next = canonicalTribe(row.old) ?? tribeForSpecies(row.species);
      if (!next) throw new Error(`Unmapped species "${row.species}". Migration aborted without changes.`);
      return { ...row, next };
    });
    const changes = assignments.filter(row => row.old !== row.next);
    if (assignments.length !== identity.rows[0].species) throw new Error("Species coverage check failed. Migration aborted without changes.");
    const before = apply ? await preservationHashes(tx) : null;
    if (apply) {
      for (const name of TRIBE_NAMES) await tx.insert(speciesFamilies).values({ name }).onConflictDoNothing();
      const catalog = await tx.select().from(speciesFamilies);
      for (const row of changes) {
        const tribe = catalog.find(tribe => tribe.name === row.next);
        if (!tribe) throw new Error(`Missing tribe ${row.next}`);
        await tx.update(species).set({ speciesFamilyId: tribe.id, updatedAt: new Date() }).where(eq(species.id, row.id));
      }
      if (JSON.stringify(before) !== JSON.stringify(await preservationHashes(tx))) throw new Error("Preservation check failed. Migration rolled back.");
      const invalid = await tx.execute<{ count: number }>(sql`select count(*)::int as count from species s join species_families f on f.id = s.species_family_id where f.name not in (${sql.join(TRIBE_NAMES.map(name => sql`${name}`), sql`, `)})`);
      if (invalid.rows[0].count !== 0) throw new Error("Tribe coverage check failed. Migration rolled back.");
    }
    return { mode: apply ? "applied" : "dry-run", ...identity.rows[0], assignedSpecies: assignments.length, unusedSpecies: assignments.filter(row => row.cards === 0).length, assignedCards: assignments.reduce((total, row) => total + row.cards, 0), changedSpecies: changes.length, assignments, preservation: before };
  }, { isolationLevel: "serializable" });
}
