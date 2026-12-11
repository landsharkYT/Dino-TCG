import * as React from "react";
import { readFileSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import { FaceLayer, type CardFace } from "../src/components/cards/card-face";
import { CARD_PATTERNS } from "../src/lib/card-patterns";

Object.assign(globalThis, { React });
const [fixturePath, artworkPath] = process.argv.slice(2);
if (!fixturePath || !artworkPath) throw new Error("Pass the read-only Acrocanthosaurus observation and a local artwork copy.");
const artwork = artworkPath === "--approved-art"
  ? readFileSync("docs/art/card-outer-corner-preview.html", "utf8").match(/href="(data:image\/jpeg;base64,[^"]+)"/)?.[1]
  : `data:image/jpeg;base64,${readFileSync(artworkPath).toString("base64")}`;
if (!artwork) throw new Error("The approved preview has no embedded JPEG artwork.");
const source = z.object({
  name: z.string(), biomassCost: z.number(), cardColor: z.string(), cardPattern: z.enum(CARD_PATTERNS),
  artCrop: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
  rulesText: z.string().nullable(), flavorText: z.string().nullable(),
  dinosaur: z.object({ hp: z.number(), atk: z.number(), def: z.number(), size: z.number(), species: z.string() }),
}).parse(JSON.parse(readFileSync(fixturePath, "utf8")));
const card: CardFace = {
  name: source.name, biomassCost: source.biomassCost, cardType: "dinosaur",
  color: source.cardColor, cardPattern: source.cardPattern,
  artUrl: artwork,
  artCrop: source.artCrop, artSize: { w: 602, h: 401 },
  rulesText: source.rulesText, flavorText: source.flavorText,
  dinosaur: { ...source.dinosaur, speciesName: source.dinosaur.species, familyName: "Allosaurs" },
  features: [{ name: "Carnivore", kind: "trait", group: "diet" }, { name: "Apex", kind: "keyword" }, { name: "Hunter", kind: "keyword" }],
};
const fonts = ["Regular", "Bold", "Italic", "BoldItalic"].map((name, index) =>
  `@font-face{font-family:'Dino Tinos';src:url(data:font/woff2;base64,${readFileSync(`public/fonts/tinos/Tinos-${name}.woff2`).toString("base64")});font-weight:${index % 2 ? 700 : 400};font-style:${index > 1 ? "italic" : "normal"}}`).join("");
function figure(proposed: boolean) {
  let svg = renderToStaticMarkup(<FaceLayer card={card} uid={proposed ? "zoom-proposed" : "zoom-current"} className="card-svg" />);
  if (proposed) {
    svg = svg.replace(/<(circle|text)\b[^>]*data-card-biomass="[^"]+"[^>]*>/g, tag =>
      tag.replace(/\b(cx|x)="[^"]+"/, '$1="668"')
        .replace(/\bcy="[^"]+"/, 'cy="90"')
        .replace(/\by="[^"]+"/, `y="${90 + (card.biomassCost >= 10 ? 38 : 42) * 0.36}"`));
    svg = svg.replace(/<text\b[^>]*data-card-text="(species|family)"[^>]*>/g, tag => tag.replace(/\by="[^"]+"/, 'y="156"'));
  }
  svg = svg.replace(/href="([^"]+)"/g, (match, url: string) => {
    if (url.startsWith("data:")) return match;
    const path = "public/" + url.replace(/^\/dino-tcg\//, "").replace(/^\//, "");
    const mime = path.endsWith(".svg") ? "image/svg+xml" : "image/webp";
    return `href="data:${mime};base64,${readFileSync(path).toString("base64")}"`;
  });
  return `<figure data-treatment="${proposed ? "proposed" : "current"}"><figcaption>${proposed ? "Proposed header" : "Current header"}</figcaption><div class="card-wrap">${svg}</div></figure>`;
}
const output = process.argv[4] ?? "docs/art/card-zoom-header-preview.html";
writeFileSync(output, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Card header alignment preview</title><style>${fonts}
:root{--font-card-fallback:'Dino Tinos'}*{box-sizing:border-box}body{margin:0;padding:24px;background:#292e34;color:#edece8;font:14px Arial,sans-serif}h1{font-size:22px;margin:0 0 8px}p{max-width:800px;color:#c5c7c9;line-height:1.5;margin:0 0 20px}.cards{display:flex;gap:24px;width:max-content}figure{width:360px;margin:0}figcaption{margin-bottom:12px}.card-wrap{width:100%;position:relative;aspect-ratio:750/1050}.card-svg{position:absolute;inset:0;display:block;width:100%;height:100%}</style></head><body><h1>Card header alignment</h1><p>Preview only. The proposed badge aligns with the name and shares the tribe's right edge. The metadata row moves down slightly to keep a gap below the badge. Artwork, fonts, colors, border treatment and text panels are unchanged. The Firefox zoom investigation is separate.</p><main class="cards">${figure(false)}${figure(true)}</main></body></html>`);
console.log(`Wrote ${output}`);
