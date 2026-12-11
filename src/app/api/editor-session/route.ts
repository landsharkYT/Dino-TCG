import { isDatabaseBusy } from "@/lib/database-errors";
import { z } from "zod";
import { requireDesigner } from "@/lib/auth";
import { endEditorArtSession, protectEditorArt } from "@/db/editor-art";

const sessionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("protect"), sessionId: z.uuid(), urls: z.array(z.string().max(2048)).max(102) }).strict(),
  z.object({ action: z.literal("release"), sessionId: z.uuid() }).strict(),
]);
export async function POST(request: Request) {
  let userId: string;
  try { userId = await requireDesigner(); } catch { return Response.json({ ok: false }, { status: 401 }); }
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() ?? request.headers.get("host") ?? new URL(request.url).host;
  try { if (origin && new URL(origin).host !== host) return Response.json({ ok: false }, { status: 403 }); }
  catch { return Response.json({ ok: false }, { status: 403 }); }
  const body = await request.json().catch(() => null);
  const parsed = sessionSchema.safeParse(body);
  if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
  const session = parsed.data;
  try {
  if (session.action === "release") {
    await endEditorArtSession(userId, session.sessionId);
    return Response.json({ ok: true });
  }
  const expiresAt = await protectEditorArt(userId, session.sessionId, session.urls);
  return Response.json({ ok: true, expiresAt });
  } catch (error) {
    if (isDatabaseBusy(error)) return Response.json({ ok: false, error: "Database busy" }, { status: 503 });
    return Response.json({ ok: false, error: "Artwork history could not be updated" }, { status: 503 });
  }
}
