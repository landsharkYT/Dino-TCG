# ADR 0003: 3D preview and card finishes

Date: 2026-08-12
Status: Accepted

## Context

The editor's live preview renders the card face as a static 2D SVG. The designer wanted a "3D model ish" preview they can move around, plus a card finish toggle (Normal / Foil / Gold foil). The card is a fully generated SVG — there is no mesh to load, so 3D is faked with layered parallax.

## Decision

- The preview panel gets a **View toggle (2D / 3D)** and a **Finish toggle (Normal / Foil / Gold foil)**; both apply in both modes. (Grilled: approach = CSS 3D parallax, not Three.js.)
- 3D mode is a **layered parallax card**: the face is split into planes sharing the same 750×1050 coordinate space, stacked with `preserve-3d`. (Grilled: plane split = art recedes, text pops.)
  - back plane (`translateZ: -8px`): art image on an oversized dark backdrop (backdrop extends 10px past the art window so the tilt never exposes panel-colored gaps)
  - mid plane (`translateZ: 0`): frame gradient with the art window punched out (SVG `mask`, white frame minus black art rect), art-window border stroke, "no art" label, title, biomass cost, species + type row, dinosaur stat row
  - front plane (`translateZ: 0`): keyword block, rules text, flavor text (same plane as the print; kept as a separate layer for future finish-dependent depth)
  - Iteration: a 75px spread read as text/cost visibly floating above the card; ±10px still read as floating whenever ANY print element separated from the frame. Only print-glued-on-frame + art recessed reads like a real holo card. Punching the frame hole was required: without it the (mostly opaque) frame gradient painted over the recessed art and the art disappeared in 3D.
- Interaction (grilled, recommended option accepted): pointer drag (mouse and touch) yaws/pitches the card, clamped to rotateY ±60° / rotateX ±30°; damped inertia (~0.93/frame) on release; double-click resets to dead-front; entering 3D resets rotation.
- Finishes are overlay layers (no SVG changes): foil = translucent animated rainbow sheen (mix-blend screen), gold foil = warm gold sweep (mix-blend overlay) + gold border ring; overlays are `pointer-events: none`, applied OUTSIDE the preserve-3d tree (mix-blend-mode inside preserve-3d can flatten the 3D context in Chromium) and share the card's live rotation at the card plane (`translateZ: 0`, no lift — any lift read as a sheet floating over the card).
- Scope: editor live preview only; public surfaces keep the static flat face.
- Implementation: `CardFaceSvg` refactored into a shared layer renderer (`FaceLayer` with `layer: "all" | "back" | "mid" | "front"`, unique gradient ids via `uid`); a new `FacePreview` client component owns the toggles, drag physics, and finish overlays.

## Consequences

- One rendering code path for both modes; the 3D preview always matches what ships.
- No new dependencies (CSS 3D only); cheap on a Pi browser.
- Text world-position drift from parallax is accepted and bounded by the ±60°/±30° clamps.
- Finishes are a preview affordance; whether "Foil"/"Gold foil" becomes a stored card attribute is deferred.

## Amendment (2026-08-12): treatment vs. frame axes, Reverse holo, Full art

- The finish toggle is a **treatment axis** (Normal | Foil | Gold foil | Reverse holo); Full art is a **frame axis** (Standard | Full art) as its own small switch, so full-art fully stacks with any treatment (grilled: split axes; other candidates rejected).
- **Reverse holo**: the foil sweep clipped to the frame area only (outside the art window), TV-style — ink prints on top; implemented with a CSS clip-path polygon (four bands around the art window) on the same animated sheen; works in 2D and 3D (overlay shares the card's rotation).
- **Full art**: art bleeds to the card edges (rounded corners kept; no type-colored frame gradient; subtle 4px inner edge stroke on the print plane). Print keeps the exact standard layout positions, with soft dark backing strips beneath the title/cost row, the features/rules/flavor block, and the dino stats row for legibility. Falls back to the standard face when no art is set.
- Full-art art region is a **derived window**: a tall full-card-aspect window (750−12 × 1050−12) centered on the existing crop box, clamped to the image (natural size threaded from the uploader; no second crop UI). Without natural size (public faces), whole-image slice.
- 3D keeps the plane split for full art: full-bleed art recedes (−8px), print + strips glued at 0 (no frame mask — there is no frame).
- **Reverse holo is disabled when the frame is Full art** (nothing to clip to); selecting Full art while Reverse holo is active resets the treatment to Normal (precedent: entering 3D resets rotation).
## Amendment (2026-08-12): foil material model — print-on-top, angle-cued, no clock

_Grilled. Supersedes the "finishes are overlay layers + animated sweep" approach for Foil/Gold foil/Reverse holo; keeps the overlay mechanism only for the angle-cued sheen._

The animated sweep read as a beacon sweeping over the card, not as foil. Target model = real-card physics:

- **Print-on-top**: the holo is a material *under* the print. A back-most **holo layer** carries the static **holo etch** (dense diagonal micro-stripes, ~6% contrast). The opaque artwork and the semi-transparent frame sit above it, so the art window stays clean and the frame/edges glint. Foil = holo layer + faint full-face iridescent tint; Reverse holo = the same holo layer restricted to the frame — the art above the layer provides the "hard clip"; the frame mask is reused, not a CSS polygon.
- **Angle-cued, never time-cued**: the **holo sheen** derives from the 3D drag rotation (a light fixed in the scene while the card turns); the etch stays glued to the card. Inserting 3D rotation holds the card still → the foil is still.
- **Dead-front honesty**: at 0° rotation real foil is nearly invisible; the 2D preview (and 3D at rest) shows the etch plus a faint glint concentrated on the edges only, so the finish is identifiable without betraying the angle model.
- **Gold foil is pure metallic gold** — a warm champagne/brushed-metal sheen with light↔dark banding, no rainbow in the etch; the 6px gold inset ring and type colors stay.
- The sheen remains a rotation-sharing overlay (mix-blend in the preserve-3d tree can flatten the 3D context — unchanged from the base ADR); the etch/tint become SVG layers behind the print.
- 2D = collapsed paint order of the same layers (holo → backdrop/art → frame → text); the sheen is frozen at a default viewing angle.

_Sixth amendment (verified, amended 8/12):_ the reflection came back **layered correctly** — one material, not parts. The flush laminate is a single transparent foil sheet over the whole card face (`<g mask=frame-finish-mask>` with ONE `holo-sheen-{tone}` gradient rect `6,6,W-12,H-12,rx=28`; the mask is the full frame silhouette with **no art-window hole**, so every finish — foil, gold, reverse, Full art — covers the art in one pass and nothing visually separates from the card). The reflection is world-anchored but surface-capped: **the pattern slides, never the sheet** — the band lives on the gradient's `gradientTransform` (`translate(band) rotate(115 cx cy)`, `band = -rot·1.6·(750/boxW)` ≈ 4px·deg⁻¹ screen), while the finish rect itself is permanently static and full-card, so the glint mirrors the scene as the card turns and coverage is structural (a translated rect once left a bare strip at the card's far edge under tilt — the foil stopped mid-card and read as a sheet trapped under a window; the mask only clips, it never extends paint). Tilt maps `alpha` from a rest-visible floor (`0.35` 3D / `0.6` 2D, 3D climbing with tilt). Harness: exactly one finish rect per finish, **no transform on any finish rect**, rect bbox ≡ etch rect bbox (full-card span), gradient translate matches the cap at tilt, art covered (delta > 15 in every finish), zero pixels outside the silhouette at ±60°.

