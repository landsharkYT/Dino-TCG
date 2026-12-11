import React from 'react';
import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { type CardPattern } from '../src/lib/card-patterns';
import { FaceLayer, type CardFace } from '../src/components/cards/card-face';

// Offline implementation sheet using the runtime pattern catalog. No database access.
const directory = 'docs/art/pattern-proposals';
const approvedCorners = readFileSync('docs/art/card-corner-preview.html', 'utf8');
const art = approvedCorners.match(/href="(data:image\/jpeg;base64,[^"]+)"/)?.[1];
if (!art) throw new Error('The existing comparison artwork is required.');
const fixture: CardFace = {
  name:'Gallimimus', cardType:'dinosaur', biomassCost:3, artUrl:art,
  rulesText:'This dinosaur can migrate for free once per turn.',
  features:[{name:'Herbivore',kind:'trait'},{name:'Feeder',kind:'keyword'},{name:'Haste',kind:'keyword'}],
  dinosaur:{hp:4,atk:1,def:1,size:5,speciesName:'Gallimimus bullatus',familyName:'Ornithomimid'},
};
const patterns = [
  {name:'Amphibious',file:'amphibious',color:'#2f7d4f',description:'Wetland shoreline'},
  {name:'Ectotherm',file:'ectotherm',color:'#b98a2f',description:'Scorching desert'},
  {name:'Endotherm',file:'endotherm',color:'#2f7d93',description:'Tundra blizzard'},
] satisfies {name:string;file:CardPattern;color:string;description:string}[];
const asset = (file:string,mime:string) => `data:${mime};base64,${readFileSync(file).toString('base64')}`;
const fontCss = ['Regular','Bold','Italic','BoldItalic'].map((name,index)=>`@font-face{font-family:'Dino Tinos';src:url(${asset(`public/fonts/tinos/Tinos-${name}.woff2`,'font/woff2')});font-weight:${index%2?700:400};font-style:${index>1?'italic':'normal'}}`).join('');
function card(pattern:typeof patterns[number],index:number,uniform:boolean) {
  let svg = renderToStaticMarkup(<FaceLayer card={{...fixture,color:uniform?'#2f7d4f':pattern.color,cardPattern:pattern.file}} uid={`pattern-proposal-${uniform?'uniform':'thematic'}-${index}`}/>);
  svg=svg.replace(/href="([^"]+)"/g,(match,url:string)=>{
    if(url.startsWith('data:')) return match;
    const relative = url.replace(/^\/dino-tcg\//,'').replace(/^\//,'');
    return `href="${asset('public/'+relative,relative.endsWith('.svg')?'image/svg+xml':'image/webp')}"`;
  });
  return `<figure><figcaption>${pattern.name}</figcaption>${svg}</figure>`;
}
const plates = patterns.map(pattern=>`<figure><figcaption>${pattern.name}<small>${pattern.description}</small></figcaption><img src="${asset(`public/card-patterns/${pattern.file}.webp`,'image/webp')}" alt="${pattern.description} painted texture"></figure>`).join('');
writeFileSync(`${directory}/preview.html`,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Approved card patterns</title><style>${fontCss}*{box-sizing:border-box}body{margin:0;padding:24px;background:#292e34;color:#eee;font:14px/1.5 Arial,sans-serif}h1{font-size:22px;margin:0 0 8px}h2{font-size:17px;margin:24px 0 12px}p{margin:0 0 18px;color:#c5c9cc;max-width:1000px}.row{display:flex;gap:24px;width:max-content}figure{margin:0;width:360px}figcaption{font-weight:bold;font-size:16px;margin:0 0 10px}small{display:block;font-weight:normal;font-size:13px;color:#bbc1c6}svg,img{display:block;width:100%;height:auto}.plates figure{width:240px}details{margin-top:24px}summary{cursor:pointer;margin-bottom:16px}</style></head><body><h1>Approved card patterns</h1><p>Implemented locally. Existing renderer, 45% pattern opacity, and the same Gallimimus fixture throughout. The headings identify the decorative pattern; they do not assign a trait or change this card.</p><h2>On cards</h2><div class="row" id="cards">${patterns.map((p,i)=>card(p,i,false)).join('')}</div><h2>Full textures</h2><div class="row plates" id="textures">${plates}</div><details><summary>Compare all three on the same green frame</summary><div class="row" id="uniform">${patterns.map((p,i)=>card(p,i,true)).join('')}</div></details></body></html>`);
console.log(`Wrote ${directory}/preview.html with six real-renderer fixtures and three texture plates.`);
