import { saveCheckpoint } from "@/lib/backup-scheduler";
import { requireDesigner } from "@/lib/auth";

export async function POST() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const result = await saveCheckpoint("manual");
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 409 });
  }
  return Response.json({ ok: true, written: result.written, cards: result.cards, reason: result.reason });
}
