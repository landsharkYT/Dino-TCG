import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import { disposableApp } from "./fixtures/disposable-app.mjs";
const { chromium, firefox } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const betterRequire = createRequire(import.meta.resolve("better-auth"));
const { createOTP } = await import(
  betterRequire.resolve("@better-auth/utils/otp")
);
const { base32 } = await import(
  betterRequire.resolve("@better-auth/utils/base32")
);
const password = "Disposable_sharing_password_42";
const app = await disposableApp({ build: process.argv.includes("--build") });
const { database: db, baseURL: base, mails } = app;
const results = [];
let phase = "fixture setup";
const record = (message) => {
  results.push(message);
  console.log("PASS " + message);
};
const seedUser = async (name, { owner = false } = {}) => {
  const id = randomUUID();
  await db.query(
    "insert into users(id,username,name,email,email_verified,is_owner,two_factor_enabled) values($1,$2,$2,$3,true,$4,$4)",
    [id, name, name + "@example.test", owner],
  );
  await db.query(
    "insert into auth_accounts(id,user_id,account_id,provider_id,password) values($1,$2,$3,'credential',$4)",
    [randomUUID(), id, id, await hashPassword(password)],
  );
  return id;
};
const seedCard = async (slug, name) => {
  const id = randomUUID();
  await db.query(
    "insert into cards(id,slug,name,biomass_cost,card_type,status) values($1,$2,$3,2,'instant','final')",
    [id, slug, name],
  );
  return id;
};
const fillLogin = async (page, name) => {
  await page.locator("[name=username]").fill(name);
  await page.locator("[name=password]").fill(password);
  const response = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/auth/sign-in/username")),
    page.getByRole("button", { name: "Log in", exact: true }).click(),
  ]);
  assert.equal(
    response[0].status(),
    200,
    "Synthetic login failed: " +
      (await page.getByRole("alert").allTextContents()),
  );
};
const login = async (page, name) => {
  await page.goto(base + "/auth/login");
  await fillLogin(page, name);
  await page.waitForURL("**/my-decks");
  await page.getByRole("heading", { name: "My decks", exact: true }).waitFor();
};
const preview = (page) =>
  page.getByRole("region", { name: "Shared deck", exact: true });
