// Render the application with a read-only fixture; never connect to the database.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('tsx/package.json'))('esbuild');
const root = fileURLToPath(new URL('../', import.meta.url));
const fixturePath = process.argv[2];
assert.ok(fixturePath, 'Pass a read-only fixture with locally embedded artwork.');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
const output = process.argv[3] ?? 'docs/art/card-spacing-implemented.html';
const temporary = mkdtempSync(join(tmpdir(), 'dinotcg-spacing-'));
const renderers = [];
try {
  for (const column of [0, 1]) {
    const built = await build({
      absWorkingDir: root, bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
      stdin: { resolveDir: root, loader: 'tsx', contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { FaceLayer } from './src/components/cards/card-face';
        import { cardTextLayout } from './src/lib/card-text-layout';
        export function render(card, uid, variant) { return renderToStaticMarkup(<FaceLayer card={card} uid={uid} variant={variant}/>); }
        export const layout = cardTextLayout;
      ` },
    });
    const modulePath = join(temporary, `column-${column}.cjs`);
    writeFileSync(modulePath, built.outputFiles[0].text);
    renderers.push(require(modulePath));
  }
  const fonts = ['Regular', 'Bold', 'Italic', 'BoldItalic'].map((name, index) => `@font-face{font-family:'Dino Tinos';src:url(data:font/woff2;base64,${readFileSync(join(root, `public/fonts/tinos/Tinos-${name}.woff2`)).toString('base64')});font-weight:${index % 2 ? 700 : 400};font-style:${index > 1 ? 'italic' : 'normal'}}`).join('');
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const metrics = [];
  const embed = svg => svg.replace(/href="([^"]+)"/g, (match, url) => {
    if (url.startsWith('data:')) return match;
    const path = url.replace(/^\/dino-tcg\//, '/').replace(/^\//, '');
    const mime = path.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
    return `href="data:${mime};base64,${readFileSync(join(root, 'public', path)).toString('base64')}"`;
  });
  const rows = ['oviraptor', 'leedsichthys', 'gallimimus'].map((slug, row) => {
    const item = fixture.cards.find(card => card.slug === slug);
    assert.ok(item, `Missing ${slug}`);
    const cells = renderers.map((renderer, column) => {
      const layout = renderer.layout(item.card);
      assert.deepEqual(layout.overflow, [], `${slug} column ${column} must fit`);
      metrics.push({ slug, variant: column ? 'full' : 'standard', size: layout.size, density: layout.density ?? 0, flavorDensity: layout.flavorDensity ?? 0, bottom: layout.bottom, rulesLines: layout.rulesLines.length });
      const svg = embed(renderer.render(item.card, `spacing-${row}-${column}`, column ? 'full' : 'standard'));
      const flavor = layout.flavorLines.join(' ');
      assert.equal(flavor, (item.card.flavorText ?? '').trim());
      const label = column ? 'Implemented · full art' : 'Implemented · standard';
      return `<figure data-slug="${slug}" data-variant="${column ? 'full' : 'standard'}"><figcaption>${label} · body ${layout.size}</figcaption><div class="card-wrap">${svg}</div></figure>`;
    }).join('');
    return `<section><h2>${escape(item.card.name)}</h2><div class="row">${cells}</div></section>`;
  }).join('');
  const short = metrics.filter(item => item.slug === 'gallimimus');
  assert.equal(short[0].size, short[1].size);
  assert.equal(short[0].bottom, short[1].bottom, 'Short cards retain original positions.');
  writeFileSync(output, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Card spacing comparison</title><style>${fonts}
    *{box-sizing:border-box}body{margin:0;padding:28px;background:#292e34;color:#ecebe5;font:15px Arial}h1{font-size:23px;margin:0 0 10px}p{max-width:780px;line-height:1.5;color:#c8cbd0;margin:0 0 26px}h2{font-size:18px;margin:0 0 12px}section{margin-bottom:28px}.row{display:flex;gap:24px}figure{margin:0;width:360px;flex:none}figcaption{margin-bottom:9px;color:#c8cbd0}.card-wrap{width:100%;aspect-ratio:750/1050;position:relative}.card-wrap>svg{display:block;position:absolute;inset:0;width:100%;height:100%}
    </style></head><body><h1>Implemented card spacing</h1><p>Actual application renderer. Standard on the left, full art on the right. No experimental source transformations.</p>${rows}</body></html>`);
  writeFileSync(output.replace(/\.html$/, '.json'), JSON.stringify({ exportedAt: fixture.exportedAt, metrics }, null, 2) + '\n');
  console.log(JSON.stringify(metrics, null, 2));
  console.log(`Wrote ${output}`);
} finally { rmSync(temporary, { recursive: true, force: true }); }
