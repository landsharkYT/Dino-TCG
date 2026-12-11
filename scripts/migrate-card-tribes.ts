import { writeFileSync } from "node:fs";
import { migrateCardTribes } from "../src/db/migrate-card-tribes";
import { pool } from "../src/db/pool";

async function main() {
try {
  const args = process.argv.slice(2);
  const output = args.find(argument => argument.startsWith("--report="))?.slice("--report=".length);
  if (args.some(argument => argument !== "--apply" && !argument.startsWith("--report="))) throw new Error("Usage: node --import tsx scripts/migrate-card-tribes.ts [--apply] [--report=/path/report.json]");
  const result = await migrateCardTribes(args.includes("--apply"));
  if (output) writeFileSync(output, JSON.stringify(result, null, 2) + "\n", { mode: 0o600 });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Tribe migration failed.");
  process.exitCode = 1;
} finally {
  await pool.end();
}

}
void main();
