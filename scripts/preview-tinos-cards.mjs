import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 820, height: 1050 } });
  await page.goto(pathToFileURL(resolve('docs/art/card-times-preview.html')).href);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('All four'));
  const fontCss = [['Regular',400,'normal'],['Bold',700,'normal'],['Italic',400,'italic'],['BoldItalic',700,'italic']].map(([style,weight,slant])=>`@font-face{font-family:'Dino Tinos';src:url('../../.data/font-previews/tinos/Tinos-${style}.ttf');font-weight:${weight};font-style:${slant};font-display:block}`).join('');
  await page.addStyleTag({ content: fontCss });
  const characters = JSON.parse(await readFile('src/lib/card-font-metrics.json', 'utf8'));
  const metrics = await page.evaluate(async characters => {
    const result = {};
    for (const [style,weight] of [['regular','400'],['bold','700'],['italic','italic 400']]) {
      const tables = [];
      for (const family of ['Times Card Preview','Dino Tinos']) {
        const fonts = await document.fonts.load(`${weight} 1000px "${family}"`);
        if (!fonts.length) throw Error('Font not loaded: '+family);
        const ctx=document.createElement('canvas').getContext('2d');ctx.font=`${weight} 1000px "${family}"`;
        tables.push(Object.fromEntries(Object.keys(characters[style]).map(char=>[char,Math.ceil(ctx.measureText(char).width)])));
      }
      result[style]=Object.fromEntries(Object.keys(characters[style]).map(char=>[char,Math.max(...tables.map(table=>table[char]))]));
    }
    return result;
  }, characters);
  await writeFile('.data/card-typography/times-tinos-metrics.json', JSON.stringify(metrics));
  await page.evaluate(() => {
    document.title='Times New Roman and Tinos fallback';
    document.querySelector('h1').textContent='Times New Roman and Tinos fallback';
    document.querySelector('body > p').textContent='Approved Times New Roman on the left. Free Tinos fallback on the right. Both use the same card geometry, content and layout. This comparison is local and does not change the application.';
    document.querySelector('#status').textContent='Times New Roman and all four Tinos styles loaded.';
    for (const section of document.querySelectorAll('section')) {
      const pair=section.querySelector('.pair');
      pair.querySelector('figure').remove();
      const left=pair.querySelector('figure');
      const right=left.cloneNode(true);
      const ids=[...right.querySelectorAll('[id]')].map(node=>({node,old:node.id,replacement:node.id+'-fallback'}));
      for(const {old,replacement} of ids){
        for(const descendant of right.querySelectorAll('*'))for(const attr of [...descendant.attributes])if(attr.name!=='id'&&attr.value.includes(old))descendant.setAttribute(attr.name,attr.value.replaceAll(old,replacement));
      }
      for(const {node,replacement} of ids)node.id=replacement;
      right.querySelector('svg').setAttribute('font-family','Dino Tinos');
      left.querySelector('figcaption').textContent='Times New Roman';right.querySelector('figcaption').textContent='Tinos fallback';
      right.dataset.tinos='';pair.append(right);
    }
    document.querySelector('script').remove();
  });
  const failures = await page.locator('[data-tinos] svg').evaluateAll(svgs=>svgs.flatMap((svg,index)=>[...svg.querySelectorAll('[data-card-text]')].flatMap(text=>{
    const box=text.getBBox();return box.x<16||box.x+box.width>734||box.y+box.height>1050?[{index,role:text.dataset.cardText}]:[];
  })));
  assert.deepEqual(failures, []);
  await writeFile('docs/art/card-tinos-preview.html', await page.content());
  await page.locator('section').first().screenshot({path:'docs/art/card-tinos-preview-detail.png'});
  await page.screenshot({path:'docs/art/card-tinos-preview.png',fullPage:true});
  console.log('PASS: Tinos preview rendered; combined Times/Tinos measurement table prepared; text stays within card bounds.');
} finally { await browser.close(); }
