import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "./client";
import type { CardPattern } from "@/lib/card-patterns";
import {
  cardFeatures,
  cards,
  cardVersions,
  dinosaurCards,
  features,
  species,
  speciesFamilies,
} from "./schema";

export type CardFilters = {
  q?: string;
  cardType?: string;
  costMin?: number;
  costMax?: number;
  sizeMin?: number;
  sizeMax?: number;
  featureSlugs?: string[];
  familySlug?: string;
};

const PAGE_SIZE = 24;

function buildCardWhere(f: CardFilters) {
  const conditions = [ne(cards.status, "draft")];

  if (f.q) {
    const qPattern = `%${f.q.toLowerCase()}%`;
    const matches = [
      sql`lower(${cards.name}) ilike ${qPattern}`,
      sql`lower(${cards.rulesText}) ilike ${qPattern}`,
      sql`lower(${cards.flavorText}) ilike ${qPattern}`,
    ].filter((c): c is SQL => c !== undefined);
    const combined = or(...matches);
    if (combined) conditions.push(combined);
  }

  if (f.cardType) conditions.push(eq(cards.cardType, f.cardType as never));
  if (f.costMin !== undefined) conditions.push(sql`${cards.biomassCost} >= ${f.costMin}`);
  if (f.costMax !== undefined) conditions.push(sql`${cards.biomassCost} <= ${f.costMax}`);

  if (f.sizeMin !== undefined || f.sizeMax !== undefined) {
    const sizeConds: SQL[] = [];
    if (f.sizeMin !== undefined) sizeConds.push(gte(dinosaurCards.size, f.sizeMin));
    if (f.sizeMax !== undefined) sizeConds.push(lte(dinosaurCards.size, f.sizeMax));
    const withSize = db
      .select({ cardId: dinosaurCards.cardId })
      .from(dinosaurCards)
      .where(and(...sizeConds));
    conditions.push(inArray(cards.id, withSize));
  }

  if (f.featureSlugs?.length) {
    const withFeature = db
      .select({ cardId: cardFeatures.cardId })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(inArray(features.slug, f.featureSlugs));
    conditions.push(inArray(cards.id, withFeature));
  }

  if (f.familySlug) {
    const withFamily = db
      .select({ cardId: dinosaurCards.cardId })
      .from(dinosaurCards)
      .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
      .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id))
      .where(sql`lower(${speciesFamilies.name}) = ${f.familySlug}`);
    conditions.push(inArray(cards.id, withFamily));
  }

  return and(...conditions);
}

export type CardListItem = {
  card: {
    id: string;
    slug: string;
    name: string;
    biomassCost: number;
    cardType: string;
    rulesText: string | null;
    flavorText: string | null;
    status: string;
    artUrl: string | null;
    artist: string | null;
    artCrop: { x: number; y: number; w: number; h: number } | null;
    artSize: { w: number; h: number } | null;
    color: string | null;
    cardPattern: CardPattern;
  };
  dinosaur?: {
    hp: number;
    atk: number;
    def: number;
    size: number;
    speciesName: string;
    familyName: string;
  };
  features: {
    slug: string;
    name: string;
    kind: string;
    group: string | null;
    value: number | null;
  }[];
};

/** Column/order expression for a validated sort key + direction. */
const orderFor = (sort: string, dir: "asc" | "desc"): SQL => {
  const f = dir === "asc" ? asc : desc;
  switch (sort) {
    case "created":
      return f(cards.createdAt);
    case "edited":
      return f(cards.updatedAt);
    case "size":
    case "atk":
    case "hp":
      return f(
        sql`coalesce((select dinosaur_cards.${sql.raw(sort)} from dinosaur_cards where dinosaur_cards.card_id = ${cards.id}), ${dir === "asc" ? 9999 : 0})`,
      );
    default:
      return f(cards[sort === "cost" ? "biomassCost" : sort === "type" ? "cardType" : "name"]);
  }
};

