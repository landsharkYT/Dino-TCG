import React from 'react';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaceLayer, type CardFace, type FaceVariant, type HoloKind } from '../src/components/cards/card-face';

const fixture: CardFace = {
  name: 'Corner verification', cardType: 'dinosaur', biomassCost: 3,
  cardPattern: 'herbivore', rulesText: 'Rules panel content.',
  dinosaur: { hp: 4, atk: 1, def: 1, size: 5 },
};
let count = 0;
for (const cardType of ['dinosaur', 'instant', 'adaptation', 'phenomenon']) {
  for (const variant of ['standard', 'full'] satisfies FaceVariant[]) {
    for (const holo of [null, 'foil', 'gold', 'reverse'] satisfies (HoloKind | null)[]) {
      for (const hasArt of [true, false]) {
        const full = variant === 'full' && hasArt;
        const svg = renderToStaticMarkup(<FaceLayer
          card={{ ...fixture, cardType, artUrl: hasArt ? '/corner-verification.png' : null }}
          variant={variant} holo={holo} uid={`corner-check-${count}`}
        />);
        const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map(([tag]) =>
          Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value])));
        const artHeight = cardType === 'dinosaur' ? 380 : 420;
        const clip = svg.match(/<clipPath\b[^>]*><rect\b[^>]*rx="(\d+)"/);
        assert.equal(clip?.[1], full ? '28' : '0', 'Artwork clipping must follow its surface.');
        for (const rect of rects) {
          if (rect.x === '6' && rect.y === '6' && rect.rx !== undefined)
            assert.equal(rect.rx, '28', 'Exterior contour must retain its radius.');
          if (rect.x === '16' && rect.y === '16')
            assert.equal(rect.rx, '18', 'Inner exterior edge must retain its radius.');
          if (rect.x === '24' && rect.y === '168') {
            assert.equal(rect.rx, '0', 'Every material/foil mask must square the artwork mount.');
            assert.equal(rect.height, String(artHeight + 8));
          }
          if (rect.x === '28' && rect.y === '172') {
            assert.equal(rect.rx, '0', 'Artwork opening and backdrop must match the masks.');
            assert.equal(rect.height, String(artHeight));
          }
          if (rect.x === '32' || (rect.x === '20' && rect.y === '934') ||
              (full && rect.x === '14' && rect.width === '722'))
            assert.equal(rect.rx, '6', 'Text and stat backings must share the sharper radius.');
        }
        if (!full) {
          assert.equal(rects.filter(rect => rect.x === '24' && rect.y === '168').length, 3,
            'Bone, reverse-foil and finish masks must all contain the artwork mount.');
          assert.ok(rects.some(rect => rect.x === '32'), 'Rules panel must be exercised.');
        }
        count++;
      }
    }
  }
}
console.log(`PASS: ${count} rendered combinations of card type, finish, layout, and artwork presence.`);
