# Oviraptor typography deployment retry

The DinoTCG rendering issue is fixed locally. The Pi has not been modified by this agent.

## Reproduction and cause

Read-only evidence came from `/home/vincenth/Documents/Projects/WebsiteHelper/docs/dinotcg-typography-deployment.md` and its deployment verification script. The rejected candidate was `release-1795988890464-6kcpi4`; the retained live release was `release-1795944408372-7s40ov`.

The exact reported Oviraptor rules were reproduced in the real local builder's card button, using the same Chromium 149.0.7827.55 and 1500 × 1100 viewport. Other fixture fields are synthetic and provide the same 24-unit fitted rules size and three reported lines. The pre-fix regression failed at the reported right edge, 726.5579071044922, above the 710-unit limit.

Chromium 149 rounds Tinos glyph advances when scaling SVG text in its default rendering mode. SVG widths then differ from the proportional widths used by the fitter. At the failing card width of 331.328125 CSS pixels, the rules block measured 674.5579 SVG units wide, compared with about 613.17 in unscaled font measurements. Chromium 158 did not show this large expansion, which explains why the previous Chrome-only checks missed it.

## Fix

`src/components/cards/card-face.tsx` now sets `textRendering="geometricPrecision"` on the shared SVG. This keeps glyph advances proportional across card scales. It applies to card database, builder, detail, and editor views through the shared renderer.

No card wording, wrapping algorithm, saved data, font measurements, minimum sizes, or frame geometry was changed. The reported three lines remain intact. The Tinos block measures about 613.17 SVG units across tested card scales, ending near 665.17 with its original 52-unit left inset.

## Verification

- Captured failing browser regression before applying the fix, matching the deployment right-edge measurement exactly.
- The same regression now passes with Times and CDP-verified custom Tinos at SVG widths 150, 180, 240, 331.328125, 360, 480, and 750 in Chromium 149 and Chrome 158.
- Rebuilt the production application successfully. Existing backup-code filesystem-tracing warnings remain.
- All 12 editor tests and targeted ESLint checks pass.
- Read-only local catalog audit: 48 cards, no layout overflow.
- Chromium 149 production checks pass for card database, card detail, deck builder, font assets, license URL, and all 48 rendered local catalog fixtures with both font modes. Page checks now inspect every visible card text element's bounds.
- All 16 frame fixtures pass under forced Tinos in Chromium 149, including metadata, costs 1/12/99, frame colors, finishes, and full art.

Reproduce against a local production server with the usual `PLAYWRIGHT_MODULE` environment variable pointing to the deployment verification browser package. Leave `CHROME_BIN` unset to use that package's bundled Chromium 149, or set it to the newer Chrome executable for the second run:

```sh
node --import tsx scripts/card-typography-regressions.tsx
DINO_TEST_ORIGIN=http://127.0.0.1:3109/dino-tcg node scripts/verify-typography-regressions.mjs
```

The regression fixture changes only temporary DOM inside the local browser and writes ignored local fixture files. It never changes database records.

## Prompt for PiWebDeployer

Retry the DinoTCG typography deployment from the updated current working tree. Read `docs/deployment/oviraptor-typography-fix.md` and retain the preservation requirements in `docs/deployment/piwebdeployer-typography-handoff.md`.

The exact Oviraptor overflow has been reproduced and fixed with `textRendering="geometricPrecision"` on the shared card SVG. Include the updated `src/components/cards/card-face.tsx` in a fresh deployment snapshot. The previously rejected candidate does not contain this fix. There are also new local regression scripts and an expanded card typography verifier; no schema or data changes are required.

Keep the retained live release serving traffic while verifying a new candidate. Preserve all 92 Pi cards, accounts, artwork, secrets, Google gate, PostgreSQL settings, and connection budgets. Do not run migrations, schema pushes, seeds, account resets, or local-data imports.

Repeat the exact forced-Tinos Oviraptor check in the builder with Chromium 149, then check every production catalog page, card details, builder sizes, and full-art/biomass cases under both fonts. Verify actual Tinos selection and rendered bounds. The local 48-card audit is not a substitute for checking all 92 production cards, including drafts in the authenticated editor. Complete the previously pending login, authenticated preview, and repeated-save checks before promotion. Keep the existing application rollback target and report the new snapshot/release identifier and results. If a candidate fails, leave production selected and return sanitized evidence to the DinoTCG agent.