export async function searchCards(
  f: CardFilters,
  opts: { sort?: string; dir?: "asc" | "desc"; page?: number } = {},
): Promise<{ items: CardListItem[]; total: number; page: number; pages: number }> {
  const page = Math.max(1, opts.page ?? 1);
  const sort = opts.sort ?? "name";
  const where = buildCardWhere(f);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(cards)
      .where(where)
      .orderBy(orderFor(sort, opts.dir ?? "asc"))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count(cards.id) }).from(cards).where(where),
  ]);

  if (rows.length === 0) {
    return { items: [], total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  }

  const cardIds = rows.map((c) => c.id);

  const [dinoRows, featureRows] = await Promise.all([
    db
      .select({
        cardId: dinosaurCards.cardId,
        hp: dinosaurCards.hp,
        atk: dinosaurCards.atk,
        def: dinosaurCards.def,
        size: dinosaurCards.size,
        speciesName: species.name,
        familyName: speciesFamilies.name,
      })
      .from(dinosaurCards)
      .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
      .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id))
      .where(inArray(dinosaurCards.cardId, cardIds)),
    db
      .select({
        cardId: cardFeatures.cardId,
        slug: features.slug,
        name: features.name,
        kind: features.kind,
        group: features.group,
        value: cardFeatures.value,
      })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(inArray(cardFeatures.cardId, cardIds)),
  ]);

  const dinoByCard = new Map(dinoRows.map((d) => [d.cardId, d]));
  const featuresByCard = new Map<string, CardListItem["features"]>();
  for (const f of featureRows) {
    const list = featuresByCard.get(f.cardId) ?? [];
    list.push({ slug: f.slug, name: f.name, kind: f.kind, group: f.group, value: f.value });
    featuresByCard.set(f.cardId, list);
  }

  const items: CardListItem[] = rows.map((c) => {
    const d = dinoByCard.get(c.id);
    return {
      card: {
        id: c.id,
        slug: c.slug,
        name: c.name,
        biomassCost: c.biomassCost,
        cardType: c.cardType,
        rulesText: c.rulesText,
        flavorText: c.flavorText,
        status: c.status,
        artUrl: c.artUrl,
        artist: c.artist,
        artCrop: c.artCrop,
        artSize: c.artSize,
        color: c.cardColor,
        cardPattern: c.cardPattern,
      },
      dinosaur: d
        ? {
            hp: d.hp,
            atk: d.atk,
            def: d.def,
            size: d.size,
            speciesName: d.speciesName,
            familyName: d.familyName,
          }
        : undefined,
      features: featuresByCard.get(c.id) ?? [],
    };
  });

  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getCardBySlug(slug: string): Promise<CardListItem | null> {
  const row = await db
    .select()
    .from(cards)
    .where(and(eq(cards.slug, slug), ne(cards.status, "draft")))
    .limit(1);
  if (row.length === 0) return null;

  const card = row[0];
  const [dinoRow, featureRows] = await Promise.all([
    db
      .select({
        cardId: dinosaurCards.cardId,
        hp: dinosaurCards.hp,
        atk: dinosaurCards.atk,
        def: dinosaurCards.def,
        size: dinosaurCards.size,
        speciesName: species.name,
        familyName: speciesFamilies.name,
      })
      .from(dinosaurCards)
      .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
      .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id))
      .where(eq(dinosaurCards.cardId, card.id))
      .limit(1),
    db
      .select({
        cardId: cardFeatures.cardId,
        slug: features.slug,
        name: features.name,
        kind: features.kind,
        group: features.group,
        value: cardFeatures.value,
      })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(eq(cardFeatures.cardId, card.id)),
  ]);

  const d = dinoRow[0];
  return {
    card: {
      id: card.id,
      slug: card.slug,
      name: card.name,
      biomassCost: card.biomassCost,
      cardType: card.cardType,
      rulesText: card.rulesText,
      flavorText: card.flavorText,
      status: card.status,
      artUrl: card.artUrl,
      artist: card.artist,
      artCrop: card.artCrop,
      artSize: card.artSize,
      color: card.cardColor,
      cardPattern: card.cardPattern,
    },
    dinosaur: d
      ? {
          hp: d.hp,
          atk: d.atk,
          def: d.def,
          size: d.size,
          speciesName: d.speciesName,
          familyName: d.familyName,
        }
      : undefined,
    features: featureRows.map((f) => ({
      slug: f.slug,
      name: f.name,
      kind: f.kind,
      group: f.group,
      value: f.value,
    })),
  };
}

