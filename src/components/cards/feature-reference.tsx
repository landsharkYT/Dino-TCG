import { canonicalFeatureOrder } from "@/lib/feature-order";

type ReferenceFeature = {
  slug: string;
  name: string;
  kind: string;
  group: string | null;
  value: number | null;
  behaviorText: string | null;
};

export function FeatureReference({ features }: { features: readonly ReferenceFeature[] }) {
  const definitions = canonicalFeatureOrder(features).filter(feature => feature.behaviorText);
  if (!definitions.length) return null;
  return (
    <section className="mt-6 border-t border-line pt-4" aria-labelledby="feature-reference-heading">
      <h2 id="feature-reference-heading" className="text-sm font-semibold text-ink">Keyword reference</h2>
      <dl className="mt-3 space-y-3">
        {definitions.map(feature => (
          <div key={feature.slug}>
            <dt className="text-sm font-medium text-ink">
              {feature.name}{feature.value != null ? ` ${feature.value}` : ""}
            </dt>
            <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed text-mute">{feature.behaviorText}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
