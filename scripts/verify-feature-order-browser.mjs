import { createEditorFixture, cleanupEditorFixtures } from "./fixtures/editor-account.mjs";
import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {canonicalFeatureOrder} from '../src/lib/feature-order.ts';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const origin=process.env.DINO_TEST_ORIGIN??'http://127.0.0.1:3109/dino-tcg';
if(!['localhost','127.0.0.1'].includes(new URL(origin).hostname)||!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname))throw Error('Only verify the local app and database.');
function csvRows(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let index=0;index<text.length;index++){
  const char=text[index];
  if(char==='"'){if(quoted&&text[index+1]==='"'){cell+='"';index++;}else quoted=!quoted;}
  else if(!quoted&&char===','){row.push(cell);cell='';}
  else if(!quoted&&char==='\n'){row.push(cell);rows.push(row);row=[];cell='';}
  else cell+=char;
 }
 if(cell||row.length){row.push(cell);rows.push(row);}return rows;
}
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1});let browser;const sessions=new Set();
try{
 const user={id:randomUUID()};
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});const context=await browser.newContext();
 await context.addCookies((await createEditorFixture({userId:user.id,baseURL:origin})).cookies);
 const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(request.url().endsWith('/api/editor-session')){try{const body=request.postDataJSON();if(body.sessionId)sessions.add(body.sessionId);}catch{}}});
 await page.goto(origin+'/editor/new');
 const traitSearch=page.getByRole('searchbox',{name:'Search traits'});await traitSearch.waitFor();
 const traits=traitSearch.locator('..');const keywords=page.getByRole('searchbox',{name:'Search keywords'}).locator('..');
 const traitLabels=await traits.locator('label').allTextContents();
 assert.ok(traitLabels.findIndex(label=>label.trim()==='Herbivore')<traitLabels.findIndex(label=>label.trim()==='Endotherm'));
 assert.ok(traitLabels.findIndex(label=>label.trim()==='Endotherm')<traitLabels.findIndex(label=>label.trim()==='Aquatic'));
 for(const feature of ['Flying','Endotherm','Herbivore'])await traits.getByText(feature,{exact:true}).click();
 for(const feature of ['Venomous','Haste','Bone Collector'])await keywords.getByText(feature,{exact:true}).click();
 await keywords.locator('label').filter({hasText:'Venomous'}).locator('input[type="number"]').fill('2');
 const lines=async()=>({traits:await page.locator('[data-card-text="traits"]').textContent(),keywords:await page.locator('[data-card-text="keywords"]').textContent()});
 const first=await lines();assert.equal(first.traits,'Herbivore, Endotherm, Flying');assert.equal(first.keywords,'Bone Collector, Haste, Venomous 2');
 await keywords.getByText('Haste',{exact:true}).click();await keywords.getByText('Haste',{exact:true}).click();assert.deepEqual(await lines(),first);
 await traitSearch.fill('Herb');assert.equal(await keywords.locator('label').count()>1,true);await traitSearch.fill('');
 const backupResponse=await page.request.get(origin+'/api/export/backup');assert.equal(backupResponse.status(),200);const backup=await backupResponse.json();
 const response=await page.request.get(origin+'/api/export/csv');assert.equal(response.status(),200);const [header,...rows]=csvRows(await response.text());
 const index=header.indexOf('Features');assert.ok(index>=0);const slugs=header.indexOf('slug');
 const definitions=new Map(backup.features.map(feature=>[feature.slug,feature]));
 for(const card of backup.cards){
  const expected=canonicalFeatureOrder(card.features.map(link=>({...definitions.get(link.slug),...link,name:definitions.get(link.slug)?.name??link.slug}))).map(feature=>feature.name+(feature.value!=null?' '+feature.value:'')).join('; ');
  const row=rows.find(row=>row[slugs]===card.slug);assert.ok(row);assert.equal(row[index],expected);
 }
 assert.deepEqual(errors,[]);console.log(`PASS: live editor checkbox/category order, reversed selection and reselection, attached numeric values, independent search, and actual CSV ordering for ${rows.length} cards. No card saves or data rewrites.`);
}finally{await cleanupEditorFixtures();if(browser)await browser.close();if(sessions.size)await pool.query('delete from editor_art_sessions where id=any($1::uuid[])',[[...sessions]]);await pool.end();}
