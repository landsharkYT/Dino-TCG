import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
try {
 const page = await browser.newPage({viewport:{width:820,height:1050}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(pathToFileURL(resolve(process.env.DINO_READABILITY_HTML ?? 'docs/art/card-readability-preview.html')).href);
 await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('All four'));
 await page.evaluate(async()=>{
  await Promise.all([...new Set([...document.querySelectorAll('image')].map(node=>node.href.baseVal))].map(src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=()=>reject(Error('Preview image failed: '+src));image.src=src;})));
 });
 const caseCount=await page.locator('[data-treatment="proposed"]').count();
 assert.equal(caseCount,process.env.DINO_READABILITY_HTML?12:11);
 for (const fallback of [false,true]) {
  if(fallback)await page.locator('#fonts').click();
  await page.evaluate(()=>document.fonts.ready);
  const findings=await page.locator('[data-treatment="proposed"]').evaluateAll(figures=>figures.map((figure,index)=>{
   const svg=figure.querySelector('svg');const value=svg.querySelector('[data-card-biomass="value"]');const badge=svg.querySelector('[data-card-biomass="badge"]');
   const rim=svg.querySelector('[data-card-biomass="rim"]');
   const flavor=svg.querySelector('[data-card-text="flavor"]');const rules=svg.querySelector('[data-card-text="rules"]')??svg.querySelector('[data-card-text="traits"]');
   const canvas=document.createElement('canvas').getContext('2d');canvas.font='700 1000px '+getComputedStyle(value).fontFamily;const ink=canvas.measureText(value.textContent);const inkCenter=Number(value.getAttribute('y'))+(ink.actualBoundingBoxDescent-ink.actualBoundingBoxAscent)*Number(value.getAttribute('font-size'))/2000;
   const sheen=[...svg.querySelectorAll('rect')].find(node=>node.getAttribute('fill')?.startsWith('url(#holo-sheen-'));
   const color=getComputedStyle(badge).fill;const components=color.match(/[\d.]+/g).map(Number).slice(0,3);
   const luminance=components.map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
   return {index,rim:rim?{r:Number(rim.getAttribute('r')),cx:rim.getAttribute('cx'),cy:rim.getAttribute('cy'),fill:rim.getAttribute('fill')}:null,innerRadius:Number(badge.getAttribute('r')),badgeCx:badge.getAttribute('cx'),badgeCy:badge.getAttribute('cy'),contrast:1.05/(luminance+.05),overflow:figure.dataset.overflow,stroke:getComputedStyle(value).stroke,opacity:getComputedStyle(flavor).opacity,flavorSize:flavor.getAttribute('font-size'),rulesSize:rules.getAttribute('font-size'),bounds:[...svg.querySelectorAll('[data-card-text]')].map(node=>{const box=node.getBBox();return{x:box.x,right:box.x+box.width,bottom:box.y+box.height};}),centerError:Math.abs(inkCenter-Number(badge.getAttribute('cy'))),sheenBeforeText:!sheen||[value,...svg.querySelectorAll('[data-card-text]')].every(node=>Boolean(sheen.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING))};
  }));
  for(const card of findings){
   assert.ok(card.rim);assert.equal(card.rim.r,40);assert.equal(card.innerRadius,36);assert.equal(card.rim.cx,card.badgeCx);assert.equal(card.rim.cy,card.badgeCy);assert.ok(card.rim.fill.startsWith('url(#'));
   assert.equal(card.overflow,'');assert.equal(card.stroke,'none');assert.equal(card.opacity,'1');assert.equal(card.flavorSize,card.rulesSize);
   assert.ok(card.contrast>=6,JSON.stringify(card));assert.ok(card.centerError<=1.5,JSON.stringify(card));assert.equal(card.sheenBeforeText,true,'Sheen must precede every text role');
   for(const box of card.bounds)assert.ok(box.x>=40&&box.right<=710&&box.bottom<=1005,JSON.stringify({index:card.index,...box}));
  }
  if(fallback){const session=await page.context().newCDPSession(page);await session.send('DOM.enable');await session.send('CSS.enable');const {root}=await session.send('DOM.getDocument');const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-treatment="proposed"] [data-card-biomass="value"]'});const {fonts}=await session.send('CSS.getPlatformFontsForNode',{nodeId});assert.ok(fonts.every(font=>font.isCustomFont&&font.familyName==='Tinos'),JSON.stringify(fonts));}
  else {await page.locator('section').first().screenshot({path:process.env.DINO_READABILITY_HTML?'docs/art/card-readability-implemented-detail.png':'docs/art/card-readability-preview-detail.png'});await page.screenshot({path:process.env.DINO_READABILITY_HTML?'docs/art/card-readability-implemented.png':'docs/art/card-readability-preview.png',fullPage:true});}
 }
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
 console.log(`PASS: ${browser.version()}; ${caseCount} cases; loaded art and fonts, >=6:1 badge contrast, no numeral stroke, full-size opaque flavor, text bounds and mobile fit in preferred and actual Tinos modes.`);
} finally {await browser.close();}
