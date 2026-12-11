import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentValue, recordEdit, startHistory, travelHistory } from './editor-history';
import { FRAME_PRESETS, hexToRgb, rgbToHex, rgbToHsv, hsvToRgb, recentColorsAfterUse } from './card-colors';
import { cardTextLayout, wrapCardText, textWidth } from './card-text-layout';

test('typing groups, navigation, branching and capacity retain complete snapshots', () => {
  let history = startHistory({ name: '', art: 'old.png' });
  history = recordEdit(history, { name: 'a', art: 'old.png' }, 'Name', 'name', 1000);
  history = recordEdit(history, { name: 'abc', art: 'old.png' }, 'Name', 'name', 1200);
  assert.equal(history.entries.length, 2);
  history = recordEdit(history, { name: 'abcd', art: 'old.png' }, 'Name', 'name', 2000);
  history = recordEdit(history, { name: 'abcd', art: 'new.png' }, 'Artwork');
  history = travelHistory(history, 1);
  assert.deepEqual(currentValue(history), { name: 'abc', art: 'old.png' });
  assert.equal(currentValue(travelHistory(history, 3)).art, 'new.png');
  history = recordEdit(history, { name: 'branch', art: 'old.png' }, 'Name');
  assert.equal(history.entries.length, 3);
  for(let i=0;i<120;i++) history=recordEdit(history,{name:String(i),art:'old.png'},'Name');
  assert.equal(history.entries.length,101);
  assert.equal(history.cursor,100);
  assert.equal(currentValue(travelHistory(history,999)).name,'119');
});
test('custom RGB recents are normalized, distinct, ordered and capped', () => {
  let colors: string[] = [];
  for (let i=1;i<=7;i++) colors=recentColorsAfterUse(colors,`#00000${i}`);
  assert.deepEqual(colors,['#000007','#000006','#000005','#000004','#000003','#000002']);
  assert.deepEqual(recentColorsAfterUse(colors,'#000003'),['#000003','#000007','#000006','#000005','#000004','#000002']);
  for(const preset of FRAME_PRESETS) assert.deepEqual(recentColorsAfterUse(colors,preset.toUpperCase()),colors);
  assert.deepEqual(recentColorsAfterUse(['#ABCDEF','#abcdef'],'#abcdef'),['#abcdef']);
  for (const color of ['#000000','#ffffff','#fa5381','#0050ff','#9f8d70']) assert.equal(rgbToHex(hsvToRgb(rgbToHsv(hexToRgb(color)))),color);
});
test('text fitting preserves complete content, wraps wide words, and reports impossible fits', () => {
  const card = { name:'Gallimimus', cardType:'dinosaur', dinosaur:{hp:4,atk:1,def:1,size:5,speciesName:'Gallimimus bullatus',familyName:'Ornithomimid'},biomassCost:3,rulesText:'This dinosaur can migrate for free once per turn.' };
  assert.equal(cardTextLayout(card).size,26);
  assert.deepEqual(cardTextLayout(card).overflow,[]);
  const title = 'Carcharodontosaurus maximus magnus';
  const layout=cardTextLayout({...card,name:title});
  assert.ok(layout.title.size<40);
  assert.ok(textWidth(title,layout.title.size,'bold')<=582);
  assert.deepEqual(layout.overflow,[]);
  const wide='W'.repeat(130);
  const lines=wrapCardText(wide,22);
  assert.equal(lines.join(''),wide);
  assert.ok(lines.every(line=>textWidth(line,22)<=646));
  const impossible=cardTextLayout({...card,rulesText:'These rules cannot disappear. '.repeat(200)});
  assert.equal(impossible.size,22);
  assert.ok(impossible.overflow.length);
  assert.equal(impossible.rulesLines.join(' ').replace(/\s/g,''),'These rules cannot disappear. '.repeat(200).replace(/\s/g,''));
});

test('separate species and family labels share a readable size and reserve a gap', () => {
  const dinosaur = { hp:1, atk:1, def:1, size:1, speciesName:'Carcharodontosaurus saharicus', familyName:'Carcharodontosaurid' };
  const card = {name:'Carcharodontosaurus',cardType:'dinosaur',biomassCost:12,dinosaur};
  const layout = cardTextLayout(card);
  assert.equal(layout.species,dinosaur.speciesName);
  assert.equal(layout.family,dinosaur.familyName);
  assert.ok(textWidth(layout.species,layout.subtitle.size,'italic') + textWidth(layout.family,layout.subtitle.size) + 24 <= 666);
  assert.deepEqual(layout.overflow,[]);
  const impossible=cardTextLayout({...card,dinosaur:{...dinosaur,speciesName:'W'.repeat(80),familyName:'M'.repeat(60)}});
  assert.equal(impossible.subtitle.size,18);
  assert.ok(impossible.overflow.includes('Species and tribe'));
  assert.equal(impossible.species,'W'.repeat(80));
  assert.equal(impossible.family,'M'.repeat(60));
});
