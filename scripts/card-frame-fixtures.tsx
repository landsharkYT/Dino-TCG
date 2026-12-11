import { cardFontFixtureCss } from "./card-font-fixture-css";
import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '../src/db/client';
import { cards } from '../src/db/schema';
import { getCardForEdit, getEditOptions } from '../src/db/queries';
import { initialEditorDraft, draftFace } from '../src/lib/editor-draft';
import { cardTextLayout } from '../src/lib/card-text-layout';
import { FaceLayer, type CardFace, type FaceVariant, type HoloKind } from '../src/components/cards/card-face';
import { FRAME_PRESETS } from '../src/lib/card-colors';

type Fixture = { label: string; card: CardFace; variant?: FaceVariant; holo?: HoloKind };
async function main() {
  if (!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL ?? '').hostname)) throw new Error('Use a local database.');
  try {
    const [source] = await db.select({slug:cards.slug}).from(cards).where(and(eq(cards.cardType,'dinosaur'),isNotNull(cards.artUrl))).limit(1);
    if (!source) throw new Error('A local dinosaur card with artwork is required.');
    const gallimimus = await getCardForEdit("gallimimus");
    const initial = gallimimus?.card.artUrl ? gallimimus : await getCardForEdit(source.slug);
    const options = await getEditOptions();
    const face = draftFace(initialEditorDraft(initial,'dinosaur',''),options.families);
    const fixtures: Fixture[] = FRAME_PRESETS.map(color=>({label:`Standard ${color}`,card:{...face,color}}));
    for(const cost of [1,12,99]) fixtures.push({label:`Cost ${cost}`,card:{...face,biomassCost:cost}});
    fixtures.push({label:'Long metadata',card:{...face,name:'Carcharodontosaurus',dinosaur:{hp:12,atk:6,def:3,size:8,speciesName:'Carcharodontosaurus saharicus',familyName:'Carcharodontosaurid'}}});
    for(const cardType of ['instant','adaptation','phenomenon']) fixtures.push({label:cardType,card:{...face,name:cardType[0].toUpperCase()+cardType.slice(1),cardType,dinosaur:null,cardPattern:'none',color:null,features:[]}});
    fixtures.push({label:'Full art',card:face,variant:'full'});
    for(const holo of ['foil','gold','reverse'] satisfies HoloKind[]) fixtures.push({label:`Finish ${holo}`,card:face,holo});
    const base = process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3109';
    const output = process.argv[2] ?? '/tmp/dino-card-frames.html';
    const render = (fixture: Fixture,index: number) => {
      const {card,holo,variant}=fixture;
      const layout=cardTextLayout(card);
      return `<figure data-fixture="${index}" data-overflow="${layout.overflow.join('; ')}"><figcaption>${fixture.label}</figcaption>${renderToStaticMarkup(<FaceLayer card={card} uid={`frame-fixture-${index}`} variant={variant} holo={holo} holoSheen={holo?{tone:holo==='gold'?'gold':'foil',band:{x:0,y:0},alpha:.6}:null} />)}</figure>`;
    };
    writeFileSync(output,`<!doctype html><html><head><meta charset="utf-8"><base href="${base}/"><style>${cardFontFixtureCss(base)}body{background:#292e34;color:#ddd;font:14px Arial;padding:24px;margin:0}.grid{display:flex;gap:24px;flex-wrap:wrap}figure{margin:0;width:360px}figcaption{padding:12px 0}</style></head><body><div class="grid" id="comparison">${fixtures.slice(0,2).map(render).join('')}</div><div class="grid">${fixtures.slice(2).map((fixture,index)=>render(fixture,index+2)).join('')}</div></body></html>`);
    console.log(`Wrote ${fixtures.length} real-renderer fixtures to ${output}.`);
  } finally {await db.$client.end();}
}
void main().catch(error=>{console.error(error instanceof Error?error.message:'Fixture rendering failed');process.exitCode=1;});
