import assert from "node:assert/strict";
import { db } from "../src/db/client";
import { pool } from "../src/db/pool";
import { cards, dinosaurCards, species, speciesFamilies } from "../src/db/schema";
import { searchCards, type CardFilters } from "../src/db/queries";
import { SORT_KEYS, type SortDir, type SortKey } from "../src/lib/card-sort";

type Fixture = typeof cards.$inferInsert;
const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const types = ["dinosaur", "instant", "adaptation", "phenomenon"] as const;
const fixtures = Array.from({ length: 125 }, (_, index) => ({
  id: id(index + 1), slug: `pagination-${index + 1}`, name: "Pagination tie",
  biomassCost: index % 4, cardType: index < 80 ? "dinosaur" : types[1 + index % 3],
  status: index === 124 ? "draft" : "final",
  createdAt: new Date(Date.UTC(2020, 0, 1 + index % 3)),
  updatedAt: new Date(Date.UTC(2021, 0, 1 + index % 2)),
} satisfies Fixture));
const stat = (row: Fixture, key: "size" | "atk" | "hp") => {
  const index = fixtures.findIndex(fixture => fixture.id === row.id);
  return key === "size" ? 1 + index % 3 : key === "atk" ? index % 3 : 1 + index % 4;
};
function value(row: typeof fixtures[number], sort: SortKey, dir: SortDir): string | number {
  switch (sort) {
    case "name": return row.name;
    case "cost": return row.biomassCost;
    case "type": return types.indexOf(row.cardType);
    case "created": return row.createdAt.getTime();
    case "edited": return row.updatedAt.getTime();
    case "size": case "atk": case "hp": return row.cardType === "dinosaur" ? stat(row, sort) : dir === "asc" ? 9999 : 0;
  }
}
async function traverse(filter: CardFilters, expectedRows: typeof fixtures, sort: SortKey, dir: SortDir) {
  const expected = [...expectedRows].sort((a, b) => {
    const av = value(a, sort, dir), bv = value(b, sort, dir);
    const primary = av < bv ? -1 : av > bv ? 1 : 0;
    return primary * (dir === "asc" ? 1 : -1) || a.id.localeCompare(b.id);
  }).map(row => row.slug);
  const seen: string[] = [];
  const pages = Math.max(1, Math.ceil(expected.length / 24));
  for (let page = 1; page <= pages; page++) {
    const result = await searchCards(filter, { sort, dir, page });
    assert.equal(result.total, expected.length);
    assert.equal(result.pages, pages);
    assert.equal(result.items.length, Math.min(24, expected.length - 24 * (page - 1)));
    seen.push(...result.items.map(item => item.card.slug));
  }
  assert.equal(new Set(seen).size, expected.length, `${sort}/${dir}: duplicate or omitted cards`);
  assert.deepEqual(seen, expected, `${sort}/${dir}: primary order and unique ID tie-breaker`);
  assert.equal((await searchCards(filter, { sort, dir, page: pages + 1 })).page, pages);
}
async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !url.pathname.startsWith("/dinotcg_pagination_test_")) throw new Error("Run through scripts/verify-card-pagination.mjs against its disposable database.");
  const [tyrannosaurs, raptors] = await db.insert(speciesFamilies).values([{ name: "Tyrannosaurs" }, { name: "Raptors" }]).returning();
  const [tyrannosaur, raptor] = await db.insert(species).values([{ name: "Tyrannosaurus rex", speciesFamilyId: tyrannosaurs.id }, { name: "Velociraptor mongoliensis", speciesFamilyId: raptors.id }]).returning();
  await db.insert(cards).values([...fixtures].reverse());
  await db.insert(dinosaurCards).values(fixtures.filter(row => row.cardType === "dinosaur").map((row, index) => ({ cardId: row.id, speciesId: index < 55 ? tyrannosaur.id : raptor.id, hp: stat(row, "hp"), atk: stat(row, "atk"), def: 1, size: stat(row, "size") })));
  const publicRows = fixtures.filter(row => row.status !== "draft");
  const tribeRows = publicRows.slice(0, 55);
  for (const sort of SORT_KEYS) for (const dir of ["asc", "desc"] as const) {
    await traverse({}, publicRows, sort, dir);
    await traverse({ familySlugs: ["tyrannosaurs"] }, tribeRows, sort, dir);
  }
  console.log("PASS: all8 sort keys in both directions;124public cards across6pages;55tribe-filtered cards across3pages;equal values, exact ordering, no duplicates/omissions, draft exclusion, final partial and empty pages.");
}
void main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
