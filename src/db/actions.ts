"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { decode as decodeJpeg } from "jpeg-js";
import { PNG } from "pngjs";

import { db } from "./client";
import {
  cardFeatures,
  cards,
  cardVersions,
  dinosaurCards,
  features,
  species,
  users,
} from "./schema";
import { cardSchema, featureSchema } from "@/lib/schemas";
import { requireDesigner, verifyPassword, setSessionCookie } from "@/lib/auth";
import { storeArt, sanitizeExt, deleteOwnedArt } from "@/lib/art-storage";
import { markBackupDirty } from "@/lib/backup-scheduler";

export type ActionResult = { ok: true } | { ok: false; error: string };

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

async function upsertSpecies(name: string, familyId: string): Promise<string> {
  const trimmed = name.trim();
  const existing = await db
    .select({ id: species.id })
    .from(species)
    .where(eq(sql`lower(${species.name})`, trimmed.toLowerCase()))
    .limit(1);
  if (existing.length > 0) return existing[0].id;
  const [row] = await db
    .insert(species)
    .values({ name: trimmed, speciesFamilyId: familyId })
    .returning({ id: species.id });
  return row.id;
}

export async function login(username: string, password: string): Promise<ActionResult> {
  const user = await db
    .select()
    .from(users)
    .where(eq(sql`lower(${users.username})`, username.trim().toLowerCase()))
    .limit(1);
  if (user.length === 0 || !verifyPassword(password, user[0].passwordHash)) {
    return { ok: false, error: "Invalid username or password" };
  }
  await setSessionCookie(user[0].id);
  return { ok: true };
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete("dinotcg_session");
}

