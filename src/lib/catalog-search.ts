import { CARD_TYPES } from "./schemas";
import { displayTribe } from "./card-tribes";

export type CardType = typeof CARD_TYPES[number];
export type FilterState = Partial<Record<"q" | "costMin" | "costMax" | "sizeMin" | "sizeMax" | "sort" | "dir" | "page" | "pageSize", string>> & {
  type?: CardType[];
  feature?: string[];
  excludeFeature?: string[];
  tribe?: string[];
  excludeTribe?: string[];
  tagMatch?: "all" | "any";
};
export type SearchOptions = {
  features: { slug: string; name: string; kind: string; aliases?: string[] }[];
  families: { slug: string; name: string }[];
};
export type SearchParams = Record<string, string | string[] | undefined>;
export const textParam = (value: string | string[] | undefined) => typeof value === "string" ? value : undefined;
const values = (value: string | string[] | undefined) => value === undefined ? [] : Array.isArray(value) ? value : [value];
const unique = (items: string[]) => [...new Set(items)];
const key = (value: string) => value.trim().toLowerCase();
const typeFor = (value: string): CardType | undefined => CARD_TYPES.find(type =>
  [type, type === "phenomenon" ? "phenomena" : `${type}s`].includes(key(value)));

export function browseParams(filters: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (Array.isArray(value)) value.forEach(item => params.append(name, item));
    else if (value) params.set(name, value);
  }
  if (filters.type !== undefined) params.set("typesSet", "1");
  return params;
}
export function buildBrowseHref(filters: FilterState, extra: FilterState = {}) {
  const query = browseParams({ ...filters, ...extra }).toString();
  return query ? `/cards?${query}` : "/cards";
}

function tokens(query: string): { values: { value: string; literal: boolean }[]; error?: string } {
  const result: { value: string; literal: boolean }[] = [];
  let value = "", quoted = false, literal = false, started = false;
  for (const char of query) {
    if (char === '"') {
      if (!started) literal = true;
      quoted = !quoted;
      started = true;
    } else if (/\s/u.test(char) && !quoted) {
      if (started) result.push({ value, literal });
      value = ""; literal = false; started = false;
    } else { value += char; started = true; }
  }
  if (quoted) return { values: [], error: "Missing closing quotation mark." };
  if (started) result.push({ value, literal });
  return { values: result };
}

export function parseCatalogSearch(params: SearchParams, options: SearchOptions): { filters: FilterState; errors: string[]; searchText: string } {
  const errors: string[] = [];
  const filters: FilterState = {
    q: textParam(params.q), costMin: textParam(params.costMin), costMax: textParam(params.costMax),
    sizeMin: textParam(params.sizeMin), sizeMax: textParam(params.sizeMax),
    sort: textParam(params.sort), dir: textParam(params.dir), pageSize: textParam(params.pageSize),
    tagMatch: params.tagMatch === "any" ? "any" : "all",
    feature: [], excludeFeature: [], tribe: [], excludeTribe: [],
  };
  const featureFor = (value: string) => options.features.find(feature =>
    [feature.slug, feature.name, ...(feature.aliases ?? [])].some(alias => key(alias) === key(value)));
  const tribeFor = (value: string) => options.families.find(tribe =>
    [tribe.slug, tribe.name].some(alias => key(alias) === key(displayTribe(value))));
  const selectedTypes: CardType[] = [];
  const typesProvided = params.type !== undefined || params.typesSet === "1";
  for (const value of values(params.type)) {
    const type = typeFor(value);
    if (type) { if (!selectedTypes.includes(type)) selectedTypes.push(type); }
    else errors.push(`Unknown card type: ${value}.`);
  }
  filters.type = typesProvided ? selectedTypes : [...CARD_TYPES];
  const includes: Record<"feature" | "tribe", string[]> = { feature: [], tribe: [] };
  const excludes: Record<"feature" | "tribe", string[]> = { feature: [], tribe: [] };
  function addFeature(value: string, negative: boolean) {
    const feature = featureFor(value);
    if (!feature) errors.push(`Unknown trait or keyword: ${value}.`);
    else (negative ? excludes.feature : includes.feature).push(feature.slug);
  }
  function addTribe(value: string, negative: boolean) {
    const tribe = tribeFor(value);
    if (!tribe) errors.push(`Unknown tribe: ${value}.`);
    else (negative ? excludes.tribe : includes.tribe).push(tribe.slug);
  }
  values(params.feature).forEach(value => addFeature(value, false));
  values(params.excludeFeature).forEach(value => addFeature(value, true));
  values(params.tribe ?? params.family).forEach(value => addTribe(value, false));
  values(params.excludeTribe).forEach(value => addTribe(value, true));
  const parsed = tokens(filters.q ?? "");
  if (parsed.error) errors.push(parsed.error);
  const plain: string[] = [], literalText: string[] = [], positiveTypes: CardType[] = [], negativeTypes: CardType[] = [];
  for (const token of parsed.values) {
    if (token.literal) { plain.push(`"${token.value}"`); literalText.push(token.value); continue; }
    const negative = token.value.startsWith("-");
    const value = negative ? token.value.slice(1) : token.value;
    const explicit = /^(type|tag|tribe):(.*)$/iu.exec(value);
    if (explicit) {
      const field = explicit[1].toLowerCase(), target = explicit[2];
      if (!target) { errors.push(`Enter a value after ${field}:.`); continue; }
      if (field === "tag") addFeature(target, negative);
      else if (field === "tribe") addTribe(target, negative);
      else {
        const type = typeFor(target);
        if (!type) errors.push(`Unknown card type: ${target}.`);
        else (negative ? negativeTypes : positiveTypes).push(type);
      }
    } else if (negative && typeFor(value)) {
      const type = typeFor(value);
      if (type) negativeTypes.push(type);
    } else if (negative && featureFor(value)) addFeature(value, true);
    else { plain.push(token.value); literalText.push(token.value); }
  }
  for (const type of positiveTypes) {
    if (negativeTypes.includes(type) || !filters.type.includes(type)) {
      errors.push(`${type[0].toUpperCase() + type.slice(1)} is both included and excluded.`);
    }
  }
  if (positiveTypes.length) filters.type = filters.type.filter(type => positiveTypes.includes(type));
  filters.type = filters.type.filter(type => !negativeTypes.includes(type));
  for (const category of ["feature", "tribe"] as const) {
    const positive = unique(includes[category]), negative = unique(excludes[category]);
    for (const slug of positive.filter(slug => negative.includes(slug))) {
      const name = category === "feature" ? options.features.find(item => item.slug === slug)?.name : options.families.find(item => item.slug === slug)?.name;
      errors.push(`${name ?? slug} is both included and excluded.`);
    }
    if (category === "feature") { filters.feature = positive; filters.excludeFeature = negative; }
    else { filters.tribe = positive; filters.excludeTribe = negative; }
  }
  filters.q = errors.length ? textParam(params.q) : plain.join(" ");
  return { filters, errors: unique(errors), searchText: literalText.join(" ") };
}