const copyFallback = async (page, scope = page) => {
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    }),
  );
  await scope
    .getByRole("button", { name: "Copy share link", exact: true })
    .click();
  await scope
    .getByText("Could not copy the link. Copy it from the field below.", {
      exact: true,
    })
    .waitFor();
  return scope
    .getByRole("textbox", { name: "Share link", exact: true })
    .inputValue();
};
try {
  await seedUser("share_fixture_owner", { owner: true });
  for (const engine of [chromium, firefox].filter(
    (engine) =>
      !process.argv.includes("--candidate-only") &&
      (!process.env.SHARING_BROWSER ||
        engine.name() === process.env.SHARING_BROWSER),
  )) {
    const kind = engine.name();
    // Each browser suite starts with independent disposable rate-limit state.
    await db.query("delete from auth_rate_limits");
    const browser = await engine.launch({
      executablePath:
        engine === chromium
          ? process.env.CHROME_BIN || "/opt/google/chrome/chrome"
          : process.env.FIREFOX_BIN ||
            "/home/vincenth/.cache/ms-playwright/firefox-1538/firefox/firefox",
    });
    try {
      phase = kind + " source snapshot";
      const a = await seedUser("sender_" + kind),
        b = await seedUser("receiver_" + kind);
      const cardA = await seedCard("flood-" + kind, "Flood " + kind);
      await seedCard("heat-" + kind, "Heat " + kind);
      const sender = await browser.newContext(
        engine === chromium
          ? { permissions: ["clipboard-read", "clipboard-write"] }
          : {},
      );
      const source = await sender.newPage();
      source.on("dialog", (dialog) => void dialog.accept());
      await login(source, "sender_" + kind);
      await source
        .getByRole("button", { name: "New deck", exact: true })
        .click();
      await source
        .getByRole("textbox", { name: "Deck name", exact: true })
        .fill("Saved original");
      await source
        .getByRole("button", { name: "Add Flood " + kind, exact: true })
        .click();
      await Promise.all([
        source.waitForResponse(
          (r) =>
            r.url().endsWith("/api/decks") &&
            r.request().method() === "POST" &&
            r.status() === 200,
        ),
        source.getByRole("button", { name: "Save deck", exact: true }).click(),
      ]);
      await source.getByText("Saved", { exact: true }).waitFor();
      const original = (
        await db.query("select * from account_decks where user_id=$1", [a])
      ).rows[0];
      await source
        .getByRole("textbox", { name: "Deck name", exact: true })
        .fill("Unsaved 🦖 " + kind);
      await source
        .getByRole("button", { name: "Add Heat " + kind, exact: true })
        .click();
      if (engine === chromium) {
        await source
          .getByRole("button", { name: "Copy share link", exact: true })
          .click();
        await source.getByText("Share link copied.", { exact: true }).waitFor();
        const copied = await source.evaluate(() =>
          navigator.clipboard.readText(),
        );
        assert.ok(copied.includes("/dino-tcg/builder#deck=v2."));
      }
      const link = await copyFallback(source);
      const raw = JSON.parse(
        Buffer.from(
          new URL(link).hash.slice("#deck=v2.".length),
          "base64url",
        ).toString(),
      );
      assert.equal(raw.name, "Unsaved 🦖 " + kind);
      assert.equal(raw.entries.length, 2);
      for (const secret of [a, original.id, "email", "revision", "userId"])
        assert.equal(JSON.stringify(raw).includes(secret), false);
      assert.deepEqual(
        (
          await db.query("select * from account_decks where id=$1", [
            original.id,
          ])
        ).rows[0],
        original,
      );
      record(
        kind +
          ": current unsaved title/contents, real clipboard success where supported, manual fallback, prefix and metadata privacy",
      );

      phase = kind + " guest and account preview";
      const guest = await browser.newContext();
      const page = await guest.newPage();
      page.on("dialog", (dialog) => void dialog.accept());
      await page.goto(base + "/builder");
      await page
        .getByRole("textbox", { name: "Deck name", exact: true })
        .waitFor();
      const browserOriginal = JSON.stringify({
        decks: [
          { id: "keep-browser", name: "Keep browser", state: {}, updatedAt: 1 },
        ],
        lastActive: "keep-browser",
      });
      await page.evaluate(
        (value) => localStorage.setItem("dinotcg_decks_v1", value),
        browserOriginal,
      );
      await page.goto(link);
      await preview(page)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      assert.equal(
        await page.evaluate(() => localStorage.getItem("dinotcg_decks_v1")),
        browserOriginal,
      );
      await page.setViewportSize({ width: 390, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await mkdir("docs/art/deck-sharing", { recursive: true });
      await page.screenshot({
        path: `docs/art/deck-sharing/${kind}-preview.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await preview(page)
        .getByRole("link", { name: "Log in", exact: true })
        .click();
      await fillLogin(page, "receiver_" + kind);
      await page.waitForURL("**/my-decks");
      await preview(page)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      assert.equal(
        (await db.query("select * from account_decks where user_id=$1", [b]))
          .rows.length,
        0,
      );
      await page.getByRole("button", { name: "New deck", exact: true }).click();
      await page
        .getByRole("textbox", { name: "Deck name", exact: true })
        .fill("Keep account draft");
      await page
        .getByRole("button", { name: "Add Heat " + kind, exact: true })
        .click();
      const draftKey = "dinotcg_account_draft:" + b;
      await page.waitForFunction(
        (key) => localStorage.getItem(key)?.includes("Keep account draft"),
        draftKey,
      );
      const draftBefore = JSON.parse(
        await page.evaluate((key) => localStorage.getItem(key), draftKey),
      );
      await page.goto(link);
      await preview(page)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      await page.route("**/api/decks", async (route) =>
        route.request().method() === "POST"
          ? route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({
                error: "Something went wrong. Try again.",
              }),
            })
          : route.continue(),
      );
      await preview(page)
        .getByRole("button", { name: "Save a copy", exact: true })
        .click();
      await preview(page)
        .getByText("Something went wrong. Try again.", { exact: true })
        .waitFor();
      assert.deepEqual(
        JSON.parse(
          await page.evaluate((key) => localStorage.getItem(key), draftKey),
        ),
        draftBefore,
      );
      await page.unroute("**/api/decks");
      await preview(page)
        .getByRole("button", { name: "Save a copy", exact: true })
        .dblclick();
      await preview(page).getByText("Deck saved.", { exact: true }).waitFor();
      const copies = (
        await db.query("select * from account_decks where user_id=$1", [b])
      ).rows;
      assert.equal(copies.length, 1);
      assert.notEqual(copies[0].id, original.id);
      assert.equal(copies[0].entries.length, 2);
      assert.deepEqual(
        JSON.parse(
          await page.evaluate((key) => localStorage.getItem(key), draftKey),
        ),
        draftBefore,
      );
      const stolen = await guest.request.post(base + "/api/decks", {
        headers: { origin: new URL(base).origin },
        data: {
          op: "save",
          deck: {
            id: original.id,
            revision: 1,
            name: "Stolen",
            entries: raw.entries,
          },
        },
      });
      assert.equal(stolen.status(), 404);
      record(
        kind +
          ": guest login continuation, explicit independent account save, retry/double-click, failure preservation and private ownership",
      );

      phase = kind + " capacity";
      await db.query(
        "insert into account_decks(user_id,name,entries) select $1,'Capacity fixture','[]'::jsonb from generate_series(1,99)",
        [b],
      );
      await page.goto(link);
      await preview(page)
        .getByRole("button", { name: "Save a copy", exact: true })
        .click();
      await preview(page)
        .getByText(
          "You have reached the 100-deck limit. Delete a deck before adding another.",
          { exact: true },
        )
        .waitFor();
      assert.deepEqual(
        JSON.parse(
          await page.evaluate((key) => localStorage.getItem(key), draftKey),
        ),
        draftBefore,
      );
      await db.query(
        "delete from account_decks where user_id=$1 and name='Capacity fixture'",
        [b],
      );
      record(
        kind + ": capacity rejection retains snapshot and unrelated draft",
      );

      phase = kind + " rename and unavailable";
      await db.query("update cards set name=$1,slug=$2 where id=$3", [
        "Renamed " + kind,
        "renamed-" + kind,
        cardA,
      ]);
      await page.goto(link);
      await preview(page)
        .getByText("1 × Renamed " + kind, { exact: true })
        .waitFor();
      await db.query("delete from cards where id=$1", [cardA]);
      await seedCard("flood-" + kind, "Replacement " + kind);
      const anonymous = await browser.newContext();
      const missing = await anonymous.newPage();
      await missing.goto(link);
      await preview(missing)
        .getByText("Unavailable", { exact: true })
        .waitFor();
      assert.equal(
        await preview(missing)
          .getByText("Replacement " + kind, { exact: false })
          .count(),
        0,
      );
      await preview(missing)
        .getByRole("button", { name: "Save a copy", exact: true })
        .click();
      await preview(missing)
        .getByText("Deck saved.", { exact: true })
        .waitFor();
      await missing.goto(base + "/builder");
      await missing
        .getByRole("textbox", { name: "Deck name", exact: true })
        .waitFor();
      await missing
        .getByText("1 × Flood " + kind + " · Unavailable", { exact: true })
        .waitFor();
      const reshared = await copyFallback(missing);
      const resnapshot = JSON.parse(
        Buffer.from(
          new URL(reshared).hash.slice("#deck=v2.".length),
          "base64url",
        ).toString(),
      );
      assert.ok(resnapshot.entries.some((entry) => entry.cardId === cardA));
      const downloadPromise = missing.waitForEvent("download");
      await missing
        .getByRole("button", { name: "Export", exact: true })
        .click();
      const download = await downloadPromise;
      const exported = JSON.parse(
        await readFile(await download.path(), "utf8"),
      );
      assert.ok(exported.entries.some((entry) => entry.cardId === cardA));
      await missing.reload();
      await missing
        .getByText("1 × Flood " + kind + " · Unavailable", { exact: true })
        .waitFor();
      const beforeInvalid = await missing.evaluate(() =>
        localStorage.getItem("dinotcg_decks_v1"),
      );
      for (const suffix of ["?d=bad:1,broken", "#deck=v2.!"]) {
        await missing.goto(base + "/builder" + suffix);
        await missing
          .getByRole("alert")
          .getByText("This share link is invalid or incomplete.", {
            exact: true,
          })
          .waitFor();
        assert.equal(
          await missing.evaluate(() =>
            localStorage.getItem("dinotcg_decks_v1"),
          ),
          beforeInvalid,
        );
      }
      await missing.goto(base + "/builder?d=heat-" + kind + ":3");
      await preview(missing)
        .getByText("3 × Heat " + kind, { exact: true })
        .waitFor();
      await db.query("delete from users where id=$1", [a]);
      await missing.goto(link);
      await preview(missing)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      const importerId = await seedUser("importer_" + kind);
      const guestLibrary = await missing.evaluate(() =>
        localStorage.getItem("dinotcg_decks_v1"),
      );
      const importerContext = await browser.newContext();
      const importer = await importerContext.newPage();
      await importer.goto(base + "/auth/login");
      await importer.evaluate(
        (value) => localStorage.setItem("dinotcg_decks_v1", value),
        guestLibrary,
      );
      await fillLogin(importer, "importer_" + kind);
      await importer.waitForURL("**/my-decks");
      await importer
        .getByRole("button", { name: "Import browser decks", exact: true })
        .click();
      await importer.getByRole("checkbox").check();
      await importer
        .getByRole("button", { name: "Import selected", exact: true })
        .click();
      await importer.getByText("Imported 1 decks.", { exact: true }).waitFor();
      const imported = (
        await db.query("select entries from account_decks where user_id=$1", [
          importerId,
        ])
      ).rows[0];
      assert.ok(imported.entries.some((entry) => entry.cardId === cardA));
      await importerContext.close();
      record(
        kind +
          ": rename/deletion identity, guest save/reload/export/reshare and account import, legacy and malformed links, source deletion independence",
      );

      phase = kind + " registration and verification";
      const newcomer = await browser.newContext();
      const registration = await newcomer.newPage();
      await registration.goto(link);
      await preview(registration)
        .getByRole("link", { name: "Create account", exact: true })
        .click();
      const username = "registered_" + kind;
      await registration.locator("[name=username]").fill(username);
      await registration
        .locator("[name=email]")
        .fill(username + "@example.test");
      await registration.locator("[name=password]").fill(password);
      await registration.locator("[name=confirm]").fill(password);
      await registration
        .getByRole("button", { name: "Create account", exact: true })
        .click();
      await registration.waitForURL("**/auth/verify-email");
      assert.ok(mails.some((mail) => mail.to === username + "@example.test"));
      await registration.goto(base + "/my-decks");
      await preview(registration)
        .getByText("Verify your email before saving decks to your account.", {
          exact: false,
        })
        .waitFor();
      assert.equal(
        await preview(registration)
          .getByRole("button", { name: "Save a copy", exact: true })
          .isDisabled(),
        true,
      );
      const verification = mails
        .find((mail) => mail.to === username + "@example.test")
        .text.match(/http:\/\/\S+/)[0];
      const emailTab = await newcomer.newPage();
      await emailTab.goto(verification);
      await preview(emailTab)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      assert.equal(
        await preview(emailTab)
          .getByRole("button", { name: "Save a copy", exact: true })
          .isEnabled(),
        true,
      );
      record(
        kind +
          ": real registration and captured verification email preserve snapshot across tabs and enforce verification",
      );

      phase = kind + " two-factor continuation";
      await db.query("delete from auth_rate_limits");
      const setup = await guest.request.post(
        base + "/api/auth/two-factor/enable",
        {
          headers: { origin: new URL(base).origin },
          data: { password, method: "totp" },
        },
      );
      assert.equal(setup.status(), 200);
      const factor = await setup.json();
      const secret = base32.decode(
        new URL(factor.totpURI).searchParams.get("secret"),
      );
      const code = () => createOTP(secret).totp();
      const verified = await guest.request.post(
        base + "/api/auth/two-factor/verify-totp",
        {
          headers: { origin: new URL(base).origin },
          data: { code: await code() },
        },
      );
      assert.equal(verified.status(), 200);
      const challenged = await browser.newContext();
      const challenge = await challenged.newPage();
      await challenge.goto(link);
      await preview(challenge)
        .getByRole("link", { name: "Log in", exact: true })
        .click();
      await fillLogin(challenge, "receiver_" + kind);
      await challenge.waitForURL("**/auth/two-factor");
      await challenge.locator("[name=code]").fill(await code());
      await challenge
        .getByRole("button", { name: "Verify", exact: true })
        .click();
      await challenge.waitForURL("**/my-decks");
      await preview(challenge)
        .getByRole("heading", { name: raw.name, exact: true })
        .waitFor();
      record(
        kind + ": real authenticator challenge returns to shared snapshot",
      );
      await challenged.close();
      await newcomer.close();
      await anonymous.close();
      await guest.close();
      await sender.close();
    } finally {
      await browser.close();
    }
  }
  await mkdir("docs/deployment/sharing", { recursive: true });
  if (results.length)
    await writeFile(
      "docs/deployment/sharing/browser-results.json",
      JSON.stringify(
        {
          date: new Date().toISOString(),
          scope: "isolated-local-production-build",
          checks: results,
          externalEmailDelivery: false,
        },
        null,
        2,
      ) + "\n",
    );
  phase = "read-only candidate check";
  const candidateOutput = app.directory + "/candidate";
  await mkdir(candidateOutput);
  const child = spawn(
    process.execPath,
    ["scripts/check-deck-sharing-candidate.mjs"],
    { stdio: ["pipe", "pipe", "pipe"] },
  );
  let candidateLog = "";
  child.stdout.on("data", (chunk) => {
    candidateLog += chunk;
  });
  child.stderr.on("data", (chunk) => {
    candidateLog += chunk;
  });
  child.stdin.end(
    JSON.stringify({
      version: 1,
      stage: "candidate",
      candidate: true,
      baseURL: base,
      output: candidateOutput,
      checkId: "dino-deck-sharing-readonly",
      tools: {
        CHROME_BIN: process.env.CHROME_BIN || "/opt/google/chrome/chrome",
      },
    }),
  );
  const exit = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", resolve);
  });
  assert.equal(exit, 0, candidateLog);
  await writeFile(
    "docs/deployment/sharing/candidate-results.json",
    await readFile(candidateOutput + "/result.json"),
  );
  console.log(candidateLog.trim());
} catch (error) {
  console.error(
    "Failed during " + phase + ". Disposable evidence: " + app.directory,
  );
  throw error;
} finally {
  await app.close();
}
