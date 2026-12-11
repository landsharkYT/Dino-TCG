# Card complexity and text budget

Status: approved spacing implemented locally on December 3, 2026. Production deployment remains separate. No card data was changed.

## Confirmed constraint

The owner wants a hard card-text limit to resist increasing per-card mechanics over time. The Oviraptor armor-lending proposal exceeds the current limit. Do not bypass this by shrinking the minimum readable type, enlarging the text area, clipping text, or adding an overflow exception for this card.

## Current implementation

`src/lib/card-text-layout.ts` fits traits, keywords, rules, and flavor text into the same body area. It first tries size 26 with normal spacing, then bounded divider padding reduction, then a smaller flavor-gap reduction. Font size decreases toward 22 only if both spacing ranges are insufficient. Saving is rejected if content still exceeds its bounds. Word count alone does not determine whether a card fits.

## Decision tree

- Preserve the existing physical text budget.
  - Decide how much of Oviraptor's current armor-lending behavior to retain.
  - Decide whether any explanatory clauses belong to genuinely shared rules.
  - Decide whether flavor text may be removed to accommodate mechanics.
- Decide whether a separate guideline for bespoke mechanical complexity is useful.
  - Do not equate shorter wording or a new keyword with fewer mechanics.
  - Do not impose a new numeric mechanics cap across the roster without owner agreement.

## Owner decisions

- Try precise shorter wording before changing Oviraptor's behavior.
- Unique behavior must remain understandable on the card. Do not introduce a one-off keyword just to conceal its explanation elsewhere.
- The owner rejected a separate flavor-removal feature. Flavor text is authored normally and removed manually when needed; the fitter must not hide or delete it.
- No separate one-bespoke-ability guideline or mechanics cap. Retain the existing text-fit constraint.

## Measured candidate

The candidate retaining the fixed current bonus, friendly same-biome target, Main Phase timing, expiry at the start of the next turn, source-leaves-play ending, and loss of Oviraptor's bonus fits the real `cardTextLayout` at size 23, above the unchanged minimum of 22. It uses the existing Omnivore, Bone Collector, and Scavenge entries and the cached card's existing flavor text. This is a fitter measurement, not a browser screenshot or a saved card update.

> Once per turn during your Main Phase, another dinosaur you control in this biome gains DEF equal to Oviraptor’s current Bone Collector bonus until the start of your next turn or Oviraptor leaves play. Oviraptor loses its Bone Collector bonus for that duration.

## Adaptive spacing interview

Oviraptor's wording was saved by the owner. The owner then identified excessive divider padding on long cards, especially Oviraptor and Leedsichthys, and requested an interview before changing rendering.

The current gap from the last feature baseline to the first rules baseline is about 92 SVG units at body size 26. At size 22 it is about 77.85 units. The divider is always 34 units above the first rules baseline, so its position within that gap is not proportional. The rules-to-flavor baseline gap is also larger than ordinary line spacing.

Preserve the minimum readable font, available text area, wording, and overflow rejection. No automatic flavor removal and no separate mechanics-count limit. The owner approved reducing divider padding before font size, then modestly reducing the flavor-section gap if needed. Any implementation must follow an approved rendered comparison and use the same geometry in rendering and save validation.

## Approved rendered comparison

The approval comparison was generated with isolated current/proposed renderers in a temporary directory. It transformed copies of the layout and divider calculation during bundling without modifying application source or connecting to a database. Its input was a read-only fixture with existing artwork embedded locally.

At size 26, the proposal reduces the additional feature/rules padding from 58 to a minimum of 26 units, in eight increments as needed. Only after exhausting that range may it reduce the additional flavor padding from 26 to 18 units. Font size decreases only if both bounded adjustments are insufficient. Ordinary line spacing is unchanged. The divider position is returned by the same experimental layout calculation.

The comparison uses observation `5f22bdd9c8417affe793997ae9b37837a07251e0546c8393dc38f6997f7a0369`. Both Oviraptor and Leedsichthys fit at size 24 instead of 23 and 22.5 respectively. Gallimimus remains size 26 with unchanged text positions. Flavor and rules text are retained verbatim.

Initial artifacts: `docs/art/card-spacing-preview.html`, `.png`, and `.json`. Chromium verified all six rendered cards for text bounds and identical content apart from wrapping. The final approved divider placement is described below.

The owner requested moving the divider closer to the keywords, leaving more space below it before rules text. `docs/art/card-spacing-divider-preview.html`, `.png`, and `.json` compare the previous proposal with this adjustment. At body size 24, the divider moves upward by approximately 7.38 SVG units; text positions, sizes, and contents remain identical. The short-card divider stays unchanged. Chromium confirmed these invariants. The owner approved this revision for implementation.

## Implementation and verification

The shared `cardTextLayout` now applies the approved bounded spacing policy. It also returns `dividerY`, placing the divider one ordinary line step above the rules baseline. The SVG uses that position directly. Preview and server save validation use this same function. Minimum body size remains 22 and the dinosaur text bound remains 908. No flavor text is removed automatically, and no database migration is required.

`scripts/card-spacing-preview.mjs /path/to/fixture.json` now renders the actual implementation in standard and full-art variants, without experimental transformations. Output defaults to `docs/art/card-spacing-implemented.html` and a JSON metrics file; the Chromium screenshot is `docs/art/card-spacing-implemented.png`. Approval HTML files remain frozen references.

- Chromium and Firefox: the three standard fixtures exactly match approved text content, font sizes, text bounds, and divider coordinates. The three full-art fixtures share their text geometry and fit within bounds.
- Read-only observation `5f22bdd9c8417affe793997ae9b37837a07251e0546c8393dc38f6997f7a0369`, exported December 3 at 12:01 a.m. Pacific: all 174 cards fit; four use compact spacing.
- Eleven focused layout, history, and ordering tests pass, including unchanged short-card spacing and continued rejection of excessive content. TypeScript and targeted ESLint pass.
- The spacing implementation initially exposed a pre-existing PDF-provenance failure. In the subsequent owner-requested fix, the official registry was regenerated from the current PDF, including Repair X. The full editor suite now passes all 41 tests; the provenance and exact-wording checks remain enabled.
