import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const origin = process.env.DINO_TEST_ORIGIN ?? 'http://127.0.0.1:3109/dino-tcg';
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw Error('Only test the local application.');
const svg = await readFile('.data/card-typography/oviraptor.svg', 'utf8');
const layout = JSON.parse(await readFile('.data/card-typography/oviraptor-layout.json', 'utf8'));
assert.equal(layout.size, 24, 'Fixture exercises the reported three-line fitted rules');
assert.equal(layout.rulesLines.length, 3);
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  await page.goto(origin + '/builder', { waitUntil: 'networkidle' });
  const button = page.locator('button[aria-label^="Add "]').first();
  await button.evaluate((button, svg) => { button.innerHTML = svg; }, svg);
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');await session.send('CSS.enable');
  for (const fallback of [false, true]) {
    await page.addStyleTag({ content: `svg[font-family]{font-family:${fallback ? 'var(--font-card-fallback),serif' : '"Times New Roman",var(--font-card-fallback),serif'} !important}` });
    await button.evaluate(async button => {
      const family = getComputedStyle(button.querySelector('[data-card-text="rules"]')).fontFamily;
      await document.fonts.load('400 24px ' + family);await document.fonts.ready;
    });
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-card-text="rules"]' });
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
    assert.ok(fonts.length);
    if (fallback) assert.ok(fonts.every(font => font.isCustomFont && font.familyName === 'Tinos'), JSON.stringify(fonts));
    for (const width of [331.328125, 150, 180, 240, 360, 480, 750]) {
      const rendered = await button.evaluate((button, width) => {
        const svg = button.querySelector('svg');svg.style.width = width + 'px';
        const rules = svg.querySelector('[data-card-text="rules"]');const box = rules.getBBox();
        return { right: box.x + box.width, lines: [...rules.querySelectorAll('tspan')].map(line => ({ text: line.textContent, width: line.getComputedTextLength() })) };
      }, width);
      assert.deepEqual(rendered.lines.map(line => line.text), layout.rulesLines, 'Rules content and wrapping are preserved');
      assert.ok(rendered.right <= 710, `Oviraptor overflows in Chromium ${browser.version()}, fallback=${fallback}, width=${width}: right=${rendered.right}`);
      assert.ok(rendered.lines.every(line => line.width <= 646), `Rules exceed the measured line budget at width ${width}`);
    }
  }
  console.log(`PASS: Oviraptor reported rules fit at seven SVG sizes in Chromium ${browser.version()}, with Times and verified Tinos fallback; wording and wrapping unchanged.`);
} finally { await browser.close(); }
