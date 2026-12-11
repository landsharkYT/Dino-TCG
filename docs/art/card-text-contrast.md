# Biomass and flavor text readability

Status: approved and implemented locally. The user approved the bone-rim mockup and requested implementation.

The user reported hard-to-read biomass numerals on bright custom badge colors and small faint flavor text. Screenshots show magenta, cyan and yellow badges, plus italic flavor text on textured standard cards. Existing approvals retain Times New Roman with Tinos fallback, matte colored frames, and an actual rendered preview before visual implementation.

## Current rendering

The biomass badge is an 80-unit diameter circle filled with the frame accent. Its numeral is white, bold 700, with a dark 1.6-unit stroke. Font sizes are 34 for one digit and 30 for two digits, approximately 16.3 and 14.4 CSS pixels on a 360-pixel card. Bright accent colors can weaken the white numeral's contrast. The outline adds another edge around small serif strokes.

Flavor text uses the shared card text color at 75% opacity, regular italic, at a nominal size of 22 units. It shrinks with body text to about 18.6 units, approximately 10.6 down to 8.9 CSS pixels on a 360-pixel card. Size, reduced opacity and thin italic strokes combine to make it difficult to read over texture.

These are separate presentation problems; replacing the chosen typeface is not a prerequisite.

## Accepted direction

- Keep the biomass circle flat and preserve its position and diameter. Derive a darker fill from the chosen card hue, use a larger bold white numeral, and remove the numeral outline. Compare against retaining a bright circle with automatically selected dark/light text, since that alternative changes numeral color between cards.
- Set flavor text to full opacity and the same readable size as rules text. Keep italic styling to distinguish flavor. Recalculate line wrapping and vertical fit; preserve wording and existing minimum readability limits. Report any newly overflowing cards rather than silently truncating or shrinking further.
- Show real-renderer previews before implementation, with bright cyan/magenta/yellow, neutral extremes, costs 1/3/7/12/99, long flavor text, and standard/full art at card database and small builder sizes. Verify Times and actual Tinos in Chromium 149 and newer Chrome, retaining geometricPrecision.

## Finish interaction

Source review also found that foil/gold/reverse sheen is rendered after text and may cover text regions. Standard patterned body backing is 78% opaque; non-patterned body backing is 32%; full-art black backing is 38%. A third independent proposal is to keep the sheen behind card text and the biomass numeral so finish animations cannot wash them out. This requires rendered checks of text as well as existing frame-color checks.

## Approval preview

The user accepted all three recommendations. The isolated candidate is [card-readability-preview.html](card-readability-preview.html), with [a first comparison](card-readability-preview-detail.png) and [all comparisons](card-readability-preview.png). It contains 11 before/after cases for magenta, cyan, yellow, white and black colors, costs 1/3/7/12/99, long flavor, 220-pixel builder cards, full art, and foil/gold/reverse finishes with a strong fixed sheen. Reference local Gallimimus artwork is reused; flavor examples are synthetic text, not saved edits.

The candidate uses a flat circle at the selected hue, saturation capped at 60%, and lightness 24%. Digits increase from 34/30 to 42/38 SVG units, remain white bold 700, and lose their outline. Flavor uses full text opacity, the rules text size, and the same baseline spacing, retaining regular italics. The fitter recalculates its wrapping and vertical budget. The finish is drawn before the backing and text layers, keeping both readable over the sheen.

No application files or saved cards were modified. Candidate sources and metrics are copied into ignored `.data/card-readability/` by `scripts/card-readability-preview.tsx`. The read-only local audit found zero overflows and zero new overflows across 48 local cards. The Pi catalog is separate and was not accessed.

`verify-card-readability-preview.mjs` checks actual fonts and images, candidate text bounds, full-opacity flavor matching rules size, no numeral stroke, measured numeral centering, sheen order, at least 6:1 white numeral contrast on the tested circles, and mobile page fit. Both preferred-font and CDP-verified custom Tinos paths are exercised in Chromium 149. TypeScript and targeted ESLint checks passed.

Reproduce using `node --import tsx scripts/card-readability-preview.tsx`, then `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/verify-card-readability-preview.mjs`. Optionally set `CHROME_BIN` to select another Chromium executable. The HTML opens directly from its current `docs/art/` location and has a button to force the bundled Tinos fallback.

Next step: user approval of the proposed appearance before application implementation.

## Bone-rim revision

The user requested a bone border on the proposed biomass badge. The revised mockup keeps its outside radius at 40 SVG units and the same center, adds the frame's fossil-bone texture and muted color tint as an inward four-unit rim, and reduces the dark center radius to 36. The rim is approximately 1.92 CSS pixels thick on a 360-pixel card. It is present on standard and full-art badges, while full art remains free of an outer card frame. Numeral size and position are unchanged from the preceding proposal.

The comparison HTML and images above now show this revision. All 11 cases passed font, asset, numeral contrast/centering, flavor-size, text-bound and sheen-order checks in Chromium 149 under preferred Times and actual Tinos. Rim checks verify radius, center alignment and texture reference. Targeted ESLint passed. Application rendering and saved cards remain unchanged pending visual approval.

## Implementation and verification

The approved revision is implemented in the shared `FaceLayer` renderer and `cardTextLayout` fitter. The badge reuses the frame's existing bone pattern and color-specific tint filter, including on full art, avoiding a second material definition. The outside radius remains 40, dark center radius 36, and cost numerals are 42/38 units without outlines. Flavor text uses the rules size and spacing at full opacity. Sheen is drawn before backing and lettering. Existing geometricPrecision, frame geometry, crop transforms and font families are preserved.

All 48 local cards fit under the updated fitter. No wording or database records were changed. Larger flavor text can change wrapping or shrinkage on production-only cards; the Pi's separate catalog must be checked before promoting a deployment.

`card-readability-preview.tsx --implemented` now generates fixtures from the current renderer into ignored `.data/card-readability/implemented.html`. The archival approved before/after HTML remains unchanged. Verification uses `DINO_READABILITY_HTML=.data/card-readability/implemented.html` with `verify-card-readability-preview.mjs`. The implemented set has 12 cases, adding flavor without rules to the approved palettes, sizes and finishes.

Production build, TypeScript, targeted ESLint, and all 16 editor tests passed. Chromium 149 passed the 12-case readability checks under preferred Times and real Tinos, the Oviraptor seven-size regression, 16 frame fixtures with forced Tinos, production database/detail/builder checks, and all 48 rendered catalog cards under both fonts. Chrome 158 also passed the readability cases. Numeral tests use unscaled ink measurements to match geometricPrecision.

No deployment or Pi changes were performed. The unsaved-editor warning feature from the preceding implementation remains in the current source snapshot.
