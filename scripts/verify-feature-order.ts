import 'dotenv/config';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { db } from '../src/db/client';
import { cards, cardFeatures, cardVersions } from '../src/db/schema';
import { getCardForEdit, getCardBySlug, getDeckCatalog, getEditOptions } from '../src/db/queries';
import { draftFace, initialEditorDraft } from '../src/lib/editor-draft';
import { cardTextLayout } from '../src/lib/card-text-layout';
import { canonicalFeatureOrder } from '../src/lib/feature-order';

async function main() {
  if(!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL??'').hostname))throw Error('Only audit the local database.');
  try {
    const beforeCards=await db.select().from(cards);
    const beforeLinks=await db.select().from(cardFeatures);
    const beforeVersions=await db.select().from(cardVersions);
    const options=await getEditOptions();const deck=await getDeckCatalog();
    const overflows: string[]=[];
    for(const row of beforeCards){
      const dto=await getCardForEdit(row.slug);assert.ok(dto);
      const face=draftFace(initialEditorDraft(dto,row.cardType,''),options.families);
      const layout=cardTextLayout(face);
      assert.deepEqual(cardTextLayout({...face,features:[...(face.features??[])].reverse()}),layout);
      const detail=await getCardBySlug(row.slug);
      if(row.status==='draft')assert.equal(detail,null,'Drafts remain hidden from the public detail route');
      else {assert.ok(detail);assert.deepEqual(cardTextLayout({...detail.card,dinosaur:detail.dinosaur,features:detail.features}),layout,'Saved detail and editor preview agree');}
      const builder=deck.find(card=>card.slug===row.slug);
      if(builder)assert.deepEqual(cardTextLayout(builder),layout,'Builder and editor preview agree');
      const assigned=canonicalFeatureOrder(dto.features).map(feature=>[feature.featureId,feature.value]);
      assert.deepEqual(new Set(assigned.map(([id])=>id)),new Set(dto.features.map(feature=>feature.featureId)));
      if(layout.overflow.length)overflows.push(`${row.name}: ${layout.overflow.join('; ')}`);
    }
    assert.deepEqual(await db.select().from(cards),beforeCards);
    assert.deepEqual(await db.select().from(cardFeatures),beforeLinks);
    assert.deepEqual(await db.select().from(cardVersions),beforeVersions);
    mkdirSync('.data/feature-order',{recursive:true});
    writeFileSync('.data/feature-order/audit.json',JSON.stringify({cards:beforeCards.length,overflows},null,2));
    console.log(`PASS: ${beforeCards.length} existing cards agree across editor, saved detail and builder; reverse order produces identical layouts; assignments and historical versions unchanged. Overflow: ${overflows.length}.`);
    if(overflows.length){console.log(overflows.join('\n'));process.exitCode=1;}
  }finally{await db.$client.end();}
}
void main().catch((error:unknown)=>{console.error(error instanceof Error?error.message:'Feature ordering audit failed.');process.exitCode=1;});
