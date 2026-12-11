import { canonicalFeatureOrder, isTraitFeature } from './feature-order';
import { displayTribe } from './card-tribes';
import metrics from './card-font-metrics.json';
import type { CardFace } from '@/components/cards/card-face';

type Style = keyof typeof metrics;
export function textWidth(text: string, size: number, style: Style = 'regular') {
  const widths: Record<string, number> = metrics[style];
  return [...text].reduce((sum, char) => sum + (widths[char] ?? 1100), 0) * size / 1000 * 1.035;
}
export function wrapCardText(text: string, size: number, style: Style = 'regular'): string[] {
  if (!text) return [];
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, size, style) <= 646) { line = candidate; continue; }
      if (line) { lines.push(line); line = ''; }
      for (const char of word) {
        if (line && textWidth(line + char, size, style) > 646) { lines.push(line); line = ''; }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}
function fitSingle(text: string, max: number, min: number, style: Style, width: number) {
  let size = max;
  while (size > min && textWidth(text, size, style) > width) size -= 0.5;
  return { size, overflow: textWidth(text, size, style) > width };
}
export function cardTextLayout(card: CardFace) {
  const title = fitSingle(card.name, 40, 28, 'bold', 582);
  const species = card.dinosaur?.speciesName ?? '';
  const family = displayTribe(card.dinosaur?.familyName ?? '');
  const metadataWidth = (size: number) => textWidth(species, size, 'italic') + textWidth(family, size) + (species && family ? 24 : 0);
  let subtitleSize = 22;
  while (subtitleSize > 18 && metadataWidth(subtitleSize) > 666) subtitleSize -= 0.5;
  const subtitle = { size: subtitleSize, overflow: metadataWidth(subtitleSize) > 666 };
  const dinosaur = card.cardType === 'dinosaur' && !!card.dinosaur;
  const typeY = dinosaur ? 610 : 650;
  const bound = dinosaur ? 908 : 1002;
  const orderedFeatures = canonicalFeatureOrder(card.features ?? []);
  const featureText = (trait: boolean) => orderedFeatures.filter(f => isTraitFeature(f) === trait).map(f => f.name + (f.value != null ? ` ${f.value}` : '')).join(', ');
  const bodyAt = (size: number, density = 0, flavorDensity = 0) => {
    const perLine = size * 34 / 26;
    const flavorSize = size;
    const flavorStep = perLine;
    const traitLines = wrapCardText(featureText(true), size);
    const keywordLines = wrapCardText(featureText(false), size);
    const featureCount = traitLines.length + keywordLines.length;
    const rulesY = typeY + perLine + featureCount * perLine + (featureCount ? (58 - 32 * density) * size / 26 : 0);
    const rulesLines = wrapCardText(card.rulesText ?? '', size);
    const flavorLines = wrapCardText(card.flavorText ?? '', flavorSize, 'italic');
    const flavorY = rulesY + rulesLines.length * perLine + (flavorLines.length ? (26 - 8 * flavorDensity) * size / 26 : 0);
    const bottom = flavorLines.length ? flavorY + (flavorLines.length - 1) * flavorStep + flavorSize * 0.25 : rulesLines.length ? rulesY + (rulesLines.length - 1) * perLine + size * 0.25 : typeY + featureCount * perLine + size * 0.25;
    const dividerY = rulesY - perLine;
    return { dividerY, density, flavorDensity, size, perLine, flavorSize, flavorStep, traitLines, keywordLines, featureCount, rulesY, rulesLines, flavorLines, flavorY, bottom };
  };
  let body = bodyAt(26);
  for (let step = 1; body.bottom > bound && step <= 8; step++) body = bodyAt(26, step / 8);
  for (let step = 1; body.bottom > bound && step <= 8; step++) body = bodyAt(26, 1, step / 8);
  while (body.bottom > bound && body.size > 22) body = bodyAt(body.size - 0.5, 1, 1);
  const overflow: string[] = [];
  if (title.overflow) overflow.push('Name');
  if (subtitle.overflow) overflow.push('Species and tribe');
  if (body.bottom > bound) overflow.push('Traits, keywords, rules and flavor text');
  return { title, subtitle, species, family, typeY, ...body, overflow };
}
export function textOverflowMessage(card: CardFace): string | null {
  const overflow = cardTextLayout(card).overflow;
  return overflow.length ? `${overflow.join('; ')} cannot fit at the smallest readable size. Shorten the text before saving.` : null;
}
