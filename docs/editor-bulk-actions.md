# Bulk card actions

Status: implemented and verified locally. Production deployment remains separate.

## Selection and actions

Select cards reveals row checkboxes, Select all, Clear selection, and a bulk action menu. Select all selects the entire displayed catalog, including drafts. Exiting selection mode, opening a card, or leaving the page clears selection.

The menu stays visible in a right sidebar on desktop and sits above the table on narrow screens. It shows the selected count. Actions are disabled when nothing is selected or an action is pending. Individual row actions remain available outside selection mode.

- Duplicate creates one draft per selected card, named `Name (copy)`. It retains artwork references, crop, image dimensions, artist, text, stats, species, feature links and values, color, and pattern. Saved versions are not copied. Newly created copies become selected.
- Set to Draft, Set to Playtest, and Set to Final use an explicit target. Direct changes between draft and final are allowed. Cards already at the target are skipped. Every changed card gets a pre-change version and transition note. The same cards remain selected.
- Delete permanently removes selected cards and their saved versions after one confirmation showing the count and card names. It clears selection afterward. Deleted cards can disappear from browser-saved decks. Artwork files remain for the existing orphan cleanup process; files shared by surviving cards remain referenced. Card-form Undo does not reverse catalog actions.

Selection mode stays open after an action. A result message reports the affected count and any unchanged cards skipped. If a selected card changed or disappeared since the list loaded, the whole batch stops, selection clears, and the list refreshes for review.

## Transaction guarantees

`src/db/bulk-cards.ts` executes each batch in one PostgreSQL serializable transaction. It locks selected card rows in ID order before checking revisions or writing. Revisions hash the complete card row, dinosaur details, and feature links, so changes are detected even where older actions did not update `updated_at`.

Atomicity covers card writes, copied details, feature links, version snapshots, and the completed request receipt. Any failure rolls back the whole batch. Status snapshots and version numbers are read inside the transaction. Single-card status changes and manual version saves also lock the parent card inside their transaction to coordinate with bulk operations.

Database constraints remain authoritative. Copy slugs include a UUID to avoid competing name allocation. Serialization failures, deadlocks, and unique conflicts get at most three transaction attempts. A changed selection fails with an explicit review message rather than overwriting newer content.

Every request has a UUID. `card_bulk_operations` stores the request and result in the same transaction as the action. Replaying the same request for the same account returns its original result. Reusing its ID with different parameters or another account is rejected. Receipts persist to preserve replay safety.

If the network or database cannot confirm the result, the UI preserves that request and offers Retry same request. Further actions and selection changes remain disabled until the result is resolved. Retrying cannot create a second set of copies or a second version transition for that request. A retry returns the original result even if those cards were subsequently changed or deleted.

Transactions set `synchronous_commit` to `on` so PostgreSQL waits for its local WAL flush before acknowledging commit. Durability also relies on the PostgreSQL host's storage and server settings. Deployment must preserve the existing database and artwork.

## Verification

Run the normal editor tests with `pnpm test:editor`. Run the integration checks with a local PostgreSQL connection configured in `.env` and permission to create a disposable database:

```sh
node scripts/verify-bulk-cards.mjs
```

The wrapper creates a separate database, applies the schema there, and drops it afterward. It does not modify the configured catalog. The check uses selections from the actual editor catalog query to exercise transitions to playtest, final, and draft for dinosaur and non-dinosaur cards. It checks that joined catalog queries and single-table transaction queries produce identical revisions. It also verifies concurrent replay, conflicting status batches, stale revisions, skipped status changes, copied dinosaur data and styling, version creation, and deletion cascades. It injects an error on a later row of each action and proves earlier writes, versions, and receipts roll back. The fixture script refuses databases outside the wrapper's local test prefix.

The species/tribe revision lookup must retain a qualified outer `cards.id` reference. Drizzle removes direct column qualifiers from single-table select expressions; an unqualified `id` becomes ambiguous inside the species/tribe subquery. That previously allowed the editor list to load while every batch failed before making changes. The shared revision expression now preserves qualification in both query shapes. This application fix requires no database migration.

With the local dev server running, run the browser workflow:

```sh
node scripts/verify-bulk-editor.mjs
```

This requires Playwright and Chrome. Set `PLAYWRIGHT_MODULE` to an installed module path and `CHROME_BIN` to the browser executable when needed. The script uses temporary local cards and an account. It checks desktop and mobile selection, action results, confirmation cancellation, stale-card rejection, navigation reset, and single-card status/version compatibility. It discards a successful duplicate response and verifies replay creates no additional copies. It never runs bulk actions on the existing catalog cards.

Type checking, targeted lint, the existing nine editor tests, database integration checks, and browser workflows passed locally.

## Production handoff

Apply `scripts/sql/editor-bulk-actions.sql` to the existing Pi database before deploying this code, or synchronize the additive table through Drizzle. The repeatable SQL adds only `card_bulk_operations`; it does not replace, reset, or seed the catalog. The new table has been added locally only.

PiWebDeployer owns production backup and rollout. No new credentials or environment variables are required. The earlier editor feature migration, `scripts/sql/editor-preferences.sql`, is still required if it has not been applied there yet.
