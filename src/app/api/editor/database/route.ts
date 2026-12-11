import { requireDesigner } from "@/lib/auth";
import { databasePoolStats } from "@/db/pool";

export async function GET() {
  try { await requireDesigner(); }
  catch { return Response.json({ ok: false }, { status: 401 }); }
  return Response.json({ ok: true, pool: databasePoolStats() }, { headers: { "Cache-Control": "no-store" } });
}
