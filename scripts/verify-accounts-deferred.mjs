import assert from "node:assert/strict";
import { randomUUID, scryptSync, createHmac } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { disposableLegacyApp } from "./fixtures/disposable-legacy-app.mjs";
const { chromium, firefox } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const results = [];
const evidence = "docs/deployment/accounts-deferred";
await mkdir(evidence, { recursive: true });
const record = text => { results.push(text); console.log("PASS " + text); };
const app = await disposableLegacyApp({ build: process.argv.includes("--build") });
let browser;
try {
  const id = randomUUID(), cardId = randomUUID(), password = "Synthetic_designer_42", salt = "a".repeat(32);
  const hash = salt + ":" + scryptSync(password, salt, 64).toString("hex");
  await app.database.query("insert into users(id,username,password_hash) values($1,'designer_fixture',$2)", [id, hash]);
  await app.database.query("insert into cards(id,slug,name,biomass_cost,card_type,status) values($1,'fixture-card','Fixture card',2,'instant','final')", [cardId]);
  const schemaBefore = (await app.database.query("select table_name,column_name,data_type from information_schema.columns where table_schema='public' order by table_name,ordinal_position")).rows;
  assert.ok(!schemaBefore.some(row => row.table_name === "auth_accounts"));
  assert.ok(!schemaBefore.some(row => row.table_name === "users" && row.column_name === "email"));
  for (const [engine, launch] of [["chromium", () => chromium.launch({ executablePath: process.env.CHROME_BIN || "/opt/google/chrome/chrome", args: ["--no-sandbox"] })], ["firefox", () => firefox.launch({ executablePath: process.env.FIREFOX_BIN || "/home/vincenth/.cache/ms-playwright/firefox-1538/firefox/firefox" })]]) {
    browser = await launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto(app.baseURL + "/auth/login");
    const create = page.getByRole("button", { name: "Create account", exact: true }).last();
    assert.equal(await create.getAttribute("aria-disabled"), "true");
    await create.hover();
    await create.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.equal(await create.getAttribute("data-tip"), "Coming soon");
    assert.equal(await create.evaluate(el => getComputedStyle(el, "::after").display), "block");
    await create.click({ force: true });
    assert.ok(page.url().endsWith("/auth/login"));
    await page.locator('[name="username"]').fill("designer_fixture");
    await page.locator('[name="password"]').fill("wrong");
    await page.getByRole("button", { name: "Show password", exact: true }).click();
    assert.equal(await page.locator('[name="password"]').getAttribute("type"), "text");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.getByRole("alert").waitFor();
    await page.locator('[name="username"]').fill(" DESIGNER_FIXTURE ");
    await page.locator('[name="password"]').fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL("**/editor");
    await page.getByRole("heading", { name: "Card editor", exact: true }).waitFor();
    const token = (await context.cookies()).find(c => c.name === "dinotcg_session");
    assert.ok(token);
    assert.equal(await page.evaluate(async () => (await fetch("/dino-tcg/api/editor/database")).status), 200);
    await page.goto(app.baseURL + "/editor/fixture-card");
    const name = page.locator("#card-name");
    await name.fill("Fixture card " + engine);
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    await page.getByText("Changes saved.", { exact: true }).waitFor();
    assert.equal((await app.database.query("select name from cards where id=$1", [cardId])).rows[0].name, "Fixture card " + engine);
    record(engine + ": legacy login, show password, editor authorization and save");
    const cost = page.getByLabel("Biomass cost", { exact: true });
    const dialog = page.getByRole("dialog");
    const navigation = page.getByRole("navigation");
    await cost.fill("5");
    await navigation.getByRole("link", { name: "Card database", exact: true }).click();
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Stay in editor", exact: true }).click();
    await navigation.getByRole("button", { name: "Log out", exact: true }).click();
    await dialog.getByRole("heading", { name: "Log out without saving?", exact: true }).waitFor();
    await dialog.getByRole("button", { name: "Stay in editor", exact: true }).click();
    assert.equal((await context.cookies()).find(c => c.name === "dinotcg_session")?.value, token.value);
    assert.equal(await cost.inputValue(), "5");
    await navigation.getByRole("button", { name: "Log out", exact: true }).click();
    await dialog.getByRole("button", { name: "Log out without saving", exact: true }).click();
    await page.waitForURL("**/auth/login");
    assert.ok(!(await context.cookies()).some(c => c.name === "dinotcg_session"));
    assert.equal((await app.database.query("select biomass_cost from cards where id=$1", [cardId])).rows[0].biomass_cost, 2);
    await page.locator('[name="username"]').fill("designer_fixture");
    await page.locator('[name="password"]').fill(password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL("**/editor");
    record(engine + ": dirty navigation and logout warn, Stay preserves edits/session, confirmed logout discards unsaved edits");
    await page.goto(app.baseURL + "/builder");
    assert.ok(page.url().endsWith("/builder"));
    await page.getByRole("button", { name: "Copy share link", exact: true }).waitFor();
    const code = "v2." + Buffer.from(JSON.stringify({ version: 2, name: "Shared fixture", entries: [{ cardId, slug: "fixture-card", name: "Fixture card", qty: 2 }] })).toString("base64url");
    await page.goto(app.baseURL + "/builder#deck=" + code);
    await page.getByRole("heading", { name: "Shared fixture", exact: true }).waitFor();
    await page.getByRole("button", { name: "Save a copy", exact: true }).click();
    await page.getByText("Deck saved.", { exact: true }).waitFor();
    const library = await page.evaluate(() => JSON.parse(localStorage.getItem("dinotcg_decks_v1")));
    assert.ok(library.decks.some(d => d.name === "Shared fixture" && d.entries[0].cardId === cardId));
    await page.getByRole("link", { name: "Deck builder", exact: true }).last().click();
    const reopened = await context.newPage();
    await reopened.goto(app.baseURL + "/builder");
    assert.ok((await reopened.evaluate(() => localStorage.getItem("dinotcg_decks_v1"))).includes("Shared fixture"));
    await reopened.getByRole("button", { name: "Copy share link", exact: true }).waitFor();
    await reopened.close();
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await page.waitForURL("**/auth/login");
    assert.equal(await page.evaluate(async () => (await fetch("/dino-tcg/api/editor/database")).status), 401);
    record(engine + ": designer browser decks, shared snapshot save/reload and logout");
    const payload = Buffer.from(JSON.stringify({ userId: id, exp: Date.now() + 60000 })).toString("base64url");
    const legacy = payload + "." + createHmac("sha256", app.env.AUTH_SECRET).update(payload).digest("base64url");
    await context.addCookies([{ name: "dinotcg_session", value: legacy, domain: "127.0.0.1", path: "/" }]);
    assert.equal(await page.evaluate(async () => (await fetch("/dino-tcg/api/editor/database")).status), 200);
    await app.database.query("delete from users where id=$1", [id]);
    assert.equal(await page.evaluate(async () => (await fetch("/dino-tcg/api/editor/database")).status), 401);
    await app.database.query("insert into users(id,username,password_hash) values($1,'designer_fixture',$2)", [id, hash]);
    record(engine + ": existing signed session accepted, removed identity denied");
    await page.goto(app.baseURL + "/auth/login");
    await context.clearCookies();
    await page.goto(app.baseURL + "/auth/login");
    await page.screenshot({ path: evidence + "/" + engine + "-login.png" });
    await browser.close(); browser = undefined;
  }
  // Probe the exported server action directly, independent of hidden controls.
  const manifest = JSON.parse(await readFile(".next/server/server-reference-manifest.json", "utf8"));
  let checked = 0;
  for (const [key, action] of Object.entries(manifest.node)) {
    if (JSON.stringify(action).includes("changeAccountEmail")) {
      const response = await fetch(app.baseURL + "/auth/login", { method: "POST", headers: { Origin: new URL(app.baseURL).origin, "Next-Action": key, "Content-Type": "application/json" }, body: '[{"email":"must-not-send@example.test","password":"unused"}]' });
      assert.equal(response.status, 200);
      assert.match(await response.text(), /FEATURE_DEFERRED/);
      checked++;
    }
  }
  assert.ok(checked > 0, "Account server action must be tested directly");
  record("account email server action rejects direct invocation before email or database access");
  const schemaAfter = (await app.database.query("select table_name,column_name,data_type from information_schema.columns where table_schema='public' order by table_name,ordinal_position")).rows;
  assert.deepEqual(schemaAfter, schemaBefore);
  assert.equal((await app.database.query("select password_hash from users where id=$1", [id])).rows[0].password_hash, hash);
  record("pre-account database schema and legacy password hash remain unchanged");
  const runCandidate = async fixture => {
    const output = fixture.directory;
    const child = spawn(process.execPath, ["scripts/check-accounts-deferred-candidate.mjs"], { stdio: ["pipe", "inherit", "inherit"] });
    child.stdin.end(JSON.stringify({ version: 1, stage: "candidate", candidate: true, baseURL: fixture.baseURL, output, checkId: "dino-accounts-deferred-readonly" }));
    assert.equal(await new Promise(resolve => child.on("exit", resolve)), 0);
  };
  await runCandidate(app);
  record("all deferred pages and account API methods blocked with email configuration absent");
  await app.close();
  const configured = await disposableLegacyApp({ accountEnvironment: true });
  try { await runCandidate(configured); record("account environment variables and registration=true cannot activate deferred features"); }
  finally { await configured.close(); }
  await writeFile(evidence + "/results.json", JSON.stringify({ scope: "local-disposable-legacy-database", results }, null, 2) + "\n");
} catch (error) {
  console.error("Fixture logs: " + app.directory);
  throw error;
} finally {
  if (browser) await browser.close();
  await app.close();
}
