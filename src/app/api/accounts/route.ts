import { accountsAvailable, deferredAccountResponse } from "@/lib/account-capabilities";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { validAccountOrigin, limitedAccountJson } from "@/lib/account-request";
import { currentAccount } from "@/lib/deferred-account-session";
import { accessSchema, canAdminister } from "@/lib/account-auth";
import { db } from "@/db/client";
import { users, authSessions } from "@/db/deferred-account-schema";

export async function GET() {
  if (!accountsAvailable()) return deferredAccountResponse();
  const session = await currentAccount();
  if (!session || !canAdminister(accessSchema.parse(session.user)))
    return Response.json(
      { error: "You do not have permission to do this." },
      { status: 403 },
    );
  const accounts = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      isOwner: users.isOwner,
      isDesigner: users.isDesigner,
      suspended: users.suspended,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.username);
  return Response.json(
    { accounts },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  if (!accountsAvailable()) return deferredAccountResponse();
  if (!validAccountOrigin(request))
    return Response.json(
      { error: "You do not have permission to do this." },
      { status: 403 },
    );
  const session = await currentAccount();
  if (!session || !canAdminister(accessSchema.parse(session.user)))
    return Response.json(
      { error: "You do not have permission to do this." },
      { status: 403 },
    );
  const parsed = z
    .object({
      id: z.uuid(),
      op: z.enum(["suspend", "restore", "grant", "remove", "revoke"]),
    })
    .safeParse(await limitedAccountJson(request).catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Something went wrong. Try again." },
      { status: 400 },
    );
  const { id, op } = parsed.data;
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(1635082071)`);
      const [target] = await tx
        .select()
        .from(users)
        .where(eq(users.id, id))
        .for("update");
      if (!target) throw new Error("missing");
      if (target.isOwner && op === "suspend") {
        const [{ count }] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(and(eq(users.isOwner, true), eq(users.suspended, false)));
        if (count <= 1) throw new Error("last_owner");
      }
      if (op === "suspend" || op === "restore")
        await tx
          .update(users)
          .set({ suspended: op === "suspend", updatedAt: new Date() })
          .where(eq(users.id, id));
      if (op === "grant" || op === "remove")
        await tx
          .update(users)
          .set({ isDesigner: op === "grant", updatedAt: new Date() })
          .where(eq(users.id, id));
      await tx.delete(authSessions).where(eq(authSessions.userId, id));
    });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error && error.message === "last_owner"
            ? "Assign another owner before deleting this account or removing its owner access."
            : "Something went wrong. Try again.",
      },
      { status: 409 },
    );
  }
}
