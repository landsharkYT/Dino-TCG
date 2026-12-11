"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { decode as decodeJpeg } from "jpeg-js";
import { PNG } from "pngjs";

import { db } from "./client";
import { lockArtStorage, protectEditorArt } from "./editor-art";
import { z } from "zod";
import { validateCardText } from "./validate-card-text";
import { validateCardFeatures } from "./validate-card-features";
import {
  cardFeatures,
  cards,
  cardVersions,
  dinosaurCards,
  features,
  users,
} from "./schema";
import { featureSchema } from "@/lib/schemas";
import { validateCardInput, type CardFieldErrors } from "@/lib/card-validation";
import { requireDesigner, verifyPassword, setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { storeArt, sanitizeExt } from "@/lib/art-storage";
import { DATABASE_BUSY_MESSAGE, SAVE_UNCONFIRMED_MESSAGE, isDatabaseBusy } from "@/lib/database-errors";
import { upsertSpecies } from "./species-tribes";
import { markBackupDirty } from "@/lib/backup-scheduler";

export type SavedCardVersion = Pick<typeof cardVersions.$inferSelect, "versionNumber" | "trigger" | "note" | "createdAt" | "data">;
export type ActionResult = { ok: true; version?: SavedCardVersion } | { ok: false; error: string; fieldErrors?: CardFieldErrors; outcome?: "not_saved" | "unknown" };

function finishCardWrite() {
  try {
    markBackupDirty();
  } catch {
    console.error({ event: "card_write_committed_backup_signal_failed" });
  }
}


function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

async function uniqueSlug(base: string): Promise<string> {
  const slug = slugify(base) || "card";
  const existing = await db
    .select({ slug: cards.slug })
    .from(cards)
    .where(sql`${cards.slug} = ${slug} OR ${cards.slug} LIKE ${slug + "-%"}`)
    .limit(100);
  const taken = new Set(existing.map((r) => r.slug));
  if (!taken.has(slug)) return slug;
  for (let i = 2; i < 100; i++) {
    if (!taken.has(`${slug}-${i}`)) return `${slug}-${i}`;
  }
  return slug;
}


export async function login(username: string, password: string): Promise<ActionResult> {
  if (typeof username !== "string" || typeof password !== "string" || username.length > 128 || password.length > 1024) return { ok: false, error: "Invalid username or password." };
  const [user] = await db.select().from(users).where(eq(sql`lower(${users.username})`, username.trim().toLowerCase())).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) return { ok: false, error: "Invalid username or password." };
  await setSessionCookie(user.id);
  return { ok: true };
}

export async function logout(): Promise<void> {
  await clearSessionCookie();
}

export async function createCard(input: unknown): Promise<ActionResult & { slug?: string }> {
  await requireDesigner();
  let writing = false;
  try {
    const parsed = validateCardInput(input);
    if (!parsed.ok) return parsed;
    const data = parsed.data;
    const featureErrors = await validateCardFeatures(data.features);
    if (Object.keys(featureErrors).length) return { ok: false, error: "Check the highlighted fields.", fieldErrors: featureErrors };
    const textError = await validateCardText(data);
    if (textError) return { ok: false, error: textError };
    const slug = await uniqueSlug(data.name);

    writing = true;
    await db.transaction(async (tx) => {
      const dinoSpeciesId = data.cardType === "dinosaur"
        ? await upsertSpecies(tx, data.speciesName, data.speciesFamilyId)
        : undefined;
      const [row] = await tx
        .insert(cards)
        .values({
          slug,
          name: data.name,
          biomassCost: data.biomassCost,
          cardType: data.cardType,
          rulesText: data.rulesText ?? null,
          flavorText: data.flavorText ?? null,
          status: data.status ?? "draft",
          artUrl: data.artUrl ?? null,
          artist: data.artist ?? null,
          artCrop: data.artCrop ?? null,
          artSize: data.artSize ?? null,
          cardColor: data.cardColor ?? null,
          cardPattern: data.cardPattern,
        })
        .returning({ id: cards.id });
      if (data.cardType === "dinosaur" && dinoSpeciesId) {
        await tx.insert(dinosaurCards).values({
          cardId: row.id,
          hp: (data as { hp: number }).hp,
          atk: (data as { atk: number }).atk,
          def: (data as { def: number }).def,
          size: (data as { size: number }).size,
          speciesId: dinoSpeciesId,
        });
      }
      if (data.features.length > 0) {
        await tx.insert(cardFeatures).values(
          data.features.map((f) => ({
            cardId: row.id,
            featureId: f.featureId,
            value: f.value ?? null,
          })),
        );
      }
    });

    finishCardWrite();
    return { ok: true, slug };
  } catch (error) {
    if (isDatabaseBusy(error)) return { ok: false, error: DATABASE_BUSY_MESSAGE, outcome: "not_saved" };
    return { ok: false, error: writing ? SAVE_UNCONFIRMED_MESSAGE : "The card was not saved. Your draft is still here. Try again when the database is available.", outcome: writing ? "unknown" : "not_saved" };
  }
}

