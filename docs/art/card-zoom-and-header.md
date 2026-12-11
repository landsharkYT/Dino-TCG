# Firefox zoom and card header investigation

The owner reports inconsistent card borders and element alignment in the Firefox editor preview. Reported problem zoom levels are 60%, 100%, 120% and 150%; 160% is slightly misaligned, while 140% looks correct. The owner supplied an Acrocanthosaurus screenshot at 100%.

The approved outer-corner correction, header arrangement and biomass-rim paint correction are implemented locally. The solid backing is inset beneath the bone rim. The badge center is 668/90 and both metadata labels share baseline 156. Its bone material is tinted before painting the unfiltered outer circle. No database records changed.

## Header direction

The owner approved the direction of aligning the biomass badge center with the card-name line and its outer bone rim with the tribe label's right edge. Species and tribe remain on one shared metadata row.

The previous renderer used a 750 by 1050 viewBox, badge center 682/68, outer radius 40 and name baseline 104. The corner-based badge placement explained its offset from the title independently of browser zoom.

The standalone [comparison](card-zoom-header-preview.html) proposed center 668/90 and metadata baseline 156 instead of 140. Moving the metadata row down leaves room below the badge. Artwork starts at its existing baseline, 172. Fonts, textures, card contents, outer borders and rules panels are unchanged. The owner approved the rendered [image](card-zoom-header-preview.png), requested completing the outer-corner correction first, then authorized the header alignment. Both are now applied. The badge's right edge and tribe text share the same `textX` inset, and both metadata labels use one `subtitleY` value.

The preview uses the cached read-only Acrocanthosaurus observation and its original public artwork. Its card text may differ from newer edits. No database queries or writes are required to generate it:

```sh
node --import tsx scripts/card-zoom-header-preview.tsx /path/to/acro-observation.json /path/to/acro-artwork.jpg
```

## Zoom findings so far

The card uses one shared SVG viewBox. No browser-zoom-dependent coordinates or non-scaling strokes were found. Existing typography checks covered CSS card widths, not actual browser page zoom.

An isolated Firefox 161 session confirmed actual page zoom through `gBrowser.selectedBrowser.fullZoom` at all six reported levels. CSS zoom and pinch zoom remained unchanged. Text widths and SVG geometry stayed stable in the fixtures tested; that result does not prove the frame looks correct. Narrow frame edges vary in rasterization, but a clear reproduction of the owner's broken/good split has not yet been established.

The owner confirmed that both uneven/disappearing borders and relative panel movement are part of the symptom. A further headed Firefox run used native framebuffer screenshots at 60%, 100% and 140% with card widths 358, 360 and 420 CSS pixels. Narrow edges changed apparent thickness, but substantial panel movement was not reproduced in the isolated fixture. A four-unit artwork rim at width 360 occupies about 1.15 physical pixels at 60% on the tested display. Fractional pixel coverage is a candidate explanation for unevenness, not an established explanation for the reported panel displacement. Identifying a specific displaced edge in a matched pair of owner screenshots is the next diagnostic step.

These early probes did not change application code or databases. The later marked-corner experiment below isolated the approved correction. The header preview is a separate visual decision and does not claim to fix zoom.

## Border-only experiment

The owner requested handling borders before the other issues. `scripts/card-border-preview.py` builds four isolated fixtures: current masked artwork rim at four units, equivalent direct vector geometry at four units, and eight-unit versions of each. The wider versions extend inward to preserve the exterior gap, covering four extra units of the artwork on each edge. They are diagnostic alternatives, not an approved thickness change.

Firefox 161 framebuffer captures compared all four variants at the same physical position, card width 360 and actual zoom 60%, 100%, 120%, 140%, 150% and 160%. Equivalent masked and direct geometry produced different visible edges. In the eight-unit isolation pair, the first clearly blue photo row at four sampled horizontal positions was 84 for the masked version and 86 for the direct version at 100%; both were 118 at 140%. The same-thickness four-unit pair also differed in rendered pixels. These findings establish a mask-dependent rendering difference. They do not establish movement of the panel coordinates or guarantee perfectly sharp fractional-pixel edges.

The direct-vector [comparison](card-border-vector-preview.png) was rejected by the owner: its outer top-left corners still show the reported misalignment. Pixel differences between rendering methods were not evidence of a successful correction. The experiment also replaced both outer and artwork rings, despite its initial artwork-only caption. It did not isolate the defect marked by the owner. The [experimental page](card-border-experiments.html) retains all four cases as diagnostic evidence, not an approved fix.

## Marked outer-corner investigation

The owner marked the outer top-left corner at both 100% and 60%, rather than the artwork rim. The exterior `(6,6), radius 28` and interior `(16,16), radius 18` share center `(34,34)`. Their nominal ten-unit border is concentric. In the current renderer, however, both the solid purple backing and the filtered bone material paint the exterior curve separately. Native Firefox captures show a dark-purple curved sliver beyond the bone at some scales.

