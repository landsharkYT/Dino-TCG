import { lockArtStorage, protectedArtUrls } from "@/db/editor-art";
import { cleanupOrphans } from "@/lib/art-storage";
import { db } from "@/db/client";
import { requireDesigner } from "@/lib/auth";

/** Designer-only maintenance action that removes unreferenced art blobs. */
export async function POST() {
  try {
    await requireDesigner();
  } catch {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const removed = await db.transaction(async tx => {
    await lockArtStorage(tx, "cleanup");
    return cleanupOrphans(await protectedArtUrls(tx));
  });
  return Response.json({ ok: true, removed });
}
