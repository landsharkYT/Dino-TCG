import data from "./official-feature-data.json";

export type OfficialFeature = Readonly<{
  slug: string;
  label: string;
  behaviorText: string;
  valueSupported: boolean;
}>;

export const OFFICIAL_FEATURE_SOURCE = { path: data.source };
export const OFFICIAL_FEATURES: readonly OfficialFeature[] = data.features;

const bySlug = new Map(OFFICIAL_FEATURES.map(feature => [feature.slug, feature]));

export function getOfficialFeature(slug: string): OfficialFeature | undefined {
  return bySlug.get(slug);
}

type FeatureMetadata = {
  slug: string;
  behaviorText?: string | null;
  valueSupported?: boolean;
};

type EffectiveMetadata = {
  behaviorText: string | null;
  valueSupported: boolean;
};

export function applyOfficialFeature<T extends FeatureMetadata>(
  feature: T,
): Omit<T, keyof EffectiveMetadata> & EffectiveMetadata {
  const official = getOfficialFeature(feature.slug);
  return {
    ...feature,
    behaviorText: official?.behaviorText ?? feature.behaviorText ?? null,
    valueSupported: official?.valueSupported ?? feature.valueSupported ?? false,
  };
}
