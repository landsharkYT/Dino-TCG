import { asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { revalidatePath } from "next/cache";

import { db } from "@/db/client";
import { canonicalSpeciesFamilyName } from "@/lib/species-families";
import { normalizeBackupTribes } from "@/lib/card-tribes";
import {
  cardFeatures,
  cards,
  cardVersions,
  dinosaurCards,
  features,
  species,
  speciesFamilies,
  type Card,
} from "@/db/schema";
import { artCropSchema, cardPatternSchema, cardStatusSchema, cardTypeSchema, featureKindSchema } from "@/lib/schemas";

const isoDate = z.string().datetime();
const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be lowercase kebab-case");

export const backupVersionSchema = z.object({
  versionNumber: z.number().int().positive(),
  trigger: z.enum(["status_transition", "manual"]),
  note: z.string().nullable(),
  data: z.record(z.string(), z.unknown()).optional(),
  createdAt: isoDate,
});

export const backupCardSchema = z.object({
  slug: slugSchema,
  name: z.string().min(1),
  biomassCost: z.number().int().min(0).max(99),
  cardType: cardTypeSchema,
  status: cardStatusSchema,
  rulesText: z.string().nullable(),
  flavorText: z.string().nullable(),
  artUrl: z.string().nullable(),
  artist: z.string().nullable(),
  artCrop: artCropSchema.nullable(),
  cardColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
  cardPattern: cardPatternSchema.default("none"),
  createdAt: isoDate,
  updatedAt: isoDate,
  dinosaur: z
    .object({
      hp: z.number().int().min(1),
      atk: z.number().int().min(0),
      def: z.number().int().min(0),
      size: z.number().int().min(1).max(10),
      species: z.string().min(1),
    })
    .nullable(),
  features: z.array(z.object({ slug: slugSchema, value: z.number().int().positive().nullable() })),
  versions: z.array(backupVersionSchema),
}).refine((card) => card.cardType === "dinosaur" || card.cardPattern === "none", {
  path: ["cardPattern"],
  message: "Only dinosaur cards can have a pattern",
});

export const backupSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: isoDate,
    features: z.array(
      z.object({
        slug: slugSchema,
        name: z.string().min(1),
        kind: featureKindSchema,
        group: z.string().nullable(),
        behaviorText: z.string().nullable(),
        valueSupported: z.boolean(),
        aliases: z.array(z.string().min(1)),
        createdAt: isoDate,
        updatedAt: isoDate,
      }),
    ),
    speciesFamilies: z.array(
      z.object({ name: z.string().min(1).transform(canonicalSpeciesFamilyName), createdAt: isoDate, updatedAt: isoDate }),
    ),
    species: z.array(
      z.object({
        name: z.string().min(1),
        speciesFamily: z.string().min(1).transform(canonicalSpeciesFamilyName),
        createdAt: isoDate,
        updatedAt: isoDate,
      }),
    ),
    cards: z.array(backupCardSchema),
  })
  .refine((p) => new Set(p.cards.map((c) => c.slug)).size === p.cards.length, "duplicate card slugs in backup")
  .refine((p) => new Set(p.features.map((f) => f.slug)).size === p.features.length, "duplicate feature slugs in backup")
  .refine((p) => new Set(p.species.map((s) => s.name.toLowerCase())).size === p.species.length, "duplicate species in backup")
  .refine(
    (p) => new Set(p.speciesFamilies.map((f) => f.name.toLowerCase())).size === p.speciesFamilies.length,
    "duplicate species families in backup",
  )
  .refine(
    (p) =>
      p.species.every((s) =>
        p.speciesFamilies.some((f) => f.name.toLowerCase() === s.speciesFamily.toLowerCase()),
      ),
    "species references a family missing from the backup",
  )
  .refine(
    (p) =>
      p.cards.every(
        (c) => !c.dinosaur || p.species.some((s) => s.name.toLowerCase() === c.dinosaur!.species.toLowerCase()),
      ),
    "card references a species missing from the backup",
  )
  .refine(
    (p) => p.cards.every((c) => c.features.every((f) => p.features.some((pf) => pf.slug === f.slug))),
    "card references a feature missing from the backup",
  );

export type BackupPayload = z.infer<typeof backupSchema>;
export type BackupCard = BackupPayload["cards"][number];

const ci = (s: string) => s.toLowerCase();

