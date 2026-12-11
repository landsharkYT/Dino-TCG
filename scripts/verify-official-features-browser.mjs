// Exercises the real editor and reference UI with an isolated transport; no database is connected.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('tsx/package.json'))('esbuild');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  absWorkingDir: root, bundle: true, write: false, platform: 'browser', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'process.env.NEXT_PUBLIC_BASE_PATH': '""' },
  stdin: { resolveDir: root, loader: 'tsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { CardForm } from './src/components/editor/card-form';
    import { EditorNavigationProvider } from './src/components/editor/editor-navigation-guard';
    import { FeatureReference } from './src/components/cards/feature-reference';
    import { applyOfficialFeature } from './src/lib/official-features';
    const id = '123e4567-e89b-42d3-a456-426614174001';
    const crush = applyOfficialFeature({ id, slug: 'crush', name: 'Crush', kind: 'keyword', group: null, behaviorText: 'Old text', valueSupported: false });
    const handbookReferences = ['double-strike', 'aquatic', 'flying', 'unearthed', 'nesting'].map(slug => applyOfficialFeature({ slug, name: slug, value: null }));
    const custom = { id: '123e4567-e89b-42d3-a456-426614174002', slug: 'custom', name: 'Custom', kind: 'keyword', group: null, behaviorText: 'My custom wording.', valueSupported: false };
    const initial = {
      card: { id: '123e4567-e89b-42d3-a456-426614174003', slug: 'fixture', name: 'Verification card', biomassCost: 3, cardType: 'instant', status: 'draft', rulesText: null, flavorText: null, artUrl: null, artist: null, artCrop: null, artSize: null, color: null, cardPattern: 'none' },
      dinosaur: null, features: [{ ...crush, featureId: id, value: null }]
    };
    window.__payloads = [];
    window.__officialCrush = crush.behaviorText;
    window.__handbookReferences = handbookReferences;
    createRoot(document.getElementById('root')).render(<EditorNavigationProvider>
      <CardForm initial={initial} features={[crush, custom]} families={[]} slug="fixture" status="draft" />
      <FeatureReference features={[{ ...crush, value: null }, { ...custom, value: 7 }, ...handbookReferences]} />
    </EditorNavigationProvider>);
  ` },
  plugins: [{
    name: 'isolated-transport',
    setup(build) {
      build.onResolve({ filter: /^@\/db\// }, args => ({ path: args.path, namespace: 'transport' }));
      build.onLoad({ filter: /.*/, namespace: 'transport' }, () => ({ contents: `
        export async function createCard(input) { window.__payloads.push(input); return { ok: true, slug: 'fixture' }; }
        export const updateCard = (_slug, input) => createCard(input);
        export const changeCardStatus = async () => ({ ok: true });
        export const saveCardVersion = async () => ({ ok: true });
        export const getRecentCardColors = async () => [];
        export const rememberCardColor = async () => {};
        export const setArtUrl = async () => ({ ok: false });
        export const uploadArt = async () => ({ ok: false });
      ` }));
      build.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'navigation', namespace: 'transport-router' }));
      build.onLoad({ filter: /.*/, namespace: 'transport-router' }, () => ({ contents: 'const router = { push() {}, refresh() {} }; export const useRouter = () => router;' }));
    },
  }],
});
const server = createServer((req, res) => {
  if (req.url === '/bundle.js') {
    res.setHeader('Content-Type', 'text/javascript'); res.end(result.outputFiles[0].text);
  } else if (req.url?.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ expiresAt: Date.now() + 3600000 }));
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><html><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
assert.ok(address && typeof address !== 'string');
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${address.port}`);
  const value = page.getByRole('spinbutton', { name: 'Crush value' });
  await value.waitFor();
  assert.equal(await value.inputValue(), '');
  assert.equal(await value.getAttribute('min'), '1');
  assert.equal(await value.getAttribute('max'), null);
  assert.equal(await page.locator('[data-card-text="keywords"]').textContent(), 'Crush');
  await page.getByRole('searchbox', { name: 'Search keywords' }).fill('Custom');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Crush value"]')?.getAttribute('aria-invalid') === 'true');
  assert.equal(await value.evaluate(input => document.activeElement === input), true);
  assert.equal(await page.evaluate(() => window.__payloads.length), 0);
  await value.fill('2');
  await page.waitForFunction(() => document.querySelector('[data-card-text="keywords"]')?.textContent === 'Crush 2');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await page.waitForFunction(() => window.__payloads.length === 1);
  assert.equal(await page.evaluate(() => window.__payloads[0].features[0].value), 2);
  await value.fill('11');
  await page.waitForFunction(() => document.querySelector('[data-card-text="keywords"]')?.textContent === 'Crush 11');
  const description = page.getByRole('region', { name: 'Keyword reference' }).locator('dl > div').filter({ has: page.getByText('Crush', { exact: true }) }).locator('dd');
  assert.equal(await description.textContent(), await page.evaluate(() => window.__officialCrush));
  assert.equal(await page.getByText('My custom wording.', { exact: true }).count(), 1);
  for (const feature of await page.evaluate(() => window.__handbookReferences)) {
    const row = page.getByRole('region', { name: 'Keyword reference' }).locator('dl > div').filter({ has: page.getByText(feature.name, { exact: true }) });
    assert.equal(await row.locator('dd').textContent(), feature.behaviorText);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: legacy empty Crush, numeric input despite stale metadata, missing-value save blocked and focused, numeric preview and payload, uncapped value, exact reference wording and custom fallback. Transport simulated; no database writes.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
