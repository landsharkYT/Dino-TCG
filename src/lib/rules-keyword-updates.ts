import type { FeatureDTO } from './schemas';
import { applyOfficialFeature } from './official-features';

export const RULES_KEYWORD_UPDATES = ([
  {
    slug: 'bleed', name: 'Bleed', kind: 'keyword', group: null,
    behaviorText: null,
    valueSupported: false, aliases: [],
  },
  {
    slug: 'runner', name: 'Runner', kind: 'keyword', group: null,
    behaviorText: null,
    valueSupported: false, aliases: [],
  },
  {
    slug: 'amphibious', name: 'Amphibious', kind: 'keyword', group: null,
    behaviorText: null,
    valueSupported: false, aliases: [],
  },
] satisfies FeatureDTO[]).map(applyOfficialFeature);
