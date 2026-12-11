import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import 'dotenv/config';
import pg from 'pg';

const original = new URL(process.env.DATABASE_URL);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(original.hostname), 'Local databases only');
const database = 'dinotcg_bulk_test_' + randomUUID().replaceAll('-', '');
const connection = new URL(original);
connection.pathname = '/' + database;
const admin = new pg.Client({ connectionString: original.toString() });
let created = false;
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${database}"`);
  created = true;
  for (const args of [
    ['node_modules/drizzle-kit/bin.cjs', 'push', '--force'],
    ['--import', 'tsx', 'scripts/verify-bulk-cards.ts'],
  ]) {
    const result = spawnSync(process.execPath, args, {
      env: { ...process.env, DATABASE_URL: connection.toString() },
      encoding: 'utf8',
    });
    process.stdout.write((result.stdout + result.stderr).replaceAll(connection.toString(), '[disposable database]'));
    if (result.error) throw result.error;
    assert.equal(result.status, 0, 'Disposable bulk-action verification failed');
  }
} finally {
  if (created) await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
  await admin.end();
}
