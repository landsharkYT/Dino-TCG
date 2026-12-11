import { test } from "node:test";
import assert from "node:assert/strict";
import { databasePoolConfig } from "./database-config";
import { isDatabaseBusy } from "./database-errors";

test("pool budget defaults are bounded and invalid declarations fail", () => {
  assert.deepEqual(databasePoolConfig({}), { max:2, connectionTimeoutMillis:5000, idleTimeoutMillis:10000 });
  assert.equal(databasePoolConfig({DATABASE_POOL_MAX:"1"}).max,1);
  for (const value of ["", "0", "-1", "2.5", "Infinity", "101", "2garbage"]) assert.throws(() => databasePoolConfig({DATABASE_POOL_MAX:value}));
  assert.throws(() => databasePoolConfig({DATABASE_POOL_ACQUIRE_TIMEOUT_MS:"0"}));
  assert.throws(() => databasePoolConfig({DATABASE_POOL_IDLE_TIMEOUT_MS:"-1"}));
});
test("only recognized capacity failures are classified as database busy", () => {
  assert.ok(isDatabaseBusy({cause:{code:"53300"}}));
  assert.ok(isDatabaseBusy(new Error("timeout exceeded when trying to connect")));
  assert.equal(isDatabaseBusy({code:"23505"}),false);
  assert.equal(isDatabaseBusy(new Error("connection lost after commit")),false);
});
