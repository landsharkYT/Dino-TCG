import "dotenv/config";
import process from "node:process";
import { randomUUID } from "node:crypto";
import { isMainThread } from "node:worker_threads";
import { Pool } from "pg";
import { databasePoolConfig } from "@/lib/database-config";
import { databaseErrorCode } from "@/lib/database-errors";

type DatabaseRuntime = { pool: Pool; id: string; signature: string };
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Node declares Process in this namespace.
  namespace NodeJS {
    interface Process { dinoDatabaseRuntime?: DatabaseRuntime }
  }
}

if (!isMainThread) throw new Error("DinoTCG database worker threads are not supported by the per-process connection budget.");
const config = databasePoolConfig(process.env);
const signature = JSON.stringify([process.env.DATABASE_URL, config]);
if (process.dinoDatabaseRuntime && process.dinoDatabaseRuntime.signature !== signature) {
  throw new Error("DinoTCG database settings changed within this process. Restart the application.");
}
if (!process.dinoDatabaseRuntime) {
  const id = randomUUID();
  const applicationName = `dinotcg:${process.pid}:${id}`;
  let connectionString = process.env.DATABASE_URL;
  if (connectionString?.trim()) {
    try {
      const url = new URL(connectionString);
      if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error();
      url.searchParams.set("application_name", applicationName);
      connectionString = url.toString();
    } catch { throw new Error("DATABASE_URL must be a PostgreSQL connection URL."); }
  }
  const pool = new Pool({ ...config, connectionString, application_name: applicationName });
  pool.on("error", error => console.error({ event: "database_pool_idle_error", pid: process.pid, poolId: id, code: databaseErrorCode(error) }));
  process.dinoDatabaseRuntime = { pool, id, signature };
  console.info({ event: "database_pool_created", pid: process.pid, poolId: id, max: config.max });
}
const runtime = process.dinoDatabaseRuntime;
export const pool = runtime.pool;
export function databasePoolStats() {
  return { pid: process.pid, poolId: runtime.id, max: config.max, total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount, acquireTimeoutMs: config.connectionTimeoutMillis, idleTimeoutMs: config.idleTimeoutMillis, workerThreads: false };
}