export type CardEditDTO = {
  card: {
    id: string;
    slug: string;
    name: string;
    biomassCost: number;
    cardType: string;
    status: string;
    rulesText: string | null;
    flavorText: string | null;
    artUrl: string | null;
    artist: string | null;
    artCrop: { x: number; y: number; w: number; h: number } | null;
    artSize: { w: number; h: number } | null;
    color: string | null;
    cardPattern: CardPattern;
  };
  dinosaur: {
    hp: number;
    atk: number;
    def: number;
    size: number;
    speciesId: string;
    speciesName: string;
    familyId: string;
    familyName: string;
  } | null;
  features: {
    featureId: string;
    slug: string;
    name: string;
    kind: string;
    valueSupported: boolean;
    value: number | null;
  }[];
};

export async function getCardForEdit(slug: string): Promise<CardEditDTO | null> {
  const row = await db.select().from(cards).where(eq(cards.slug, slug)).limit(1);
  if (row.length === 0) return null;

  const card = row[0];
  const [dinoRows, featureRows, speciesRows] = await Promise.all([
    db
      .select({
        hp: dinosaurCards.hp,
        atk: dinosaurCards.atk,
        def: dinosaurCards.def,
        size: dinosaurCards.size,
        speciesId: dinosaurCards.speciesId,
      })
      .from(dinosaurCards)
      .where(eq(dinosaurCards.cardId, card.id))
      .limit(1),
    db
      .select({
        featureId: features.id,
        slug: features.slug,
        name: features.name,
        kind: features.kind,
        valueSupported: features.valueSupported,
        value: cardFeatures.value,
      })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(eq(cardFeatures.cardId, card.id)),
    card.cardType === "dinosaur"
      ? db
          .select({
            speciesId: species.id,
            speciesName: species.name,
            familyId: speciesFamilies.id,
            familyName: speciesFamilies.name,
          })
          .from(dinosaurCards)
          .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
          .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id))
          .where(eq(dinosaurCards.cardId, card.id))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const dino = dinoRows[0];
  const speciesRow = speciesRows[0];
  return {
    card: {
      id: card.id,
      slug: card.slug,
      name: card.name,
      biomassCost: card.biomassCost,
      cardType: card.cardType,
      status: card.status,
      rulesText: card.rulesText,
      flavorText: card.flavorText,
      artUrl: card.artUrl,
      artist: card.artist,
      artCrop: card.artCrop,
      artSize: card.artSize,
      color: card.cardColor,
      cardPattern: card.cardPattern,
    },
    dinosaur:
      dino && speciesRow
        ? {
            hp: dino.hp,
            atk: dino.atk,
            def: dino.def,
            size: dino.size,
            speciesId: dino.speciesId,
            speciesName: speciesRow.speciesName,
            familyId: speciesRow.familyId,
            familyName: speciesRow.familyName,
          }
        : null,
    features: featureRows.map((f) => ({
      featureId: f.featureId,
      slug: f.slug,
      name: f.name,
      kind: f.kind,
      valueSupported: f.valueSupported,
      value: f.value,
    })),
  };
}

export async function getEditorCatalog() {
  const rows = await db
    .select({
      slug: cards.slug,
      name: cards.name,
      cardType: cards.cardType,
      status: cards.status,
      biomassCost: cards.biomassCost,
      updatedAt: cards.updatedAt,
    })
    .from(cards)
    .orderBy(asc(cards.name));
  return rows;
}

export async function getCardVersions(slug: string) {
  const card = await db.select({ id: cards.id }).from(cards).where(eq(cards.slug, slug)).limit(1);
  if (card.length === 0) return [];
  return db
    .select({
      versionNumber: cardVersions.versionNumber,
      trigger: cardVersions.trigger,
      note: cardVersions.note,
      createdAt: cardVersions.createdAt,
      data: cardVersions.data,
    })
    .from(cardVersions)
    .where(eq(cardVersions.cardId, card[0].id))
    .orderBy(sql`${cardVersions.versionNumber} desc`);
}

