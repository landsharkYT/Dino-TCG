import React from 'react';
import { readFileSync, writeFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaceLayer, type CardFace } from '../src/components/cards/card-face';

// Preview fixture only. Does not read or write the card database.
const artFile = process.argv[2];
if (!artFile) throw new Error('Pass a local copy of the existing Gallimimus artwork.');
const art = `data:image/jpeg;base64,${readFileSync(artFile).toString('base64')}`;
const card: CardFace = {
  name: 'Gallimimus', cardType: 'dinosaur', biomassCost: 3,
  color: '#2f7d4f', cardPattern: 'herbivore', artUrl: art,
  rulesText: 'This dinosaur can migrate for free once per turn.',
  flavorText: '', features: [{name:'Herbivore',kind:'trait'}, {name:'Feeder',kind:'keyword'}, {name:'Haste',kind:'keyword'}],
  dinosaur: {hp:4,atk:1,def:1,size:5,speciesName:'Gallimimus bullatus',familyName:'Ornithomimid'},
};
const fonts = ['Regular','Bold','Italic','BoldItalic'].map((name,index)=>`@font-face{font-family:'Dino Tinos';src:url(data:font/woff2;base64,${readFileSync(`public/fonts/tinos/Tinos-${name}.woff2`).toString('base64')});font-weight:${index%2 ? 700:400};font-style:${index>1?'italic':'normal'}}`).join('');
function render(proposed: boolean, full: boolean, index: number) {
  let svg = renderToStaticMarkup(<FaceLayer card={card} uid={`corner-${index}`} variant={full?'full':'standard'}/>);
  if(!proposed) {
    // Reconstruct the previous corners for comparison; the proposed column is the live renderer.
    svg = svg.replace(/<rect\b[^>]*>/g, tag => {
      const attr = (name: string) => tag.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1];
      const x=Number(attr('x')), y=Number(attr('y')), width=Number(attr('width'));
      if(!full && ((x===28 && y===172) || (x===24 && y===168))) return tag.replace(/rx="[^"]+"/, `rx="${x===28?14:18}"`);
      const isStandardRules = x===32 && width===686;
      const isStandardStats = x===20 && y===934;
      const isFullBacking = full && x===14 && width===722;
      if(isStandardRules || isStandardStats || isFullBacking) {
        const radius = isStandardStats ? 13 : isFullBacking && y===900 ? 16 : 18;
        return tag.replace(/rx="[^"]+"/, `rx="${radius}"`);
      }
      return tag;
    });
  }
  svg=svg.replace(/href="([^"]+)"/g,(match,url:string)=>{
    if(url.startsWith('data:'))return match;
    const path='public/'+url.replace(/^\/dino-tcg\//,'').replace(/^\//,'');
    const mime=path.endsWith('.svg')?'image/svg+xml':'image/webp';
    return `href="data:${mime};base64,${readFileSync(path).toString('base64')}"`;
  });
  return `<figure><figcaption>${proposed?'Proposed':'Current'} · ${full?'full art':'standard'}</figcaption>${svg}</figure>`;
}
const output = process.argv[3] ?? 'docs/art/card-corner-preview.html';
writeFileSync(output,`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Card corner comparison</title><style>${fonts}*{box-sizing:border-box}body{margin:0;padding:24px;background:#292e34;color:#ecebe5;font:14px Arial}h1{font-size:21px;margin:0 0 8px}p{color:#bbc0c3;margin:0 0 22px}.row{display:flex;gap:28px;margin-bottom:28px;width:max-content}figure{margin:0;width:400px}figcaption{margin-bottom:12px;font-size:15px}svg{display:block;width:100%;height:auto}</style></head><body><h1>Card corner comparison</h1><p>Square artwork · subtly rounded text panels · unchanged exterior and spacing. Preview only.</p><main><div class="row" id="standard">${render(false,false,0)}${render(true,false,1)}</div><div class="row" id="full">${render(false,true,2)}${render(true,true,3)}</div></main></body></html>`);
console.log(`Wrote self-contained ${output}`);
