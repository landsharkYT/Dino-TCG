import { accountsAvailable, deferredAccountResponse } from "@/lib/account-capabilities";
import { z } from "zod";
import { validAccountOrigin, limitedAccountJson } from "@/lib/account-request";
import { currentAccount } from "@/lib/deferred-account-session";
import { db } from "@/db/client";
import { accountDeckStore, DeckWriteError } from "@/db/account-decks";
import { deckDraftSchema } from "@/lib/account-decks";

const store = accountDeckStore(db);
const mutation = z.discriminatedUnion("op", [
  z.object({ op: z.literal("save"), deck: deckDraftSchema }),
  z.object({
    op: z.literal("import"),
    decks: z.array(deckDraftSchema).min(1).max(100),
    allowCopies: z.boolean().default(false),
  }),
  z.object({ op: z.literal("delete"), id: z.uuid() }),
]);
export async function GET() {
  if (!accountsAvailable()) return deferredAccountResponse();
  const session = await currentAccount();
  if (!session)
    return Response.json(
      { error: "Your session expired. Log in again." },
      { status: 401 },
    );
  return Response.json(
    { decks: await store.list(session.user.id) },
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
  if (!session)
    return Response.json(
      { error: "Your session expired. Log in again." },
      { status: 401 },
    );
  if (!session.user.emailVerified)
    return Response.json(
      { error: "Verify your email before saving decks to your account." },
      { status: 403 },
    );
  let raw: unknown;
  try {
    raw = await limitedAccountJson(request);
  } catch {
    return Response.json(
      { error: "This file is not a supported deck export." },
      { status: 400 },
    );
  }
  const parsed = mutation.safeParse(raw);
  if (!parsed.success)
    return Response.json(
      { error: "This file is not a supported deck export." },
      { status: 400 },
    );
  try {
    const op = parsed.data;
    if (op.op === "save")
      return Response.json({
        deck: await store.save(session.user.id, op.deck),
      });
    if (op.op === "import")
      return Response.json({
        decks: await store.import(session.user.id, op.decks, op.allowCopies),
      });
    await store.remove(session.user.id, op.id);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof DeckWriteError) {
      const errors = {
        conflict: "This deck changed on another device",
        missing: "You do not have permission to do this.",
        capacity:
          "You have reached the 100-deck limit. Delete a deck before adding another.",
        duplicate:
          "These decks were already imported into this account. Import again as copies?",
      };
      return Response.json(
        { error: errors[error.code], code: error.code },
        {
          status:
            error.code === "conflict" || error.code === "duplicate"
              ? 409
              : error.code === "missing"
                ? 404
                : 400,
        },
      );
    }
    console.error({ event: "account_deck_write_failed" });
    return Response.json(
      { error: "Something went wrong. Try again." },
      { status: 503 },
    );
  }
}
