export type OrderedFeature = {
  name: string;
  kind?: string;
  group?: string | null;
  slug?: string;
  value?: string | number | null;
};

export const isTraitFeature = (feature: Pick<OrderedFeature, 'kind'>) => feature.kind === 'trait' || feature.kind === 'both';
const names = new Intl.Collator('en', { sensitivity: 'base' });
const category = (feature: OrderedFeature) => !isTraitFeature(feature) ? 3 : feature.group === 'diet' ? 0 : feature.group === 'thermoregulation' ? 1 : 2;
const compareExact = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function canonicalFeatureOrder<T extends OrderedFeature>(features: readonly T[]): T[] {
  return [...features].sort((a, b) => category(a) - category(b)
    || names.compare(a.name, b.name)
    || compareExact(a.name, b.name)
    || compareExact(a.slug ?? '', b.slug ?? '')
    || compareExact(String(a.value ?? ''), String(b.value ?? '')));
}
