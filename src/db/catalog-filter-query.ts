import { and, eq, exists, gte, inArray, lte, ne, not, or, sql, type SQL } from "drizzle-orm";
import { cards, cardFeatures, dinosaurCards, features, species, speciesFamilies } from "./schema";
import { tribeFilterNames } from "@/lib/card-tribes";
import type { CardType } from "@/lib/catalog-search";

export type CardFilters = {
  q?: string;
  cardTypes?: CardType[];
  costMin?: number;
  costMax?: number;
  sizeMin?: number;
  sizeMax?: number;
  featureSlugs?: string[];
  featureMatch?: "all" | "any";
  excludedFeatureSlugs?: string[];
  familySlugs?: string[];
  excludedFamilySlugs?: string[];
};

export function buildCardWhere(f: CardFilters) {
  const conditions: SQL[] = [ne(cards.status, "draft")];
  if (f.q) {
    const pattern = `%${f.q.toLowerCase().replace(/[\\%_]/gu, "\\$&")}%`;
    const match = or(...[cards.name, cards.rulesText, cards.flavorText].map(column => sql`lower(${column}) like ${pattern} escape '\\'`));
    if (match) conditions.push(match);
  }
  if (f.cardTypes) conditions.push(f.cardTypes.length ? inArray(cards.cardType, f.cardTypes) : sql`false`);
  if (f.costMin !== undefined) conditions.push(gte(cards.biomassCost, f.costMin));
  if (f.costMax !== undefined) conditions.push(lte(cards.biomassCost, f.costMax));
  if (f.sizeMin !== undefined || f.sizeMax !== undefined) {
    const bounds: SQL[] = [eq(dinosaurCards.cardId, cards.id)];
    if (f.sizeMin !== undefined) bounds.push(gte(dinosaurCards.size, f.sizeMin));
    if (f.sizeMax !== undefined) bounds.push(lte(dinosaurCards.size, f.sizeMax));
    conditions.push(exists(sql`(select 1 from ${dinosaurCards} where ${and(...bounds)})`));
  }
  const tagged = (slugs: string[]) => exists(sql`(select 1 from ${cardFeatures}
    inner join ${features} on ${eq(cardFeatures.featureId, features.id)}
    where ${and(eq(cardFeatures.cardId, cards.id), inArray(features.slug, slugs))})`);
  if (f.featureSlugs?.length) {
    if (f.featureMatch === "any") conditions.push(tagged(f.featureSlugs));
    else conditions.push(...f.featureSlugs.map(slug => tagged([slug])));
  }
  if (f.excludedFeatureSlugs?.length) conditions.push(not(tagged(f.excludedFeatureSlugs)));
  const inTribe = (names: string[]) => exists(sql`(select 1 from ${dinosaurCards}
    inner join ${species} on ${eq(dinosaurCards.speciesId, species.id)}
    inner join ${speciesFamilies} on ${eq(species.speciesFamilyId, speciesFamilies.id)}
    where ${and(eq(dinosaurCards.cardId, cards.id), inArray(sql`lower(${speciesFamilies.name})`, names.flatMap(tribeFilterNames)))})`);
  if (f.familySlugs?.length) conditions.push(inTribe(f.familySlugs));
  if (f.excludedFamilySlugs?.length) conditions.push(not(inTribe(f.excludedFamilySlugs)));
  return and(...conditions);
}
