import { z } from "zod";
import { CARD_PATTERNS } from "@/lib/card-patterns";

export const CARD_TYPES = ["dinosaur", "instant", "adaptation", "phenomenon"] as const;
export const CARD_STATUSES = ["draft", "playtest", "final"] as const;
export const FEATURE_KINDS = ["keyword", "trait", "both"] as const;
export const FEATURE_GROUPS = ["diet", "thermoregulation"] as const;

export const cardTypeSchema = z.enum(CARD_TYPES);
export const cardStatusSchema = z.enum(CARD_STATUSES);
export const featureKindSchema = z.enum(FEATURE_KINDS);
export const featureGroupSchema = z.enum(FEATURE_GROUPS).nullable();
export const cardPatternSchema = z.enum(CARD_PATTERNS);

const slugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must be lowercase kebab-case");

export const speciesFamilySchema = z.object({
  name: z.string().trim().min(1),
});

export const speciesSchema = z.object({
  name: z.string().trim().min(1),
  speciesFamilyId: z.uuid(),
});

export const featureSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(1),
  kind: featureKindSchema,
  group: featureGroupSchema,
  behaviorText: z.string().trim().nullable(),
  valueSupported: z.boolean().default(false),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

export const featureLinkSchema = z.object({
  featureId: z.uuid(),
  value: z.number().int().positive().nullable().optional(),
});

export const artCropSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().positive(),
  h: z.number().positive(),
});

export const artSizeSchema = z.object({
  w: z.number().positive(),
  h: z.number().positive(),
});

const baseCardSchema = z.object({
  name: z.string().trim().min(1),
  slug: slugSchema.optional(),
  biomassCost: z.number().int().min(0).max(99),
  status: cardStatusSchema.default("draft"),
  rulesText: z.string().trim().nullable().optional(),
  flavorText: z.string().trim().nullable().optional(),
  artUrl: z.string().trim().nullable().optional(),
  artist: z.string().trim().nullable().optional(),
  artCrop: artCropSchema.nullable().optional(),
  artSize: artSizeSchema.nullable().optional(),
  cardColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  cardPattern: cardPatternSchema.default("none"),
  features: z.array(featureLinkSchema).default([]),
}).strict();

export const dinosaurCardSchema = baseCardSchema.extend({
  cardType: z.literal("dinosaur"),
  hp: z.number().int().min(1),
  atk: z.number().int().min(0),
  def: z.number().int().min(0),
  size: z.number().int().min(1).max(10),
  speciesName: z.string().trim().min(1),
  speciesFamilyId: z.uuid(),
});

export const instantCardSchema = baseCardSchema.extend({
  cardType: z.literal("instant"),
  cardPattern: z.literal("none").default("none"),
});

export const adaptationCardSchema = baseCardSchema.extend({
  cardType: z.literal("adaptation"),
  cardPattern: z.literal("none").default("none"),
});

export const phenomenonCardSchema = baseCardSchema.extend({
  cardType: z.literal("phenomenon"),
  cardPattern: z.literal("none").default("none"),
});

export const cardSchema = z.discriminatedUnion("cardType", [
  dinosaurCardSchema,
  instantCardSchema,
  adaptationCardSchema,
  phenomenonCardSchema,
]);

export type CardDTO = z.infer<typeof cardSchema>;
export type DinosaurCardDTO = z.infer<typeof dinosaurCardSchema>;
export type FeatureDTO = z.infer<typeof featureSchema>;
export type SpeciesDTO = z.infer<typeof speciesSchema>;
export type SpeciesFamilyDTO = z.infer<typeof speciesFamilySchema>;
