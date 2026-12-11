import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalFeatureOrder } from './feature-order';
import { cardTextLayout } from './card-text-layout';
import { draftFace, initialEditorDraft } from './editor-draft';

const features = [
  { name: 'Venomous', slug: 'venomous', kind: 'keyword', value: 2 },
  { name: 'Flying', slug: 'flying', kind: 'trait', group: null },
  { name: 'Haste', slug: 'haste', kind: 'keyword' },
  { name: 'Endotherm', slug: 'endotherm', kind: 'both', group: 'thermoregulation' },
  { name: 'Herbivore', slug: 'herbivore', kind: 'trait', group: 'diet' },
  { name: 'Bone Collector', slug: 'bone-collector', kind: 'keyword' },
];
function permutations<T>(items: T[]): T[][] {
  if (!items.length) return [[]];
  return items.flatMap((item, index) => permutations(items.filter((_, other) => other !== index)).map(rest => [item, ...rest]));
}

test('every selection order gives identical feature lines and fitting without mutating assignments', () => {
  const card = { name: 'Gallimimus', cardType: 'dinosaur', biomassCost: 3, dinosaur: {hp:4,atk:1,def:1,size:5}, features, rulesText: 'This dinosaur can migrate for free once per turn.' };
  const expected = cardTextLayout(card);
  assert.equal(expected.traitLines.join(' '), 'Herbivore, Endotherm, Flying');
  assert.equal(expected.keywordLines.join(' '), 'Bone Collector, Haste, Venomous 2');
  for (const selected of permutations(features)) {
    const before = [...selected];
    assert.deepEqual(cardTextLayout({...card, features: selected}), expected);
    const sorted = canonicalFeatureOrder(Object.freeze(selected));
    assert.deepEqual(selected, before);
    assert.deepEqual(new Set(sorted), new Set(features));
  }
});

test('category metadata controls trait priority even after renaming, with custom traits and keywords alphabetical', () => {
  const result = canonicalFeatureOrder([
    {name:'Aquatic',kind:'trait'}, {name:'Zebra Grazer',kind:'trait',group:'diet'},
    {name:'Warm Body',kind:'both',group:'thermoregulation'}, {name:'Alpha Skill',kind:'keyword'},
    {name:'Airborne',kind:'trait'}, {name:'Zeta Skill',kind:'keyword',value:12},
  ]);
  assert.deepEqual(result.map(row=>row.name),['Zebra Grazer','Warm Body','Airborne','Aquatic','Alpha Skill','Zeta Skill']);
});

test('editor preview retains the metadata and numeric values needed by the shared ordering policy', () => {
  const draft = initialEditorDraft(null,'dinosaur','');
  const selected = features.map((feature,index)=>({featureId:String(index),...feature,valueSupported:feature.value!=null,value:feature.value!=null?String(feature.value):''}));
  const face = draftFace({...draft,features:selected},[]);
  const layout = cardTextLayout(face);
  assert.equal(layout.traitLines.join(' '),'Herbivore, Endotherm, Flying');
  assert.equal(layout.keywordLines.join(' '),'Bone Collector, Haste, Venomous 2');
  assert.equal(face.features?.find(feature=>feature.slug==='venomous')?.value,2);
});
