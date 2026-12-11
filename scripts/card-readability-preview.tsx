import 'dotenv/config';
import * as React from 'react';
Object.assign(globalThis,{React});
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '../src/db/client';
import { cards } from '../src/db/schema';
import { getCardForEdit, getEditOptions } from '../src/db/queries';
import { initialEditorDraft, draftFace } from '../src/lib/editor-draft';
import { cardTextLayout } from '../src/lib/card-text-layout';
import { FaceLayer, type CardFace, type FaceVariant, type HoloKind } from '../src/components/cards/card-face';

async function main() {
  if (!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw Error('Use only the local database.');
  const work = resolve('.data/card-readability');mkdirSync(work,{recursive:true});
  const implemented = process.argv.includes('--implemented');
  let source = readFileSync('src/components/cards/card-face.tsx','utf8');
  if (!implemented) {
  for(const expected of ['card.biomassCost >= 10 ? 30 : 34','fill={frame.border} />','stroke="#252219" strokeWidth="1.6" paintOrder="stroke" strokeLinejoin="round"','opacity="0.75"'])if(!source.includes(expected))throw Error('Renderer changed; review isolated preview edits.');
  source = source.replace('"@/lib/card-text-layout"','"./card-text-layout"')
    .replace('card.biomassCost >= 10 ? 30 : 34','card.biomassCost >= 10 ? 38 : 42')
    .replace('<circle data-card-biomass="badge" cx={gemCx} cy={gemCy} r="40" fill={frame.border} />', '<circle data-card-biomass="rim" cx={gemCx} cy={gemCy} r="40" fill={`url(#badge-bone-${uid})`} filter={`url(#badge-tint-${uid})`} /><circle data-card-biomass="badge" cx={gemCx} cy={gemCy} r="36" fill={hsl(hexToHsl(frameColor).h, Math.min(hexToHsl(frameColor).s, 60), 24)} />')
    .replace(' stroke="#252219" strokeWidth="1.6" paintOrder="stroke" strokeLinejoin="round"','')
    .replace('fontStyle="italic" fill={frame.text} opacity="0.75"','fontStyle="italic" fill={frame.text} opacity="1"');
  source = source.replace('      <defs>',"      <defs>\n        <filter id={`badge-tint-${uid}`} colorInterpolationFilters=\"sRGB\" x=\"0\" y=\"0\" width=\"100%\" height=\"100%\">\n          <feColorMatrix type=\"matrix\" values={fossilFrameMatrix(frameColor)} />\n        </filter>\n        <pattern id={`badge-bone-${uid}`} width={W} height={H} patternUnits=\"userSpaceOnUse\">\n          <rect width={W} height={H} fill=\"#c1ab86\" />\n          <image href={withBasePath(\"/card-frames/fossil-bone.webp\")} width={W} height={H} preserveAspectRatio=\"xMidYMid slice\" />\n        </pattern>");
  const overlayStart = source.indexOf('          {holoSheen && (\n            <g mask');
  const overlayEnd = source.indexOf('\n    </svg>',overlayStart);
  if(overlayStart<0||overlayEnd<0)throw Error('Finish layout changed.');
  const overlay = source.slice(overlayStart,overlayEnd);
  source = source.slice(0,overlayStart)+source.slice(overlayEnd);
  source = source.replace('          {mid}\n',overlay+'\n          {mid}\n');
  }
  writeFileSync(`${work}/card-face.tsx`,source.replace('"@/lib/card-text-layout"','"./card-text-layout"'));
  const layout = readFileSync('src/lib/card-text-layout.ts','utf8').replace('const flavorSize = size * 22 / 26;','const flavorSize = size;').replace('const flavorStep = size * 30 / 26;','const flavorStep = perLine;');
  writeFileSync(`${work}/card-text-layout.ts`,layout);
  writeFileSync(`${work}/card-font-metrics.json`,readFileSync('src/lib/card-font-metrics.json'));
  const preview: typeof import('../src/components/cards/card-face') = await import(`${work}/card-face.tsx`);
  const fitted: typeof import('../src/lib/card-text-layout') = await import(`${work}/card-text-layout.ts`);
  try {
    const options=await getEditOptions();const catalog: CardFace[]=[];
    for(const {slug} of await db.select({slug:cards.slug}).from(cards)){
      const dto=await getCardForEdit(slug);if(!dto)throw Error('Card disappeared during read-only audit.');
      catalog.push(draftFace(initialEditorDraft(dto,dto.card.cardType,''),options.families));
    }
    const base=catalog.find(card=>card.name.toLowerCase()==='gallimimus'&&card.artUrl)??catalog.find(card=>card.dinosaur&&card.artUrl);
    if(!base)throw Error('A local dinosaur card with artwork is required.');
    const sample={...base,flavorText:'The herd moves before the storm arrives.'};
    type Fixture={label:string;card:CardFace;variant?:FaceVariant;holo?:HoloKind;width?:number};
    const fixtures: Fixture[]=[
      {label:'Magenta · cost 3',card:{...sample,color:'#ff00df',biomassCost:3}},
      {label:'Cyan · cost 7',card:{...sample,color:'#12d0df',biomassCost:7}},
      {label:'Yellow · cost 12',card:{...sample,color:'#e4af19',biomassCost:12}},
      {label:'Neutral · cost 99',card:{...sample,color:'#ffffff',biomassCost:99}},
      {label:'Dark · cost 1',card:{...sample,color:'#000000',biomassCost:1}},
      {label:'Long flavor · cyan',card:{...sample,color:'#12d0df',flavorText:'The herd moves before the storm arrives. Behind them, the flooded plain disappears beneath the rising water.'}},
      {label:'Flavor without rules · yellow',card:{...sample,color:'#e4af19',rulesText:null,flavorText:'All aboard! Time tunnel approaching!'}},
      {label:'Small builder cards · cyan',width:220,card:{...sample,color:'#12d0df',biomassCost:7}},
      {label:'Full art · yellow',variant:'full',card:{...sample,color:'#e4af19',biomassCost:12}},
      ...(['foil','gold','reverse'] satisfies HoloKind[]).map(holo=>({label:`${holo} · cyan, strong sheen`,holo,card:{...sample,color:'#12d0df'}})),
    ];
    const render=(fixture:Fixture,index:number)=>{
      const {card,variant,holo}=fixture;
      const props={card,variant,holo,holoSheen:holo?{tone:holo==='gold'?'gold':'foil',band:{x:-160,y:0},alpha:.8}:null} satisfies Parameters<typeof FaceLayer>[0];
      return `<section><h2>${fixture.label}</h2><div class="pair"${fixture.width?' style="--card-width:'+fixture.width+'px"':''}>${implemented?'':`<figure data-treatment="current"><figcaption>Current</figcaption>${renderToStaticMarkup(<FaceLayer {...props} uid={`readability-old-${index}`} />)}</figure>`}<figure data-treatment="proposed" data-overflow="${fitted.cardTextLayout(card).overflow.join('; ')}"><figcaption>${implemented?'Implemented':'Proposed'}</figcaption>${renderToStaticMarkup(<preview.FaceLayer {...props} uid={`readability-new-${index}`} />)}</figure></div></section>`;
    };
    const fonts=[['Regular',400,'normal'],['Bold',700,'normal'],['Italic',400,'italic'],['BoldItalic',700,'italic']].map(([file,weight,style])=>`@font-face{font-family:'Dino Tinos';src:url('../../public/fonts/tinos/Tinos-${file}.woff2');font-weight:${weight};font-style:${style}}`).join('');
    const content=fixtures.map(render).join('').replaceAll('href="/art/','href="../../.data/art/').replaceAll('href="/','href="../../public/');
    writeFileSync(implemented?`${work}/implemented.html`:'docs/art/card-readability-preview.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Card readability comparison</title><style>${fonts}body{background:#292e34;color:#eee;font:14px/1.5 Arial;margin:0;padding:24px}h1{font-size:24px}h2{font-size:16px;margin:28px 0 8px}.pair{display:flex;gap:24px;flex-wrap:wrap}figure{width:var(--card-width,360px);max-width:100%;margin:0}figcaption{margin-bottom:8px}p{max-width:800px}body.tinos svg{font-family:'Dino Tinos',serif}</style></head><body><h1>Card readability comparison</h1><p>${implemented?'Implemented shared card renderer.':'Current on the left, proposed on the right. Proposed:'} A thin color-tinted bone rim around the darker flat biomass circle, larger plain white numeral, full-opacity flavor at rules-text size, and sheen below lettering and its backing. Card geometry and typeface are unchanged. Reference artwork is reused across sample colors; flavor passages are synthetic preview text.</p><p id="status">Loading fonts...</p><button id="fonts" type="button">Show Tinos fallback</button>${content}<script>document.getElementById('fonts').onclick=()=>{document.body.classList.toggle('tinos');document.getElementById('fonts').textContent=document.body.classList.contains('tinos')?'Show preferred Times New Roman':'Show Tinos fallback';};Promise.all(['400','700','italic 400','italic 700'].map(w=>document.fonts.load(w+' 24px "Dino Tinos"'))).then(r=>{if(r.some(x=>!x.length))throw Error();document.getElementById('status').textContent='All four Tinos styles loaded. Times New Roman is preferred when installed; use the button to force Tinos.';}).catch(()=>document.getElementById('status').textContent='FONT LOAD FAILED. Do not judge fallback text.');</script></body></html>`);
    const audit=catalog.map(card=>({name:card.name,before:cardTextLayout(card).overflow,after:fitted.cardTextLayout(card).overflow}));
    const failures=audit.filter(card=>card.after.length);
    writeFileSync(`${work}/audit.json`,JSON.stringify(audit,null,2));
    console.log(`Prepared ${fixtures.length} comparisons. Audited ${audit.length} local cards; ${failures.length} overflow${implemented?'':', '+failures.filter(card=>!card.before.length).length+' newly overflowing'}. ${implemented?'Implemented renderer verified through generated fixtures.':'Application unchanged.'}`);
  } finally {await db.$client.end();}
}
void main().catch(error=>{console.error(error instanceof Error?error.message:'Readability preview failed.');process.exitCode=1;});