_Fifth amendment (verified, superseded 6/6 for the reflection; the sweep ban stands in the old form):_ the finish was **entirely static**. The last "floating" artifact was the 3D sweep: a band rect translated up to ±270px across the card while you dragged (`band.x = rot.y·4·scale`) — a sheen that slides over the surface reads as a layer in front of the card, no matter how well it clips. Deleted: the sweep gradient (`SHEEN_STOPS`), the `band`/`deadFront` API, and the translate. Tilt now only maps the finish `alpha` (brightens as you rotate); the card rotates as one raster and nothing moves relative to the surface except the ±14px paint-level parallax. The harness now asserts **no transform on any finish rect** and zero lift over the art window at any tilt.

_Fourth amendment (verified, amended):_ the same single-raster rule now applies in **2D** — the DOM overlay layers (tint, dead-front edge-glint, gold inset ring, reverse clip-path) were removed and painted into the SVG, so no finish element floats above the card anywhere. 2D = one `layer="all"` FaceLayer with `holoSheen { deadFront: true }` (static 90° edge-gradient rect at 0.85, tint rect, gold ring as a stroke rect, reverse masked to the frame) — identical raster, zero overlay parts.
_Geometry rule that finally killed the "floating sheet":_ a finish rect is **the frame rect** — anything painted outside the visible card silhouette reads as a floating layer, even in-raster. Three concrete failures found by pixel-diffing the margin ring + corner arcs: (1) the finish rects were full-viewBox (`0,0,750×1050,rx28`) while the card is the frame rect (`6,6,738×1038,rx28`) — the sheet spilled 6px past every edge and its corner arcs were centered at the wrong points, tracing a visible "gap" around the card; (2) a `mask`/`clipPath` without `maskContentUnits="userSpaceOnUse"` gets scaled to the masked element's bbox, stretching the cut past the card edge — the leak survived the first mask attempt; (3) the first masks were `clipPath`-style hard cuts whose AA seam showed as a corner ring. Final state: every finish rect IS the frame shape (`x=6,y=6,w=W-12,h=H-12,rx=28`), masked by a userSpaceOnUse mask of the same shape — the finished edge, margin and corners are now pixel-identical to the card silhouette (probe: zero differing pixels in the margin ring at any tilt; single svg; zero DOM parts).

_Third amendment (verified):_ in 3D the whole card is a **single coplanar SVG** — one plane, one raster, so nothing can ever render outside the card's projected silhouette. The depth cues become **paint-level parallax illusions**: the holo group and the art group translate inside the SVG by their (illusory) recess — holo −16px, art −8px — times tan(tilt), clipped by the svg bounds at the card edge (flush laminate, like real foil stock). The sheen and tint are the last paints of the same SVG, alpha-composited (no blend modes): Chromium composes a `mix-blend-mode` layer inside preserve-3d at the wrong depth, which read as the sheen floating several "layers" ahead of the card; a depth-separated full-bleed holo plane also showed a ~14px parallax slab outside the silhouette at ±60° even though the boxes coincided. Single-raster painting makes separation and pokes physically impossible.

- Finishes remain a preview affordance; storage deferred (unchanged).
