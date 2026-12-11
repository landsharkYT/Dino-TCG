import { createEditorFixture, cleanupEditorFixtures } from "./fixtures/editor-account.mjs";
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const require=createRequire(process.cwd()+'/package.json');require('dotenv').config({quiet:true});
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL).hostname))throw new Error('Use a local test database.');
const origin=process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3107';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('Use a local production server.');
const base=origin+'/dino-tcg';
const {Client}=require('pg');
const observer=new Client({connectionString:process.env.DATABASE_URL,application_name:'dino-runtime-observer'});await observer.connect();
const user=randomUUID(),prefix='Pool QA '+Date.now();
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1100}});const page=await context.newPage();
const errors=[];page.on('pageerror',error=>errors.push(error.message));
let slug, locked=false, polls, peak=0, identities=new Set();
const stats=async()=>{const res=await page.request.get(base+'/api/editor/database');assert.equal(res.status(),200);return (await res.json()).pool;};
const click=async name=>{await page.waitForFunction(label=>[...document.querySelectorAll('button')].some(button=>button.textContent.trim()===label&&!button.disabled&&!button.closest('fieldset[disabled]')),name);await page.getByRole('button',{name,exact:true}).click();};
const checkPeak=async pid=>{
 const rows=(await observer.query("SELECT application_name,count(*)::int n FROM pg_stat_activity WHERE application_name LIKE $1 GROUP BY application_name",[`dinotcg:${pid}:%`])).rows;
 for(const row of rows){identities.add(row.application_name);peak=Math.max(peak,row.n);assert.ok(row.n<=2,'process ceiling exceeded');}
 assert.ok(rows.length<=1,'multiple pools in one process');
};
try {
 await context.addCookies((await createEditorFixture({userId:user,baseURL:base})).cookies);
 assert.equal((await (await browser.newContext()).request.get(base+'/api/editor/database')).status(),401);
 await page.goto(base+'/editor/new');
 const initial=await stats();assert.equal(initial.max,2);
 polls=setInterval(()=>{void checkPeak(initial.pid).catch(error=>errors.push(error.message));},40);
 await page.locator('#card-name').fill(prefix);
 await page.getByRole('combobox',{name:'Card type',exact:true}).click();await page.getByRole('option',{name:'Instant',exact:true}).click();
 await click('Create card');await page.getByText('Card created.',{exact:true}).waitFor();
 slug=new URL(page.url()).pathname.split('/').at(-1);
 assert.notEqual(slug,'new');assert.ok(await page.getByRole('button',{name:'Undo',exact:true}).isEnabled());
 const card=async()=> (await observer.query('SELECT id,name,rules_text,status FROM cards WHERE slug=$1',[slug])).rows[0];
 const background=async()=>{
  const result=await Promise.all([page.request.get(base+'/api/health'),page.request.get(base+'/cards'),page.request.get(base+'/api/export/backup'),page.request.post(base+'/api/editor-session',{data:{action:'protect',sessionId:randomUUID(),urls:[]}})]);
  assert.ok(result.every(response=>response.ok()),'normal concurrent reads and lease requests succeed');
 };
 for(let i=0;i<10;i++) {
  await page.locator('textarea').first().fill('Repeated save '+i);
  const reads=background();await click('Save changes');await page.getByText('Changes saved.',{exact:true}).waitFor();await reads;
  assert.equal((await card()).rules_text,'Repeated save '+i);
 }
 await page.getByRole('button',{name:'playtest',exact:true}).click();await page.getByText('Status changed.',{exact:true}).waitFor();
 assert.equal((await card()).status,'playtest');await page.getByText('Version history (1)',{exact:true}).waitFor();
 await click('Save version');await page.getByText('Version saved.',{exact:true}).waitFor();await page.getByText('Version history (2)',{exact:true}).waitFor();
 await page.locator('#card-name').fill(prefix+' busy draft');
 const oldName=(await card()).name;
 await observer.query('BEGIN');await observer.query('LOCK TABLE cards IN ACCESS EXCLUSIVE MODE');locked=true;
 const healths=[page.request.get(base+'/api/health').catch(()=>null),page.request.get(base+'/api/health').catch(()=>null)];
 for(let i=0;i<60;i++){
  const n=(await observer.query("SELECT count(*)::int n FROM pg_stat_activity WHERE application_name LIKE $1 AND wait_event_type='Lock'",[`dinotcg:${initial.pid}:%`])).rows[0].n;
  if(n===2)break;
  if(i===59)throw new Error('Could not establish two occupied pool slots');
  await new Promise(resolve=>setTimeout(resolve,25));
 }
 const occupied=await stats();assert.equal(occupied.total,2);
 await click('Save changes');await page.getByRole('alert').filter({hasText:'The database is busy'}).waitFor();
 assert.equal(await page.locator('#card-name').inputValue(),prefix+' busy draft');
 assert.equal(await page.getByText('This page couldn’t load',{exact:true}).count(),0);
 await observer.query('ROLLBACK');locked=false;await Promise.all(healths);
 assert.equal((await card()).name,oldName,'busy preflight did not attempt the write');
 await click('Save changes');await page.getByText('Changes saved.',{exact:true}).waitFor();assert.equal((await card()).name,prefix+' busy draft');
 let discarded=false, writes=0;
 await page.route('**/dino-tcg/editor/**',async route=>{
  const req=route.request();
  if(req.method()==='POST'&&req.headers()['next-action']&&req.postData()?.includes('uncertain draft')){
   writes++;await route.fetch();discarded=true;await route.abort('failed');return;
  }
  await route.continue();
 });
 await page.locator('#card-name').fill(prefix+' uncertain draft');await click('Save changes');
 await page.getByRole('alert').filter({hasText:'could not be confirmed'}).waitFor();
 assert.ok(discarded);assert.equal((await card()).name,prefix+' uncertain draft');
 await page.waitForTimeout(300);assert.equal(writes,1,'unconfirmed ordinary saves are not replayed');
 assert.equal(await page.locator('#card-name').inputValue(),prefix+' uncertain draft');
 await page.unroute('**/dino-tcg/editor/**');
 await page.screenshot({path:'/tmp/dino-pool-draft-preserved.png',fullPage:true});
 await page.getByRole('link',{name:'Editor',exact:true}).click();await page.waitForURL(base+'/editor');
 await page.getByRole('link',{name:prefix+' uncertain draft',exact:true}).waitFor();
 await page.getByRole('link',{name:prefix+' uncertain draft',exact:true}).click();await page.waitForURL(base+'/editor/'+slug);
 assert.equal(await page.locator('#card-name').inputValue(),prefix+' uncertain draft');
 const idle=await stats();await page.waitForTimeout(idle.idleTimeoutMs+200);
 const drained=await stats();assert.equal(drained.total,0);assert.equal(drained.waiting,0);
 assert.equal((await page.request.get(base+'/api/health')).status(),200);
 const end=await stats();assert.equal(end.poolId,initial.poolId);assert.equal(end.pid,initial.pid);assert.equal(identities.size,1);
 assert.ok(peak>0&&peak<=2);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',pid:initial.pid,poolId:initial.poolId,observedPools:identities.size,peakConnections:peak,tests:'production pages/API reuse; repeated saves with parallel reads, backups and leases; committed status/version results; saturation preserves draft; recovery; lost response never replays save; fresh catalog navigation; idle drain'}));
} finally { await cleanupEditorFixtures();
 clearInterval(polls);
 if(locked)await observer.query('ROLLBACK');
 await browser.close();
 await observer.query('DELETE FROM cards WHERE name LIKE $1',[prefix+'%']);
 await observer.query('DELETE FROM users WHERE id=$1',[user]);await observer.end();
}
