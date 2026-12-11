import {
  boolean,
  check,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { BulkCardsInput, BulkCardsSuccess } from "@/lib/bulk-cards";
import type { CardPattern } from "@/lib/card-patterns";
import { sql } from "drizzle-orm";

export const cardTypeEnum = pgEnum("card_type", [
  "dinosaur",
  "instant",
  "adaptation",
  "phenomenon",
]);

export const cardStatusEnum = pgEnum("card_status", [
  "draft",
  "playtest",
  "final",
]);

export const featureKindEnum = pgEnum("feature_kind", [
  "keyword",
  "trait",
  "both",
]);

export const versionTriggerEnum = pgEnum("version_trigger", [
  "status_transition",
  "manual",
]);

export const createdAt = (name = "created_at") =>
  timestamp(name, { withTimezone: true }).defaultNow().notNull();

export const updatedAt = (name = "updated_at") =>
  timestamp(name, { withTimezone: true }).defaultNow().notNull();

/** Feature catalog: every keyword and trait in one editable dictionary. */
export const features = pgTable(
  "features",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    kind: featureKindEnum("kind").notNull(),
    group: text("group"), // exclusivity group: "diet", "thermoregulation"
    behaviorText: text("behavior_text"), // canonical rules text, if any
    valueSupported: boolean("value_supported").notNull().default(false),
    aliases: text("aliases").array().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("features_slug_idx").on(t.slug)],
);

export const speciesFamilies = pgTable(
  "species_families",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("species_families_name_idx").on(t.name)],
);

export const species = pgTable(
  "species",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    speciesFamilyId: uuid("species_family_id")
      .notNull()
      .references(() => speciesFamilies.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("species_name_idx").on(t.name)],
);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
}, t => [uniqueIndex("users_username_idx").on(t.username)]);

export const userColorPreferences = pgTable("user_color_preferences", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  colors: text("colors").array().notNull().default([]),
}, (table) => [check("recent_colors_limit", sql`cardinality(${table.colors}) <= 6`)]);

export const editorArtSessions = pgTable("editor_art_sessions", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  urls: text("urls").array().notNull().default([]),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Base card data shared by every card type. */
export const cards = pgTable(
  "cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    biomassCost: integer("biomass_cost").notNull(),
    cardType: cardTypeEnum("card_type").notNull(),
    rulesText: text("rules_text"),
    flavorText: text("flavor_text"),
    status: cardStatusEnum("status").notNull().default("draft"),
    artUrl: text("art_url"),
    artist: text("artist"),
    artCrop: jsonb("art_crop").$type<{ x: number; y: number; w: number; h: number } | null>().default(null),
    artSize: jsonb("art_size").$type<{ w: number; h: number } | null>().default(null),
    cardColor: text("card_color"),
    cardPattern: text("card_pattern").$type<CardPattern>().notNull().default("none"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("cards_slug_idx").on(t.slug)],
);

/** Dinosaur-specific stats, keyed on the card. */
export const dinosaurCards = pgTable(
  "dinosaur_cards",
  {
    cardId: uuid("card_id")
      .primaryKey()
      .references(() => cards.id, { onDelete: "cascade" }),
    hp: integer("hp").notNull(),
    atk: integer("atk").notNull(),
    def: integer("def").notNull(),
    size: integer("size").notNull(),
    speciesId: uuid("species_id")
      .notNull()
      .references(() => species.id, { onDelete: "restrict" }),
  },
);

/** Which features a card carries, with an optional value (Venomous 3). */
export const cardFeatures = pgTable(
  "card_features",
  {
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    featureId: uuid("feature_id")
      .notNull()
      .references(() => features.id, { onDelete: "restrict" }),
    value: integer("value"),
  },
  (t) => [
    primaryKey({ columns: [t.cardId, t.featureId] }),
    uniqueIndex("card_features_card_feature_idx").on(t.cardId, t.featureId),
  ],
);

/** Immutable snapshot of a card, captured on status transition or manually. */
export const cardVersions = pgTable(
  "card_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    trigger: versionTriggerEnum("trigger").notNull(),
    note: text("note"),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("card_versions_version_idx").on(t.cardId, t.versionNumber)],
);

export type Card = typeof cards.$inferSelect;
export type NewCard = typeof cards.$inferInsert;
export type DinosaurCard = typeof dinosaurCards.$inferSelect;
export type Feature = typeof features.$inferSelect;
export type CardFeature = typeof cardFeatures.$inferSelect;
export type CardVersion = typeof cardVersions.$inferSelect;
export type Species = typeof species.$inferSelect;
export type SpeciesFamily = typeof speciesFamilies.$inferSelect;
export type User = typeof users.$inferSelect;

export const cardBulkOperations = pgTable("card_bulk_operations", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  request: jsonb("request").$type<BulkCardsInput>().notNull(),
  result: jsonb("result").$type<BulkCardsSuccess>(),
  createdAt: createdAt(),
});
