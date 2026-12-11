import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { signSession, verifySession } from "./designer-session";
import { hashPassword, verifyPassword } from "./password";
import { accountsAvailable, requireAccountFeatures, deferredAccountResponse } from "./account-capabilities";

test("deployed designer passwords and signed cookies remain compatible", () => {
  const secret = "synthetic-designer-secret", userId = randomUUID();
  const payload = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 60000 })).toString("base64url");
  const oldToken = payload + "." + createHmac("sha256", secret).update(payload).digest("base64url");
  assert.equal(verifySession(oldToken, secret), userId);
  assert.equal(verifySession(signSession(userId, secret), secret), userId);
  assert.equal(verifySession(oldToken, "other"), null);
  assert.equal(verifySession(oldToken + ".extra", secret), null);
  const hash = hashPassword("synthetic password");
  assert.match(hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.ok(verifyPassword("synthetic password", hash));
  assert.equal(verifyPassword("wrong", hash), false);
});

test("expired and malformed signed designer payloads are rejected", () => {
  for (const data of [{ userId: randomUUID(), exp: 1 }, { exp: Date.now() + 10000 }, { userId: 12, exp: Date.now() + 10000 }]) {
    const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
    const token = payload + "." + createHmac("sha256", "secret").update(payload).digest("base64url");
    assert.equal(verifySession(token, "secret"), null);
  }
});

test("deferred account capability rejects activation and returns an unavailable response", async () => {
  assert.equal(accountsAvailable(), false);
  assert.throws(requireAccountFeatures, /Coming soon/);
  const response = deferredAccountResponse();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Coming soon" });
});
