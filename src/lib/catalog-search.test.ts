import assert from "node:assert/strict";
import test from "node:test";
import { buildBrowseHref, parseCatalogSearch, type SearchOptions } from "./catalog-search";

const options: SearchOptions = {
  features: [
    { slug: "aquatic", name: "Aquatic", kind: "trait" },
    { slug: "flying", name: "Flying", kind: "trait" },
    { slug: "bone-collector", name: "Bone Collector", kind: "keyword" },
    { slug: "endotherm", name: "Endotherm", kind: "both", aliases: ["Warm Blooded"] },
  ],
  families: [{ slug: "cephalopods", name: "Cephalopods" }, { slug: "fish", name: "Fish" }],
};

test("typed positive/negative terms become visible metadata selections and leave plain text", () => {
  const result = parseCatalogSearch({ q: 'raptor type:dinosaurs tag:"bone collector" -aquatic -tribe:fish tag:"warm blooded"' }, options);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.filters.type, ["dinosaur"]);
  assert.deepEqual(result.filters.feature, ["bone-collector", "endotherm"]);
  assert.deepEqual(result.filters.excludeFeature, ["aquatic"]);
  assert.deepEqual(result.filters.excludeTribe, ["fish"]);
  assert.equal(result.filters.q, "raptor");
  const next = parseCatalogSearch(Object.fromEntries(new URLSearchParams(buildBrowseHref({ ...result.filters, excludeFeature: [] }).split('?')[1])), options);
  assert.deepEqual(next.filters.excludeFeature, [], "Removing a visible exclusion must remove the typed constraint.");
});

test("type shortcuts, all-off selections, legacy links and tribe aliases remain unambiguous", () => {
  assert.deepEqual(parseCatalogSearch({ q: "-dinosaurs -phenomena" }, options).filters.type, ["instant", "adaptation"]);
  assert.deepEqual(parseCatalogSearch({ typesSet: "1" }, options).filters.type, []);
  const old = parseCatalogSearch({ type: "dinosaur", feature: "aquatic", family: "squid" }, options);
  assert.deepEqual(old.errors, []);
  assert.deepEqual(old.filters.tribe, ["cephalopods"]);
  assert.deepEqual(old.filters.feature, ["aquatic"]);
  assert.deepEqual(old.filters.type, ["dinosaur"]);
});

test("invalid explicit filters and conflicting requirements report approved errors", () => {
  for (const [q, expected] of [
    ['tag:"bone collector', "Missing closing quotation mark."],
    ["tag:", "Enter a value after tag:."],
    ["type:banana", "Unknown card type: banana."],
    ["tag:aquatci", "Unknown trait or keyword: aquatci."],
    ["tribe:banana", "Unknown tribe: banana."],
    ["tag:aquatic -aquatic", "Aquatic is both included and excluded."],
    ["type:dinosaur -dinosaurs", "Dinosaur is both included and excluded."],
  ]) {
    const result = parseCatalogSearch({ q }, options);
    assert.ok(result.errors.includes(expected), q);
    assert.equal(result.filters.q, q, "Keep invalid input available for correction.");
  }
  assert.ok(parseCatalogSearch({ feature: "aquatic", excludeFeature: "aquatic" }, options).errors.length);
  assert.ok(parseCatalogSearch({ tribe: "fish", excludeTribe: "fish" }, options).errors.length);
});

test("repeated URL selections survive navigation, and quoted literal text is never reinterpreted", () => {
  const initial = parseCatalogSearch({ q: '"type:dinosaur"', type: ["dinosaur", "instant"], feature: ["aquatic", "flying"], tagMatch: "any", pageSize: "17" }, options);
  const href = buildBrowseHref(initial.filters, { page: "2" });
  const params = new URLSearchParams(href.split('?')[1]);
  assert.deepEqual(params.getAll("feature"), ["aquatic", "flying"]);
  assert.deepEqual(params.getAll("type"), ["dinosaur", "instant"]);
  assert.equal(params.get("pageSize"), "17");
  assert.equal(initial.searchText, "type:dinosaur");
  const next = parseCatalogSearch({ q: params.get('q') ?? undefined }, options);
  assert.equal(next.searchText, "type:dinosaur");
  assert.equal(next.filters.type?.length, 4);
  assert.equal(params.get("tagMatch"), "any");
});
