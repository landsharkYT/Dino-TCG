import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { hashPassword } from "better-auth/crypto";
import pg from "pg";

assert.equal(
  process.env.DINOTCG_ISOLATED_TESTS,
  "1",
  "Run browser verifiers only against an explicitly prepared isolated database with DINOTCG_ISOLATED_TESTS=1.",
);
const betterRequire = createRequire(import.meta.resolve("better-auth"));
const { createOTP } = await import(
  betterRequire.resolve("@better-auth/utils/otp")
);
const { base32 } = await import(
  betterRequire.resolve("@better-auth/utils/base32")
);
const fixtures = new Map();
export async function createEditorFixture({
  baseURL,
  userId = randomUUID(),
  databaseURL = process.env.DATABASE_URL,
}) {
  const existing = fixtures.get(userId);
  if (existing) return existing;
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseURL).hostname),
  );
  const base = new URL(baseURL);
  assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
  const client = new pg.Client({
    connectionString: databaseURL,
    application_name: "dinotcg-test-fixture",
  });
  await client.connect();
  let created = false;
  const username = "qa_" + userId.replaceAll("-", "").slice(0, 24),
    password = randomUUID() + randomUUID();
  try {
    await client.query(
      "insert into users(id,username,name,email,email_verified,is_designer) values($1,$2,$2,$3,true,true)",
      [userId, username, username + "@example.invalid"],
    );
    created = true;
    await client.query(
      "insert into auth_accounts(id,user_id,account_id,provider_id,password) values($1,$2,$3,$4,$5)",
      [
        randomUUID(),
        userId,
        userId,
        "credential",
        await hashPassword(password),
      ],
    );
    const jar = new Map();
    const post = async (route, body) => {
      const response = await fetch(
        baseURL.replace(/\/$/, "") + "/api/auth" + route,
        {
          method: "POST",
          headers: {
            origin: base.origin,
            "content-type": "application/json",
            cookie: [...jar.values()]
              .map((c) => `${c.name}=${c.value}`)
              .join("; "),
          },
          body: JSON.stringify(body),
        },
      );
      for (const raw of response.headers.getSetCookie()) {
        const parts = raw.split(";").map((s) => s.trim()),
          split = parts[0].indexOf("="),
          name = parts[0].slice(0, split),
          value = parts[0].slice(split + 1);
        if (parts.some((p) => /^max-age=0$/i.test(p)) || !value)
          jar.delete(name);
        else
          jar.set(name, {
            name,
            value,
            domain: base.hostname,
            path:
              parts
                .find((p) => p.toLowerCase().startsWith("path="))
                ?.slice(5) || "/",
            httpOnly: true,
            secure: base.protocol === "https:",
            sameSite: "Lax",
          });
      }
      assert.equal(
        response.status,
        200,
        "Isolated Better Auth fixture login/setup failed. Check schema, canonical origin and rate limits.",
      );
      return response.json();
    };
    await post("/sign-in/username", { username, password });
    const setup = await post("/two-factor/enable", {
      password,
      method: "totp",
    });
    const secret = base32.decode(
      new URL(setup.totpURI).searchParams.get("secret"),
    );
    await post("/two-factor/verify-totp", {
      code: await createOTP(secret).totp(),
    });
    const result = {
      userId,
      cookies: [...jar.values()],
      cookie: [...jar.values()].map((c) => `${c.name}=${c.value}`).join("; "),
      cleanup: async () => {
        const db = new pg.Client({ connectionString: databaseURL });
        await db.connect();
        try {
          await db.query("delete from users where id=$1", [userId]);
        } finally {
          await db.end();
        }
      },
    };
    fixtures.set(userId, result);
    return result;
  } catch (error) {
    if (created) await client.query("delete from users where id=$1", [userId]);
    throw error;
  } finally {
    await client.end();
  }
}
export async function cleanupEditorFixtures() {
  for (const fixture of fixtures.values()) await fixture.cleanup();
  fixtures.clear();
}