The next isolated probe inset only the solid backing, leaving the bone ring, pattern, artwork and all panel geometry untouched. Backing candidates `(14,14), radius 20` and `(12,12), radius 22` retain the same arc center and overlap beneath the rim. The acceptance target was the specific marked corner: no additional purple silhouette outside the bone, a continuous even rim, and no new inner seam at the reported zoom levels.

The isolated backing probe succeeded in native Firefox captures at all six zoom levels. Both candidates remove the second dark-purple outline at 60%, 100%, 120%, 150% and 160%; 140% was already nearly aligned. No new inner seam was observed. Artwork and its mount are pixel-identical to the original in every tested case. The selected candidate is backing `(12,12), width 726, height 1026, radius 22`, retaining four units of overlap beneath the unchanged bone rim. The visible outer silhouette and the ten-unit bone border keep their existing geometry.

The owner approved the [corner-only image](card-outer-corner-preview.png). The renderer now uses backing `(12,12), width 726, height 1026, radius 22`. The [standalone preview](card-outer-corner-preview.html) retains the approved comparison. This supersedes the rejected direct-path proposal.

## Repeatable regression check

Render the current component with the frozen public-card fixture and artwork embedded in the approved preview:

```sh
node --import tsx scripts/card-zoom-header-preview.tsx docs/art/card-corner-fixture.json --approved-art /tmp/dinotcg-corner-implemented.html
GECKODRIVER_BIN=/path/to/geckodriver python scripts/verify-card-outer-corners.py /tmp/dinotcg-corner-implemented.html --width=360
```

The check requires Firefox, geckodriver, Xvfb, ImageMagick and Pillow. It creates an isolated X11 display, forces Firefox to use it, applies actual browser page zoom, rejects blank captures, and compares native framebuffer pixels against the approved fixture. One RGB channel level of rounding is tolerated. It does not connect to any database.

The original renderer fails at 60% with a maximum channel difference of 17. The corrected renderer passes all six zoom levels at card widths 358, 360 and 420, for 18 comparisons. TypeScript, scoped ESLint and whitespace checks also pass. The check compares the actual component against the approved rendering, rather than assuming unchanged SVG coordinates mean unchanged pixels.

The default check compares only the outer border bands so unrelated header edits do not invalidate the corner regression. Use `--biomass` to compare the whole card with the latest combined approval, including the backing, header and biomass paint correction:

```sh
GECKODRIVER_BIN=/path/to/geckodriver python scripts/verify-card-outer-corners.py /tmp/dinotcg-corner-implemented.html --biomass --width=360
```

The old header fails the header-mode comparison at 60% with a maximum channel difference of 231. The aligned renderer passes all six zoom levels at widths 358, 360 and 420. All 28 unit tests, TypeScript and scoped ESLint also pass. Both comparisons use isolated Firefox displays and no database connections.

## Biomass rim investigation

After header alignment, the owner reported an uneven badge outline. The bone circle is filtered independently while its inner colored circle is not. A controlled Firefox comparison kept both circles' centers and radii fixed and varied only the rim paint method: existing filter on the circle, tinting the bone material before painting an unfiltered circle, clipping a filtered rectangle to a circle, and an unfiltered flat-color diagnostic control.

Native captures at all six reported zoom levels show that material-first painting retains a more continuous circular rim, particularly at 60%. The candidate preserves outer radius 40, inner radius 36, center 668/90, the bone asset and its tint matrix. The numeral and central badge pixels are identical to the existing renderer in the tested fixture. Differences outside the rim are limited to at most two RGB channel levels in these captures. Native pixels remain visible when enlarged; this is a paint correction, not a promise of perfectly smooth magnified screenshots.

The owner approved the [biomass comparison](card-biomass-preview.png), which shows the previous rim and material-first candidate at 100%, 60% and 140%. The [experimental page](card-biomass-experiments.html) retains all four treatments. It was generated with `python scripts/card-biomass-preview.py /path/to/pre-fix-rendered-header.html`; it is a frozen approval artifact, not a post-fix fixture generator.

The approved material-first treatment is now implemented in `FaceLayer`. A separate badge material pattern applies the existing tint matrix to the bone texture before the unfiltered circular rim paints it. Outer radius 40, inner radius 36, position, number rendering, header placement and frame geometry are unchanged.

The previous filtered circle fails the latest whole-card regression at 60% with maximum channel difference 58. The implementation matches the approved material-first render within one RGB channel level at all six zooms and widths 358, 360 and 420. All 28 unit tests, TypeScript and scoped ESLint pass. The combined biomass mode replaces the earlier header-only reference, which contained the pre-fix rim. No database or deployment operations were performed.
