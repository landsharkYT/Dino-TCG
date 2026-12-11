import 'dotenv/config';
import * as React from 'react';
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '../src/db/client';
import { cards } from '../src/db/schema';
import { getCardForEdit, getEditOptions } from '../src/db/queries';
import { initialEditorDraft, draftFace } from '../src/lib/editor-draft';
import { cardTextLayout } from '../src/lib/card-text-layout';
import { FaceLayer, type CardFace } from '../src/components/cards/card-face';
import { cardFontFixtureCss } from './card-font-fixture-css';
Object.assign(globalThis, { React });
async function main() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw new Error('Only audit the local database.');
  const origin = process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3109';
  if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw new Error('Only a local preview origin is allowed.');
  try {
    const options = await getEditOptions();
    const catalog: { slug: string; card: CardFace }[] = [];
    for (const { slug } of await db.select({ slug: cards.slug }).from(cards)) {
      const dto = await getCardForEdit(slug);
      if (!dto) throw new Error('Card disappeared during local audit.');
      catalog.push({ slug, card: draftFace(initialEditorDraft(dto, dto.card.cardType, ''), options.families) });
    }
    const audit = catalog.map(({slug,card})=>({slug,name:card.name,bodySize:cardTextLayout(card).size,overflow:cardTextLayout(card).overflow}));
    const failures = audit.filter(card=>card.overflow.length);
    mkdirSync('.data/card-typography', {recursive:true});
    writeFileSync('.data/card-typography/catalog-audit.json', JSON.stringify(audit,null,2));
    const html = catalog.map(({card},index)=>`<figure>${renderToStaticMarkup(<FaceLayer card={card} uid={`catalog-${index}`} />)}</figure>`).join('');
    writeFileSync('.data/card-typography/catalog.html', `<!doctype html><html><head><meta charset="utf-8"><style>${cardFontFixtureCss(origin)}body{background:#292e34;color:#eee;font:14px Arial;display:flex;flex-wrap:wrap;gap:20px}figure{width:360px;margin:0}</style></head><body>${html}</body></html>`);
    writeFileSync('docs/art/card-times-audit.md', `# Times New Roman and Tinos catalog audit\n\nRead-only local audit using the implemented shared measurement table. The table uses the larger glyph width from Times New Roman and bundled Tinos for each measured style, with the existing 3.5% fitting headroom. No card wording, database records, or minimum readable sizes were changed.\n\nCards checked: ${audit.length}. Overflow: ${failures.length}.\n\n${failures.length ? failures.map(card=>`- ${card.name}: ${card.overflow.join('; ')}`).join('\n') : 'All local cards fit within the preserved minimum font sizes.'}\n\nThis covers the local catalog, not the Pi database. Recheck production-only cards after deployment.\n`);
    console.log(`Audited ${audit.length} local cards with shared Times/Tinos metrics; ${failures.length} overflow.`);
    if(failures.length) process.exitCode=1;
  } finally {await db.$client.end();}
}
void main().catch(error=>{console.error(error instanceof Error?error.message:'Typography audit failed.');process.exitCode=1;});
