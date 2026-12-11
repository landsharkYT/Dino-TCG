import 'dotenv/config';
import * as React from 'react';
Object.assign(globalThis, { React });
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '../src/db/client';
import { cards } from '../src/db/schema';
import { getCardForEdit, getEditOptions } from '../src/db/queries';
import { initialEditorDraft, draftFace } from '../src/lib/editor-draft';
import { cardTextLayout as oldLayout } from '../src/lib/card-text-layout';
import { FaceLayer as OldFace, type CardFace, type FaceVariant } from '../src/components/cards/card-face';

async function main() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw new Error('Only the local database may be audited.');
  const work = resolve('.data/card-typography');
  const source = readFileSync('src/components/cards/card-face.tsx', 'utf8');
  if (!source.includes('fontFamily="Arial, Helvetica, sans-serif"')) throw new Error('Renderer font changed; review preview generator.');
  writeFileSync(`${work}/card-face.tsx`, source.replace('"@/lib/card-text-layout"', '"./card-text-layout"').replace('fontFamily="Arial, Helvetica, sans-serif"', 'fontFamily="Times Card Preview"').replace('fontWeight="800"', 'fontWeight="700"'));
  writeFileSync(`${work}/card-text-layout.ts`, readFileSync('src/lib/card-text-layout.ts', 'utf8'));
  const previewPath = `${work}/card-face.tsx`;
  const layoutPath = `${work}/card-text-layout.ts`;
  const preview: typeof import('../src/components/cards/card-face') = await import(previewPath);
  const { cardTextLayout }: typeof import('../src/lib/card-text-layout') = await import(layoutPath);
  try {
    const options = await getEditOptions();
    const catalog: { slug: string; card: CardFace }[] = [];
    for (const { slug } of await db.select({ slug: cards.slug }).from(cards)) {
      const dto = await getCardForEdit(slug);
      if (!dto) throw new Error('Card disappeared during read-only audit.');
      catalog.push({ slug, card: draftFace(initialEditorDraft(dto, dto.card.cardType, ''), options.families) });
    }
    const base = catalog.find(row => row.slug === 'gallimimus' && row.card.artUrl) ?? catalog.find(row => row.card.dinosaur && row.card.artUrl);
    if (!base) throw new Error('Need a local dinosaur card with artwork.');
    const dense = catalog.filter(row => row.card.dinosaur).sort((a, b) => (b.card.rulesText?.length ?? 0) - (a.card.rulesText?.length ?? 0))[0] ?? base;
    let denseStress: CardFace = { ...base.card, rulesText: '', flavorText: 'The herd moves before the storm arrives.' };
    for (let count = 1; count <= 20; count++) {
      const candidate = { ...denseStress, rulesText: 'When this dinosaur enters a biome, choose another dinosaur there. That dinosaur cannot migrate until the end of your next turn. '.repeat(count).trim() };
      if (cardTextLayout(candidate).overflow.length) break;
      denseStress = candidate;
    }
    const fixtures: { label: string; card: CardFace; variant?: FaceVariant }[] = [
      { label: 'Short name · green', card: { ...base.card, color: '#2f7d4f' } },
      { label: 'Short name · gold', card: { ...base.card, color: '#b98a2f' } },
      { label: 'Long name and classification · synthetic stress case', card: { ...base.card, name: 'Carcharodontosaurus', dinosaur: { hp: 12, atk: 6, def: 3, size: 8, speciesName: 'Carcharodontosaurus saharicus', familyName: 'Carcharodontosaurid' }, biomassCost: 12 } },
      { label: 'Longest dinosaur rules in local catalog', card: dense.card },
      { label: 'Dense rules · synthetic stress case', card: denseStress },
      { label: 'Full art', card: base.card, variant: 'full' },
      { label: 'Two-digit biomass · synthetic stress case', card: { ...base.card, biomassCost: 99 } },
    ];
    const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
    const render = ({ label, card, variant }: typeof fixtures[number], index: number) => `<section><h2>${escape(label)}</h2><div class="pair"><figure><figcaption>Current Arial</figcaption>${renderToStaticMarkup(<OldFace card={card} uid={`old-${index}`} variant={variant} />)}</figure><figure data-times><figcaption>Times New Roman</figcaption>${renderToStaticMarkup(<preview.FaceLayer card={card} uid={`times-${index}`} variant={variant} />)}</figure></div></section>`;
    const fontCss = [['Times.TTF', '400', 'normal'], ['Timesbd.TTF', '700', 'normal'], ['Timesi.TTF', '400', 'italic'], ['Timesbi.TTF', '700', 'italic']].map(([file, weight, style]) => `@font-face{font-family:'Times Card Preview';src:url('../../.data/font-previews/${file}');font-weight:${weight};font-style:${style};font-display:block}`).join('');
    writeFileSync('docs/art/card-times-preview.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Times New Roman card approval preview</title><style>${fontCss}body{margin:0;padding:24px;background:#292e34;color:#eee;font:14px/1.5 Arial}h1{font-size:24px}h2{font-size:16px;margin-top:30px}.pair{display:flex;gap:20px;flex-wrap:wrap}figure{margin:0;width:360px;max-width:100%}figcaption{padding:8px 0}svg{font-synthesis:none}p{max-width:850px}</style></head><body><h1>Times New Roman card preview</h1><p>Approval preview only. Current Arial is on the left; Times New Roman with recalculated text fitting is on the right. Card geometry, frame colors, artwork, and wording are shared. Fonts use local preview files and are not deployed.</p><p id="status">Loading preview fonts...</p>${fixtures.map(render).join('').replaceAll('href="/art/', 'href="../../.data/art/').replaceAll('href="/', 'href="../../public/')}<script>Promise.all(['400 20px','700 20px','italic 400 20px','italic 700 20px'].map(s=>document.fonts.load(s+' "Times Card Preview"'))).then(results=>{if(results.some(r=>!r.length))throw Error();document.getElementById('status').textContent='All four Times New Roman styles loaded.'}).catch(()=>document.getElementById('status').textContent='FONT LOAD FAILED. Do not judge fallback typography.');</script></body></html>`);
    const audit = catalog.map(({ slug, card }) => ({ slug, name: card.name, before: oldLayout(card).overflow, after: cardTextLayout(card).overflow, bodySize: cardTextLayout(card).size }));
    writeFileSync(`${work}/catalog-audit.json`, JSON.stringify(audit, null, 2));
    const overflow = audit.filter(row => row.after.length);
    writeFileSync('docs/art/card-times-audit.md', `# Times New Roman local catalog audit\n\nRead-only local audit. No saved card text or application validation was changed.\n\nCards checked: ${audit.length}. Overflow under Times New Roman: ${overflow.length}. Newly overflowing: ${overflow.filter(row => !row.before.length).length}.\n\n${overflow.length ? '| Card | Before | Times New Roman |\n| --- | --- | --- |\n' + overflow.map(row => `| ${row.name.replaceAll('|', '\\|')} | ${row.before.join('; ') || 'Fits'} | ${row.after.join('; ')} |`).join('\n') : 'All local cards fit within the preserved minimum font sizes.'}\n\nThis audit covers the current local catalog, not the Pi database. Measurements use the local desktop preview font files; licensed webfont files must be remeasured before deployment.\n`);
    console.log(`Preview prepared. Audited ${audit.length} local cards; ${overflow.length} overflow, ${overflow.filter(row => !row.before.length).length} newly overflowing.`);
  } finally { await db.$client.end(); }
}
void main().catch(error => { console.error(error instanceof Error ? error.message : 'Preview failed.'); process.exitCode = 1; });
