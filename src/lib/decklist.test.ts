import assert from "node:assert/strict";
import test from "node:test";
import { addToDeck, parseImportedDeck, removeFromDeck, validateDeck } from "./decklist";

const cards = [
  { slug: "dinosaur", name: "Dinosaur", cardType: "dinosaur" },
  { slug: "instant", name: "Instant", cardType: "instant" },
  { slug: "adaptation", name: "Adaptation", cardType: "adaptation" },
  { slug: "phenomenon", name: "Phenomenon", cardType: "phenomenon" },
];
const catalog = new Map(cards.map(card => [card.slug, card]));

test("adding cards stops at four dinosaurs and one of every other type", () => {
  for (const card of cards) {
    let state = {};
    for (let i = 0; i < 6; i++) state = addToDeck(state, card);
    assert.deepEqual(state, { [card.slug]: card.cardType === "dinosaur" ? 4 : 1 });
  }
});

test("existing decks retain excess copies and receive named validation errors", () => {
  const state = { dinosaur: 5, instant: 3, adaptation: 2, phenomenon: 2 };
  const original = { ...state };
  const result = validateDeck(state, catalog);
  assert.equal(result.total, 12);
  assert.equal(result.errors.length, 4);
  assert.ok(result.errors.includes("Dinosaur: maximum 4 copies"));
  assert.ok(result.errors.includes("Instant: maximum 1 copy"));
  assert.deepEqual(state, original);
  assert.deepEqual(removeFromDeck(state, "instant"), { ...state, instant: 2 });
});

test("imports preserve excess copies so the user can correct them", () => {
  const result = parseImportedDeck(JSON.stringify({
    type: "dinotcg-deck", version: 1, name: "Old deck", deck: "dinosaur:5,instant:3",
  }));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.deck.state, { dinosaur: 5, instant: 3 });
  assert.equal(validateDeck(result.deck.state, catalog).errors.length, 2);
});

test("a mixed 60-card deck follows the handbook limits", () => {
  const dinosaurs = Array.from({ length: 14 }, (_, i) => ({ slug: `dino-${i}`, name: `Dino ${i}`, cardType: "dinosaur" }));
  const instants = Array.from({ length: 4 }, (_, i) => ({ slug: `instant-${i}`, name: `Instant ${i}`, cardType: "instant" }));
  const entries = [...dinosaurs, ...instants];
  const state = Object.fromEntries(entries.map(card => [card.slug, card.cardType === "dinosaur" ? 4 : 1]));
  const result = validateDeck(state, new Map(entries.map(card => [card.slug, card])));
  assert.deepEqual(result, { total: 60, errors: [], complete: true });
});

test("unknown cards and oversized decks are reported without dropping cards", () => {
  const result = validateDeck({ dinosaur: 4, removed: 57 }, catalog);
  assert.equal(result.total, 61);
  assert.ok(result.errors.includes('"removed" is no longer a public card'));
  assert.ok(result.errors.includes("Decks cannot exceed 60 cards"));
});

test("invalid stored quantities are not treated as a legal deck", () => {
  const result = validateDeck({ dinosaur: 1.5, instant: -1 }, catalog);
  assert.equal(result.errors.length, 2);
  assert.equal(result.complete, false);
});
