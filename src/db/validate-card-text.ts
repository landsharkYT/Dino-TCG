import { eq, inArray } from 'drizzle-orm';
import { db } from './client';
import { features, speciesFamilies } from './schema';
import type { CardDTO } from '@/lib/schemas';
import { textOverflowMessage } from '@/lib/card-text-layout';

export async function validateCardText(card: CardDTO) {
  const selected = card.features.length ? await db.select().from(features).where(inArray(features.id, card.features.map(f => f.featureId))) : [];
  const [family] = card.cardType === 'dinosaur' ? await db.select().from(speciesFamilies).where(eq(speciesFamilies.id, card.speciesFamilyId)) : [];
  return textOverflowMessage({
    ...card,
    features: card.features.flatMap(link => {
      const feature = selected.find(f => f.id === link.featureId);
      return feature ? [{ name: feature.name, kind: feature.kind, group: feature.group, slug: feature.slug, value: link.value }] : [];
    }),
    dinosaur: card.cardType === 'dinosaur' ? { ...card, familyName: family?.name } : null,
  });
}
