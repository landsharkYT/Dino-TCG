# Card typography exploration

Status: implemented locally. The user approved Times New Roman and the rendered Tinos fallback. Cards now use installed Times New Roman followed by self-hosted Tinos. Deployment is delegated to PiWebDeployer; no proprietary font files are bundled.

## Existing treatment

The card SVG explicitly uses Arial, Helvetica, sans-serif for every role. The website layout loads Geist, but the CSS body also explicitly uses Arial. Website font configuration alone does not change the SVG.

At 360 px card width, the title ranges from about 19.2 to 13.4 px, rules from 12.5 to 10.6 px, metadata from 10.6 to 8.6 px, and stat labels are about 9.1 px. Font substitutions must be judged at those actual sizes, with long dinosaur names and dense rules.

The current font is legible. A distinct title face could separate the card name from gameplay text and make the natural-history presentation more deliberate. Aesthetic impressions of a default interface are not proof of how a design was generated.

## Proposed comparisons

| Option | Titles | Rules and traits | Small labels and numerals | Proposed character |
| --- | --- | --- | --- | --- |
| A | Source Serif 4 Semibold | Source Sans 3 Regular | Source Sans 3, role-appropriate weights | Recommended balanced natural-history treatment |
| B | Literata Semibold | Source Sans 3 Regular | Source Sans 3 | More bookish alternative |
| C | Source Serif 4 Semibold | Source Serif 4 text style | Source Sans 3 | More traditional book/TCG rules treatment; check dense cards carefully |

Species and flavor retain italic styling. Family stays upright and right-aligned. No condensed or decorative lettering is proposed for gameplay text or scientific labels. Numerals need separate checks for clarity and centering.

These character descriptions are design judgments to test, not guarantees about the fonts. Adobe designed Source Serif to complement Source Sans. Source Serif 4 and Literata provide optical-size support; actual weights and optical sizes must be controlled in the specimen.

## Preview and implementation requirements

Render actual candidate font files in a browser on the same card, artwork, color-matched proposed frame, and text. Include the existing Arial treatment as a control. Use both a short-name card and a long-name/dense-text card. A generated image can suggest a style but cannot verify the selected font or its fit.

Option A was selected for a trial, then rejected after review in the combined card layout. Times New Roman was subsequently selected from the expanded font comparison. The scope and delivery of that replacement are being discussed. The specimen includes the three proposed pairings, current Arial, and Cinzel as an additional fantasy-title option. The combined real-font preview is [card-layout-proposal.html](card-layout-proposal.html), with a [rendered approval image](card-layout-proposal.png). The renderer remains unchanged.

After image approval, bundle the chosen licensed font files locally, retain their license files, and regenerate deterministic metrics for each changed role, weight, and italic style. The current width tables are for the existing resolved font. A CSS-only font substitution would invalidate text fitting. Variable optical sizes must match measurement and rendering. Recheck metadata collisions, overflow guards, and biomass numeral centering.

The font exploration concerns cards, not the surrounding editor interface. The frame revision remains separate from typography until the complete comparison is approved.

## Primary sources

