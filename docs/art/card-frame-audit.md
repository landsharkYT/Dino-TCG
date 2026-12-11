# Card frame visual audit

Status: the user explicitly approved implementing the colored-frame revision, while rejecting and deferring the font changes. The colored frames are implemented locally. Current typography remains Arial/Helvetica. [Actual five-color rendering](card-frame-colors-rendered.png). [Color-direction reference](card-frame-colors-reference.png).

## Baseline findings before the change

The strongest visual issue is repeated bright contours around similarly rounded regions. The outer edge, inset edge, illustration, rules panel, and dividers compete for attention. Calling a thin border inherently AI-generated would overstate the evidence; the concern here is the resulting visual hierarchy and material treatment.

Geometry recorded before implementation in `src/components/cards/card-face.tsx`:

- The card is 750 by 1050 SVG units.
- Standard artwork begins at x=28, y=172 and ends at x=722. Its outline is three units wide, about 1.4 display pixels on a 360 px card.
- The outer outline is six units, accompanied by another two-unit inset contour. The rules panel adds another two-unit contour.
- The standard biomass circle has center 684,82 and radius 40. Its top inset is 42; its right inset is 26. Equal corner insets would move it upward. Alignment with the title's visible glyphs would move it slightly downward instead.
- The full-art circle moves down to y=106 while title and subtitle baselines remain at 104 and 140. Sharing an anchor needs an explicit layout decision.
- The biomass numeral has a fixed +13 baseline offset even when its font shrinks from 34 to 30 units for two digits. Optical centering needs checks with one- and two-digit costs.
- Header text starts at x=42; body text starts at x=52. Right-aligned family text needs a defined matching header inset and collision handling.
- Species and family are currently one italic line separated by a middle dot. The existing fitter measures the combined line; it cannot simply be reused unchanged for independently anchored labels.

At 360 px display width, the subtitle's minimum font size is about 8.6 px. A split subtitle must preserve a minimum gap and readable type size, with an agreed long-name fallback. More aggressive shrinking should not be the default answer to collisions.

## Recommended direction

Consolidate the normal frame into a substantial matte outer surround and an illustration mount with fewer decorative contours. Keep the existing stat arrangement and readable gameplay typography while evaluating the frame.

A restrained fossil-bone treatment could distinguish DinoTCG. Warm desaturated bone, fine pore variation, and sparse shallow cracks should give visible material at card size. Bright white plastic, strong bevel highlights, repetitive bone motifs, and jagged cuts through text would undermine that direction.

Use raster material artwork clipped into clean frame bands. SVG can retain precise geometry and masking. The existing five raster background patterns are a separate card-surface treatment; the frame texture should not replace them without a further decision.

Keep the scientific species name italic and left-aligned. Place the family upright and right-aligned with symmetric header text padding, removing the dot. Measure both labels together for available space.

TCG frames vary. Wizards' official Bloomburrow material includes default frames, woodland frames, field-note treatments, extended art, and borderless cards. Its useful lesson is a coherent treatment with a clear information hierarchy, rather than one universal border thickness.

## Initial neutral-frame implementation

All standard card types share a neutral warm fossil-bone surround. The selected type/custom color continues to control the flat biomass badge, dividers, and underlying interior palette. Existing background patterns remain independent. The bone has no color filter or tint.

The outer band spans 20 SVG units between rounded rectangles inset at 6 and 26. The artwork mount is eight units thick around the existing illustration opening. Card dimensions, artwork opening and crop transform, and stat-row positions remain unchanged. Repeated bright inset contours and the rules-panel outline were removed. The ordinary interior is flat color beneath its selected raster pattern.

The single flat biomass circle has radius 40 and center 682,68 on the 750 by 1050 card. Top and right insets are both 28. The numeral's baseline scales with its font size to keep one- and two-digit costs centered.

Species stays italic and left-aligned at x=42. Family is upright and right-aligned at x=708, with no separator. The shared text fitter measures both labels together, reserves a 24-unit gap, and uses the same size for both. It retains the existing readable floor and overflow warning/save guard.

Full art retains its full-bleed illustration, with the same new header anchors. It does not add an illustration mount or the standard bone surround. Foil and gold effects remain inside the standard frame, so their overlays also leave the bone material neutral.

The raster asset is `public/card-frames/fossil-bone.webp`, 750 by 1050, WebP quality 84, 195558 bytes. [Material provenance and checksum](card-frame-material.json) records its generation and encoding. SVG supplies masks and geometry; the organic material is raster artwork.

## Verification

