import { createEditorFixture, cleanupEditorFixtures } from "./fixtures/editor-account.mjs";
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const require=createRequire(process.cwd()+'/package.json'); require('dotenv').config({quiet:true});
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) throw new Error('Run editor verification against a local database only.');
const testOrigin = process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3000';
const testBase = testOrigin + (process.env.DINO_TEST_BASE_PATH ?? '');
if (!['localhost', '127.0.0.1'].includes(new URL(testOrigin).hostname)) throw new Error('Use a local test server.');
const {Client}=require('pg'); const db=new Client({connectionString:process.env.DATABASE_URL}); await db.connect();
const userId=randomUUID(), user2=randomUUID(), suffix=Date.now();
const names=[`QA Editor ${suffix}`,`QA Editor Second ${suffix}`];

const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1100}});
const fixture=await createEditorFixture({userId,baseURL:testBase});
await context.addCookies(fixture.cookies);
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.goto(testBase+'/editor/new');
 await page.locator('#card-name').fill(names[0]);
 await page.locator('#card-name').blur();
 await page.locator('#card-name').fill(names[0]+' changed');
 await page.keyboard.press('Control+z'); assert.equal(await page.locator('#card-name').inputValue(),names[0]);
 await page.keyboard.press('Control+r'); assert.equal(await page.locator('#card-name').inputValue(),names[0]+' changed');
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await page.getByRole('combobox',{name:'Card type',exact:true}).click();
 await page.getByRole('option',{name:'Instant',exact:true}).click();
 await page.getByRole('button',{name:'RGB picker',exact:true}).click();
 await page.getByRole('textbox',{name:'Custom color hex'}).fill('#123456');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal((await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[userId])).rows.length,0);
 await page.getByRole('button',{name:'RGB picker',exact:true}).click();
 await page.getByRole('textbox',{name:'Custom color hex'}).fill('#123456');
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 await page.getByRole('dialog').waitFor({state:'hidden'});
 assert.deepEqual((await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[userId])).rows[0].colors,['#123456']);
 await page.getByRole('button',{name:'Create card',exact:true}).click();
 await page.waitForURL(/\/editor\/qa-editor-/);
 await page.getByText('Card created.',{exact:true}).waitFor();
 const slug=new URL(page.url()).pathname.split('/').at(-1);
 assert.ok(await page.getByRole('button',{name:'Undo',exact:true}).isEnabled(),'history survives creation navigation');
 const dbCard=()=>db.query('SELECT name,card_color,art_url,art_crop FROM cards WHERE slug=$1',[slug]).then(r=>r.rows[0]);
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 assert.equal((await dbCard()).card_color,'#123456','undo after save changes draft only');
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.getByText('Changes saved.',{exact:true}).waitFor();
 assert.equal((await dbCard()).card_color,null);
 await page.getByRole('button',{name:'Redo',exact:true}).click();
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.getByText('Changes saved.',{exact:true}).waitFor();
 assert.equal((await dbCard()).card_color,'#123456');
 await page.locator('textarea').first().fill('These rules are too long to fit. '.repeat(150));
 await page.getByText(/cannot fit at the smallest readable size/).first().waitFor();
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 assert.equal((await db.query('SELECT rules_text FROM cards WHERE slug=$1',[slug])).rows[0].rules_text,null,'overflow cannot save');
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 let tampered=false;
 await page.route('**/editor/qa-editor-*',async route=>{
   const req=route.request();
   if(req.method()==='POST'&&req.headers()['next-action']) {
     let args;try{args=JSON.parse(req.postData());}catch{return route.continue();}
     if(Array.isArray(args)&&args[1]&&typeof args[1]==='object'&&'rulesText' in args[1]) {
       args[1].rulesText='Server must reject overflowing text. '.repeat(150);tampered=true;
       return route.continue({postData:JSON.stringify(args)});
     }
   }
   return route.continue();
 });
 await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await page.getByText(/cannot fit at the smallest readable size/).first().waitFor();
 assert.ok(tampered,'save payload modified beyond client validation');
 assert.equal((await db.query('SELECT rules_text FROM cards WHERE slug=$1',[slug])).rows[0].rules_text,null,'server rejects overflow');
 await page.unroute('**/editor/qa-editor-*');
 await page.screenshot({path:'/tmp/dino-editor-features.png',fullPage:true});
 // FIFO recents across eight applied colors.
 for(let n=1;n<=7;n++) {
   await page.getByRole('button',{name:'RGB picker',exact:true}).click();
   await page.getByRole('textbox',{name:'Custom color hex'}).fill(`#00000${n}`);
   await page.getByRole('button',{name:'Apply',exact:true}).click();
   await page.getByRole('dialog').waitFor({state:'hidden'});
 }
 assert.deepEqual((await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[userId])).rows[0].colors,['#000007','#000006','#000005','#000004','#000003','#000002']);
 await page.getByRole('button',{name:'Choose card color',exact:true}).click();
 await page.getByRole('button',{name:'Choose #000003',exact:true}).click();
 await page.getByRole('dialog').waitFor({state:'hidden'});
 assert.equal((await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[userId])).rows[0].colors[0],'#000003');
 await page.getByRole('button',{name:'Choose card color',exact:true}).click();
 await page.getByRole('button',{name:'Choose #2f7d4f',exact:true}).click();
 await page.getByRole('dialog').waitFor({state:'hidden'});
 assert.ok(!(await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[userId])).rows[0].colors.includes('#2f7d4f'));
 await context.clearCookies();await context.addCookies((await createEditorFixture({userId:user2,baseURL:testBase})).cookies); await page.reload();
 await page.getByRole('button',{name:'Choose card color',exact:true}).click();
 await page.getByText('Apply a custom color to save it here.').waitFor();
 assert.equal((await db.query('SELECT colors FROM user_color_preferences WHERE user_id=$1',[user2])).rows.length,0);
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('dialog').waitFor();
 const box=await page.getByRole('dialog').boundingBox(); assert.ok(box.x>=0&&box.x+box.width<=390,'palette fits mobile viewport');
 await page.screenshot({path:'/tmp/dino-editor-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS: draft undo/redo, Ctrl+R, creation handoff, save/undo/save, picker cancel/apply, FIFO recents, presets excluded, account isolation, overflow blocking, mobile palette.');
} finally { await cleanupEditorFixtures();
 await browser.close();
 await db.query('DELETE FROM cards WHERE name LIKE $1',[`QA Editor ${suffix}%`]);
 await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[[userId,user2]]); await db.end();
}
