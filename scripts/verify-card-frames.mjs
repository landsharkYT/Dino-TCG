import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const require=createRequire(process.cwd()+'/package.json');const {PNG}=require('pngjs');
const origin=process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3109';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('Use a local test server.');
const html=readFileSync(process.env.DINO_FRAME_FIXTURES ?? '/tmp/dino-card-frames.html','utf8');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1220,height:1100}});const failures=[];
 page.on('pageerror',error=>failures.push(error.message));
 await page.route(origin+'/__frame-fixtures',route=>route.fulfill({contentType:'text/html',body:html}));
 if(process.env.DINO_FORCE_TINOS==='1'){const session=await page.context().newCDPSession(page);await session.send('DOM.enable');await session.send('CSS.enable');await session.send('CSS.setLocalFontsEnabled',{enabled:false});}
 await page.goto(origin+'/__frame-fixtures');
 if(process.env.DINO_FORCE_TINOS==='1')await page.addStyleTag({content:'svg[font-family]{font-family:"Dino Tinos", serif !important}'});
 await page.evaluate(async()=>{await Promise.all(['400','700','italic 400','italic 700'].map(style=>document.fonts.load(style+' 30px "Dino Tinos"')));const urls=[...new Set([...document.querySelectorAll('image')].map(image=>image.href.baseVal))];await Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=()=>reject(new Error('Image failed: '+url));image.src=url;})));});
 const result=await page.evaluate(()=>[...document.querySelectorAll('figure')].flatMap(figure=>{
  const svg=figure.querySelector('svg'),errors=[];
  const circle=svg.querySelector('[data-card-biomass="rim"]');
  const cx=Number(circle.getAttribute('cx')),cy=Number(circle.getAttribute('cy')),r=Number(circle.getAttribute('r'));
  if(750-cx-r!==cy-r)errors.push('unequal badge corner insets');
  const number=svg.querySelector('[data-card-biomass="value"]');
  const ctx=document.createElement('canvas').getContext('2d');const size=Number(number.getAttribute('font-size'));ctx.font=`${getComputedStyle(number).fontWeight} 1000px ${getComputedStyle(number).fontFamily}`;
  const metrics=ctx.measureText(number.textContent);
  const inkCenter=Number(number.getAttribute('y'))+(metrics.actualBoundingBoxDescent-metrics.actualBoundingBoxAscent)*size/2000;
  if(Math.abs(inkCenter-cy)>1.5)errors.push('cost numeral vertical centering');
  const species=svg.querySelector('[data-card-text="species"]'),family=svg.querySelector('[data-card-text="family"]');
  if(species&&family){const s=species.getBBox(),f=family.getBBox();if(f.x-(s.x+s.width)<20)errors.push('metadata collision');if(Number(species.getAttribute('x'))!==750-Number(family.getAttribute('x')))errors.push('unequal metadata anchor insets');}
  for(const text of svg.querySelectorAll('[data-card-text]')){
   const box=text.getBBox(),region=text.dataset.cardText;
   if(box.x<40||box.x+box.width>710)errors.push('text outside horizontal bounds: '+region);
   if((region==='species'||region==='family')&&box.y+box.height>164)errors.push('metadata touches art');
   if(!['name','species','family'].includes(region)&&box.y+box.height>916)errors.push('body outside bounds: '+region);
  }
  if(figure.dataset.overflow)errors.push('layout overflow');
  return errors.map(error=>({fixture:figure.dataset.fixture,error}));
 }));
 assert.deepEqual(result,[]);
 const pixel=(png,x,y)=>[...png.data.subarray((png.width*y+x)*4,(png.width*y+x)*4+4)];
 const frames = [];
 for(const index of [0,1,2,3,4,13,14,15]){
  const svg=page.locator(`[data-fixture="${index}"] svg`);
  const png=PNG.sync.read(await svg.screenshot());
  const samples=[pixel(png,5,180),pixel(png,5,400),pixel(png,180,81)];
  const gutter=pixel(png,10,180);
  const mount=pixel(png,12,180);
  assert.notDeepEqual(gutter,samples[0],'image gutter merges into the outer frame');
  assert.notDeepEqual(gutter,mount,'image gutter merges into the art mount');
  if(index<5)frames.push(samples);
  else assert.deepEqual(samples,frames[0],'finish recolors the material');
 }
 assert.equal(new Set(frames.map(samples=>JSON.stringify(samples))).size,5,'frame tint must follow the five card colors');
 const geometry=await page.locator('[data-fixture="0"] svg').evaluate(svg=>{
  const mask=svg.querySelector('mask[id^="bone-mask"]');
  const rects=[...mask.querySelectorAll('rect')];
  const [outer,hole,mount,opening]=rects.map(rect=>({x:Number(rect.getAttribute('x')),width:Number(rect.getAttribute('width'))}));
  const body=svg.querySelector('[data-card-text="rules"]');
  return {leftGap:mount.x-hole.x,rightGap:hole.x+hole.width-mount.x-mount.width,opening,outer,font:getComputedStyle(body).fontFamily,titleFont:getComputedStyle(svg.querySelector('[data-card-text="name"]')).fontFamily,fontStack:svg.getAttribute('font-family')};
 });
 assert.equal(geometry.leftGap,8);assert.equal(geometry.rightGap,8);
 assert.deepEqual(geometry.opening,{x:28,width:694});
 assert.ok(geometry.fontStack.includes('Times New Roman')&&geometry.font.includes('Dino Tinos')&&geometry.titleFont===geometry.font,'all card roles share the approved Times/Tinos stack');
 assert.equal(await page.locator('[data-fixture="12"] [data-card-frame="bone"]').count(),0,'full art remains full bleed');
 await page.evaluate(()=>window.scrollTo(0,0));
 const first=await page.locator('#comparison figure').first().boundingBox();
 const last=await page.locator('#comparison figure').last().boundingBox();
 await page.screenshot({path:'/tmp/dino-card-frame-implementation.png',clip:{x:first.x,y:first.y,width:last.x+last.width-first.x,height:Math.max(first.height,last.height)}});
 await page.screenshot({path:'/tmp/dino-card-frame-gallery.png',fullPage:true});
 await page.evaluate(()=>{const row=document.getElementById('comparison');for(const index of [0,1,2,3,4])row.append(document.querySelector(`[data-fixture="${index}"]`));row.style.flexWrap='nowrap';row.style.width='max-content';});
 await page.setViewportSize({width:1980,height:800});
 await page.locator('#comparison').screenshot({path:'/tmp/dino-colored-frames.png'});
 assert.deepEqual(failures,[]);
 console.log('PASS: 16 real SVG fixtures; metadata gaps/padding and text bounds; centered cost for one/two digits; distinct palette tints, finish stability, separated gutters, preserved art opening and Times/Tinos typography; full-art compatibility.');
}finally{await browser.close();}
