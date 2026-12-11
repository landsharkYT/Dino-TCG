import assert from 'node:assert/strict';
import test from 'node:test';
import type { CardFace } from '@/components/cards/card-face';
import { cardTextLayout, textOverflowMessage } from './card-text-layout';

const base: CardFace = {
  name: 'Oviraptor', cardType: 'dinosaur', biomassCost: 4,
  dinosaur: { hp: 3, atk: 2, def: 1, size: 3 },
  features: [{ name: 'Omnivore', kind: 'trait' }, { name: 'Bone Collector', kind: 'keyword' }, { name: 'Scavenge', kind: 'keyword' }],
};

test('short cards retain their normal text size, section spacing, and divider position', () => {
  const layout = cardTextLayout({ ...base, rulesText: 'A short rule.', flavorText: 'A short flavor sentence.' });
  assert.equal(layout.size, 26);
  assert.equal(layout.density, 0);
  assert.equal(layout.flavorDensity, 0);
  assert.equal(layout.rulesY, 770);
  assert.equal(layout.dividerY, 736);
  assert.equal(layout.flavorY, 830);
  assert.deepEqual(layout.overflow, []);
});

test('divider padding is used before font shrinkage or flavor compression', () => {
  const layout = cardTextLayout({ ...base, rulesText: 'Choose another dinosaur in this biome. '.repeat(5), flavorText: 'A short flavor sentence.' });
  assert.equal(layout.size, 26);
  assert.ok(layout.density > 0);
  assert.equal(layout.flavorDensity, 0);
  assert.equal(layout.perLine, 34);
  assert.deepEqual(layout.overflow, []);
});

test('approved long cards fit at 24 with their complete rules and flavor', () => {
  const cards: CardFace[] = [
    {
      ...base,
      rulesText: 'Once per turn during your Main Phase, another dinosaur you control in this biome gains DEF equal to Oviraptor’s current Bone Collector bonus until the start of your next turn or Oviraptor leaves play. Oviraptor loses its Bone Collector bonus for that duration.',
      flavorText: 'Thought to be a thief when it was protecting its own eggs smh',
    },
    {
      ...base, name: 'Leedsichthys',
      features: [{ name: 'Herbivore', kind: 'trait' }, { name: 'Aquatic', kind: 'trait' }, { name: 'Double Biomass', kind: 'keyword' }, { name: 'Feeder', kind: 'keyword' }, { name: 'Thick Hide', kind: 'keyword' }],
      rulesText: 'This dinosaur may block a Fearsome attacker alone and is not affected by Intimidate. If an opponent uses Hunter and this dinosaur is an eligible blocker, they must choose it. If several dinosaurs impose this requirement, that opponent chooses among them.',
      flavorText: 'Stupid Fish, Why would you buy this',
    },
  ];
  for (const card of cards) {
    const layout = cardTextLayout(card);
    assert.equal(layout.size, 24, card.name);
    assert.deepEqual(layout.overflow, [], card.name);
    assert.equal(layout.rulesLines.join(' '), card.rulesText);
    assert.equal(layout.flavorLines.join(' '), card.flavorText);
    const lastFeatureBaseline = layout.typeY + layout.featureCount * layout.perLine;
    assert.ok(layout.dividerY - lastFeatureBaseline < layout.rulesY - layout.dividerY, 'Divider is closer to features than rules.');
    assert.ok(layout.bottom <= 908);
  }
});

test('bounded compaction still rejects overflow without removing rules or flavor', () => {
  const rulesText = 'These rules cannot disappear. '.repeat(200).trim();
  const flavorText = 'Keep the author’s flavor text.';
  const card = { ...base, rulesText, flavorText };
  const layout = cardTextLayout(card);
  assert.equal(layout.size, 22);
  assert.equal(layout.density, 1);
  assert.equal(layout.flavorDensity, 1);
  assert.ok(layout.overflow.length > 0);
  assert.ok(textOverflowMessage(card));
  assert.equal(layout.rulesLines.join(' '), rulesText);
  assert.equal(layout.flavorLines.join(' '), flavorText);
});
