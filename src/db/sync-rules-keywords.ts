import { and, eq } from 'drizzle-orm';
import { db } from './client';
import { features } from './schema';
import { RULES_KEYWORD_UPDATES } from '../lib/rules-keyword-updates';

export async function syncRulesKeywords() {
  return db.transaction(async tx => {
    const inserted = await tx.insert(features).values(RULES_KEYWORD_UPDATES)
      .onConflictDoNothing({ target: features.slug }).returning({ name: features.name });
    const reclassified = await tx.update(features).set({ kind: 'keyword', updatedAt: new Date() })
      .where(and(eq(features.slug, 'amphibious'), eq(features.kind, 'trait')))
      .returning({ name: features.name });
    return { added: inserted.map(row => row.name), reclassified: reclassified.map(row => row.name) };
  });
}
