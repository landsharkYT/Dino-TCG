import { cleanupOrphans } from "@/lib/art-storage";
import { getReferencedArtUrls } from "@/db/queries";
import { requireDesigner } from "@/lib/auth";

/** Designer-only maintenance action: delete art blobs no card references. */
export async function POST() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const referenced = await getReferencedArtUrls();
  const removed = await cleanupOrphans(referenced);
  return Response.json({ ok: true, removed });
}