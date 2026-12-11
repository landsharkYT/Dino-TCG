import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const origin=process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3109/dino-tcg';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw Error('Only test a local server.');
const catalogHtml=await readFile('.data/card-typography/catalog.html','utf8');
const catalog=JSON.parse(await readFile('.data/card-typography/catalog-audit.json','utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 for(const forceFallback of [false,true]){
  const page=await browser.newPage({viewport:{width:1280,height:1000}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const session=await page.context().newCDPSession(page);
  await session.send('DOM.enable');await session.send('CSS.enable');
  if(forceFallback)await session.send('CSS.setLocalFontsEnabled',{enabled:false});
  for(const path of ['/cards','/cards/gallimimus','/builder']){
   const response=await page.goto(origin+path);assert.equal(response.status(),200);
   await page.waitForSelector('[data-card-text="name"]');
   if(forceFallback)await page.addStyleTag({content:'svg[font-family]{font-family:var(--font-card-fallback, "Dino Tinos"), Times, serif !important}'});
   await page.evaluate(async()=>{
    const family=getComputedStyle(document.querySelector('[data-card-text="name"]')).fontFamily;
    await Promise.all(['400','700','italic 400','italic 700'].map(weight=>document.fonts.load(`${weight} 24px ${family}`)));
    await document.fonts.ready;
   });
   assert.ok(await page.evaluate(()=>getComputedStyle(document.body).fontFamily.includes('Arial')),'website interface remains Arial');
   const pageOverflow=await page.locator('[data-card-text]').evaluateAll(nodes=>nodes.flatMap(text=>{
    const box=text.getBBox();return box.x<40||box.x+box.width>710||box.y+box.height>1005?[{role:text.dataset.cardText,text:text.textContent,right:box.x+box.width,bottom:box.y+box.height}]:[];
   }));
   assert.deepEqual(pageOverflow,[],path+' rendered card text bounds');

   const {root}=await session.send('DOM.getDocument');
   const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-card-text="name"]'});
   const {fonts}=await session.send('CSS.getPlatformFontsForNode',{nodeId});
   assert.ok(fonts.length>0);
   if(forceFallback)assert.ok(fonts.every(font=>font.isCustomFont&&font.familyName.toLowerCase().includes('tinos')),JSON.stringify(fonts));
   else assert.ok(fonts.every(font=>font.familyName==='Times New Roman'||font.familyName.toLowerCase().includes('tinos')),JSON.stringify(fonts));
  }
  await page.route(origin+'/__catalog-typography',route=>route.fulfill({contentType:'text/html',body:catalogHtml}));
  await page.goto(origin+'/__catalog-typography');
  if(forceFallback)await page.addStyleTag({content:'svg[font-family]{font-family:"Dino Tinos", serif !important}'});
  await page.evaluate(async()=>{await Promise.all(['400','700','italic 400','italic 700'].map(weight=>document.fonts.load(`${weight} 24px "Dino Tinos"`)));await document.fonts.ready;});
  assert.equal(await page.locator('figure').count(),catalog.length);
  const overflow=await page.locator('figure').evaluateAll(figures=>figures.flatMap((figure,index)=>[...figure.querySelectorAll('[data-card-text]')].flatMap(text=>{
   const box=text.getBBox();return box.x<40||box.x+box.width>710||box.y+box.height>1005?[{index,role:text.dataset.cardText,x:box.x,right:box.x+box.width,bottom:box.y+box.height}]:[];
  })));
  assert.deepEqual(overflow,[]);
  const license=await page.request.get(origin+'/fonts/tinos/OFL.txt');assert.equal(license.status(),200);assert.ok((await license.text()).includes('SIL OPEN FONT LICENSE'));
  for(const style of ['Regular','Bold','Italic','BoldItalic']){
   const response=await page.request.get(origin+`/fonts/tinos/Tinos-${style}.woff2`);assert.equal(response.status(),200);assert.ok((await response.body()).length>10000);
  }
  if(forceFallback){await page.goto(origin+'/cards');await page.addStyleTag({content:'svg[font-family]{font-family:var(--font-card-fallback, "Dino Tinos"), serif !important}'});await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'docs/art/card-typography-implemented.png',fullPage:true});}
  await page.close();
  assert.deepEqual(errors,[]);
 }
 console.log('PASS: Production card database, card detail and deck builder use the Times/Tinos stack; real bundled Tinos renders with the preferred system font removed from the test stack; website UI remains Arial.');
}finally{await browser.close();}
