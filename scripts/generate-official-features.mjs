import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export function extractFeatures(markdown) {
  const sections = new Map();
  const headings = [...markdown.matchAll(/^### (\d+\.\d+) (.+)$/gm)];
  for (const [index, heading] of headings.entries()) {
    const rest = markdown.slice(heading.index + heading[0].length, headings[index + 1]?.index);
    sections.set(heading[1], { title: heading[0].slice(4), text: rest.split(/^## /m)[0].trim() });
  }
  const table = sections.get('10.1');
  assert.ok(table, 'Missing handbook traits and keywords section 10.1.');
  const supplements = {
    'double-strike': ['8.4', '8.5'], stampede: ['8.3', '8.4', '8.5'],
    aquatic: ['8.2'], fearsome: ['8.3'], bleed: ['9.3'], nesting: ['10.2'],
  };
  const features = [];
  for (const line of table.text.split('\n')) {
    if (!line.startsWith('| ')) continue;
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    assert.equal(cells.length, 2, 'Keyword table rows must contain a label and rule.');
    const [label, rule] = cells;
    if (label === 'Trait or keyword' || label === '---') continue;
    const slug = label.split(' / ')[0].replace(/ X$/, '').toLowerCase().replaceAll(' ', '-');
    assert.ok(rule, `Empty handbook definition: ${label}`);
    assert.ok(!features.some(feature => feature.slug === slug), `Duplicate handbook keyword: ${slug}`);
    const extra = (supplements[slug] ?? []).map(number => {
      const section = sections.get(number);
      assert.ok(section, `Missing referenced handbook section ${number}.`);
      return `${section.title}\n${section.text}`;
    });
    features.push({ slug, label, behaviorText: [rule, ...extra].join('\n\n'), valueSupported: label.endsWith(' X') });
  }
  assert.ok(features.length, 'Handbook keyword table is empty.');
  return features;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('../', import.meta.url);
  const features = extractFeatures(await readFile(new URL('TCGRules.md', root), 'utf8'));
  await writeFile(new URL('src/lib/official-feature-data.json', root), JSON.stringify({ source: 'TCGRules.md', features }, null, 2) + '\n');
  console.log(`Generated ${features.length} handbook definitions. No database accessed.`);
}
