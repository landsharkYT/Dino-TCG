import assert from "node:assert/strict";
import { randomUUID, randomBytes, scryptSync, createHmac } from "node:crypto";
import pg from "pg";
const fixtures = new Map();
export async function createEditorFixture({ baseURL, userId = randomUUID(), databaseURL = process.env.DATABASE_URL }) {
  assert.equal(process.env.DINOTCG_ISOLATED_TESTS, "1", "Editor fixtures require an explicitly isolated test database.");
  assert.ok(databaseURL);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseURL).hostname));
  const base = new URL(baseURL);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  const existing = fixtures.get(userId);
  if (existing) return existing;
  const secret = process.env.AUTH_SECRET;
  assert.ok(secret, "Use the isolated application AUTH_SECRET for the legacy designer fixture.");
  const password = randomBytes(32).toString("hex"), salt = randomBytes(16).toString("hex");
  const client = new pg.Client({ connectionString: databaseURL, application_name: "dinotcg-test-fixture" });
  await client.connect();
  try {
    await client.query("insert into users(id,username,password_hash) values($1,$2,$3)", [userId, "fixture_" + userId.replaceAll("-", "").slice(0, 20), salt + ":" + scryptSync(password, salt, 64).toString("hex")]);
  } finally { await client.end(); }
  const payload = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 3600000 })).toString("base64url");
  const value = payload + "." + createHmac("sha256", secret).update(payload).digest("base64url");
  const result = { userId, cookies: [{ name: "dinotcg_session", value, domain: base.hostname, path: "/", httpOnly: true, secure: base.protocol === "https:", sameSite: "Lax" }], cookie: "dinotcg_session=" + value, cleanup: async () => {
    const db = new pg.Client({ connectionString: databaseURL }); await db.connect();
    try { await db.query("delete from users where id=$1", [userId]); } finally { await db.end(); }
  }};
  fixtures.set(userId, result);
  return result;
}
export async function cleanupEditorFixtures() {
  for (const fixture of fixtures.values()) await fixture.cleanup();
  fixtures.clear();
}
