"use server";

import { revalidatePath } from "next/cache";
import { requireDesigner } from "@/lib/auth";
import { bulkCardsSchema, type BulkCardsResult } from "@/lib/bulk-cards";
import { markBackupDirty } from "@/lib/backup-scheduler";
import { executeBulkCards } from "./bulk-cards";

export async function bulkCardAction(input: unknown): Promise<BulkCardsResult> {
  const userId = await requireDesigner();
  const parsed = bulkCardsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid", error: "Select valid cards and a bulk action." };
  const result = await executeBulkCards(userId, parsed.data);
  if (result.ok) {
    try {
      markBackupDirty();
      revalidatePath("/editor", "layout");
      revalidatePath("/cards", "layout");
      revalidatePath("/builder");
      revalidatePath("/citations");
    } catch {
      console.error({ event: "bulk_cards_refresh_failed", requestId: parsed.data.requestId });
    }
  }
  return result;
}
