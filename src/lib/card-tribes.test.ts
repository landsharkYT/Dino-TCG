import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { CARD_TRIBES, canonicalTribe, displayTribe, normalizeBackupTribes, tribeFilterNames, tribeForSpecies } from "./card-tribes";
import { speciesFamilyIcon } from "./species-families";
import { cardTextLayout } from "./card-text-layout";

test("approved roster has one tribe per species, all icons and source records exist", () => {
  const members = CARD_TRIBES.flatMap(tribe => tribe.members);
  assert.equal(CARD_TRIBES.length, 29);
  assert.equal(members.length, 80);
  assert.equal(new Set(members.map(member => member.species.toLowerCase())).size, 80);
  assert.equal(new Set(members.map(member => member.slug)).size, 80);
  const sources: { file: string; sha256: string; sourceUrl: string; licenseUrl: string }[] = JSON.parse(readFileSync("public/species-family-icons/licenses/sources.json", "utf8"));
  for (const tribe of CARD_TRIBES) {
    assert.equal(speciesFamilyIcon(tribe.name), `/species-family-icons/${tribe.icon}`);
    assert.ok(existsSync(`public/species-family-icons/${tribe.icon}`));
    assert.ok(sources.some(source => source.file === tribe.icon));
  }
  for (const source of sources) {
    assert.equal(createHash("sha256").update(readFileSync(`public/species-family-icons/${source.file}`)).digest("hex"), source.sha256);
    assert.ok(source.sourceUrl.startsWith("https://www.phylopic.org/images/"));
    assert.ok(source.licenseUrl.startsWith("https://creativecommons.org/"));
  }
});

test("Squid remains a readable, selectable alias for Cephalopods without changing stored IDs", () => {
  assert.equal(canonicalTribe(" SQUID "), "Cephalopods");
  assert.equal(displayTribe("Squid"), "Cephalopods");
  assert.equal(canonicalTribe("birds"), "Birds");
  assert.equal(canonicalTribe("Arthropods"), "Arthropods");
  assert.equal(speciesFamilyIcon("Squid"), speciesFamilyIcon("Cephalopods"));
  assert.equal(speciesFamilyIcon("Birds"), "/species-family-icons/birds.svg");
  assert.equal(speciesFamilyIcon("Arthropods"), "/species-family-icons/arthropods.svg");
  assert.deepEqual(tribeFilterNames("squid"), ["cephalopods", "squid"]);
  assert.deepEqual(tribeFilterNames("Cephalopods"), tribeFilterNames("squid"));
  assert.deepEqual(tribeFilterNames("Birds"), ["birds"]);
  const layout = cardTextLayout({ name: "Test", cardType: "dinosaur", biomassCost: 1, dinosaur: { hp: 1, atk: 1, def: 0, size: 1, familyName: "Squid" } });
  assert.equal(layout.family, "Cephalopods");
});

test("mixed legacy families are mapped by species, not family aliases", () => {
  assert.equal(tribeForSpecies(" Tyrannosaurus rex "), "Tyrannosaurs");
  assert.equal(tribeForSpecies("Mammuthus primigenius"), "Mammals");
  assert.equal(tribeForSpecies("Allosaurus fragilis"), "Allosaurs");
  assert.equal(tribeForSpecies("unknown species"), undefined);
});

test("all approved species and tribe labels fit the existing card header", () => {
  for (const tribe of CARD_TRIBES) for (const member of tribe.members) {
    const layout = cardTextLayout({ name: member.slug, cardType: "dinosaur", biomassCost: 0, dinosaur: { hp: 1, atk: 0, def: 0, size: 1, speciesName: member.species, familyName: tribe.name } });
    assert.equal(layout.subtitle.overflow, false, `${member.species}: ${tribe.name}`);
  }
});

