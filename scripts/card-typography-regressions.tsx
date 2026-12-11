import { mkdirSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaceLayer, type CardFace } from '../src/components/cards/card-face';
import { cardTextLayout } from '../src/lib/card-text-layout';

const oviraptor: CardFace = {
  name: 'Oviraptor', biomassCost: 3, cardType: 'dinosaur',
  dinosaur: { hp: 4, atk: 1, def: 1, size: 5, speciesName: 'Oviraptor philoceratops', familyName: 'Oviraptorid' },
  features: [{ name: 'Carnivore', kind: 'trait' }, { name: 'Bone Collector', kind: 'keyword' }],
  rulesText: "Once per turn during your Main Phase, you may transfer this dinosaur's Bone Collector bonus to another target dinosaur you control until your next turn (or until Oviraptor leaves the board)",
  flavorText: 'A clever hunter guards its nest.',
};
mkdirSync('.data/card-typography', { recursive: true });
writeFileSync('.data/card-typography/oviraptor.svg', renderToStaticMarkup(<FaceLayer card={oviraptor} uid="oviraptor-regression" />));
writeFileSync('.data/card-typography/oviraptor-layout.json', JSON.stringify(cardTextLayout(oviraptor)));
console.log('Rendered Oviraptor regression using reported rules and synthetic metadata, stats, traits and flavor text.');