- [Adobe Source Serif project](https://github.com/adobe-fonts/source-serif)
- [Adobe Source Serif specimen](https://adobe-fonts.github.io/source-serif/)
- [Adobe Source Sans project](https://github.com/adobe-fonts/source-sans)
- [Google Fonts Literata project](https://github.com/googlefonts/literata)

## Times New Roman interview

The user selected Times New Roman from the standalone comparison. This selects a typeface candidate; the application has not been changed. Card roles, unchanged website interface, and preview approval are settled below. Font delivery and handling existing cards that overflow remain open. The existing requirement to approve an actual-card preview before implementation remains in effect unless the user changes it.

### Accepted scope, 2026-11-29

- Apply Times New Roman to card titles, rules, metadata, flavor text, stat values and labels, and biomass values everywhere the shared card renderer appears.
- Keep navigation, editor controls, and tables in their current font.
- Use real bold and italic styles. Keep scientific names and flavor italic, family names upright and right-aligned.
- Preserve card geometry and current readable size limits. Recalculate text fitting for the chosen font; do not hide overflow by allowing unlimited shrinkage.
- Obtain approval of actual rendered short-name, long-name, dense-rules, and full-art cards with the existing colored frames before implementing the application change.
- Font delivery remains undecided. The local preview files and account installation are not evidence of permission to redistribute font binaries through the deployed site.

### Resumed implementation interview

The user requested the next implementation pass. Previously accepted scope and preview approval remain in force. Only the four desktop Times files are present in the ignored preview directory; no new webfont files or license have been supplied. Pending decisions are exact Times New Roman webfont delivery versus an installed-font stack with fallback, and treatment of any existing cards that exceed the preserved readability limits after metrics change. Local previews can use the existing files without adding them to application assets.

### Approved implementation approach and preview results

The user accepted exact Times New Roman webfont delivery for visitors and a read-only catalog audit before release. Appropriate webfont files and licensing are still required for deployment; no purchase is authorized. Existing card wording and minimum readable sizes are preserved.

The local preview is [card-times-preview.html](card-times-preview.html), with a [comparison image](card-times-preview.png) and [first comparison](card-times-preview-detail.png). It is generated from an isolated copy of the actual renderer with regular, bold, italic, and bold italic Times preview files. Biomass weight maps from 800 to the real 700 bold style. All other card geometry remains unchanged. Production source and validation metrics are untouched.

The [catalog audit](card-times-audit.md) checked 48 local cards: no overflow and no newly overflowing cards. This result does not cover the Pi catalog. Seven comparisons cover green and gold frames, long metadata, the longest local dinosaur rules, a synthetic dense-rules case, full art, and cost 99. Chrome checks font loading, artwork loading, text bounds and mobile layout. The final licensed files must be measured and verified again.

Reproduce with `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_BIN=/path/to/chrome node scripts/preview-times-cards.mjs`. This reads only the local database, creates isolated sources and metrics under ignored `.data/card-typography/`, and writes the approval artifacts. The HTML also opens directly from its current repository location.

The user approved the rendered image. Visual approval is complete. At that stage, implementation was held for exact Times New Roman webfont delivery. That requirement is now being reconsidered below. No purchase has been authorized. Application implementation and deployment have not begun.

### Revised delivery proposal after user pushback

The previous paid-webfont prerequisite applied to serving exact Times New Roman to every visitor. It does not prevent deployment using an installed-font stack. The user requested a new interview about the free alternative. This proposal supersedes the old prerequisite if accepted:

- Request installed Times New Roman first, then self-host Tinos as the explicit fallback. Do not distribute Microsoft font binaries.
- Retain the license accompanying the exact Tinos files used. Current Tinos project licensing is published at https://github.com/googlefonts/tinos/blob/main/OFL.txt; its metric-compatibility description is at https://github.com/google/fonts/blob/main/ofl/tinos/DESCRIPTION.en_us.html.
- Accept that Tinos has different letter shapes; metric compatibility does not establish pixel-identical rendering.
- Preserve all previously accepted card roles, website UI scope, frame geometry, readable size limits, and wording.
- Measure and audit both rendering paths. Shared server/client validation must protect text bounds for both, rather than depend on which font happens to exist on the server.
- Show the Tinos fallback next to the already approved Times New Roman cards before application implementation, under the existing visual approval requirement.

The user accepted the installed Times New Roman plus bundled Tinos approach and then approved the rendered fallback comparison. A purchased Times New Roman webfont is unnecessary for this approach.

## Implemented Times New Roman and Tinos treatment

The renderer now uses `CARD_FONT_FAMILY` from `src/lib/card-typography.ts`. Installed Times New Roman is preferred, followed by the `next/font/local` Tinos family through `--font-card-fallback`. Tinos regular, bold, italic, and bold italic WOFF2 files are bundled in `public/fonts/tinos/`; the source and OFL license are retained there. The citations page links the license. UI typography is unchanged. Biomass uses the real bold 700 face, stat labels use regular 400, and font synthesis is disabled for cards.

`src/lib/card-font-metrics.json` stores the larger Times/Tinos width for each supported character and style. The fitter keeps its existing 3.5% headroom and minimum sizes, so client rendering and server save validation make the same fitting decision. No database records or artwork crops were rewritten.

The [Tinos comparison](card-tinos-preview.html) and [comparison image](card-tinos-preview-detail.png) were approved before implementation. The [catalog audit](card-times-audit.md) found no overflow in 48 local cards with the implemented metrics. Chrome checks passed for 16 frame fixtures under both fonts, 48 rendered catalog cards under both fonts, and production card database/detail/builder pages. Fallback verification removes the preferred system font from the test-only font stack and checks Chrome's actual rendered font. Disabling `local()` alone does not disable CSS system-font selection.

Reproducible checks use `PLAYWRIGHT_MODULE` and `CHROME_BIN` to select the installed browser tools:

- `node scripts/generate-card-font-metrics.mjs --check` checks measured width tables. Local Times files default to `.data/font-previews/` and may be supplied through `TIMES_FONT_DIR`. They are not application assets.
- `DINO_TEST_ORIGIN=http://localhost:3109/dino-tcg NEXT_PUBLIC_BASE_PATH=/dino-tcg node --import tsx scripts/audit-card-typography.tsx` reads only the local catalog and generates browser fixtures.
- `DINO_TEST_ORIGIN=http://localhost:3109/dino-tcg NEXT_PUBLIC_BASE_PATH=/dino-tcg node --import tsx scripts/card-frame-fixtures.tsx` generates the 16 frame fixtures.
- `DINO_TEST_ORIGIN=http://localhost:3109/dino-tcg node scripts/verify-card-frames.mjs` checks frames and text, and accepts `DINO_FORCE_TINOS=1` for the fallback.
- `DINO_TEST_ORIGIN=http://localhost:3109/dino-tcg node scripts/verify-card-typography.mjs` checks actual production font selection, asset URLs, and all generated catalog fixtures with both fonts. It requires a running local production build on that origin.

The original preview generators remain references for the pre-implementation Arial comparison. Use the audit and verification scripts above for the implemented renderer.

Deployment instructions are in [the PiWebDeployer handoff](../deployment/piwebdeployer-typography-handoff.md). They require preserving the live database, accounts, artwork, secrets, and connection budgets. This change needs no schema migration or seeding.

## Chromium 149 scaled-SVG correction

The first Pi candidate exposed a Tinos overflow in Oviraptor's builder rules that Chrome 158 had not shown. The exact rules, three fitted lines, and reported right edge of 726.5579 were reproduced with the deployment agent's Chromium 149 package. In that browser, default SVG text rendering rounds advances at scaled card sizes, invalidating proportional canvas measurements.

The shared SVG now sets `textRendering="geometricPrecision"`. The same text measures about 613.17 SVG units wide across seven display sizes, preserving its original wrapping and wording. No database, font metric, readability limit, or frame change was needed. Regression checks pass in Chromium 149 and Chrome 158, and the production-page verifier now checks all rendered text bounds rather than only verifying the chosen font on those pages.

See [the deployment retry report](../deployment/oviraptor-typography-fix.md) for reproduction commands, verification, and the PiWebDeployer handoff. The local catalog contains 48 cards, while production has 92; production catalog and authenticated acceptance checks remain the deployment agent's responsibility.
