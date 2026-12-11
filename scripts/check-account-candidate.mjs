import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const context = JSON.parse(input);
assert.equal(context.version, 1);
assert.equal(context.stage, "candidate");
assert.equal(context.candidate, true);
const base = new URL(context.baseURL);
const root = base.href.endsWith("/") ? base.href : base.href + "/";
const results = [];
try {
  for (const route of ["auth/login", "auth/register", "auth/reset-password"]) {
    const response = await fetch(new URL(route, root), {
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, 200, route);
    assert.match(await response.text(), /<html(?:\s|>)/i);
    results.push({ route, status: response.status });
  }
  for (const [route, status] of [
    ["api/decks", 401],
    ["api/accounts", 403],
    ["api/editor/database", 401],
  ]) {
    const response = await fetch(new URL(route, root), {
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(response.status, status, route);
    results.push({ route, status });
  }
  const signup = await fetch(new URL("api/auth/sign-up/email", root), {
    method: "POST",
    headers: { Origin: base.origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "!",
      name: "",
      email: "invalid",
      password: "x",
      isOwner: true,
    }),
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(
    signup.status,
    400,
    "Invalid registration must fail without creating an account.",
  );
  await writeFile(
    path.join(context.output, "result.json"),
    JSON.stringify(
      {
        checkId: context.checkId,
        results,
        invalidRegistrationRejected: true,
        operatorAcceptance:
          "pending email, two-factor and account workflow checks",
      },
      null,
      2,
    ) + "\n",
    { mode: 0o600 },
  );
  console.log(
    "PASS anonymous account boundaries. Operator account/email/two-factor acceptance remains required.",
  );
} catch {
  process.exitCode = 1;
  await writeFile(
    path.join(context.output, "failure.json"),
    JSON.stringify({
      checkId: context.checkId,
      message: "Account candidate boundary check failed.",
    }) + "\n",
    { mode: 0o600 },
  );
  console.error("Account candidate boundary check failed.");
}