export async function updateCard(slug: string, input: unknown): Promise<ActionResult> {
  await requireDesigner();
  let writing = false;
  try {
    const parsed = validateCardInput(input);
    if (!parsed.ok) return parsed;
    const data = parsed.data;
    const featureErrors = await validateCardFeatures(data.features);
    if (Object.keys(featureErrors).length) return { ok: false, error: "Check the highlighted fields.", fieldErrors: featureErrors };
    const textError = await validateCardText(data);
    if (textError) return { ok: false, error: textError };

    const existing = await db.select({ id: cards.id }).from(cards).where(eq(cards.slug, slug)).limit(1);
    if (existing.length === 0) return { ok: false, error: "Card not found" };
    const cardId = existing[0].id;

    writing = true;
    await db.transaction(async (tx) => {
      const [locked] = await tx.select({ id: cards.id }).from(cards).where(eq(cards.id, cardId)).for("update");
      if (!locked) throw new Error("Card not found");
      const dinoSpeciesId = data.cardType === "dinosaur"
        ? await upsertSpecies(tx, data.speciesName, data.speciesFamilyId)
        : undefined;
      await tx
        .update(cards)
        .set({
          name: data.name,
          biomassCost: data.biomassCost,
          cardType: data.cardType,
          rulesText: data.rulesText ?? null,
          flavorText: data.flavorText ?? null,
          artUrl: data.artUrl ?? null,
          artist: data.artist ?? null,
          artCrop: data.artCrop ?? null,
          artSize: data.artSize ?? null,
          cardColor: data.cardColor ?? null,
          cardPattern: data.cardPattern,
        })
        .where(eq(cards.id, cardId));

      await tx.delete(cardFeatures).where(eq(cardFeatures.cardId, cardId));
      if (data.features.length > 0) {
        await tx.insert(cardFeatures).values(
          data.features.map((f) => ({ cardId, featureId: f.featureId, value: f.value ?? null })),
        );
      }

      if (data.cardType === "dinosaur" && dinoSpeciesId) {
        await tx.delete(dinosaurCards).where(eq(dinosaurCards.cardId, cardId));
        await tx.insert(dinosaurCards).values({
          cardId,
          hp: (data as { hp: number }).hp,
          atk: (data as { atk: number }).atk,
          def: (data as { def: number }).def,
          size: (data as { size: number }).size,
          speciesId: dinoSpeciesId,
        });
      } else {
        await tx.delete(dinosaurCards).where(eq(dinosaurCards.cardId, cardId));
      }
    });

    finishCardWrite();
    return { ok: true };
  } catch (error) {
    if (isDatabaseBusy(error)) return { ok: false, error: DATABASE_BUSY_MESSAGE, outcome: "not_saved" };
    return { ok: false, error: writing ? SAVE_UNCONFIRMED_MESSAGE : "The card was not saved. Your draft is still here. Try again when the database is available.", outcome: writing ? "unknown" : "not_saved" };
  }
}

export async function changeCardStatus(slug: string, status: "draft" | "playtest" | "final"): Promise<ActionResult> {
  await requireDesigner();
  try {
    const result = await db.transaction(async (tx): Promise<ActionResult> => {
      const [existing] = await tx.select({ id: cards.id, status: cards.status }).from(cards).where(eq(cards.slug, slug)).for("update");
      if (!existing) return { ok: false, error: "Card not found" };
      if (existing.status === status) return { ok: false, error: "Status unchanged" };
      const snapshot = await snapshotData(tx, existing.id);
      const versionNumber = await nextVersionNumber(tx, existing.id);
      await tx.update(cards).set({ status, updatedAt: new Date() }).where(eq(cards.id, existing.id));
      const [version] = await tx.insert(cardVersions).values({ cardId: existing.id, versionNumber, trigger: "status_transition", note: `${existing.status} → ${status}`, data: snapshot }).returning();
      return { ok: true, version };
    });
    if (!result.ok) return result;
    finishCardWrite();
    return result;
  } catch (error) {
    return { ok: false, error: isDatabaseBusy(error) ? DATABASE_BUSY_MESSAGE : "The operation result could not be confirmed. Check the saved card before trying again.", outcome: isDatabaseBusy(error) ? "not_saved" : "unknown" };
  }
}

