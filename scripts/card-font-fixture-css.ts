export function cardFontFixtureCss(origin: string) {
  return [
    ['Regular', '400', 'normal'], ['Bold', '700', 'normal'],
    ['Italic', '400', 'italic'], ['BoldItalic', '700', 'italic'],
  ].map(([file, weight, style]) => `@font-face{font-family:'Dino Tinos';src:url('${origin}/fonts/tinos/Tinos-${file}.woff2');font-weight:${weight};font-style:${style}}`).join('');
}
