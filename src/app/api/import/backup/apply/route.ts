import { applyBackup, parseBackup } from "@/lib/backup";
import { requireDesigner } from "@/lib/auth";

async function readBackupFile(request: Request) {
  const form = await request.formData();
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
    const payload = await readBackupFile(request);
    const result = await applyBackup(payload);
    return Response.json({ ok: true, counts: result.counts });
  } catch (e) {
    const error = e instanceof Error ? e.message : "Invalid backup file";
    return Response.json({ ok: false, error }, { status: 400 });
  }
}
