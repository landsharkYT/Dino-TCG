import { db } from './client';
import { syncRulesKeywords } from './sync-rules-keywords';

async function main() {
  try {
    const result = await syncRulesKeywords();
    console.log(`Added keywords: ${result.added.join(', ') || 'none'}. Moved to keywords: ${result.reclassified.join(', ') || 'none'}.`);
  } finally { await db.$client.end(); }
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Keyword update failed.');
  process.exitCode = 1;
});
