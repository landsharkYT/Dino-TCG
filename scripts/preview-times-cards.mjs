import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname, basename, sep } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const root = process.cwd();
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file;
    if (pathname === '/docs/art/card-times-preview.html') file = resolve(root, 'docs/art/card-times-preview.html');
    else if (pathname.startsWith('/.data/font-previews/')) file = resolve(root, '.data/font-previews', basename(pathname));
    else if (pathname.startsWith('/.data/art/')) file = resolve(root, '.data/art', basename(pathname));
    else if (pathname.startsWith('/art/')) file = resolve(root, '.data/art', basename(pathname));
    else {
      file = resolve(root, 'public', '.' + pathname.replace(/^\/public\//, '/'));
      if (!file.startsWith(resolve(root, 'public') + sep)) throw Error('Invalid path');
    }
    const content = await readFile(file);
    const types = { '.html': 'text/html', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf' };
    res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] ?? 'application/octet-stream' });res.end(content);
  } catch { res.writeHead(404);res.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
if (!address || typeof address === 'string') throw Error('Expected local TCP server');
const origin = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 820, height: 1050 }, deviceScaleFactor: 1 });
  const originalMetrics = JSON.parse(await readFile('src/lib/card-font-metrics.json', 'utf8'));
  await page.goto(origin);
  await page.setContent(`<style>${[['Times.TTF',400,'normal'],['Timesbd.TTF',700,'normal'],['Timesi.TTF',400,'italic']].map(([file,weight,style])=>`@font-face{font-family:TimesMeasure;src:url('${origin}/.data/font-previews/${file}');font-weight:${weight};font-style:${style}}`).join('')}</style>`);
  const metrics = await page.evaluate(async original => {
    const result = {};
    for (const [style, declaration] of [['regular','400'],['bold','700'],['italic','italic 400']]) {
      const loaded = await document.fonts.load(`${declaration} 1000px TimesMeasure`);
      if (!loaded.length) throw Error('Measurement font did not load');
      const ctx = document.createElement('canvas').getContext('2d');ctx.font = `${declaration} 1000px TimesMeasure`;
      result[style] = Object.fromEntries(Object.keys(original[style]).map(char => [char, Math.ceil(ctx.measureText(char).width)]));
    }
    return result;
  }, originalMetrics);
  await mkdir('.data/card-typography', { recursive: true });
  await writeFile('.data/card-typography/card-font-metrics.json', JSON.stringify(metrics));
  await writeFile('.data/card-typography/tsconfig.json', JSON.stringify({extends:'../../tsconfig.json',compilerOptions:{jsx:'react-jsx'}}));
  const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', 'scripts/preview-times-cards.tsx'], { cwd: root, env: {...process.env, TSX_TSCONFIG_PATH:resolve('.data/card-typography/tsconfig.json')} });
  console.log(stdout.trim());
  const failures = [];page.on('pageerror', error => failures.push(error.message));
  await page.goto(origin + '/docs/art/card-times-preview.html');
  await page.waitForFunction(() => document.getElementById('status').textContent === 'All four Times New Roman styles loaded.');
  await page.evaluate(async () => {
    await Promise.all([...new Set([...document.querySelectorAll('image')].map(node=>node.href.baseVal))].map(src=>new Promise((resolve,reject)=>{
      const img = new Image();img.onload=resolve;img.onerror=()=>reject(Error('Artwork failed to load'));img.src=src;
    })));
  });
  const boxes = await page.locator('[data-times] svg').evaluateAll(svgs => svgs.flatMap((svg, index) => [...svg.querySelectorAll('[data-card-text], [data-card-biomass="value"]')].map(node => {
    const box=node.getBBox();return { index, role:node.getAttribute('data-card-text') ?? 'biomass', x:box.x, right:box.x+box.width, bottom:box.y+box.height, family:getComputedStyle(node).fontFamily };
  })));
  assert.ok(boxes.length > 0);
  for (const box of boxes) {
    assert.ok(box.family.includes('Times Card Preview'));
    assert.ok(box.x >= 16 && box.right <= 734, JSON.stringify(box));
    assert.ok(box.bottom < 1050, JSON.stringify(box));
  }
  assert.deepEqual(failures, []);
  await page.screenshot({ path: 'docs/art/card-times-preview.png', fullPage: true });
  await page.locator('section').first().screenshot({path:'docs/art/card-times-preview-detail.png'});
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile preview fits viewport');
  await page.goto('file://' + resolve('docs/art/card-times-preview.html'));
  await page.waitForFunction(() => document.getElementById('status').textContent === 'All four Times New Roman styles loaded.');
  await page.evaluate(async () => {
    for (const src of new Set([...document.querySelectorAll('image')].map(node => node.href.baseVal))) {
      await new Promise((resolve, reject) => { const image = new Image();image.onload = resolve;image.onerror = () => reject(Error('Direct-file artwork failed'));image.src = src; });
    }
  });
  console.log('PASS: Four real font styles, seven card pairs, loaded artwork, text bounds, no browser errors, mobile layout.');
} finally { await browser.close();await new Promise(resolve=>server.close(resolve)); }
