# Catalog zoom layout and page size

Status: implemented after mockup approval.

## Findings

The filter sidebar remains 280 CSS pixels wide while cards divide the remaining space into viewport-based column counts. Browser zoom narrows the effective viewport, so cards can shrink relative to filters. Below the large-screen breakpoint, the expanded filter form stacks above the cards. The header's nonshrinking sort/count group also needs to wrap.

The Card size percentage labels currently select grid densities rather than proportional zoom. Browser zoom and card density are separate settings.

Pagination is fixed at 24 cards per page. Stable sorting already includes card ID as a tie-breaker. Out-of-range pages are not clamped to the final page. Filters, sort and pagination URLs do not currently carry page size. Pagination disappears for one-page results, so the size control must remain accessible independently.

## Approved recommendations

- Preserve normal browser zoom. Fit columns to card-container space with a minimum card width. Keep a modest sidebar only when sufficient card space remains; use a collapsed Filters disclosure at narrow widths, including zoomed desktop views. Search remains visible. Preserve entered values and applied filters when opening/closing.
- Replace misleading density percentages with Small, Medium, Large and Extra large while retaining the existing controls and saved density choice.
- Offer a freely entered whole-number page size from 1 through 200, default 24. Do not offer an unbounded All setting.
- Remember page size in the current browser without database writes. An explicit URL value takes precedence and remains shareable.
- Put page size near the results controls and bottom pagination. Keep it available for one-page and empty results. Changing it resets to page 1 and preserves filters and sorting. Clamp stale out-of-range pages, preserve stable ordering, and avoid duplicates/omissions.
- Show a responsive mockup for approval before application changes. Verify Firefox browser zoom and small screens as well as ordinary desktop widths.

## Responsive mockup

`docs/art/catalog-layout/proposal.html` is a standalone interactive proposal with three saved sample card exports. It demonstrates card density, collapsible filters, search, sorting, custom page-size validation and synchronized top/bottom pagination controls. It does not connect to the application or database and does not implement the production cookie preference.

Firefox and Chrome checks passed at 1440, 960 and 390 CSS-pixel widths. Checks covered horizontal bounds, default filter visibility, filter toggling, custom page sizes, synchronized controls, page navigation and resetting to the first page. Firefox screenshots are saved beside the HTML. The narrow screenshot demonstrates the layout with reduced effective viewport space; actual browser-toolbar zoom has not yet been verified.

No production application code or database data was changed in this mockup pass.

## Implementation and verification

The catalog keeps a 224px sidebar above 1100 CSS pixels and a collapsed Filters control below that width. Search remains visible and belongs to the filter form even while that form is collapsed. Input state survives toggling. Sort and page-size controls wrap. Catalog density now uses minimum card widths of 180, 230, 290 and 360px with Small, Medium, Large and Extra large labels. Existing saved density indices remain valid. The builder keeps its existing grid and percentage labels; its shared density preference hook now uses the browser storage subscription rather than effect-driven state copying.

Page size accepts whole numbers from 1 through 200, defaults to 24, and resolves explicit URL values before the browser cookie. Applying either control writes the preference cookie, resets page to 1 and preserves applied filters/sort. Filter, sort, reset and pagination links preserve page size. Controls remain available for empty and single-page results. The count query determines the last available page before fetching the requested slice; card-ID tie-breaking remains in place.

Verification passed: 51 unit tests, TypeScript, ESLint and whitespace checks. Firefox and Chrome exercised the actual catalog page/components with an isolated 33-card query fixture. Checks covered complete cost-sorted pagination without repeats/omissions, 1–200 input boundaries through unit validation, synchronized controls after navigation, cookie restoration, URL precedence, stale pages, single-page controls, filter submission retaining page size, collapsed filter values and saved density restoration. No live database was connected.

Responsive checks passed at widths 1440, 960, 768, 640 and 390px. At Medium, measured card widths were approximately 278, 299, 235, 296 and 358px respectively, with no horizontal page overflow. Filters collapsed at all tested widths below 1100px. Firefox's headless keyboard shortcut did not change browser zoom, so these are effective-viewport checks, not a claimed native-toolbar zoom reproduction. A manual Firefox browser-zoom check remains appropriate during candidate acceptance.

No migration, seed, catalog rewrite, account preference update or production operation was performed. The card renderer is unchanged.

## Alignment correction interview

Status: implemented after the owner approved the alignment decisions and rendered proposal.

The saved advanced-filter desktop screenshot shows Search above the sort and page-size controls. Source inspection confirms that CatalogLayout bottom-aligns the complete Search block, including the Search syntax disclosure, against adjacent controls. This aligns wrapper bottoms instead of input bottoms. Sort controls also use less vertical padding than Search and page-size controls.

Approved correction:

- Keep Search over the results, aligned to the card grid's left edge.
- Give Search, sort, direction, page-size input and Apply one shared input baseline and consistent control height.
- Place Search syntax on its own row below the controls. Expanding it must not change alignment between inputs.
- Keep card size and the displayed result range together on the next row.
- At narrow widths, give Search a full row and wrap the remaining controls in intact, left-aligned groups. Keep Search above expanded filters. Preserve collapsible filters and browser zoom behavior.
- Limit the change to catalog layout. Preserve filtering, URL state, page-size persistence and builder behavior. Reuse approved UI text.

Prepare desktop/mobile rendered proposals before implementation. Verify both collapsed and expanded Search syntax and Filters states. Native Firefox toolbar zoom acceptance remains required separately from viewport checks.

### Alignment review artifacts

- Interactive mockup: docs/art/catalog-layout/alignment-proposal.html.
- Desktop screenshot: docs/art/catalog-layout/alignment-desktop.png.
- Narrow screenshot: docs/art/catalog-layout/alignment-narrow.png.
- Mobile screenshots: docs/art/catalog-layout/alignment-mobile.png and alignment-mobile-filters.png.

The standalone mockup uses three existing saved sample-card images. It does not query a database or implement production filtering. Browser checks passed at 1440, 1100, 960 and 390 CSS pixels: 38px toolbar control heights; matching input bottoms at wide/narrow widths; unchanged toolbar positions when Search syntax expands; Search above expanded mobile filters; and no horizontal page overflow. These viewport checks do not satisfy the separate native Firefox zoom gate.

### Alignment implementation verification

Search, sorting, direction, page-size input and Apply now have matching 38px control boxes. Search syntax occupies its own row. The desktop grid reserves natural-height toolbar/help rows so the tall sidebar cannot stretch them. At narrow widths, Search and controls precede the collapsible filter panel in document order.

The actual CardsPage and client components were bundled with production Tailwind CSS and disposable catalog fixtures. Chrome and Firefox passed checks at 1440, 1100, 960, 700, 390 and 320 CSS pixels: matching wide-row control bottoms, matching control heights, stable toolbar position when syntax expands, Search above expanded filters, no horizontal page overflow, and exclusions retained through sort-direction and page-size changes. The page-size cookie was checked. Firefox screenshots are alignment-1440-implemented.png, alignment-960-implemented.png and alignment-390-implemented.png in docs/art/catalog-layout/.

All 56 unit tests, TypeScript and changed-file ESLint passed. No database was connected or modified. Native Firefox browser zoom and real PostgreSQL candidate acceptance remain deployment checks. Account features remain in the separate design-review phase.