export async function saveCardVersion(slug: string, note: string): Promise<ActionResult> {
  await requireDesigner();
  try {
    const result = await db.transaction(async (tx): Promise<ActionResult> => {
      const [existing] = await tx.select({ id: cards.id }).from(cards).where(eq(cards.slug, slug)).for("update");
      if (!existing) return { ok: false, error: "Card not found" };
      const snapshot = await snapshotData(tx, existing.id);
      const versionNumber = await nextVersionNumber(tx, existing.id);
      const [version] = await tx.insert(cardVersions).values({ cardId: existing.id, versionNumber, trigger: "manual", note: note.trim() || null, data: snapshot }).returning();
      return { ok: true, version };
    });
    if (!result.ok) return result;
    finishCardWrite();
    return result;
  } catch (error) {
    return { ok: false, error: isDatabaseBusy(error) ? DATABASE_BUSY_MESSAGE : "The operation result could not be confirmed. Check the saved card before trying again.", outcome: isDatabaseBusy(error) ? "not_saved" : "unknown" };
  }
}

export async function uploadArt(
  sessionId: string,
  formData: FormData,
): Promise<ActionResult & { artUrl?: string }> {
  const userId = await requireDesigner();
  if (!z.uuid().safeParse(sessionId).success) return { ok: false, error: "Invalid editor session" };
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) return { ok: false, error: "No file provided" };
  const ext = sanitizeExt(file.type);
  if (!ext) return { ok: false, error: "Unsupported image type (use PNG, JPEG or WebP)" };
  if (file.size > 10 * 1024 * 1024) return { ok: false, error: "Image must be under 10 MB" };

  const buf = Buffer.from(await file.arrayBuffer());
  const magic = buf.subarray(0, 16);
  const sniff =
    ext === ".png"
      ? magic.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      : ext === ".jpg"
        ? magic.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))
        : magic.subarray(0, 4).equals(Buffer.from("RIFF")) && magic.subarray(8, 12).equals(Buffer.from("WEBP"));
  if (!sniff) return { ok: false, error: "File is not a readable image" };
  try {
    if (ext === ".png") {
      PNG.sync.read(buf);
    } else if (ext === ".jpg") {
      decodeJpeg(buf, { useTArray: true });
    } else {
      const webpOk =
        buf.length >= 20 &&
        (buf.subarray(12, 16).equals(Buffer.from("VP8 ")) ||
          buf.subarray(12, 16).equals(Buffer.from("VP8L")) ||
          buf.subarray(12, 16).equals(Buffer.from("VP8X")));
      if (!webpOk) return { ok: false, error: "File is not a readable image" };
    }
  } catch {
    return { ok: false, error: "File is not a readable image" };
  }

  const artUrl = await db.transaction(async tx => {
    await lockArtStorage(tx, "upload");
    const url = await storeArt(buf, ext);
    await protectEditorArt(userId, sessionId, [url], tx);
    return url;
  });
  return { ok: true, artUrl };
}

const URL_RE = /^https?:\/\//i;

/** Verify the URL is a public http(s) image before accepting it as card art. */
async function sniffImageUrl(url: string): Promise<string | null> {
  const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(5000) });
  if (!res.ok) return "URL did not respond successfully (" + res.status + ")";
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!contentType.startsWith("image/")) return "URL does not point at an image (" + contentType + ")";
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) return "URL returned an empty image";
  if (!sanitizeExt(contentType)) return "Unsupported image type (use PNG, JPEG or WebP)";
  try {
    if (contentType === "image/png") {
      const { PNG } = await import("pngjs");
      PNG.sync.read(buf);
    } else if (contentType === "image/jpeg") {
      const { decode: decodeJpeg } = await import("jpeg-js");
      decodeJpeg(buf, { useTArray: true });
    }
    return null;
  } catch {
    return "URL does not point at a readable image";
  }
}

