import { sql } from "drizzle-orm";
import { cards } from "./schema";

// Keep the outer reference qualified when Drizzle simplifies single-table selects.
const cardId = sql`${cards}.${sql.identifier(cards.id.name)}`;

export const cardRevision = sql<string>`md5(
  to_jsonb(${cards})::text ||
  coalesce((select jsonb_agg(to_jsonb(d) order by d.card_id)::text from dinosaur_cards d where d.card_id = ${cardId}), '') ||
  coalesce((select jsonb_agg(to_jsonb(f) order by f.feature_id)::text from card_features f where f.card_id = ${cardId}), '') ||
  coalesce((select (to_jsonb(s)::text || to_jsonb(t)::text) from dinosaur_cards d join species s on s.id = d.species_id join species_families t on t.id = s.species_family_id where d.card_id = ${cardId}), '')
)`;
