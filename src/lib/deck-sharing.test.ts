import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
  decodeShare,
  encodeShare,
  guestShareState,
  resolvedShare,
  shareURL,
  shareCodeAt,
  snapshotFromState,
  INVALID_SHARE,
  LARGE_SHARE,
} from "./deck-sharing";
import { exportDeckJson, parseImportedDeck } from "./decklist";
const first = {
  id: randomUUID(),
  slug: "first",
  name: "First",
  cardType: "dinosaur",
};
const second = {
  id: randomUUID(),
  slug: "second",
  name: "Second",
  cardType: "instant",
};
const deck = {
  name: "私の dinosaur 🦖",
  entries: [
    { cardId: first.id, slug: first.slug, name: first.name, qty: 5 },
    { cardId: second.id, slug: second.slug, name: second.name, qty: 2 },
  ],
};

test("share round trip retains title and illegal quantities, excludes private metadata and preserves prefix", () => {
  const input = {
    ...deck,
    id: randomUUID(),
    revision: 91,
    userId: randomUUID(),
    email: "private@example.test",
  };
  const url = new URL(shareURL("https://example.test", "/dino-tcg", input));
  assert.equal(url.pathname, "/dino-tcg/builder");
  assert.equal(url.search, "");
  const code = shareCodeAt(url);
  assert.ok(code);
  const result = decodeShare(code, [first, second]);
  assert.deepEqual(result, { ok: true, deck });
  for (const secret of [input.id, input.userId, input.email, "revision"]) {
    assert.equal(JSON.stringify(result).includes(secret), false);
  }
});
test("card rename resolves by ID and deleted/recreated slugs remain unavailable without collapse", () => {
  const renamed = { ...first, slug: "renamed", name: "Renamed" };
  assert.equal(
    resolvedShare(deck, [renamed, second]).entries[0].slug,
    "renamed",
  );
  const replacement = { ...first, id: randomUUID() };
  assert.equal(
    guestShareState(deck, [replacement, second])[`card-${first.id}`],
    5,
  );
  assert.equal(guestShareState(deck, [replacement, second]).first, undefined);
  const two = {
    name: "Same old slug",
    entries: [
      deck.entries[0],
      { ...deck.entries[0], cardId: replacement.id, qty: 1 },
    ],
  };
  const decoded = decodeShare(encodeShare(two), [replacement]);
  assert.equal(decoded.ok, true);
  assert.equal(Object.keys(guestShareState(two, [replacement])).length, 2);
  for (const entries of [two.entries, [...two.entries].reverse()]) {
    const copy = snapshotFromState(
      two.name,
      guestShareState({ ...two, entries }, [replacement]),
      [replacement],
      entries,
    );
    assert.deepEqual(
      new Map(copy.entries.map((entry) => [entry.cardId, entry.qty])),
      new Map(two.entries.map((entry) => [entry.cardId, entry.qty])),
    );
    assert.equal(decodeShare(encodeShare(copy), [replacement]).ok, true);
  }
});
test("legacy links resolve known cards and retain unresolved cards while rejecting partial and duplicate input", () => {
  const result = decodeShare("first:5,deleted:1", [first]);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.deck.entries[1].cardId, null);
    assert.equal(result.deck.entries[1].slug, "deleted");
  }
  for (const code of [
    "",
    "first:1,broken",
    "first:1,first:2",
    "first:0",
    "first:-1",
    "first:1.5",
    "first:1000",
    "v3.abc",
    "v2.!",
    "v2.a",
    "first:1:",
    "x".repeat(128 * 1024 + 1),
  ]) {
    assert.deepEqual(
      decodeShare(code, [first]),
      { ok: false, error: INVALID_SHARE },
      code.slice(0, 60),
    );
  }
});
test("new payload validation rejects duplicate IDs, excessive rows and malformed quantities atomically", () => {
  const raw = (value: unknown) =>
    "v2." + Buffer.from(JSON.stringify(value)).toString("base64url");
  for (const entries of [
    [deck.entries[0], deck.entries[0]],
    [{ ...deck.entries[0], qty: 0 }],
    [{ ...deck.entries[0], qty: 1.5 }],
    [{ ...deck.entries[0], cardId: "bad" }],
    Array.from({ length: 501 }, (_, i) => ({
      ...deck.entries[0],
      cardId: null,
      slug: `s${i}`,
    })),
  ]) {
    assert.equal(
      decodeShare(raw({ version: 2, name: "Invalid", entries }), [first]).ok,
      false,
    );
  }
  assert.throws(
    () =>
      encodeShare({
        name: "Large",
        entries: Array.from({ length: 500 }, (_, i) => ({
          cardId: null,
          slug: `s${i}` + "x".repeat(195),
          name: "x".repeat(300),
          qty: 999,
        })),
      }),
    { message: LARGE_SHARE },
  );
});
test("browser copies export and reshare unavailable identities without rebinding replacements", () => {
  const missing = { name: "Unavailable", entries: [deck.entries[0]] };
  const state = guestShareState(missing, []);
  const copied = snapshotFromState(
    missing.name,
    state,
    [{ ...first, id: randomUUID() }],
    missing.entries,
  );
  assert.deepEqual(copied, missing);
  const imported = parseImportedDeck(
    exportDeckJson(missing.name, state, missing.entries),
  );
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.deepEqual(imported.deck.entries, missing.entries);
    assert.equal(
      decodeShare(
        encodeShare({
          name: imported.deck.name,
          entries: imported.deck.entries ?? [],
        }),
        [],
      ).ok,
      true,
    );
  }
  const url = new URL("https://example.test/dino-tcg/builder?d=first%3A1");
  assert.equal(shareCodeAt(url), "first:1");
});
