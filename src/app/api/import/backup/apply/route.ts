import { applyBackup, parseBackup } from "@/lib/backup";
import { readCheckpoint } from "@/lib/backup-store";
import { requireDesigner } from "@/lib/auth";

async function readBackupPayload(request: Request) {
  const form = await request.formData();
  const checkpoint = form.get("checkpoint");
  if (typeof checkpoint === "string" && checkpoint.length > 0) {
    return readCheckpoint(checkpoint);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("No backup file attached");
  }
  return parseBackup(await file.text());
}

export async function POST(request: Request) {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const payload = await readBackupPayload(request);
    const result = await applyBackup(payload);
    return Response.json({ ok: true, counts: result.counts });
  } catch (e) {
    const error = e instanceof Error ? e.message : "Invalid backup file";
    return Response.json({ ok: false, error }, { status: 400 });
  }
}
