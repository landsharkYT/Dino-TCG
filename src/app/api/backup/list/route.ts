import { listCheckpoints } from "@/lib/backup-store";
import { requireDesigner } from "@/lib/auth";

export async function GET() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return Response.json({ ok: true, checkpoints: listCheckpoints() });
}