export async function getEditOptions() {
  const [featureRows, familyRows] = await Promise.all([
    db.select().from(features).orderBy(asc(features.name)),
    db.select().from(speciesFamilies).orderBy(asc(speciesFamilies.name)),
  ]);
  return { features: featureRows, families: familyRows };
}

export async function getCatalogStats() {
  const rows = await db
    .select({ cardType: cards.cardType, count: count(cards.id) })
    .from(cards)
    .where(ne(cards.status, "draft"))
    .groupBy(cards.cardType);
  const byType = Object.fromEntries(rows.map((r) => [r.cardType, r.count]));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return { total, byType };
}

export async function getFilterOptions() {
  const [featureRows, familyRows] = await Promise.all([
    db
      .select({ slug: features.slug, name: features.name, kind: features.kind })
      .from(features)
      .orderBy(asc(features.name)),
    db.select({ slug: sql<string>`lower(${speciesFamilies.name})`, name: speciesFamilies.name }).from(speciesFamilies).orderBy(asc(speciesFamilies.name)),
  ]);
  return { features: featureRows, families: familyRows };
}

export type DeckCatalogCard = {
  slug: string;
  name: string;
  biomassCost: number;
  cardType: string;
  rulesText: string | null;
  flavorText: string | null;
  artUrl: string | null;
  artCrop: { x: number; y: number; w: number; h: number } | null;
  artSize: { w: number; h: number } | null;
  color: string | null;
  cardPattern: CardPattern;
  createdAt: string;
  updatedAt: string;
  features: CardListItem["features"];
  dinosaur: CardListItem["dinosaur"];
};


/** Distinct art URLs currently referenced by cards (for the orphan sweep). */
export async function getReferencedArtUrls(): Promise<string[]> {
  const rows = await db
    .select({ artUrl: cards.artUrl })
    .from(cards)
    .where(sql`${cards.artUrl} is not null`);
  return [...new Set(rows.map((r) => r.artUrl as string))];
}

export async function getDeckCatalog(): Promise<DeckCatalogCard[]> {
  const rows = await db
    .select()
    .from(cards)
    .where(ne(cards.status, "draft"))
    .orderBy(asc(cards.name));
  if (rows.length === 0) return [];

  const cardIds = rows.map((c) => c.id);
  const [dinoRows, featureRows] = await Promise.all([
    db
      .select({
        cardId: dinosaurCards.cardId,
        hp: dinosaurCards.hp,
        atk: dinosaurCards.atk,
        def: dinosaurCards.def,
        size: dinosaurCards.size,
        speciesName: species.name,
        familyName: speciesFamilies.name,
      })
      .from(dinosaurCards)
      .innerJoin(species, eq(dinosaurCards.speciesId, species.id))
      .innerJoin(speciesFamilies, eq(species.speciesFamilyId, speciesFamilies.id))
      .where(inArray(dinosaurCards.cardId, cardIds)),
    db
      .select({
        cardId: cardFeatures.cardId,
        slug: features.slug,
        name: features.name,
        kind: features.kind,
        group: features.group,
        value: cardFeatures.value,
      })
      .from(cardFeatures)
      .innerJoin(features, eq(cardFeatures.featureId, features.id))
      .where(inArray(cardFeatures.cardId, cardIds)),
  ]);

  const dinoByCard = new Map(dinoRows.map((d) => [d.cardId, d]));
  const featuresByCard = new Map<string, CardListItem["features"]>();
  for (const f of featureRows) {
    const list = featuresByCard.get(f.cardId) ?? [];
    list.push({ slug: f.slug, name: f.name, kind: f.kind, group: f.group, value: f.value });
    featuresByCard.set(f.cardId, list);
  }

  return rows.map((c) => ({
    slug: c.slug,
    name: c.name,
    biomassCost: c.biomassCost,
    cardType: c.cardType,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    rulesText: c.rulesText,
    flavorText: c.flavorText,
    artUrl: c.artUrl,
    artCrop: c.artCrop,
    artSize: c.artSize,
    color: c.cardColor,
    cardPattern: c.cardPattern,
    features: featuresByCard.get(c.id) ?? [],
    dinosaur: dinoByCard.get(c.id),
  }));
}
