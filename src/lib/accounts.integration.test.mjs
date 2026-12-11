import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID, createHmac } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { createAccountAuth, canDesign, accessSchema } from "./account-auth.ts";
import { encodeShare, decodeShare, resolvedShare, guestShareState } from "./deck-sharing.ts";
import { accountDraftFingerprint } from "./account-decks.ts";
import { accountDeckStore } from "../db/account-decks.ts";
import { users, accountDeletionEvents } from "../db/deferred-account-schema.ts";

async function fixture(registrationReady = false) {
  const pg = new PGlite();
  await pg.exec(`create table users(id uuid primary key default gen_random_uuid(), username text not null unique,password_hash text not null,created_at timestamptz not null default now());
 create table cards(id uuid primary key,name text,slug text,status text);`);
  const migration = await readFile(
    new URL("../../docs/deployment/accounts/migration.sql", import.meta.url),
    "utf8",
  );
  await pg.exec("begin;" + migration + "commit;");
  const db = drizzle(pg);
  if (registrationReady)
    await db
      .insert(users)
      .values({
        username: "prepared_owner",
        name: "Prepared owner",
        email: "prepared@example.test",
        emailVerified: true,
        isOwner: true,
        twoFactorEnabled: true,
      });
  const mail = [];
  const auth = createAccountAuth({
    database: db,
    secret: "disposable-integration-secret-at-least-32-bytes",
    url: "http://localhost:3107/dino-tcg",
    registrationOpen: true,
    sendMail: async (value) => {
      mail.push(value);
    },
  });
  const request = async (path, body, cookie) => {
    const response = await auth.handler(
      new Request("http://localhost:3107/dino-tcg/api/auth" + path, {
        method: body ? "POST" : "GET",
        headers: {
          origin: "http://localhost:3107",
          ...(body ? { "content-type": "application/json" } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { text };
    }
    return {
      response,
      data,
      cookie: response.headers
        .getSetCookie()
        .map((s) => s.split(";")[0])
        .join("; "),
    };
  };
  return { pg, db, auth, mail, request };
}
const password = "A sufficiently long test password 42";
const jar = (...cookies) =>
  [
    ...new Map(
      cookies
        .join("; ")
        .split("; ")
        .filter(Boolean)
        .map((pair) => [pair.slice(0, pair.indexOf("=")), pair]),
    ).values(),
  ].join("; ");
async function register(f, name = "player_one") {
  const result = await f.request("/sign-up/email", {
    username: name,
    name,
    email: name + "@example.test",
    password,
    isOwner: true,
    isDesigner: true,
  });
  assert.equal(result.response.status, 200, JSON.stringify(result.data));
  return result;
}
function totp(uri) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const secret = new URL(uri).searchParams.get("secret");
  let bits = "";
  for (const ch of secret.toUpperCase())
    bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8)
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", Buffer.from(bytes))
    .update(counter)
    .digest();
  const offset = digest[19] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}

test("real auth registration, verification, password reset and second factor preserve permission boundaries", async () => {
  const f = await fixture(true);
  try {
    const signed = await register(f);
    const id = signed.data.user.id;
    assert.equal(signed.data.user.isOwner, false);
    assert.equal(signed.data.user.isDesigner, false);
    assert.equal(canDesign(accessSchema.parse(signed.data.user)), false);
    const duplicate = await f.request("/sign-up/email", {
      username: "PLAYER_ONE",
      name: "Other",
      email: "another@example.test",
      password,
    });
    assert.notEqual(duplicate.response.status, 200);
    const verification = f.mail.find(
      (m) => m.subject === "Verify your DinoTCG email",
    );
    assert.ok(verification);
    const link = verification.text.match(/http:\/\/\S+/)[0];
    const verified = await f.auth.handler(new Request(link));
    assert.ok([200, 302].includes(verified.status));
    const session = await f.request("/get-session", null, signed.cookie);
    assert.equal(session.data.user.emailVerified, true);
    const update = await f.request(
      "/update-user",
      { isOwner: true },
      signed.cookie,
    );
    assert.equal(update.response.status, 400);
    await f.request("/request-password-reset", {
      email: "player_one@example.test",
      redirectTo: "http://localhost:3107/dino-tcg/auth/reset-password",
    });
    const resetMail = f.mail.find(
      (m) => m.subject === "Reset your DinoTCG password",
    );
    const resetLink = new URL(resetMail.text.match(/http:\/\/\S+/)[0]);
    const token = resetLink.pathname.split("/").at(-1);
    const reset = await f.request("/reset-password", {
      token,
      newPassword: password + " changed",
    });
    assert.equal(reset.response.status, 200, JSON.stringify(reset.data));
    const stale = await f.request("/get-session", null, signed.cookie);
    assert.equal(stale.data, null);
    const login = await f.request("/sign-in/username", {
      username: "player_one",
      password: password + " changed",
    });
    assert.equal(login.response.status, 200, JSON.stringify(login.data));
    const enable = await f.request(
      "/two-factor/enable",
      { password: password + " changed", method: "totp" },
      login.cookie,
    );
    assert.equal(enable.response.status, 200, JSON.stringify(enable.data));
    const enableCookie = jar(login.cookie, enable.cookie);
    const confirm = await f.request(
      "/two-factor/verify-totp",
      { code: totp(enable.data.totpURI) },
      enableCookie,
    );
    assert.equal(confirm.response.status, 200, JSON.stringify(confirm.data));
    await f.db.update(users).set({ isDesigner: true }).where(eq(users.id, id));
    const disable = await f.request(
      "/two-factor/disable",
      { password: password + " changed" },
      jar(enableCookie, confirm.cookie),
    );
    assert.equal(disable.response.status, 403);
    const challenged = await f.request("/sign-in/username", {
      username: "player_one",
      password: password + " changed",
    });
    assert.equal(challenged.data.twoFactorRedirect, true);
    const unauthorized = await f.request(
      "/get-session",
      null,
      challenged.cookie,
    );
    assert.equal(unauthorized.data, null);
    const recovery = await f.request(
      "/two-factor/verify-backup-code",
      { code: enable.data.backupCodes[0] },
      challenged.cookie,
    );
    assert.equal(recovery.response.status, 200, JSON.stringify(recovery.data));
    const reuse = await f.request(
      "/two-factor/verify-backup-code",
      { code: enable.data.backupCodes[0] },
      challenged.cookie,
    );
    assert.notEqual(reuse.response.status, 200);
    const [row] = await f.db.select().from(users).where(eq(users.id, id));
    assert.equal(canDesign(accessSchema.parse(row)), true);
    await f.db.update(users).set({ suspended: true }).where(eq(users.id, id));
    const blocked = await f.request("/sign-in/username", {
      username: "player_one",
      password: password + " changed",
    });
    assert.notEqual(blocked.response.status, 200);
  } finally {
    await f.pg.close();
  }
});

test("private decks enforce ownership, revisions, atomic imports and retained card identity in PostgreSQL", async () => {
  const f = await fixture();
  try {
    const a = randomUUID(),
      b = randomUUID(),
      cardId = randomUUID();
    await f.db.insert(users).values([
      { id: a, username: "a" },
      { id: b, username: "b" },
    ]);
    await f.pg.query(
      "insert into cards(id,name,slug,status) values($1,$2,$3,$4)",
      [cardId, "Original", "original", "final"],
    );
    const store = accountDeckStore(f.db);
    const draft = {
      name: "Work in progress",
      entries: [{ cardId, slug: "original", name: "Original", qty: 1 }],
    };
    const saved = await store.save(a, draft);
    assert.equal((await store.list(b)).length, 0);
    await assert.rejects(
      store.save(b, { ...draft, id: saved.id, revision: 1 }),
      { code: "missing" },
    );
    await assert.rejects(store.remove(b, saved.id), { code: "missing" });
    await store.save(a, { ...draft, id: saved.id, revision: 1 });
    await assert.rejects(
      store.save(a, { ...draft, id: saved.id, revision: 1 }),
      { code: "conflict" },
    );
    await f.pg.query("delete from cards where id=$1", [cardId]);
    await f.pg.query("insert into cards values($1,$2,$3,$4)", [
      randomUUID(),
      "Original",
      "original",
      "final",
    ]);
    assert.equal((await store.list(a))[0].entries[0].cardId, cardId);
    await store.import(
      a,
      Array.from({ length: 99 }, (_, i) => ({
        name: "Deck " + i,
        entries: [],
        sourceId: "import-" + i,
      })),
      false,
    );
    await assert.rejects(
      store.import(a, [{ name: "Overflow", entries: [] }], false),
      { code: "capacity" },
    );
    assert.equal((await store.list(a)).length, 100);
    await assert.rejects(store.save(a, { name: "Overflow", entries: [] }), {
      code: "capacity",
    });
    await f.db.delete(users).where(eq(users.id, a));
    assert.equal((await store.list(a)).length, 0);
    assert.equal(
      (await f.db.select().from(accountDeletionEvents))[0].userId,
      a,
    );
  } finally {
    await f.pg.close();
  }
});

test("last-owner protection and repeatable migration preserve accounts", async () => {
  const f = await fixture();
  try {
    const id = randomUUID();
    await f.db.insert(users).values({ id, username: "owner", isOwner: true });
    await assert.rejects(f.db.delete(users).where(eq(users.id, id)));
    await assert.rejects(
      f.db.update(users).set({ suspended: true }).where(eq(users.id, id)),
    );
    const migration = await readFile(
      new URL("../../docs/deployment/accounts/migration.sql", import.meta.url),
      "utf8",
    );
    await f.pg.exec("begin;" + migration + "commit;");
    assert.equal((await f.db.select().from(users))[0].isOwner, true);
  } finally {
    await f.pg.close();
  }
});

test("draft equality survives PostgreSQL JSONB key ordering without hiding edits", () => {
  const id = randomUUID();
  const original = {
    name: "Deck",
    entries: [{ cardId: id, slug: "card", name: "Card", qty: 1 }],
  };
  const loaded = {
    name: "Deck",
    entries: [{ qty: 1, name: "Card", slug: "card", cardId: id }],
  };
  assert.equal(
    accountDraftFingerprint(original),
    accountDraftFingerprint(loaded),
  );
  assert.notEqual(
    accountDraftFingerprint(original),
    accountDraftFingerprint({ ...loaded, name: "Changed" }),
  );
  assert.notEqual(
    accountDraftFingerprint(original),
    accountDraftFingerprint({
      ...loaded,
      entries: [{ ...loaded.entries[0], qty: 2 }],
    }),
  );
});

test("auth route adapter restores Next's stripped base path and preserves POST bodies", async () => {
  const { canonicalAccountRequest } = await import("./account-request.ts");
  for (const pathname of [
    "/api/auth/sign-in/username",
    "/dino-tcg/api/auth/sign-in/username",
  ]) {
    const original = new Request(
      "http://localhost:3000" + pathname + "?callbackURL=account",
      {
        method: "POST",
        headers: { origin: "https://example.test" },
        body: JSON.stringify({ username: "test" }),
      },
    );
    const request = canonicalAccountRequest(
      original,
      "https://example.test/dino-tcg",
    );
    assert.equal(
      request.url,
      "https://example.test/dino-tcg/api/auth/sign-in/username?callbackURL=account",
    );
    assert.deepEqual(await request.json(), { username: "test" });
  }
});


test("shared snapshots copy privately, survive source deletion and keep deleted card identity", async () => {
  const f = await fixture();
  try {
    const a=randomUUID(),b=randomUUID(),id=randomUUID();
    await f.db.insert(users).values([{id:a,username:"sender"},{id:b,username:"receiver"}]);
    await f.pg.query("insert into cards values($1,$2,$3,$4)",[id,"Original","original","final"]);
    const store=accountDeckStore(f.db);
    const original=await store.save(a,{name:"Private deck",entries:[{cardId:id,name:"Original",slug:"original",qty:1}]});
    const unsaved={...original,name:"Visible unsaved title",entries:[{...original.entries[0],qty:5}]};
    const code=encodeShare(unsaved);
    const decoded=decodeShare(code,[]);assert.equal(decoded.ok,true);
    assert.equal((await store.list(a))[0].revision,1);
    assert.equal((await store.list(a))[0].entries[0].qty,1);
    const createId=randomUUID();
    const copy=await store.save(b,{...decoded.deck,createId});
    const retry=await store.save(b,{...decoded.deck,createId});
    assert.equal(copy.id,retry.id);assert.notEqual(copy.id,original.id);
    assert.equal((await store.list(b)).length,1);
    await assert.rejects(store.remove(b,original.id),{code:"missing"});
    await f.pg.query("update cards set name='Renamed',slug='renamed' where id=$1",[id]);
    assert.equal(resolvedShare(decoded.deck,[{id,name:"Renamed",slug:"renamed",cardType:"instant"}]).entries[0].name,"Renamed");
    await f.pg.query("delete from cards where id=$1",[id]);
    const replacement=randomUUID();await f.pg.query("insert into cards values($1,$2,$3,$4)",[replacement,"Original","original","final"]);
    assert.equal(guestShareState(decoded.deck,[{id:replacement,slug:"original",name:"Original",cardType:"instant"}])[`card-${id}`],5);
    await f.db.delete(users).where(eq(users.id,a));
    assert.deepEqual(decodeShare(code,[]),decoded);
    assert.equal((await store.list(b))[0].entries[0].cardId,id);
    assert.equal((await store.list(b))[0].name,"Visible unsaved title");
  } finally { await f.pg.close(); }
});