type CardState = Card & {
  dinosaur: BackupCard["dinosaur"];
  features: BackupCard["features"];
  versions: BackupCard["versions"];
};

type ContentState = {
  cards: Map<string, CardState>;
  features: Map<string, (typeof features)["$inferSelect"]>;
  families: Map<string, (typeof speciesFamilies)["$inferSelect"]>;
  species: Map<string, { id: string; name: string; familyName: string; createdAt: Date; updatedAt: Date }>;
};

/** Load all content once for backup creation or diffing. */
async function loadContentState(database: Pick<typeof db, "select"> = db): Promise<ContentState> {
  const [cardRows, featureRows, familyRows] = await Promise.all([
    database.select().from(cards).orderBy(asc(cards.name)),
    database.select().from(features).orderBy(asc(features.name)),
    database.select().from(speciesFamilies).orderBy(asc(speciesFamilies.name)),
  ]);

  const speciesRows = await database
    .select({
      id: species.id,
      name: species.name,
      createdAt: species.createdAt,
      updatedAt: species.updatedAt,
      familyName: speciesFamilies.name,
    })
    .from(species)
    .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id));

  const cardIds = cardRows.map((c) => c.id);
  const [dinoRows, featureLinkRows, versionRows] =
    cardIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          database
            .select({
              cardId: dinosaurCards.cardId,
              hp: dinosaurCards.hp,
              atk: dinosaurCards.atk,
              def: dinosaurCards.def,
              size: dinosaurCards.size,
              speciesName: species.name,
            })
            .from(dinosaurCards)
            .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
            .where(inArray(dinosaurCards.cardId, cardIds)),
          database
            .select({ cardId: cardFeatures.cardId, slug: features.slug, value: cardFeatures.value })
            .from(cardFeatures)
            .innerJoin(features, eq(cardFeatures.featureId, features.id))
            .where(inArray(cardFeatures.cardId, cardIds)),
          database
            .select({
              cardId: cardVersions.cardId,
              versionNumber: cardVersions.versionNumber,
              trigger: cardVersions.trigger,
              note: cardVersions.note,
              createdAt: cardVersions.createdAt,
              data: cardVersions.data,
            })
            .from(cardVersions)
            .where(inArray(cardVersions.cardId, cardIds)),
        ]);

  const dinoById = new Map(dinoRows.map((d) => [d.cardId, d]));
  const linksByCard = new Map<string, BackupCard["features"]>();
  for (const l of featureLinkRows) {
    const list = linksByCard.get(l.cardId) ?? [];
    list.push({ slug: l.slug, value: l.value });
    linksByCard.set(l.cardId, list);
  }
  const versionsByCard = new Map<string, BackupCard["versions"]>();
  for (const v of versionRows) {
    const list = versionsByCard.get(v.cardId) ?? [];
    list.push({
      versionNumber: v.versionNumber,
      trigger: v.trigger,
      note: v.note,
      createdAt: v.createdAt.toISOString(),
      data: v.data,
    });
    versionsByCard.set(v.cardId, list);
  }

  const cardsOut = new Map<string, CardState>();
  for (const c of cardRows) {
    const dino = dinoById.get(c.id);
    cardsOut.set(c.slug, {
      ...c,
      dinosaur: dino
        ? { hp: dino.hp, atk: dino.atk, def: dino.def, size: dino.size, species: dino.speciesName }
        : null,
      features: linksByCard.get(c.id) ?? [],
      versions: versionsByCard.get(c.id) ?? [],
    });
  }

  return {
    cards: cardsOut,
    features: new Map(featureRows.map((f) => [f.slug, f])),
    families: new Map(familyRows.map((f) => [ci(f.name), f])),
    species: new Map(speciesRows.map((s) => [ci(s.name), s])),
  };
}

