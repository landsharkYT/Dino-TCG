import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { pool } from "../src/db/pool";
import { cards, dinosaurCards, species, speciesFamilies } from "../src/db/schema";
import { upsertSpecies } from "../src/db/species-tribes";
import { cardRevision } from "../src/db/card-revision";
import { migrateCardTribes } from "../src/db/migrate-card-tribes";
import { buildBackup, computeDiff } from "../src/lib/backup";

async function main() {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL ?? "").hostname)) throw new Error("Run integration checks against a local database only.");
  const preview = await migrateCardTribes();
  assert.equal(preview.changedSpecies, 0, "migration is idempotent after application");
  assert.equal(preview.assignedCards, preview.dinosaurs);
  const [shared] = await db.select({ id: species.id, name: species.name, tribe: species.speciesFamilyId }).from(species).innerJoin(dinosaurCards, eq(dinosaurCards.speciesId, species.id)).limit(1);
  assert.ok(shared);
  const [different] = await db.select().from(speciesFamilies).where(sql`${speciesFamilies.id} != ${shared.tribe} and ${speciesFamilies.name} = 'Raptors'`);
  assert.ok(different);
  const rollback = new Error("intentional rollback");
  const temporaryName = `Tribe verification ${randomUUID()}`;
  await assert.rejects(db.transaction(async tx => {
    const before = await tx.select({ id: cards.id, revision: cardRevision }).from(cards).innerJoin(dinosaurCards, eq(dinosaurCards.cardId, cards.id)).where(eq(dinosaurCards.speciesId, shared.id));
    const id = await upsertSpecies(tx, shared.name, different.id);
    assert.equal(id, shared.id, "changing tribe preserves species identity");
    const [changed] = await tx.select().from(species).where(eq(species.id, shared.id));
    assert.equal(changed.speciesFamilyId, different.id);
    const after = await tx.select({ id: cards.id, revision: cardRevision }).from(cards).innerJoin(dinosaurCards, eq(dinosaurCards.cardId, cards.id)).where(eq(dinosaurCards.speciesId, shared.id));
    assert.equal(after.length, before.length);
    assert.ok(after.every(row => before.find(prior => prior.id === row.id)?.revision !== row.revision), "every shared card revision changes");
    const created = await upsertSpecies(tx, temporaryName, different.id);
    assert.equal(await upsertSpecies(tx, temporaryName.toUpperCase(), different.id), created, "case-insensitive reuse");
    throw rollback;
  }), error => error === rollback);
  const [restored] = await db.select().from(species).where(eq(species.id, shared.id));
  assert.equal(restored.speciesFamilyId, shared.tribe);
  assert.equal((await db.select().from(species).where(eq(species.name, temporaryName))).length, 0);
  const backup = await buildBackup();
  const old = { ...backup, speciesFamilies: [{ name: "Abelisaurid", createdAt: backup.exportedAt, updatedAt: backup.exportedAt }], species: backup.species.map(record => ({ ...record, speciesFamily: "Abelisaurid" })) };
  const diff = await computeDiff(old);
  assert.equal(diff.tribeConversions.length, backup.species.length);
  assert.ok(diff.species.every(record => record.tribe !== "Abelisaurid"));
  assert.equal((await migrateCardTribes()).changedSpecies, 0);
  console.log("PASS: complete migration coverage, idempotence, shared-species updates, dependent revisions, rollback of edits and new species, case-insensitive reuse, legacy backup conversion preview.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
