import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const context = JSON.parse(input);
assert.equal(context.version, 1);
assert.equal(context.stage, "candidate");
assert.equal(context.candidate, true);
const root = context.baseURL.replace(/\/$/, "");
const results = [];
for (const route of ["/auth/register", "/auth/reset-password", "/auth/verify-email", "/auth/two-factor", "/account", "/my-decks", "/manage-accounts"]) {
  const response = await fetch(root + route, { redirect: "manual", signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 404, route);
  results.push({ route, status: response.status });
}
for (const route of ["/api/accounts", "/api/decks", "/api/auth/get-session", "/api/auth/sign-up/email", "/api/auth/request-password-reset", "/api/auth/send-verification-email", "/api/auth/two-factor/enable"]) {
  for (const method of ["GET", "POST"]) {
    const response = await fetch(root + route, { method, headers: { Origin: new URL(root).origin, "Content-Type": "application/json" }, ...(method === "POST" ? { body: "{}" } : {}), signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 503, method + " " + route);
    assert.deepEqual(await response.json(), { error: "Coming soon" });
    results.push({ route, method, status: response.status });
  }
}
const login = await fetch(root + "/auth/login");
assert.equal(login.status, 200);
const html = await login.text();
assert.match(html, /data-tip="Coming soon"/);
assert.doesNotMatch(html, /href="[^\"]*auth\/(register|reset-password)"/);
await writeFile(path.join(context.output, "result.json"), JSON.stringify({ checkId: context.checkId, results, loginAvailable: true }, null, 2) + "\n");
console.log("Deferred account boundaries passed.");
