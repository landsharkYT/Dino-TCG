# 0005 — Crop window semantics

Date: 2026-08-12

## Status
Accepted

## Context
The editor's crop tool let users frame uploaded art with a freehand box, but the
box did not match what the card rendered. The crop box was aspect-locked in
*normalized* source space (always 1.7), while the card face renders art in
*pixel* space: the Standard art window is a fixed 1.7 slot and the Full art
silhouette is ~0.74. For any upload whose pixel aspect differs from the slot
(every non-square image), the pixels inside the box were not the pixels on the
card — off-cuts, letterboxing, or rescaling depended on the Frame variant.
The mouse interaction was also hostile: a mis-click outside the box destroyed
the crop immediately, drawing was direction-locked (only down-right), there was
no way to resize an existing box, and no visible indication of what the crop
excluded.

## Decision
1. **The crop window IS the output (exact WYSIWYG).** The pixels inside the box
   are precisely the pixels the card shows, at any source aspect. This forces
   the aspect to be enforced in *source-pixel* space: the crop region's pixel
   aspect must equal the destination window's aspect, so a region scaled into a
   like-aspect window shows exactly the box with no off-cuts, no letterbox bars,
   and no distortion.
2. **The window's aspect follows the Frame variant** — 1.7 in Standard, the
   card silhouette (~0.74) in Full art — so the box is always the card's actual
   window shape, and switching variants changes the crop's aspect deliberately.
3. **Gesture grammar** (replaces the single destructive marquee):
   - *Reframe*: opposite-corner marquee (drawable in any direction); requires a
     ~6px mover threshold so a mis-click never changes the crop; Esc cancels an
     in-flight drag.
   - *Trim*: aspect-locked corner-handle resize (no edge handles).
   - *Move*: drag inside the window.
   - *Full frame*: explicit reset button restores the uncropped state.
4. **Chrome**: the area outside the window is dimmed (~60% black), the window
   has a thin bright border and four corner handles, and cursors communicate the
   active gesture (resize / grab / crosshair on reframe).
5. **Zoom floor**: the window may not shrink past 4× magnification (region
   pixels → card window), computed from the source resolution; the box clamps
   silently at the floor.
6. **The editor surface never crops the source.** The surface displays the
   whole source image, contained at its own aspect; switching Standard ↔ Full
   art only changes the highlighted window (its aspect follows the variant),
   it never crops or rescales what is visible. The window remains pixel-exact
   WYSIWYG: the pixels inside it are precisely the pixels the card shows.
   (Amendment: the surface originally cover-fit the source into the variant's
   aspect — selecting Full art visibly sliced the image down to a tall band.
   2026-08-12.)
8. **Stored crops are unchanged.** `art_crop` stays a normalized box over the
   source; the pixel-space rule is a display/interaction property, so no data
   migration is needed (square-source crops — the common case — render
   identically).
7. The artwork section moves directly after the name/type fields so the crop
   surface sits opposite the sticky live preview, above the fold.

## Consequences
- Cropping is now WYSIWYG: the preview card cannot disagree with the box.
- The `crop-uploader.tsx` geometry math changes from normalized-aspect to
  pixel-aspect enforcement; the renderer in `card-face.tsx` needs no change
  (it already consumes the crop in pixel space via `artCrop` × `artSize`).
- Odd-aspect uploads give up only the reachable extremes: the window cannot
  span beyond the art's bounds (it clamps, it does not distort).
- Existing saved crops remain valid; on non-square art they may shift once,
  then behave like any other crop.