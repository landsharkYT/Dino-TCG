import { createEditorFixture, cleanupEditorFixtures } from "./fixtures/editor-account.mjs";
import 'dotenv/config';
import assert from 'node:assert/strict';
import {  randomUUID } from 'node:crypto';
import pg from 'pg';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const origin = process.env.DINO_TEST_ORIGIN ?? 'http://127.0.0.1:3109/dino-tcg';
if (!['localhost','127.0.0.1'].includes(new URL(origin).hostname) || !['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) throw Error('This check only uses the local app and database.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 5000 });
const prefix = 'QA ' + randomUUID().slice(0,8);
const slug = 'unsaved-guard-qa-' + randomUUID();
const sessions = new Set();
let browser;
try {
 const user={id:randomUUID()};
 await pool.query('insert into cards (slug,name,biomass_cost,card_type,status,rules_text) values ($1,$2,1,\'instant\',\'draft\',\'Test card only.\')', [slug,prefix]);
 browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--no-sandbox'] });
 const context = await browser.newContext();
 await context.addCookies((await createEditorFixture({userId:user.id,baseURL:origin})).cookies);
 if(process.env.DINO_HISTORY_FALLBACK === '1')await context.addInitScript(()=>Object.defineProperty(window,'navigation',{value:undefined,configurable:true}));
 const page = await context.newPage();page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(10000);const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{
  if(request.url().endsWith('/api/editor-session')){try{const body=request.postDataJSON();if(body.sessionId)sessions.add(body.sessionId);}catch{}}
 });
 const editor = origin+'/editor';
 const dialog = page.getByRole('dialog');
 const name = page.locator('#card-name');
 const nav = () => page.getByRole('navigation').getByRole('link',{name:'Card database',exact:true});
 const newCard = async () => { await page.goto(editor);await page.getByRole('link',{name:'New card',exact:true}).click();await name.waitFor(); };
 const expectDialog = async text => { await dialog.waitFor();assert.ok((await dialog.innerText()).includes(text));assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Stay in editor'); };
 const stay = () => dialog.getByRole('button',{name:'Stay in editor'}).click();
 const leave = () => dialog.getByRole('button',{name:'Leave without saving',exact:true}).click();

 await newCard();await nav().click();await page.waitForURL(origin+'/cards');assert.equal(await dialog.isVisible(),false);
 await newCard();await name.fill('Unfinished dinosaur');await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await stay();assert.equal(await name.inputValue(),'Unfinished dinosaur');
 await page.getByRole('button',{name:'Undo',exact:true}).click();await nav().click();await page.waitForURL(origin+'/cards');
 await newCard();await name.fill('Manual edit');await name.fill('');await nav().click();await page.waitForURL(origin+'/cards');

 console.log('PASS: basic dirty/clean and undo navigation.');
 await newCard();await name.fill('History test');await page.evaluate(()=>history.back());await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await page.keyboard.press('Escape');assert.equal(await name.inputValue(),'History test');
 await page.evaluate(()=>history.back());await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await leave();await page.waitForURL(editor);
 await page.evaluate(()=>history.forward());await page.waitForURL(editor+'/new');await name.fill('Forward changes');
 let unloads=0;page.once('dialog',async native=>{assert.equal(native.type(),'beforeunload');unloads++;await native.dismiss();});
 await page.reload({timeout:5000}).catch(()=>{});assert.equal(unloads,1);assert.equal(await name.inputValue(),'Forward changes');
 const closing=page.waitForEvent('dialog');const closeSession=await context.newCDPSession(page);const closeRequested=closeSession.send('Page.close');const closeWarning=await closing;assert.equal(closeWarning.type(),'beforeunload');await closeWarning.dismiss();await closeRequested;assert.equal(page.isClosed(),false);await closeSession.detach();

 await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await leave();await page.waitForURL(origin+'/cards');

 console.log('PASS: history and native reload protection.');
 await page.goto(editor+'/'+slug);await page.getByPlaceholder('Note (optional)').fill('Unsubmitted note');await nav().click();await expectDialog('Your version note hasn’t been submitted. Leaving will discard it.');await stay();await page.getByPlaceholder('Note (optional)').fill('');
 await name.fill(prefix+' edited');await page.getByRole('button',{name:'playtest',exact:true}).click();await page.getByRole('status').filter({hasText:'Status changed.'}).waitFor();await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await stay();
 await page.getByRole('button',{name:'Save version',exact:true}).click();await page.getByRole('status').filter({hasText:'Version saved.'}).waitFor();await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await stay();

 console.log('PASS: note, status and version protection.');
 let release;const held=new Promise(resolve=>{release=resolve;});let intercepted;const arrived=new Promise(resolve=>{intercepted=resolve;});
 const actionRoute=async route=>{if(route.request().headers()['next-action']){intercepted();await held;await route.fulfill({status:503,body:'Test save failure'});}else await route.continue();};
 await page.route('**/*',actionRoute);await page.getByRole('button',{name:'Save changes',exact:true}).click();await Promise.race([arrived,new Promise((_,reject)=>{setTimeout(()=>reject(Error('Save action was not submitted')),10000).unref();})]).catch(async error=>{throw Error(error.message+'; editor alert: '+await page.locator('[role="alert"]').allTextContents());});await nav().click();await page.getByRole('status').filter({hasText:'Saving your card. Please wait before leaving.'}).waitFor();assert.equal(await dialog.isVisible(),false);release();await page.locator('[role="alert"]').first().waitFor();await page.unroute('**/*',actionRoute);
 await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await stay();
 await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.getByRole('status').filter({hasText:'Changes saved.'}).waitFor();await nav().click();await page.waitForURL(origin+'/cards');

 console.log('PASS: save-in-flight, failure, then successful save.');
 await page.goto(editor+'/'+slug);let finishUpload;const uploadHeld=new Promise(resolve=>{finishUpload=resolve;});let uploadSeen;const uploadArrived=new Promise(resolve=>{uploadSeen=resolve;});
 const uploadRoute=async route=>{if(route.request().headers()['next-action']){uploadSeen();await uploadHeld;await route.fulfill({status:503,body:'Test upload failure'});}else await route.continue();};
 await page.route('**/*',uploadRoute);
 await page.locator('[data-dropzone="art"]').evaluate(target=>{
  const data=new DataTransfer();const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR6kAAAAASUVORK5CYII='),char=>char.charCodeAt(0));
  data.items.add(new File([bytes],'guard-test.png',{type:'image/png'}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));
 });await Promise.race([uploadArrived,new Promise((_,reject)=>{setTimeout(()=>reject(Error('Upload action was not submitted')),10000).unref();})]);await nav().click();await expectDialog('Artwork is still uploading, are you sure you want to leave?');await stay();finishUpload();await page.getByText('Could not load this artwork. Please try again.',{exact:true}).waitFor();await page.unroute('**/*',uploadRoute);await nav().click();await page.waitForURL(origin+'/cards');

 console.log('PASS: pending artwork upload protection.');
 await newCard();await name.fill(prefix+' created');await page.getByRole('combobox',{name:'Card type',exact:true}).click();await page.getByRole('option',{name:'Instant',exact:true}).click();
 await page.getByRole('button',{name:'Create card',exact:true}).click();await page.getByRole('status').filter({hasText:'Card created.'}).waitFor();
 assert.ok(!page.url().endsWith('/new'),'Creation updates the URL without warning');
 await page.getByRole('button',{name:'Undo',exact:true}).click();await nav().click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');await stay();
 await page.getByRole('button',{name:'Redo',exact:true}).click();await nav().click();await page.waitForURL(origin+'/cards');
 await page.goto(editor+'/gallimimus');await page.evaluate(async()=>{await Promise.all([...document.images].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;})));});await nav().click();await page.waitForURL(origin+'/cards');
 console.log('PASS: creation baseline, preserved undo/redo and passive artwork metadata.');

 await page.goto(editor+'/'+slug);await name.fill(prefix+' logout');await page.getByRole('button',{name:'Log out',exact:true}).click();await expectDialog('Your card has unsaved changes. Are you sure you want to leave?');assert.equal(await dialog.getByRole('heading').textContent(),'Log out without saving?');await stay();assert.ok((await context.cookies()).some(cookie=>cookie.name.endsWith('dinotcg.session_token')));await page.getByRole('button',{name:'Log out',exact:true}).click();await dialog.getByRole('button',{name:'Log out without saving',exact:true}).click();await page.waitForURL(origin+'/auth/login');assert.equal((await context.cookies()).some(cookie=>cookie.name.endsWith('dinotcg.session_token')),false);
 assert.deepEqual(errors,[]);console.log('PASS: untouched/changed/undone drafts, native reload, Back/Forward, notes, status/version actions, pending and failed saves, successful save, pending upload and logout.');
} finally { await cleanupEditorFixtures();
 if(browser)await browser.close();
 await pool.query('delete from cards where slug=$1 or name like $2',[slug,prefix+'%']);
 if(sessions.size)await pool.query('delete from editor_art_sessions where id=any($1::uuid[])',[[...sessions]]);
 await pool.end();
}