export async function createCard(input: unknown): Promise<ActionResult & { slug?: string }> {
  await requireDesigner();
  const parsed = cardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid card" };
  const data = parsed.data;
  const slug = await uniqueSlug(data.name);

  let dinoSpeciesId: string | undefined;
  if (data.cardType === "dinosaur") {
    dinoSpeciesId = await upsertSpecies(
      (data as { speciesName?: string }).speciesName ?? data.name,
      data.speciesFamilyId,
    );
  }

  await db.transaction(async (tx) => {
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

  revalidatePath("/cards");
  revalidatePath("/editor");
  markBackupDirty();
  return { ok: true, slug };
}

export async function updateCard(slug: string, input: unknown): Promise<ActionResult> {
  await requireDesigner();
  const parsed = cardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid card" };
  const data = parsed.data;

  const existing = await db.select({ id: cards.id }).from(cards).where(eq(cards.slug, slug)).limit(1);
  if (existing.length === 0) return { ok: false, error: "Card not found" };
  const cardId = existing[0].id;

  let dinoSpeciesId: string | undefined;
  if (data.cardType === "dinosaur") {
    const dinoData = data as { speciesName?: string; speciesFamilyId: string };
    dinoSpeciesId = await upsertSpecies(dinoData.speciesName ?? data.name, dinoData.speciesFamilyId);
  }

  await db.transaction(async (tx) => {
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

  revalidatePath("/cards");
  revalidatePath("/cards/" + slug);
  revalidatePath("/editor");
  revalidatePath("/editor/" + slug);
  markBackupDirty();
  return { ok: true };
}

export async function changeCardStatus(slug: string, status: "draft" | "playtest" | "final"): Promise<ActionResult> {
  await requireDesigner();
  const existing = await db
    .select({ id: cards.id, status: cards.status })
    .from(cards)
    .where(eq(cards.slug, slug))
    .limit(1);
  if (existing.length === 0) return { ok: false, error: "Card not found" };
  if (existing[0].status === status) return { ok: false, error: "Status unchanged" };

  const snapshot = await snapshotData(existing[0].id);
  const versionNumber = await nextVersionNumber(existing[0].id);

  await db.transaction(async (tx) => {
    await tx.update(cards).set({ status }).where(eq(cards.id, existing[0].id));
    await tx.insert(cardVersions).values({
      cardId: existing[0].id,
      versionNumber,
      trigger: "status_transition",
      note: `${existing[0].status} → ${status}`,
      data: snapshot,
    });
  });

  revalidatePath("/cards");
  revalidatePath("/cards/" + slug);
  revalidatePath("/editor");
  revalidatePath("/editor/" + slug);
  markBackupDirty();
  return { ok: true };
}

export async function saveCardVersion(slug: string, note: string): Promise<ActionResult> {
  await requireDesigner();
  const existing = await db.select({ id: cards.id }).from(cards).where(eq(cards.slug, slug)).limit(1);
  if (existing.length === 0) return { ok: false, error: "Card not found" };

  const snapshot = await snapshotData(existing[0].id);
  const versionNumber = await nextVersionNumber(existing[0].id);

  await db.insert(cardVersions).values({
    cardId: existing[0].id,
    versionNumber,
    trigger: "manual",
    note: note.trim() || null,
    data: snapshot,
  });

  revalidatePath("/editor/" + slug);
  markBackupDirty();
  return { ok: true };
}

export async function uploadArt(
  slug: string | null,
  formData: FormData,
): Promise<ActionResult & { artUrl?: string }> {
  await requireDesigner();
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

  const artUrl = await storeArt(buf, ext);

  if (slug && !slug.startsWith("__")) {
    const existing = await db.select({ id: cards.id, artUrl: cards.artUrl }).from(cards).where(eq(cards.slug, slug)).limit(1);
    if (existing.length === 0) return { ok: false, error: "Card not found" };
    await db.update(cards).set({ artUrl }).where(eq(cards.id, existing[0].id));
    if (existing[0].artUrl) await deleteOwnedArt(existing[0].artUrl);
    markBackupDirty();
    revalidatePath("/editor/" + slug);
    revalidatePath("/cards/" + slug);
  }
  return { ok: true, artUrl };
}

export async function clearArt(slug: string): Promise<ActionResult> {
  await requireDesigner();
  if (!slug || slug.startsWith("__")) return { ok: true };
  const existing = await db.select({ artUrl: cards.artUrl }).from(cards).where(eq(cards.slug, slug)).limit(1);
  if (existing.length === 0) return { ok: false, error: "Card not found" };
  await db.update(cards).set({ artUrl: null, artCrop: null, artSize: null }).where(eq(cards.slug, slug));
  if (existing[0].artUrl) await deleteOwnedArt(existing[0].artUrl);
  markBackupDirty();
  revalidatePath("/editor/" + slug);
  revalidatePath("/cards/" + slug);
  return { ok: true };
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

export async function setArtUrl(slug: string | null, rawUrl: string): Promise<ActionResult & { artUrl?: string }> {
  await requireDesigner();
  const url = rawUrl.trim();
  if (!URL_RE.test(url) || url.length > 2048) return { ok: false, error: "Enter an http(s) image URL" };
  const err = await sniffImageUrl(url);
  if (err) return { ok: false, error: err };
  if (slug && !slug.startsWith("__")) {
    const existing = await db.select({ id: cards.id, artUrl: cards.artUrl }).from(cards).where(eq(cards.slug, slug)).limit(1);
    if (existing.length === 0) return { ok: false, error: "Card not found" };
    await db.update(cards).set({ artUrl: url }).where(eq(cards.id, existing[0].id));
    if (existing[0].artUrl && existing[0].artUrl !== url) await deleteOwnedArt(existing[0].artUrl);
    markBackupDirty();
    revalidatePath("/editor/" + slug);
    revalidatePath("/cards/" + slug);
  }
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

async function nextVersionNumber(cardId: string): Promise<number> {
  const rows = await db
    .select({ n: cardVersions.versionNumber })
    .from(cardVersions)
    .where(eq(cardVersions.cardId, cardId))
    .orderBy(sql`${cardVersions.versionNumber} desc`)
    .limit(1);
  return (rows[0]?.n ?? 0) + 1;
}

async function snapshotData(cardId: string): Promise<Record<string, unknown>> {
  const [cardRow] = await db.select().from(cards).where(eq(cards.id, cardId)).limit(1);
  if (!cardRow) throw new Error("card missing");
  const [dinoRow, featureRows] = await Promise.all([
    db
      .select({ hp: dinosaurCards.hp, atk: dinosaurCards.atk, def: dinosaurCards.def, size: dinosaurCards.size })
      .from(dinosaurCards)
      .where(eq(dinosaurCards.cardId, cardId))
      .limit(1),
    db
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
