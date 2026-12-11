import assert from "node:assert/strict";
import test from "node:test";
import { validateCardInput } from "./card-validation";

const dinosaur = {
  name: "Tyrannosaurus Rex", cardType: "dinosaur", biomassCost: 8,
  hp: 12, atk: 6, def: 3, size: 8,
  speciesName: "Tyrannosaurus rex", speciesFamilyId: "123e4567-e89b-42d3-a456-426614174000",
};

test("a missing species produces an actionable field error", () => {
  const result = validateCardInput({ ...dinosaur, speciesName: "   " });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.fieldErrors.speciesName, "Enter a species name.");
  assert.doesNotMatch(JSON.stringify(result), /Too small/);
});

test("one submit reports every invalid field without correcting invalid numbers", () => {
  const result = validateCardInput({ ...dinosaur, name: "", hp: 0, size: 11, biomassCost: 100, speciesName: "" });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.deepEqual(Object.keys(result.fieldErrors).sort(), ["biomassCost", "hp", "name", "size", "speciesName"]);
  assert.match(result.fieldErrors.hp, /HP.*at least 1/);
  assert.match(result.fieldErrors.biomassCost, /Biomass cost.*99/);
});

test("blank or fractional numeric values have field-specific messages", () => {
  for (const hp of [Number.NaN, 1.5]) {
    const result = validateCardInput({ ...dinosaur, hp });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.fieldErrors.hp, /whole number.*HP/);
  }
});

test("zero attack and defence are valid, but size zero is not", () => {
  assert.equal(validateCardInput({ ...dinosaur, atk: 0, def: 0 }).ok, true);
  const result = validateCardInput({ ...dinosaur, size: 0 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.fieldErrors.size, /Size.*at least 1/);
});

test("non-Dinosaur cards do not require species fields", () => {
  const result = validateCardInput({ name: "Flash Flood", cardType: "instant", biomassCost: 3 });
  assert.equal(result.ok, true);
});

test("valid input retains its species and receives the normal draft default", () => {
  const result = validateCardInput(dinosaur);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.status, "draft");
    assert.equal(result.data.cardType, "dinosaur");
    if (result.data.cardType === "dinosaur") assert.equal(result.data.speciesName, dinosaur.speciesName);
  }
});

const crushId = "123e4567-e89b-42d3-a456-426614174001";
const definitions = [{ id: crushId, slug: "crush" }];

test("Crush requires a value on save without inventing one for an existing assignment", () => {
  const input = { ...dinosaur, features: [{ featureId: crushId, value: null }] };
  const result = validateCardInput(input, definitions);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.fieldErrors[`feature-${crushId}`], "Enter a positive whole number for Crush.");
  assert.equal(input.features[0].value, null);
});

test("Crush accepts positive whole numbers without a gameplay cap and retains other fields", () => {
  for (const value of [1, 2, 11, 100]) {
    const result = validateCardInput({ ...dinosaur, features: [{ featureId: crushId, value }] }, definitions);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.features[0].value, value);
      assert.equal(result.data.name, dinosaur.name);
    }
  }
});

test("Crush rejects zero, negative and fractional values", () => {
  for (const value of [0, -1, 1.5, Number.NaN]) {
    assert.equal(validateCardInput({ ...dinosaur, features: [{ featureId: crushId, value }] }, definitions).ok, false);
  }
});

test("deselecting Crush removes its requirement and custom keywords remain unchanged", () => {
  assert.equal(validateCardInput(dinosaur, definitions).ok, true);
  assert.equal(validateCardInput({ ...dinosaur, features: [{ featureId: crushId, value: null }] }, [{ id: crushId, slug: "custom" }]).ok, true);
});
