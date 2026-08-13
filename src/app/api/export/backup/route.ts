import { buildBackup } from "@/lib/backup";
import { requireDesigner } from "@/lib/auth";

export async function GET() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const payload = await buildBackup();
  const filename = `dinotcg-backup-${new Date().toISOString().slice(0, 10)}.json`;
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
