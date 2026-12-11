# UI surface and hierarchy audit

Status: editor and card-detail layouts implemented after mockup approval. Remaining site surfaces await review.

## Evidence and limits

Slop Sweep bundle: `.slop-sweep/runs/2026-12-09T17-46-27-355Z-6c2ace11/`.

Doctor reported no runtime problems. The first sandboxed audit failed its artifact subprocess; rerunning outside the sandbox completed artifact and UI reviews. The final orchestration outcome remains incomplete because prose coverage is partial.

- UI review: complete, zero findings. Parsed 48/48 files and resolved 15/15 routes. Style resolution covered 567/617 items; component graph covered 644/662. Dynamic styling and unresolved imports limit coverage. Zero findings does not establish good visual hierarchy.
- Artifact review: complete, zero findings.
- Prose review: incomplete, 353 provisional findings. Two large HTML previews exceeded the scan budget; PDF reading order requires verification. Many flagged locations are licenses and source-credit records, so the raw count is not a count of UI writing problems. License text must remain intact.

The focused review below is based on application source, independently reviewed by a second agent. No current application screenshot was inspected. Local port 3000 was unavailable. The deployed catalog redirected to PiWebDeployer's access gate; no login or access-policy change was attempted. No application code, database data, scanner policy or exemptions were changed.

## Findings

| Priority | Surface | Evidence | Recommendation |
| --- | --- | --- | --- |
| High | Editor right rail gives history, preview, status and version saving equal panel weight | src/components/editor/card-form.tsx:593,607,614,642 | Let preview lead. Move Undo/Redo to a toolbar. Use headings, spacing and dividers for status and versions. |
| High | Preview controls add three rounded dark groups inside another framed panel | src/components/editor/face-preview.tsx:173,185,206 | Flatten controls and reduce backing surfaces. Preserve meaningful selection states and accessible grouping. |
| High | Static detail-page stats and keywords resemble interactive controls | src/app/cards/[slug]/page.tsx:56,74 | Use an aligned stat row and plain keyword text. Keep actual keyword explanations available. |
| Medium | Website wrappers add another frame around framed card artwork | src/components/cards/card-list.tsx:34; src/app/cards/[slug]/page.tsx:29; src/components/builder/deck-builder.tsx:664 | Remove redundant decorative framing while retaining focus, selection and hover feedback. |
| Medium | Homepage presents noninteractive counts as dashboard tiles | src/app/page.tsx:24,26 | Use a compact count group subordinate to the title and Browse action. |
| Medium | Faint small uppercase headings rely on surrounding boxes for separation | src/components/editor/card-form.tsx:615,643; src/components/builder/deck-builder.tsx:449; src/app/cards/[slug]/page.tsx:58,69 | Improve heading readability and spacing before adding borders. |
| Low | Credits tables have large rounded wrappers | src/app/citations/page.tsx:41,63 | Use restrained table corners when applying a consistent style; retain scrolling and table semantics. |

Rounded corners alone are not evidence of AI authorship. The recurring problem is equal visual emphasis and redundant containment.

## Boundaries worth keeping

Inputs, dropdown menus, dialogs, scrollable selections and temporary warnings have functional reasons for visible boundaries. The login panel is one coherent form, not a priority for flattening. Color swatches and small circular indicators have meaningful shapes. Physical card corners, artwork framing, typography and texture are separate from website chrome.

## Decisions requested

1. Limit this redesign to website chrome, preserving the approved card artwork and geometry.
2. Adopt flatter sections, modest control radii and fewer decorative panels. Keep borders where they clarify input, selection or a real overlay.
3. Begin with the editor and card-detail pages and approve desktop/mobile mockups before application changes. Apply the agreed style to the remaining surfaces afterward.

## Approved mockup scope

The owner approved preserving card designs, flattening website chrome and reviewing editor/detail mockups before implementation. Standalone responsive previews are in `docs/art/ui-hierarchy/proposal.html`, with editor/detail PNGs at desktop and mobile widths.

The proposal uses headings and dividers, a compact history toolbar, underlined preview selection states, plain stats and keyword text, and no decorative outer card frame. Size calculator and original artwork are shown as disclosures for review. Existing card SVG artwork is reused from the saved spacing fixture; it is not a current database export. The mockup contains illustrative form data and no backend behavior.

Chrome renders were inspected at 1440px and 390px. Neither layout caused page-width overflow. No application implementation or database change has been made. Layout approval is pending.

## Implemented editor and detail layouts

The owner approved the desktop and mobile mockups. The editor now uses a compact history toolbar, flatter preview controls, section headings and dividers, an expandable size calculator, and simpler status/version sections. Version rows retain their expandable saved data without individual panel frames. The detail page uses plain stat/keyword presentation and expandable original artwork. Existing form actions, status help, artwork crop controls and card rendering remain in place.

Verification passed: 49 unit tests, TypeScript, ESLint on changed files, the existing numeric editor/reference browser check, and desktop/mobile fixtures of the actual editor and detail page at 1440px and 390px. Fixture checks exercised Undo/Redo, 2D/3D selection, full-art/reverse-holo availability, size-calculator disclosure, status help, original-art disclosure and horizontal bounds. Screenshots are saved as `*-implemented.png` beside the proposal. Fixture transport simulates queries/actions and makes no database connection.

Catalog, builder, homepage, login and citations were not redesigned in this pass. The card renderer and database were not changed. No production deployment occurred.

Follow-up sweep bundle: `.slop-sweep/runs/2026-12-09T19-45-15-644Z-407bab68/`. UI and artifact reviews completed with zero findings, as before. Prose remained incomplete with 360 provisional findings. This is not a whole-repository clean result; no scan policy or exception was changed.
