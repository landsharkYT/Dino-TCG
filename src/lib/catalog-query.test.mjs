import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { PgDialect } from 'drizzle-orm/pg-core';
import { buildCardWhere } from '../db/catalog-filter-query.ts';

// Exercise the production condition against disposable rows, without a network database.
test('catalog SQL combines positive groups, any/all and exclusions while keeping drafts hidden', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE cards(id TEXT, name TEXT, rules_text TEXT, flavor_text TEXT, status TEXT, card_type TEXT, biomass_cost INTEGER);
      CREATE TABLE features(id TEXT, slug TEXT);
      CREATE TABLE card_features(card_id TEXT, feature_id TEXT);
      CREATE TABLE dinosaur_cards(card_id TEXT, species_id TEXT, size INTEGER);
      CREATE TABLE species(id TEXT, species_family_id TEXT);
      CREATE TABLE species_families(id TEXT, name TEXT);
      INSERT INTO cards VALUES ('a','A',NULL,NULL,'playtest','dinosaur',3),('b','B',NULL,NULL,'final','dinosaur',4),('c','C','mentions aquatic',NULL,'final','instant',1),('d','D',NULL,NULL,'draft','dinosaur',2),('e','100%','ordinary',NULL,'final','adaptation',2);
      INSERT INTO features VALUES ('water','aquatic'),('air','flying');
      INSERT INTO card_features VALUES ('a','water'),('a','air'),('b','water'),('d','water');
      INSERT INTO species_families VALUES ('fish','Fish'),('squid','Squid');
      INSERT INTO species VALUES ('fish','fish'),('squid','squid');
      INSERT INTO dinosaur_cards VALUES ('a','fish',3),('b','squid',5),('d','fish',4);`);
    const dialect = new PgDialect();
    function find(filters) {
      const { sql, params } = dialect.sqlToQuery(buildCardWhere(filters));
      return db.prepare(`select cards.id from cards where ${sql.replace(/\$\d+/g, '?')} order by cards.id`).all(...params).map(row => row.id);
    }
    assert.deepEqual(find({}), ['a','b','c','e']);
    assert.deepEqual(find({cardTypes:[]}), []);
    assert.deepEqual(find({cardTypes:['instant','adaptation']}), ['c','e']);
    assert.deepEqual(find({featureSlugs:['aquatic','flying'],featureMatch:'all'}), ['a']);
    assert.deepEqual(find({featureSlugs:['aquatic','flying'],featureMatch:'any'}), ['a','b']);
    assert.deepEqual(find({featureSlugs:['aquatic'],excludedFeatureSlugs:['flying']}), ['b']);
    assert.deepEqual(find({excludedFeatureSlugs:['aquatic']}), ['c','e']);
    assert.deepEqual(find({familySlugs:['cephalopods','fish']}), ['a','b']);
    assert.deepEqual(find({excludedFamilySlugs:['cephalopods']}), ['a','c','e']);
    assert.deepEqual(find({featureSlugs:['aquatic'],costMin:4,sizeMin:5}), ['b']);
    assert.deepEqual(find({q:'aquatic'}), ['c'], 'Text mentions must not count as assigned metadata.');
    assert.deepEqual(find({q:'%'}), ['e'], 'Plain text uses literal characters, not LIKE wildcards.');
    assert.deepEqual(find({q:"' OR 1=1 --"}), []);
  } finally { db.close(); }
});