/** Build a backup payload from the live database. */
export async function buildBackup(options: { fullVersionHistory?: boolean } = {}): Promise<BackupPayload> {
  const state = await loadContentState();

  const carveVersions = (c: CardState) => {
    if (options.fullVersionHistory !== false) return c.versions;
    const latest = Math.max(...c.versions.map((v) => v.versionNumber));
    return c.versions.map((v) =>
      v.versionNumber === latest ? v : { versionNumber: v.versionNumber, trigger: v.trigger, note: v.note, createdAt: v.createdAt },
    );
  };

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    features: [...state.features.values()].map((f) => ({
      slug: f.slug,
      name: f.name,
      kind: f.kind,
      group: f.group,
      behaviorText: f.behaviorText,
      valueSupported: f.valueSupported,
      aliases: f.aliases,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    })),
    speciesFamilies: [...state.families.values()].map((f) => ({
      name: f.name,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    })),
    species: [...state.species.values()].map((s) => ({
      name: s.name,
      speciesFamily: s.familyName,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
    cards: [...state.cards.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, c]) => ({
        slug: c.slug,
        name: c.name,
        biomassCost: c.biomassCost,
        cardType: c.cardType,
        status: c.status,
        rulesText: c.rulesText,
        flavorText: c.flavorText,
        artUrl: c.artUrl,
        artist: c.artist,
        artCrop: c.artCrop,
        cardColor: c.cardColor,
        cardPattern: c.cardPattern,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        dinosaur: c.dinosaur,
        features: c.features,
        versions: carveVersions(c),
      })),
  };
}

/** Parse and validate a backup file. Throw when it violates the schema. */
export function parseBackup(text: string): BackupPayload {
  const raw: unknown = JSON.parse(text);
  return backupSchema.parse(raw);
}

export type DiffAction = "add" | "update" | "skip";

function compareBackupToSeen(
  backupUpdated: string,
  seenUpdated: Date | undefined,
): DiffAction {
  if (!seenUpdated) return "add";
  return new Date(backupUpdated).getTime() > seenUpdated.getTime() ? "update" : "skip";
}

const short = (v: unknown): string => (v === null || v === undefined ? "-" : JSON.stringify(v));

/** Return the changes a backup would make. Do not write to the database. */
export async function computeDiff(input: BackupPayload) {
  const { payload, conversions } = normalizeBackupTribes(input);
  const state = await loadContentState();

  const cardsOut = payload.cards.map((c) => {
    const live = state.cards.get(c.slug);
    const action = compareBackupToSeen(c.updatedAt, live?.updatedAt);
    const changes: { field: string; old: string; next: string }[] = [];
    if (action === "update" && live) {
      const pairs: [string, unknown, unknown][] = [
        ["name", live.name, c.name],
        ["cost", live.biomassCost, c.biomassCost],
        ["type", live.cardType, c.cardType],
        ["status", live.status, c.status],
        ["rules", live.rulesText, c.rulesText],
        ["flavor", live.flavorText, c.flavorText],
        ["artist", live.artist, c.artist],
        ["art", live.artUrl, c.artUrl],
        ["crop", live.artCrop, c.artCrop],
        ["color", live.cardColor, c.cardColor],
        ["pattern", live.cardPattern, c.cardPattern],
      ];
      const featKey = (f: BackupCard["features"]) =>
        f.map((x) => `${x.slug}${x.value ? ":" + x.value : ""}`).sort().join(" | ");
      if (featKey(live.features) !== featKey(c.features)) {
        pairs.push(["features", featKey(live.features), featKey(c.features)]);
      }
      if ((live.dinosaur === null) !== (c.dinosaur === null)) {
        pairs.push(["dinosaur", live.dinosaur ? "present" : "none", c.dinosaur ? "present" : "none"]);
      } else if (live.dinosaur && c.dinosaur) {
        const d = live.dinosaur;
        const nd = c.dinosaur;
        for (const [k, o, n] of [
          ["HP", d.hp, nd.hp],
          ["ATK", d.atk, nd.atk],
          ["DEF", d.def, nd.def],
          ["Size", d.size, nd.size],
          ["Species", d.species, nd.species],
        ] as const) {
          if (o !== n) pairs.push([k, o, n]);
        }
      }
      for (const [field, o, n] of pairs) {
        if (JSON.stringify(o) !== JSON.stringify(n)) {
          changes.push({ field, old: short(o), next: short(n) });
        }
      }
    }
    return { slug: c.slug, name: c.name, action, changes };
  });

  const featureAction = (bf: BackupPayload["features"][number]) =>
    compareBackupToSeen(bf.updatedAt, state.features.get(bf.slug)?.updatedAt);
  const familyAction = (f: BackupPayload["speciesFamilies"][number]) =>
    compareBackupToSeen(f.updatedAt, state.families.get(ci(f.name))?.updatedAt);
  const speciesAction = (s: BackupPayload["species"][number]) =>
    compareBackupToSeen(s.updatedAt, state.species.get(ci(s.name))?.updatedAt);

  const featuresOut = payload.features.map((f) => ({ slug: f.slug, name: f.name, action: featureAction(f) }));
  const familiesOut = payload.speciesFamilies.map((f) => ({ name: f.name, action: familyAction(f) }));
  const speciesOut = payload.species.map((s) => ({ name: s.name, action: speciesAction(s), oldTribe: state.species.get(ci(s.name))?.familyName ?? null, tribe: s.speciesFamily }));

  const sum = (xs: { action: DiffAction }[]) => ({
    add: xs.filter((x) => x.action === "add").length,
    update: xs.filter((x) => x.action === "update").length,
    skip: xs.filter((x) => x.action === "skip").length,
  });

  const cardsSum = sum(cardsOut);

  return {
    schemaVersion: payload.schemaVersion,
    exportedAt: payload.exportedAt,
    tribeConversions: conversions,
    summary: {
      cards: cardsSum,
      features: sum(featuresOut),
      families: sum(familiesOut),
      species: sum(speciesOut),
    },
    cards: cardsOut,
    features: featuresOut,
    families: familiesOut,
    species: speciesOut,
  };
}

