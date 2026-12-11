import 'dotenv/config';
import assert from 'node:assert/strict';
import { db } from '../src/db/client';
import { cards, cardFeatures, features, users } from '../src/db/schema';
import { syncRulesKeywords } from '../src/db/sync-rules-keywords';
import { getEditOptions } from '../src/db/queries';

async function main() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw Error('Only verify against the local database.');
  try {
    const before = await db.select().from(features);
    const cardRows = await db.select().from(cards);
    const links = await db.select().from(cardFeatures);
    const accounts = await db.select().from(users);
    const result = await syncRulesKeywords();
    const options = await getEditOptions();
    for (const name of ['Bleed','Runner','Amphibious']) assert.equal(options.features.find(row => row.name === name)?.kind, 'keyword');
    assert.equal(options.features.some(row => row.name === 'Ambush'), false, 'Ambush stays an Instant only');
    const after = await db.select().from(features);
    for (const old of before) {
      const row = after.find(row => row.id === old.id);assert.ok(row, 'Existing feature IDs are preserved');
      if (old.slug === 'amphibious' && old.kind === 'trait') assert.deepEqual({ ...row, kind: old.kind, updatedAt: old.updatedAt }, old);
      else assert.deepEqual(row, old, 'Unrelated feature definitions remain unchanged');
    }
    assert.deepEqual(await db.select().from(cards), cardRows);
    assert.deepEqual(await db.select().from(cardFeatures), links);
    assert.deepEqual(await db.select().from(users), accounts);
    assert.deepEqual(await syncRulesKeywords(), { added: [], reclassified: [] }, 'The update is idempotent');
    console.log(`PASS: ${result.added.length} added, ${result.reclassified.length} reclassified; all three appear as editor keywords, IDs/card assignments/cards/accounts preserved; second run makes no changes.`);
  } finally { await db.$client.end(); }
}
void main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : 'Keyword verification failed.');process.exitCode = 1; });
