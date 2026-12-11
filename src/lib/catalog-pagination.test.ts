import assert from "node:assert/strict";
import test from "node:test";
import { catalogPage, parsePageSize, resolvePageSize } from "./catalog-pagination";

test("page size accepts bounded whole numbers and gives explicit links precedence", () => {
  for (const input of ["0", "201", "1.5", "Infinity", "24x", "-1", "", "1e2"]) assert.equal(parsePageSize(input), undefined);
  assert.equal(resolvePageSize("1", "96"), 1);
  assert.equal(resolvePageSize("200", "96"), 200);
  assert.equal(resolvePageSize(undefined, "96"), 96);
  assert.equal(resolvePageSize("bad", "bad"), 24);
});

test("page clamping handles empty, partial and stale pages without skipping ranges", () => {
  assert.deepEqual(catalogPage(0, 9, 24), { page: 1, pages: 1, offset: 0 });
  assert.deepEqual(catalogPage(25, 9, 24), { page: 2, pages: 2, offset: 24 });
  const indices = Array.from({ length: catalogPage(182, 1, 17).pages }, (_, i) => {
    const { offset } = catalogPage(182, i + 1, 17);
    return Array.from({ length: Math.min(17, 182 - offset) }, (_, j) => offset + j);
  }).flat();
  assert.deepEqual(indices, Array.from({ length: 182 }, (_, i) => i));
});
