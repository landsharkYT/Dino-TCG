import "dotenv/config";
import { requireAccountFeatures } from "../src/lib/account-capabilities";
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { pool } from "../src/db/pool";
import {
  users,
  authSessions,
  authTwoFactors,
  accountDeletionEvents,
} from "../src/db/deferred-account-schema";

async function main() {
  requireAccountFeatures();
  const [operation, input, confirmation] = process.argv.slice(2);
  if (operation === "export-deletions" && input) {
    const events = await db.select().from(accountDeletionEvents);
    await writeFile(
      input,
      JSON.stringify(
        { version: 1, deletedAccountIds: events.map((e) => e.userId) },
        null,
        2,
      ),
      { mode: 0o600, flag: "wx" },
    );
    console.log(
      "Deletion ledger exported. Preserve it outside the database restore set.",
    );
    return;
  }
  if (confirmation !== "--apply")
    throw new Error(
      "No changes applied. Reviewed operations require an input and --apply. See docs/deployment/accounts/README.md.",
    );
  if (operation === "migrate" && input === "reviewed") {
    const migration = await readFile(
      new URL("../docs/deployment/accounts/migration.sql", import.meta.url),
      "utf8",
    );
    await db.transaction(async (tx) => {
      await tx.execute(sql.raw(migration));
    });
  } else if (operation === "bootstrap-owner") {
    const entry = z
      .object({
        username: z.string().regex(/^[a-zA-Z0-9_]{3,30}$/),
        email: z.email(),
      })
      .parse(JSON.parse(await readFile(input, "utf8")));
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(1635082071)`);
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(users);
      if (count)
        throw new Error("Use enrollment for an existing installation.");
      await tx
        .insert(users)
        .values({
          username: entry.username.toLowerCase(),
          name: entry.username,
          email: entry.email.toLowerCase(),
          isOwner: true,
          isDesigner: true,
        });
    });
  } else if (operation === "enroll") {
    const entries = z
      .array(
        z.object({
          id: z.uuid(),
          email: z.email(),
          owner: z.boolean().default(false),
        }),
      )
      .min(1)
      .parse(JSON.parse(await readFile(input, "utf8")));
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(1635082071)`);
      for (const entry of entries) {
        const [existing] = await tx
          .select()
          .from(users)
          .where(eq(users.id, entry.id))
          .for("update");
        if (!existing)
          throw new Error("Enrollment references a missing account.");
        if (
          existing.email &&
          existing.email.toLowerCase() !== entry.email.toLowerCase()
        )
          throw new Error(
            "Account already has a different email. Use the account change flow.",
          );
        await tx
          .update(users)
          .set({
            email: entry.email.toLowerCase(),
            isOwner: entry.owner || existing.isOwner,
            updatedAt: new Date(),
          })
          .where(eq(users.id, entry.id));
        await tx.delete(authSessions).where(eq(authSessions.userId, entry.id));
      }
    });
  } else if (operation === "grant-owner") {
    const id = z.uuid().parse(input);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(1635082071)`);
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, id))
        .for("update");
      if (
        !user ||
        !user.emailVerified ||
        !user.twoFactorEnabled ||
        user.suspended
      )
        throw new Error(
          "Owner grant requires a verified, active account with two-factor authentication.",
        );
      await tx
        .update(users)
        .set({ isOwner: true, updatedAt: new Date() })
        .where(eq(users.id, id));
      await tx.delete(authSessions).where(eq(authSessions.userId, id));
    });
  } else if (operation === "recover-owner") {
    const id = z.uuid().parse(input);
    await db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, id))
        .for("update");
      if (!user?.isOwner) throw new Error("Recovery target is not an owner.");
      await tx.delete(authSessions).where(eq(authSessions.userId, id));
      await tx.delete(authTwoFactors).where(eq(authTwoFactors.userId, id));
      await tx
        .update(users)
        .set({ twoFactorEnabled: false, updatedAt: new Date() })
        .where(eq(users.id, id));
    });
  } else if (operation === "reapply-deletions") {
    const ledger = z
      .object({ version: z.literal(1), deletedAccountIds: z.array(z.uuid()) })
      .parse(JSON.parse(await readFile(input, "utf8")));
    if (ledger.deletedAccountIds.length)
      await db.transaction(async (tx) => {
        await tx
          .delete(users)
          .where(inArray(users.id, ledger.deletedAccountIds));
      });
  } else throw new Error("Unknown reviewed account operation.");
  console.log(
    "Reviewed account operation completed. Registration and promotion remain separate gates.",
  );
}
main()
  .catch(() => {
    console.error(
      "Account operation failed. No credentials are included in this diagnostic. Review the input, migration prerequisites and last-owner protection.",
    );
    process.exitCode = 1;
  })
  .finally(() => pool.end());
