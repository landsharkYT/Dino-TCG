import assert from 'node:assert/strict';
import test from 'node:test';
import { extractFeatures } from './generate-official-features.mjs';

const handbook = `### 10.1 General rules
| Trait or keyword | Rule |
| --- | --- |
| Reach / Anti-Air | Block Flying dinosaurs. |
| Crush X | Deal X armor damage. |
| Double Strike | Use section 8.4. |
### 8.4 Double Strike
First hit.

Second hit.
### 8.5 Double Strike with Stampede
Reassign the second hit.
## 11. Tribes
Do not include this section.
`;

test('handbook extraction retains aliases, numeric values and complete referenced rules', () => {
  const features = extractFeatures(handbook);
  assert.equal(features[0].slug, 'reach');
  assert.equal(features[0].label, 'Reach / Anti-Air');
  assert.equal(features[1].valueSupported, true);
  assert.match(features[2].behaviorText, /First hit\.\n\nSecond hit\./);
  assert.match(features[2].behaviorText, /Reassign the second hit\./);
  assert.doesNotMatch(features[2].behaviorText, /Do not include/);
});

test('invalid handbook tables fail instead of silently losing rules', () => {
  for (const source of [
    '', handbook.replace('| Crush X | Deal X armor damage. |', '| Crush X | |'),
    handbook.replace('| Crush X |', '| Reach / Anti-Air |'),
    handbook.replace('### 8.5', '### 8.6'),
  ]) assert.throws(() => extractFeatures(source));
});
