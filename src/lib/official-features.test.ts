import assert from "node:assert/strict";
import test from "node:test";
import { applyOfficialFeature, getOfficialFeature, OFFICIAL_FEATURES } from "./official-features";

test("numeric keywords accept numeric values", () => {
  assert.deepEqual(OFFICIAL_FEATURES.filter(feature => feature.valueSupported).map(feature => feature.slug).sort(), ["crush", "poisonous", "repair", "venomous"]);
});

test("official metadata supersedes stale records without changing identities, values, or source objects", () => {
  const stored = Object.freeze({
    id: "existing-crush-id", slug: "crush", name: "Crush", kind: "keyword",
    value: null, valueSupported: false, behaviorText: "Old definition", aliases: ["custom alias"],
  });
  const effective = applyOfficialFeature(stored);
  assert.notEqual(effective, stored);
  assert.deepEqual(effective, {
    ...stored,
    behaviorText: getOfficialFeature("crush")?.behaviorText,
    valueSupported: true,
  });
  assert.equal(stored.valueSupported, false);
  assert.equal(stored.behaviorText, "Old definition");
  assert.equal(effective.value, null, "Never invent a legacy Crush value");
  assert.equal(applyOfficialFeature({ ...stored, value: 4 }).value, 4);
});

test("custom definitions and diet metadata remain unchanged, with explicit defaults for absent metadata", () => {
  const custom = { id: "custom-id", slug: "custom-keyword", behaviorText: "Custom exact wording.", valueSupported: true };
  assert.deepEqual(applyOfficialFeature(custom), custom);
  const diet = { slug: "herbivore", name: "Herbivore", behaviorText: null, valueSupported: false };
  assert.deepEqual(applyOfficialFeature(diet), diet);
  assert.deepEqual(applyOfficialFeature({ slug: "unknown" }), { slug: "unknown", behaviorText: null, valueSupported: false });
});
