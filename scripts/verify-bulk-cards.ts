import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { cards, cardVersions, cardBulkOperations, users, speciesFamilies, species, dinosaurCards, features, cardFeatures } from "../src/db/schema";
import { cardRevision } from "../src/db/card-revision";
import { executeBulkCards } from "../src/db/bulk-cards";
import { getEditorCatalog } from "../src/db/queries";
import type { BulkCardsInput } from "../src/lib/bulk-cards";

const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost','127.0.0.1','[::1]'].includes(databaseUrl.hostname) || !databaseUrl.pathname.startsWith('/dinotcg_bulk_test_')) throw new Error('Run scripts/verify-bulk-cards.mjs to use a disposable local database.');
const userId = randomUUID();
const familyId = randomUUID(), speciesId = randomUUID(), featureId = randomUUID();
const prefix = `qa-bulk-${Date.now()}`;
const ids: string[] = [randomUUID(), randomUUID(), randomUUID()].sort();
const selection = async () => (await getEditorCatalog()).filter(row => ids.includes(row.id)).map(({ id, revision }) => ({ id, revision }));
const input = async (operation: 'duplicate' | 'delete'): Promise<BulkCardsInput> => ({ operation, requestId: randomUUID(), selection: await selection() });
const status = async (target: 'draft' | 'playtest' | 'final'): Promise<BulkCardsInput> => ({ operation: 'status', target, requestId: randomUUID(), selection: await selection() });
const trigger = `qa_bulk_${randomUUID().replaceAll('-','')}`;
async function main() {
try {
  await db.insert(users).values({ id: userId, passwordHash: "fixture-not-a-login", username: prefix });
  await db.insert(cards).values(ids.map((id,index) => ({ id, slug: `${prefix}-${index}`, name: `${prefix}-${index}`, biomassCost: 1, cardType: index === 0 ? 'dinosaur' as const : 'instant' as const, status: 'draft' as const })));
  await db.insert(speciesFamilies).values({ id:familyId, name:prefix });
  await db.insert(species).values({ id:speciesId, name:prefix, speciesFamilyId:familyId });
  await db.insert(features).values({ id:featureId, slug:prefix, name:prefix, kind:"keyword", valueSupported:true });
  await db.insert(dinosaurCards).values({ cardId:ids[0], hp:9, atk:4, def:2, size:6, speciesId });
  await db.insert(cardFeatures).values({ cardId:ids[0], featureId, value:3 });
  await db.update(cards).set({ artUrl:"https://example.com/qa.png", artist:"QA artist", artCrop:{x:.1,y:.1,w:.8,h:.8}, artSize:{w:1200,h:800}, cardColor:"#123456", cardPattern:"carnivore" }).where(eq(cards.id,ids[0]));
  for (const target of ['playtest', 'final', 'draft'] as const) {
    const request = await status(target);
    const result = await executeBulkCards(userId, request);
    assert.ok(result.ok, `Editor selection must change status to ${target}: ${JSON.stringify(result)}`);
    assert.equal(result.affected, ids.length);
    assert.ok((await db.select().from(cards).where(inArray(cards.id, ids))).every(card => card.status === target));
    assert.deepEqual(await executeBulkCards(userId, request), result);
  }
  const beforeConcurrentVersions = (await db.select().from(cardVersions).where(inArray(cardVersions.cardId, ids))).length;
  assert.equal(beforeConcurrentVersions, 9);
  const catalogRevisions = await selection();
  const transactionRevisions = await db.select({ id: cards.id, revision: cardRevision }).from(cards).where(inArray(cards.id, ids));
  for (const row of catalogRevisions) assert.equal(transactionRevisions.find(current => current.id === row.id)?.revision, row.revision);
  const stale = await status('final');
  await db.update(cards).set({ rulesText:'Changed by another designer' }).where(eq(cards.id, ids[2]));
  const rejected = await executeBulkCards(userId, stale);
  assert.ok(!rejected.ok && rejected.code === 'stale');
  assert.ok((await db.select().from(cards).where(inArray(cards.id,ids))).every(card => card.status === 'draft'));
  assert.equal((await db.select().from(cardBulkOperations).where(eq(cardBulkOperations.id,stale.requestId))).length,0);

  const copies = await input('duplicate');
  const [first, retry] = await Promise.all([executeBulkCards(userId,copies),executeBulkCards(userId,copies)]);
  assert.ok(first.ok && retry.ok);
  assert.deepEqual(first,retry);
  assert.equal(first.selectedIds.length,3);
  assert.equal((await db.select().from(cards).where(inArray(cards.id,first.selectedIds))).length,3);
  const [copiedDino] = await db.select().from(dinosaurCards).where(eq(dinosaurCards.cardId,first.selectedIds[0]));
  assert.equal(copiedDino.speciesId,speciesId); assert.equal(copiedDino.hp,9);
  const [copiedFeature] = await db.select().from(cardFeatures).where(eq(cardFeatures.cardId,first.selectedIds[0]));
  assert.equal(copiedFeature.featureId,featureId); assert.equal(copiedFeature.value,3);
  const [copiedCard] = await db.select().from(cards).where(eq(cards.id,first.selectedIds[0]));
  assert.equal(copiedCard.status,'draft'); assert.equal(copiedCard.cardColor,'#123456'); assert.equal(copiedCard.cardPattern,'carnivore'); assert.equal(copiedCard.artUrl,'https://example.com/qa.png');
  assert.deepEqual(copiedCard.artCrop,{x:.1,y:.1,w:.8,h:.8}); assert.deepEqual(copiedCard.artSize,{w:1200,h:800});
  assert.equal((await db.select().from(cardVersions).where(eq(cardVersions.cardId,copiedCard.id))).length,0);
  const wrongRequest = await executeBulkCards(userId,{ ...copies, operation:'delete' });
  assert.ok(!wrongRequest.ok && wrongRequest.code === 'invalid');

  const initial = await status('playtest');
  const final = { ...initial, requestId:randomUUID(), target:'final' as const };
  const concurrent = await Promise.all([executeBulkCards(userId,initial),executeBulkCards(userId,final)]);
  assert.equal(concurrent.filter(result=>result.ok).length,1);
  assert.equal(concurrent.filter(result=>!result.ok && result.code==='stale').length,1);
  assert.equal((await db.select().from(cardVersions).where(inArray(cardVersions.cardId,ids))).length,beforeConcurrentVersions + 3);
  const reset = await executeBulkCards(userId,await status('draft')); assert.ok(reset.ok);
  const skip = await executeBulkCards(userId,await status('draft')); assert.ok(skip.ok && skip.affected===0 && skip.skipped===3);

  // Reject the final row, after earlier writes, to prove transaction rollback.
  await db.execute(sql.raw(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF TG_OP = 'UPDATE' AND NEW.id = '${ids[2]}'::uuid THEN RAISE EXCEPTION 'QA rollback'; END IF;
    IF TG_OP = 'DELETE' AND OLD.id = '${ids[2]}'::uuid THEN RAISE EXCEPTION 'QA rollback'; END IF;
    IF TG_OP = 'INSERT' AND NEW.name = '${prefix}-2 (copy)' THEN RAISE EXCEPTION 'QA rollback'; END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END $$`));
  await db.execute(sql.raw(`CREATE TRIGGER ${trigger} BEFORE INSERT OR UPDATE OR DELETE ON cards FOR EACH ROW EXECUTE FUNCTION ${trigger}()`));
  for (const request of [await status('final'),await input('duplicate'),await input('delete')]) {
    const beforeCards = await db.select().from(cards).where(sql`${cards.slug} like ${prefix+'%'}`);
    const beforeVersions = await db.select().from(cardVersions).where(inArray(cardVersions.cardId,ids));
    const result = await executeBulkCards(userId,request);
    assert.ok(!result.ok && result.code==='failed');
    assert.deepEqual(await db.select().from(cards).where(sql`${cards.slug} like ${prefix+'%'}`),beforeCards);
    assert.deepEqual(await db.select().from(cardVersions).where(inArray(cardVersions.cardId,ids)),beforeVersions);
    assert.equal((await db.select().from(cardBulkOperations).where(eq(cardBulkOperations.id,request.requestId))).length,0);
  }
  await db.execute(sql.raw(`DROP TRIGGER ${trigger} ON cards`));
  await db.execute(sql.raw(`DROP FUNCTION ${trigger}()`));
  const deletion = await input('delete');
  const deleted = await executeBulkCards(userId,deletion); assert.ok(deleted.ok && deleted.affected===3);
  assert.equal((await db.select().from(cardVersions).where(inArray(cardVersions.cardId,ids))).length,0);
  assert.deepEqual(await executeBulkCards(userId,deletion),deleted);
  console.log('PASS: stale selection, concurrent idempotent duplication, conflicting status batches, version snapshots, unchanged status skips, forced mid-batch rollback for all three actions, delete cascades and replay.');
} finally {
  await db.execute(sql.raw(`DROP TRIGGER IF EXISTS ${trigger} ON cards`));
  await db.execute(sql.raw(`DROP FUNCTION IF EXISTS ${trigger}()`));
  await db.delete(cards).where(sql`${cards.slug} like ${prefix+'%'}`);
  await db.delete(species).where(eq(species.id,speciesId));
  await db.delete(speciesFamilies).where(eq(speciesFamilies.id,familyId));
  await db.delete(features).where(eq(features.id,featureId));
  await db.delete(users).where(eq(users.id,userId));
  await db.$client.end();
}

}
void main().catch(error => { console.error(error); process.exitCode = 1; });
