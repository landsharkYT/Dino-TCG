import "dotenv/config";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Client } from "pg";
import { sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { pool, databasePoolStats } from "../src/db/pool";
import { isDatabaseBusy } from "../src/lib/database-errors";

async function main() {
  if (!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw new Error('Use a local test database.');
  const require = createRequire(process.cwd()+"/package.json");
  const file = require.resolve("./src/db/client.ts");
  delete require.cache[file];
  const copy: unknown = require(file);
  assert.ok(typeof copy === "object" && copy !== null && "db" in copy);
  assert.ok(typeof copy.db === "object" && copy.db !== null && "$client" in copy.db);
  assert.equal(copy.db.$client, pool, "independent module evaluation reuses the process pool");
  assert.equal(pool.options.max,2);
  const observer = new Client({connectionString:process.env.DATABASE_URL,application_name:"dino-pool-verifier"});
  await observer.connect();
  try {
    const first=await pool.connect(), second=await pool.connect();
    try {
      const start=Date.now();
      await assert.rejects(db.execute(sql`SELECT 1`),isDatabaseBusy);
      assert.ok(Date.now()-start >= databasePoolStats().acquireTimeoutMs-25);
      assert.equal(pool.totalCount,2);
      assert.equal(pool.waitingCount,0);
      const connections=await observer.query("SELECT count(*)::int n FROM pg_stat_activity WHERE application_name=$1",[`dinotcg:${process.pid}:${databasePoolStats().poolId}`]);
      assert.equal(connections.rows[0].n,2);
    } finally {first.release();second.release();}
    await db.transaction(tx=>tx.execute(sql`SELECT 1`));
    await assert.rejects(db.transaction(tx=>tx.execute(sql`SELECT 1/0`)));
    await db.execute(sql`SELECT 1`);
    let entered=false;
    pool.once("acquire",client=>{
      client.once("error",()=>{});
      void client.query("SELECT pg_terminate_backend(pg_backend_pid())").catch(()=>{});
    });
    await assert.rejects(db.transaction(async()=>{entered=true;}));
    assert.equal(entered,false,"BEGIN fails before invoking the transaction body");
    await db.execute(sql`SELECT 1`);
    pool.once("acquire",client=>client.once("error",()=>{}));
    await assert.rejects(db.transaction(tx=>tx.execute(sql`SELECT pg_terminate_backend(pg_backend_pid())`)));
    await db.execute(sql`SELECT 1`);
    assert.equal(pool.waitingCount,0);
    assert.equal(pool.totalCount,pool.idleCount,"no transaction lease leaked on failure");
    await new Promise(resolve=>setTimeout(resolve,databasePoolStats().idleTimeoutMs+150));
    assert.equal(pool.totalCount,0,"idle clients close after the configured timeout");
    console.log("PASS: process-wide pool reuse, two-connection ceiling, bounded acquisition, transaction success/rollback/BEGIN failure/connection loss, client recovery and idle drain.");
  } finally {await observer.end();await pool.end();}
}
void main().catch(error=>{console.error(error instanceof Error ? error.message : "Pool verification failed");process.exitCode=1;});
