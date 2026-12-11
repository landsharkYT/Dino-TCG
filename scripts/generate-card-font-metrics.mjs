import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const output='src/lib/card-font-metrics.json';
const original=JSON.parse(await readFile(output,'utf8'));
const times=process.env.TIMES_FONT_DIR ?? '.data/font-previews';
const definitions=[['TimesMeasure',times,['Times.TTF','Timesbd.TTF','Timesi.TTF']],['TinosMeasure','public/fonts/tinos',['Tinos-Regular.woff2','Tinos-Bold.woff2','Tinos-Italic.woff2']]];
const styles=[['regular','400','normal'],['bold','700','normal'],['italic','400','italic']];
const faces=[];
for(const [family,folder,files] of definitions)for(const [index,[,weight,style]] of styles.entries()){
 const file=resolve(folder,files[index]);await readFile(file);
 faces.push(`@font-face{font-family:${family};src:url('${pathToFileURL(file).href}');font-weight:${weight};font-style:${style}}`);
}
await mkdir('.data/card-typography',{recursive:true});
const html=resolve('.data/card-typography/measure.html');await writeFile(html,`<!doctype html><style>${faces.join('')}</style>`);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const page=await browser.newPage();await page.goto(pathToFileURL(html).href);
 const metrics=await page.evaluate(async({original,styles})=>{
  const tables={};
  for(const [style,weight,slant] of styles){
   const faces=[];
   for(const family of ['TimesMeasure','TinosMeasure']){
    const declaration=`${slant} ${weight} 1000px ${family}`;
    if(!(await document.fonts.load(declaration)).length)throw Error('Missing font: '+family);
    const ctx=document.createElement('canvas').getContext('2d');ctx.font=declaration;
    faces.push(Object.fromEntries(Object.keys(original[style]).map(char=>[char,Math.ceil(ctx.measureText(char).width)])));
   }
   tables[style]=Object.fromEntries(Object.keys(original[style]).map(char=>[char,Math.max(...faces.map(table=>table[char]))]));
  }
  return tables;
 },{original,styles});
 if(process.argv.includes('--check')){assert.deepEqual(metrics,original);console.log('PASS: Checked-in glyph widths match the larger Times/Tinos measurement for every supported style.');}
 else{await writeFile(output,JSON.stringify(metrics));console.log('Generated shared Times/Tinos card metrics.');}
}finally{await browser.close();}