export type BackupDiffReport = Awaited<ReturnType<typeof computeDiff>>;

/** Merge newer backup records into the live database. */
export async function applyBackup(input: BackupPayload) {
  const { payload } = normalizeBackupTribes(input);

  const counts = { add: 0, update: 0, skip: 0 };

  await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL synchronous_commit = on`);
    const state = await loadContentState(tx);
    const familyIdByName = new Map<string, string>();
    for (const bf of payload.speciesFamilies) {
      const key = ci(bf.name);
      const live = state.families.get(key);
      if (!live) {
        const [row] = await tx
          .insert(speciesFamilies)
          .values({ name: bf.name, createdAt: new Date(bf.createdAt), updatedAt: new Date(bf.updatedAt) })
          .returning({ id: speciesFamilies.id });
        familyIdByName.set(key, row.id);
        counts.add++;
      } else if (new Date(bf.updatedAt).getTime() > live.updatedAt.getTime()) {
        await tx
          .update(speciesFamilies)
          .set({ name: bf.name, updatedAt: new Date(bf.updatedAt) })
          .where(eq(speciesFamilies.id, live.id));
        familyIdByName.set(key, live.id);
        counts.update++;
      } else {
        familyIdByName.set(key, live.id);
        counts.skip++;
      }
    }
    const familyIdOrCreate = async (familyName: string) => {
      const key = ci(familyName);
      if (!familyIdByName.has(key)) {
        const [row] = await tx
          .insert(speciesFamilies)
          .values({ name: familyName })
          .returning({ id: speciesFamilies.id });
        familyIdByName.set(key, row.id);
      }
      return familyIdByName.get(key)!;
    };

    const speciesIdByName = new Map<string, string>();
    for (const bs of payload.species) {
      const key = ci(bs.name);
      const live = state.species.get(key);
      if (live) speciesIdByName.set(key, live.id);
      if (!live) {
        const [row] = await tx
          .insert(species)
          .values({
            name: bs.name,
            speciesFamilyId: await familyIdOrCreate(bs.speciesFamily),
            createdAt: new Date(bs.createdAt),
            updatedAt: new Date(bs.updatedAt),
          })
          .returning({ id: species.id });
        speciesIdByName.set(key, row.id);
        counts.add++;
      } else if (new Date(bs.updatedAt).getTime() > live.updatedAt.getTime()) {
        await tx
          .update(species)
          .set({ speciesFamilyId: await familyIdOrCreate(bs.speciesFamily), updatedAt: new Date(bs.updatedAt) })
          .where(eq(species.id, live.id));
        counts.update++;
      } else {
        speciesIdByName.set(key, live.id);
        counts.skip++;
      }
    }

    const featureIdBySlug = new Map<string, string>();
    for (const bf of payload.features) {
      const live = state.features.get(bf.slug);
      if (!live) {
        const [row] = await tx
          .insert(features)
          .values({
            slug: bf.slug,
            name: bf.name,
            kind: bf.kind,
            group: bf.group,
            behaviorText: bf.behaviorText,
            valueSupported: bf.valueSupported,
            aliases: bf.aliases,
            createdAt: new Date(bf.createdAt),
            updatedAt: new Date(bf.updatedAt),
          })
          .returning({ id: features.id });
        featureIdBySlug.set(bf.slug, row.id);
        counts.add++;
      } else if (new Date(bf.updatedAt).getTime() > live.updatedAt.getTime()) {
        await tx
          .update(features)
          .set({
            name: bf.name,
            kind: bf.kind,
            group: bf.group,
            behaviorText: bf.behaviorText,
            valueSupported: bf.valueSupported,
            aliases: bf.aliases,
            updatedAt: new Date(bf.updatedAt),
          })
          .where(eq(features.id, live.id));
        featureIdBySlug.set(bf.slug, live.id);
        counts.update++;
      } else {
        featureIdBySlug.set(bf.slug, live.id);
        counts.skip++;
      }
    }

    for (const bc of payload.cards) {
      const live = state.cards.get(bc.slug);
      if (!live) {
        const [row] = await tx
          .insert(cards)
          .values({
            slug: bc.slug,
            name: bc.name,
            biomassCost: bc.biomassCost,
            cardType: bc.cardType,
            status: bc.status,
            rulesText: bc.rulesText,
            flavorText: bc.flavorText,
            artUrl: bc.artUrl,
            artist: bc.artist,
            artCrop: bc.artCrop,
            cardColor: bc.cardColor,
            cardPattern: bc.cardPattern,
            createdAt: new Date(bc.createdAt),
            updatedAt: new Date(bc.updatedAt),
          })
          .returning({ id: cards.id });
        await insertCardExtras(tx, row.id, bc, speciesIdByName, featureIdBySlug);
        counts.add++;
        continue;
      }

      if (new Date(bc.updatedAt).getTime() > live.updatedAt.getTime()) {
        await tx
          .update(cards)
          .set({
            name: bc.name,
            biomassCost: bc.biomassCost,
            cardType: bc.cardType,
            status: bc.status,
            rulesText: bc.rulesText,
            flavorText: bc.flavorText,
            artUrl: bc.artUrl,
            artist: bc.artist,
            artCrop: bc.artCrop,
            cardColor: bc.cardColor,
            cardPattern: bc.cardPattern,
            createdAt: new Date(bc.createdAt),
            updatedAt: new Date(bc.updatedAt),
          })
          .where(eq(cards.id, live.id));
        await insertCardExtras(tx, live.id, bc, speciesIdByName, featureIdBySlug);
        counts.update++;
      } else {
        counts.skip++;
      }
    }
  }, { isolationLevel: "serializable" });

  revalidatePath("/cards");
  revalidatePath("/editor");
  return { ok: true as const, counts };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function insertCardExtras(
  tx: Tx,
  cardId: string,
  bc: BackupCard,
  speciesIdByName: Map<string, string>,
  featureIdBySlug: Map<string, string>,
) {
  await tx.delete(cardFeatures).where(eq(cardFeatures.cardId, cardId));
  if (bc.features.length > 0) {
    await tx.insert(cardFeatures).values(
      bc.features.map((f) => ({
        cardId,
        featureId: featureIdBySlug.get(f.slug) ?? throwMissing(`feature "${f.slug}"`),
        value: f.value ?? null,
      })),
    );
  }

  await tx.delete(dinosaurCards).where(eq(dinosaurCards.cardId, cardId));
  if (bc.dinosaur) {
    const speciesId = speciesIdByName.get(ci(bc.dinosaur.species)) ?? throwMissing(`species "${bc.dinosaur.species}"`);
    await tx.insert(dinosaurCards).values({
      cardId,
      hp: bc.dinosaur.hp,
      atk: bc.dinosaur.atk,
      def: bc.dinosaur.def,
      size: bc.dinosaur.size,
      speciesId,
    });
  }

  await tx.delete(cardVersions).where(eq(cardVersions.cardId, cardId));
  if (bc.versions.length > 0) {
    await tx.insert(cardVersions).values(
      bc.versions.map((v) => ({
        cardId,
        versionNumber: v.versionNumber,
        trigger: v.trigger,
        note: v.note,
        createdAt: new Date(v.createdAt),
        data: v.data ?? {},
      })),
    );
  }
}

function throwMissing(what: string): never {
  throw new Error(`${what} is missing from the backup's catalog. Import stopped.`);
}
