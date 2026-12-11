"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "./client";
import { userColorPreferences } from "./schema";
import { requireDesigner } from "@/lib/auth";
import { FRAME_PRESETS, recentColorsAfterUse } from "@/lib/card-colors";

export async function getRecentCardColors(): Promise<string[]> {
  const userId = await requireDesigner();
  const [row] = await db.select().from(userColorPreferences).where(eq(userColorPreferences.userId, userId));
  return row?.colors ?? [];
}
export async function rememberCardColor(input: unknown): Promise<{ ok: true; colors: string[] } | { ok: false; error: string }> {
  const userId = await requireDesigner();
  const parsed = z.string().trim().regex(/^#[0-9a-f]{6}$/i).transform((value) => value.toLowerCase()).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid RGB color." };
  if (FRAME_PRESETS.includes(parsed.data)) return { ok: true, colors: await getRecentCardColors() };
  const colors = await db.transaction(async (tx) => {
    await tx.insert(userColorPreferences).values({ userId, colors: [] }).onConflictDoNothing();
    const [row] = await tx.select().from(userColorPreferences).where(eq(userColorPreferences.userId, userId)).for("update");
    const next = recentColorsAfterUse(row.colors, parsed.data);
    await tx.update(userColorPreferences).set({ colors: next }).where(eq(userColorPreferences.userId, userId));
    return next;
  });
  return { ok: true, colors };
}
