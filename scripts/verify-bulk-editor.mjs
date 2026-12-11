import { createEditorFixture, cleanupEditorFixtures } from "./fixtures/editor-account.mjs";
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const require=createRequire(process.cwd()+'/package.json');require('dotenv').config({quiet:true});
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL).hostname))throw new Error('Use a local test database.');
const testOrigin = process.env.DINO_TEST_ORIGIN ?? 'http://localhost:3000';
const testBase = testOrigin + (process.env.DINO_TEST_BASE_PATH ?? '');
if (!['localhost', '127.0.0.1'].includes(new URL(testOrigin).hostname)) throw new Error('Use a local test server.');
const {Client}=require('pg');const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const user=randomUUID(),prefix='QA Bulk '+Date.now(),slugPrefix='qa-bulk-ui-'+Date.now();
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
const listRegion=page.getByRole('region',{name:'Card list'});
const sourceIds=[randomUUID(),randomUUID()];
const click=async name=>{const button=page.getByRole('button',{name,exact:true});await button.waitFor();await page.waitForFunction(label=>[...document.querySelectorAll('button')].some(button=>button.textContent.trim()===label&&!button.disabled&&!button.closest('fieldset[disabled]')),name);await button.click();};
try {
 for(let i=0;i<2;i++)await db.query("INSERT INTO cards(id,slug,name,card_type,status,biomass_cost) VALUES($1,$2,$3,'instant','draft',1)",[sourceIds[i],slugPrefix+'-'+i,prefix+' '+i]);
 await context.addCookies((await createEditorFixture({userId:user,baseURL:testBase})).cookies);
 await page.goto(testBase+'/editor');
 assert.equal(await listRegion.getByRole('checkbox').count(),0);
 await click('Select cards');await click('Select all');
 assert.equal(await listRegion.getByRole('checkbox').count(),await listRegion.getByRole('checkbox',{checked:true}).count());
 await click('Clear selection');
 for(let i=0;i<2;i++)await page.getByRole('checkbox',{name:`Select ${prefix} ${i}`,exact:true}).check();
 await click('Set to playtest');await page.getByText('2 cards changed to playtest.',{exact:true}).waitFor();
 assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE id=ANY($1::uuid[]) AND status=$2',[sourceIds,'playtest'])).rows[0].n,2);
 await click('Set to playtest');await page.getByText('0 cards changed to playtest. 2 already at that status.',{exact:true}).waitFor();
 let loseResponse=true;
 await page.route('**/editor',async route=>{
   if(loseResponse&&route.request().method()==='POST'&&route.request().postData()?.includes('"duplicate"')){
     loseResponse=false;await route.fetch();await route.abort('failed');return;
   }
   await route.continue();
 });
 await click('Duplicate selected');await page.getByRole('button',{name:'Retry same request',exact:true}).waitFor();
 assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE slug LIKE $1',[slugPrefix+'%'])).rows[0].n,4);
 await click('Retry same request');await page.getByText('2 cards duplicated.',{exact:true}).waitFor();
 await page.unroute('**/editor');
 assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE slug LIKE $1',[slugPrefix+'%'])).rows[0].n,4);

 for(let i=0;i<2;i++)assert.ok(await page.getByRole('checkbox',{name:`Select ${prefix} ${i} (copy)`,exact:true}).isChecked());
 for(let i=0;i<2;i++)assert.ok(!(await page.getByRole('checkbox',{name:`Select ${prefix} ${i}`,exact:true}).isChecked()));
 await click('Set to final');await page.getByText('2 cards changed to final.',{exact:true}).waitFor();
 await click('Delete selected');
 const modal=page.getByRole('alertdialog');await modal.waitFor();assert.ok((await modal.innerText()).includes(prefix+' 0 (copy)'));
 await modal.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE slug LIKE $1',[slugPrefix+'%'])).rows[0].n,4);
 await page.screenshot({path:'/tmp/dino-bulk-editor.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 const aside=await page.getByRole('complementary',{name:'Bulk card actions'}).boundingBox();const list=await page.getByRole('region',{name:'Card list'}).boundingBox();assert.ok(aside.y<list.y&&aside.x+aside.width<=390);
 await page.screenshot({path:'/tmp/dino-bulk-mobile.png',fullPage:true});
 await click('Delete selected');await modal.getByRole('button',{name:'Delete 2 cards',exact:true}).click();await page.getByText('2 cards deleted.',{exact:true}).waitFor();assert.equal(await listRegion.getByRole('checkbox',{checked:true}).count(),0);
 assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE slug LIKE $1',[slugPrefix+'%'])).rows[0].n,2);
 for(let i=0;i<2;i++)await page.getByRole('checkbox',{name:`Select ${prefix} ${i}`,exact:true}).check();
 await db.query('UPDATE cards SET rules_text=$1 WHERE id=$2',['Another designer edited this.',sourceIds[1]]);
 await click('Set to final');await page.getByRole('alert').filter({hasText:'A selected card changed'}).waitFor();
 assert.equal((await db.query('SELECT count(*)::int n FROM cards WHERE id=ANY($1::uuid[]) AND status=$2',[sourceIds,'playtest'])).rows[0].n,2);
 assert.equal(await listRegion.getByRole('checkbox',{checked:true}).count(),0);
 await page.getByRole('checkbox',{name:`Select ${prefix} 0`,exact:true}).check();
 await page.getByRole('link',{name:prefix+' 0',exact:true}).click();await page.waitForURL('**/editor/'+slugPrefix+'-0');
 await page.getByRole('button',{name:'final',exact:true}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('p')].some(p=>p.textContent.includes('Status:')&&p.textContent.includes('final')));
 await click('Save version');
 await page.getByRole('link',{name:'Editor',exact:true}).click();await page.waitForURL('**/editor');assert.equal(await listRegion.getByRole('checkbox').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: selection toggle/all/clear, status and unchanged skips, copy selection, delete confirmation/cancel, mobile layout, stale rejection, selection reset, single-card status and manual version compatibility.');
}finally {
 await cleanupEditorFixtures();
 await browser.close();await db.query('DELETE FROM cards WHERE slug LIKE $1',[slugPrefix+'%']);await db.query('DELETE FROM users WHERE id=$1',[user]);await db.end();
}
