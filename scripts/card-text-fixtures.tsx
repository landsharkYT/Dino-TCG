import { cardFontFixtureCss } from "./card-font-fixture-css";
import { writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaceLayer, type CardFace } from '../src/components/cards/card-face';
import { cardTextLayout } from '../src/lib/card-text-layout';

const dinosaur: CardFace = {
  name: 'Carcharodontosaurus maximus', biomassCost: 12, cardType: 'dinosaur',
  dinosaur: { hp: 12, atk: 6, def: 3, size: 8, speciesName: 'Carcharodontosaurus saharicus', familyName: 'Carcharodontosaurid' },
  features: [{ name:'Carnivore',kind:'trait' },{ name:'Keen Eyes',kind:'keyword' }],
  rulesText: 'This dinosaur inflicts bleed on attack.', flavorText:'A patient hunter watches the herd.',
};
const fixtures: CardFace[] = [dinosaur];
for (let length=1;length<=16;length++) {
  const card={...dinosaur,name:'Velociraptor',dinosaur:{hp:12,atk:6,def:3,size:8,speciesName:'Velociraptor mongoliensis',familyName:'Dromaeosaurid'}, rulesText:'When this dinosaur attacks, draw a card. '.repeat(length).trim()};
  const layout=cardTextLayout(card);
  if(layout.size<26&&!layout.overflow.length){fixtures.push(card);break;}
}
fixtures.push({...dinosaur,cardType:'instant',dinosaur:null,name:'Flash Flood',rulesText:'Move each dinosaur to the adjacent habitat. '.repeat(8),flavorText:'The river returns to its ancient course.'});
const output=process.argv[2]??'/tmp/dino-card-text-fixtures.html';
writeFileSync(output,'<!doctype html><html><meta charset="utf-8"><style>'+cardFontFixtureCss(process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3109')+'body{background:#292e34;color:#ddd;font:14px Arial;display:flex;flex-wrap:wrap;gap:24px;padding:24px}figure{margin:0;width:360px}figcaption{padding:12px 0}</style>'+fixtures.map((card,index)=>`<figure>${renderToStaticMarkup(<FaceLayer card={card} uid={`fixture-${index}`} />)}<figcaption>Body ${cardTextLayout(card).size}, title ${cardTextLayout(card).title.size}, subtitle ${cardTextLayout(card).subtitle.size}. ${cardTextLayout(card).overflow.join(', ')}</figcaption></figure>`).join('')+'</html>');
console.log(`Wrote ${fixtures.length} card-size fixtures to ${output}`);