const date = "2026-11-30T00:00:00.000Z";
const backup = {
  exportedAt: date,
  speciesFamilies: [{ name: "Abelisaurid", createdAt: date, updatedAt: date }],
  species: ["Tyrannosaurus rex", "Mammuthus primigenius"].map(name => ({ name, speciesFamily: "Abelisaurid", createdAt: date, updatedAt: date })),
  cards: [{ versions: [{ data: { family: "Abelisaurid", speciesId: "original-id" } }] }],
};

test("legacy import conversion is repeatable and preserves species identity, dates and snapshots", () => {
  const original = JSON.stringify(backup);
  const { payload, conversions } = normalizeBackupTribes(backup);
  assert.equal(conversions.length, 2);
  assert.deepEqual(payload.species.map(species => species.speciesFamily), ["Tyrannosaurs", "Mammals"]);
  assert.equal(JSON.stringify(backup), original);
  assert.deepEqual(payload.cards, backup.cards);
  assert.deepEqual(payload.species.map(species => [species.name, species.createdAt, species.updatedAt]), backup.species.map(species => [species.name, species.createdAt, species.updatedAt]));
  assert.deepEqual(normalizeBackupTribes(payload), { payload, conversions: [] });
});

test("new explicit tribe assignments survive imports and unknown legacy species fail closed", () => {
  const known = { ...backup, species: [{ ...backup.species[0], speciesFamily: "Raptors" }] };
  assert.equal(normalizeBackupTribes(known).payload.species[0].speciesFamily, "Raptors");
  assert.throws(() => normalizeBackupTribes({ ...backup, species: [{ ...backup.species[0], name: "Unknown animal" }] }), /No tribe mapping/);
});

test("Squid backups preserve arbitrary species assignments and history under the category rename", () => {
  const legacy = {
    ...backup,
    speciesFamilies: [{ name: "Squid", createdAt: date, updatedAt: date }],
    species: ["Tusoteuthis longa", "Anomalocaris canadensis", "Unknown new species"].map(name => ({ name, speciesFamily: "Squid", createdAt: date, updatedAt: date })),
  };
  const original = JSON.stringify(legacy);
  const { payload, conversions } = normalizeBackupTribes(legacy);
  assert.equal(conversions.length, 3);
  assert.deepEqual(payload.species, legacy.species.map(record => ({ ...record, speciesFamily: "Cephalopods" })));
  assert.deepEqual(payload.cards, legacy.cards);
  assert.equal(JSON.stringify(legacy), original);
  assert.ok(payload.speciesFamilies.some(record => record.name === "Cephalopods" && record.createdAt === date));
  assert.ok(payload.speciesFamilies.some(record => record.name === "Birds"));
  assert.ok(payload.speciesFamilies.some(record => record.name === "Arthropods"));
  assert.deepEqual(normalizeBackupTribes(payload), { payload, conversions: [] });
});

test("the unused live Dinichthys record converts to Fish without losing its identity", () => {
  const unused = { id: "20516194-23af-4abc-a954-cb8e740a9ca6", name: "Dinichthys terrelli", speciesFamily: "Abelisaurid", createdAt: date, updatedAt: date };
  const input = { ...backup, species: [...backup.species, unused] };
  const { payload, conversions } = normalizeBackupTribes(input);
  assert.deepEqual(payload.species.at(-1), { ...unused, speciesFamily: "Fish" });
  assert.deepEqual(conversions.at(-1), { species: unused.name, old: "Abelisaurid", next: "Fish" });
  assert.deepEqual(payload.cards, input.cards);
  assert.deepEqual(normalizeBackupTribes(payload), { payload, conversions: [] });
});

test("all 80 roster species plus the unused legacy species pass full-backup conversion", () => {
  const names = [...CARD_TRIBES.flatMap(tribe => tribe.members.map(member => member.species)), "Dinichthys terrelli"];
  const { payload, conversions } = normalizeBackupTribes({ ...backup, species: names.map(name => ({ name, speciesFamily: "Abelisaurid", createdAt: date, updatedAt: date })) });
  assert.equal(payload.species.length, 81);
  assert.equal(conversions.length, 81);
  assert.equal(payload.species.at(-1)?.speciesFamily, "Fish");
});