export async function setArtUrl(rawUrl: string): Promise<ActionResult & { artUrl?: string }> {
  await requireDesigner();
  const url = rawUrl.trim();
  if (!URL_RE.test(url) || url.length > 2048) return { ok: false, error: "Enter an http(s) image URL" };
  const err = await sniffImageUrl(url);
  if (err) return { ok: false, error: err };
  return { ok: true, artUrl: url };
}

export async function createFeature(input: unknown): Promise<ActionResult> {
  await requireDesigner();
  const parsed = featureSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid feature" };
  const data = parsed.data;

  const existing = await db.select({ id: features.id }).from(features).where(eq(features.slug, data.slug)).limit(1);
  if (existing.length > 0) return { ok: false, error: `A feature named "${data.name}" already exists` };

  await db.insert(features).values(data);
  revalidatePath("/editor");
  revalidatePath("/cards");
  markBackupDirty();
  return { ok: true };
}

export async function duplicateCard(slug: string): Promise<ActionResult & { slug?: string }> {
  await requireDesigner();
  const [src] = await db.select().from(cards).where(eq(cards.slug, slug)).limit(1);
  if (!src) return { ok: false, error: "Card not found" };

  const newSlug = await uniqueSlug(`${src.name} (copy)`);

  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(cards)
      .values({
        slug: newSlug,
        name: `${src.name} (copy)`,
        biomassCost: src.biomassCost,
        cardType: src.cardType,
        rulesText: src.rulesText,
        flavorText: src.flavorText,
        status: "draft",
        artUrl: src.artUrl,
        artist: src.artist,
        artCrop: src.artCrop,
        artSize: src.artSize,
        cardColor: src.cardColor,
        cardPattern: src.cardPattern,
      })
      .returning({ id: cards.id });

    const [dino] = await tx.select().from(dinosaurCards).where(eq(dinosaurCards.cardId, src.id)).limit(1);
    if (dino) {
      await tx.insert(dinosaurCards).values({
        cardId: row.id,
        hp: dino.hp,
        atk: dino.atk,
        def: dino.def,
        size: dino.size,
        speciesId: dino.speciesId,
      });
    }

    const feats = await tx.select().from(cardFeatures).where(eq(cardFeatures.cardId, src.id));
    if (feats.length > 0) {
      await tx.insert(cardFeatures).values(feats.map((f) => ({ cardId: row.id, featureId: f.featureId, value: f.value })));
    }
  });

  revalidatePath("/cards");
  revalidatePath("/editor");
  markBackupDirty();
  return { ok: true, slug: newSlug };
}

export async function deleteCard(slug: string): Promise<ActionResult> {
  await requireDesigner();
  const result = await db.delete(cards).where(eq(cards.slug, slug)).returning({ id: cards.id });
  if (result.length === 0) return { ok: false, error: "Card not found" };
  revalidatePath("/cards");
  revalidatePath("/editor");
  markBackupDirty();
  return { ok: true };
}

type CardTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function nextVersionNumber(tx: CardTransaction, cardId: string): Promise<number> {
  const rows = await tx
    .select({ n: cardVersions.versionNumber })
    .from(cardVersions)
    .where(eq(cardVersions.cardId, cardId))
    .orderBy(sql`${cardVersions.versionNumber} desc`)
    .limit(1);
  return (rows[0]?.n ?? 0) + 1;
}

async function snapshotData(tx: CardTransaction, cardId: string): Promise<Record<string, unknown>> {
  const [cardRow] = await tx.select().from(cards).where(eq(cards.id, cardId)).limit(1);
  if (!cardRow) throw new Error("card missing");
  const [dinoRow, featureRows] = await Promise.all([
    tx
      .select({ hp: dinosaurCards.hp, atk: dinosaurCards.atk, def: dinosaurCards.def, size: dinosaurCards.size })
      .from(dinosaurCards)
      .where(eq(dinosaurCards.cardId, cardId))
      .limit(1),
    tx
      .select({ name: features.name, value: cardFeatures.value })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(eq(cardFeatures.cardId, cardId)),
  ]);
  return {
    ...cardRow,
    artCrop: cardRow.artCrop,
    dinosaur: dinoRow[0] ?? null,
    features: featureRows,
  };
}
