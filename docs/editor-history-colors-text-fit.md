# Editor history, recent colors, and text fitting

Implemented and verified locally. Production deployment is separate.

## Editing

Undo and Redo sit above Live preview. Expand Edit history to jump to a previous draft; later entries remain available for redo. A new edit after undo discards that redo branch.

History covers the current card's text, stats, traits, keywords and values, color, pattern, artwork, and crop. It retains up to 100 actions in this tab. Typing in one field groups until a 650 ms pause or blur. A crop gesture and an applied color each count as one action.

Ctrl+Z undoes. Ctrl+R and Ctrl+Shift+Z redo. Ctrl+R does not refresh inside the card form, even with nothing to redo. Temporary inputs such as feature search and RGB controls keep native text undo. Other pages retain their usual shortcuts.

Saving keeps history. Undo after Save changes the draft; Save again to persist it. Creation carries history into the new card's edit page. Leaving the card or reloading resets history. Status changes, saved versions, catalog actions, preview settings, and account color preferences are separate.

## Colors

The palette shows the five existing presets above six recent custom colors. An exact normalized RGB match to a preset never enters the recent list. Custom colors are distinct, newest first. Reuse moves a color to the front; a seventh distinct color removes the oldest. Preferences belong to the signed-in account and persist across cards and devices. Concurrent updates lock that account's preference row.

The adjacent RGB picker has a saturation/brightness area, hue slider, RGB number fields, and synchronized six-digit hex input. Pointer and keyboard changes preview the card. Apply records one draft edit and saves the recent color on the server. Cancel or Escape restores the prior draft color. Arrow keys adjust the color area; Shift uses larger steps.

## Artwork

Uploads, URL replacements, removal, and cropping are draft changes until Save. Replaced files remain available to history. Active sessions renew a seven-day artwork lease every minute and when the tab becomes visible. Leaving releases the lease. A crashed tab's lease expires; returning after expiration clears its history.

Orphan cleanup protects current card URLs and active session URLs. Uploads take a shared PostgreSQL advisory lock until their file and lease are ready. Cleanup takes the exclusive lock, so it cannot delete an upload between storage and lease creation. Expired session rows are removed during cleanup. Saved card versions do not extend a session lease.

## Text fitting

The shared SVG renderer uses deterministic Arial glyph widths from `src/lib/card-font-metrics.json`, measured with Chrome canvas at 1000 px with 3.5% layout headroom. It uses regular, bold, and italic widths separately. Unknown glyphs use a conservative width. Update these metrics if the SVG font changes.

Names shrink from 40 to 28 SVG units. The species/family row shrinks from 22 to 18. Its left-aligned italic species and right-aligned upright family share one fitted size and a reserved gap. The traits, keywords, rules, and flavor block shrinks from 26 to 22 with proportional line spacing and flavor sizing. Stat numerals retain their size. Long words wrap; text is never replaced with an ellipsis or cut by character count.

Text that still cannot fit at the minimum size produces an editor warning and blocks saving. Server actions resolve feature and family names and run the same check. Editor 2D/3D previews, public cards, and deck builder cards share the renderer.

## Verification

Run `pnpm test:editor` for validation, history grouping/branching/capacity, color conversion/recents, and text layout tests. Run `pnpm exec tsc --noEmit` and `pnpm build` for compilation.

With the local dev server running, the browser scripts exercise temporary local accounts, cards, and artwork and remove those records afterward. They require Playwright and Chrome. Set `PLAYWRIGHT_MODULE` to a Playwright module path if it is not installed as `playwright`, and optionally `CHROME_BIN` to a Chrome executable.

- `node scripts/verify-editor.mjs` checks shortcuts, creation handoff, save/undo/save, color cancellation and application, six-color ordering, preset exclusion, account isolation, mobile positioning, and both client and server overflow rejection.
- `node scripts/verify-editor-art.mjs` checks crop grouping, undo/redo, draft uploads/removal, retained images after Save, session protection, history navigation, and branching.
- `node --import tsx scripts/card-text-fixtures.tsx` writes an HTML comparison at `/tmp/dino-card-text-fixtures.html` with 360 px cards for visual inspection.

Local verification passed nine unit tests, both browser workflows, SVG text bounding-box checks, and a production build. All 48 existing local cards fit. The build reports five existing filesystem tracing warnings in backup modules.

## Database deployment handoff

Apply `scripts/sql/editor-preferences.sql` to the intended database before deploying this code, or synchronize the two additive tables through the existing Drizzle workflow. The SQL is repeatable and does not alter existing cards or accounts.

`user_color_preferences` stores account color recents. `editor_art_sessions` stores temporary artwork protection. No new environment variables or credentials are needed. These tables have been added to the local database only. PiWebDeployer remains responsible for production rollout.