- Twelve editor unit tests pass, including long species/family collision and overflow handling.
- All 48 existing local cards fit with no layout overflow.
- `scripts/card-frame-fixtures.tsx` renders 16 real SVG fixtures from an existing local card, covering five colors, one/two-digit costs, long metadata, all four card types, full art, and three finishes.
- `scripts/verify-card-frames.mjs` checks text bounds, metadata padding and gaps, cost glyph centering, equal corner insets, and identical sampled bone pixels across all five colors and three finishes.
- The production build serves the texture through `/dino-tcg/card-frames/fossil-bone.webp`. The visual verification passed against this build.
- The real editor's 2D, 3D, standard, and full-art controls passed an interactive check. Its temporary test account was removed; the card was not saved or altered.
- Type checking, targeted lint, and the production build pass. Existing backup-filesystem tracing warnings remain.

To rerun locally, start the application and generate the fixture HTML with `node --import tsx scripts/card-frame-fixtures.tsx`, then run `node scripts/verify-card-frames.mjs`. Both default to a local server on port 3109. Set `PLAYWRIGHT_MODULE` and `CHROME_BIN` for the browser tools when needed. For a production build, generate fixtures with `NEXT_PUBLIC_BASE_PATH=/dino-tcg`. `DINO_TEST_ORIGIN` selects another local port. The fixture generator reads the local database without writing card data.

## Implemented colored-frame revision

The user rejected the combined Source Serif / Source Sans typography preview and explicitly requested that colored framing be implemented first. Font changes are deferred. Do not treat the earlier font-A selection or combined-layout proposal as approval to change fonts.

The outer textured band is now 10 SVG units thick, spanning x=6 through 16. The illustration mount is four units thick and starts at x=24 around the unchanged opening at x=28. The visible background gutter is eight units on each side, about 3.8 px at a 360 px card width. The outer band is about 4.8 px wide and the mount about 1.9 px wide at that scale. The illustration backdrop matches its opening, without extending into the gutter.

The artwork opening, crop transform, biomass location, metadata alignment, body text layout, and stat positions are preserved. No fonts or font metrics were changed.

The material now follows the selected card color, or the card-type default if no custom color is selected. A shared raster texture supplies the grain. An sRGB color matrix remaps that grain to the chosen hue, with saturation capped at 16% and target lightness of 34%. Grayscale selections remain grayscale. This produces dark, desaturated green, ochre, teal, purple, and rust framing instead of a universal pale beige. Custom RGB colors use the same rule.

Filter identifiers include the source color so cards sharing a name can still have independently colored material. Foil overlays remain masked off the material, retaining its normal tint. Full-art behavior remains unchanged.

Verification passed for 16 actual-renderer fixtures, distinct material colors across the five presets, stable material under three finishes, separate gutters, preserved artwork opening, unchanged Arial typography, text bounds, numeral centering, and full-art compatibility. Twelve editor unit tests, type checking, targeted lint, and the production build passed. Existing backup tracing warnings remain.

The reusable fixture/verification scripts remain `scripts/card-frame-fixtures.tsx` and `scripts/verify-card-frames.mjs`. The latter now checks color-specific material rather than the superseded neutral-frame invariant.

## References

- [Official Bloomburrow card gallery](https://magic.wizards.com/en/products/bloomburrow/card-image-gallery)
- [Official Bloomburrow treatment guide](https://magic.wizards.com/en/news/feature/collecting-bloomburrow)

## Approved corner hierarchy

Implemented the approved comparison in `card-corner-preview.html`. Standard artwork, its textured mount, backdrop, clipping path, and finish masks now have square corners. Text backings and exposed stat backings use a six-unit radius, about 2.9 px at a 360 px card width. Full-art title, rules, and stat backings use the same radius. The exterior retains its 28-unit contour and 18-unit inner edge; full-art artwork retains the exterior contour.

Artwork dimensions, crop transforms, gutters, typography, text layout, and colors are unchanged. This applies through the shared renderer to every card type and finish. No database migration is needed.

Verification:

- `node --import tsx scripts/verify-card-corners.tsx` verifies 64 combinations of card type, finish, layout, and artwork presence, including the no-art fallback and agreement between the artwork masks.
- `scripts/card-corner-preview.tsx` preserves the previous shape treatment in the Current column; the Proposed column now comes directly from the application renderer. Pass a local copy of the comparison's Gallimimus artwork as its first argument and a temporary output HTML path as its second argument to avoid overwriting the approved artifact.
- `node scripts/verify-card-corner-render.mjs /path/to/generated.html` compares that Proposed column with the approved HTML. Set `PLAYWRIGHT_MODULE` and `CHROME_BIN` if needed. Standard and full-art output matched pixel for pixel in the same browser run. The implementation image is `card-corner-implemented.png`.
- Type checking and targeted lint passed.

The approved preview remains the historical comparison. Deployment remains a separate PiWebDeployer task.
