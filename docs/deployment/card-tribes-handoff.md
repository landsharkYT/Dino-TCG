# PiWebDeployer handoff: card tribes

Deploy the approved 27-tribe implementation and migrate the existing Pi data in place. Preserve the live database, accounts, artwork volumes, secrets, authentication gates, connection budgets, and deployment routing. Do not copy the development database to the Pi, rerun a destructive seed, recreate volumes, or use a backup import to perform this migration.

The development database contained 48 cards and 9 dinosaurs. The last read-only Pi observation contained 125 cards and 80 dinosaurs. Treat these as distinct datasets. Recount the live database before proceeding.

## Release contents

- One visible Tribe per Species, exact-name effect matching, 27 approved groups and 80 explicit roster mappings.
- Tribe selector, silhouettes, public filter, CSV column, and structured silhouette citations.
- Shared-species tribe changes fixed inside the card-save transaction; bulk revisions include classification changes.
- Legacy backup conversion shown in import preview; exact species effects and historical snapshot contents preserved.
- All13 new SVG source matches verified; all31 retained silhouettes have structured credits and local hashes.

See `docs/card-tribes.md` and `src/lib/card-tribes.json` for the approved mapping.

## Deployment procedure

1. Back up the actual Pi database and persistent artwork using the established deployment procedure. Restore-test the backup. Keep application secrets private and unchanged.
2. Build and test the candidate against an isolated restored copy first. The existing live release may not understand new tribe icon names, so do not run the live migration merely to test an unaccepted candidate.
3. In the candidate environment, run `node --import tsx scripts/migrate-card-tribes.ts --report=/secure/path/tribes-before.json`. This is a read-only preview. Review the database name, total card/dinosaur counts, species IDs, old/new assignments, and complete coverage. Unknown legacy species abort rather than guess; hand those back to DinoTCG.
4. Run `node --import tsx scripts/migrate-card-tribes.ts --apply --report=/secure/path/tribes-applied.json` against the isolated copy, verify preservation, and rerun the preview. The second preview must show zero changes. Run the UI and import-preview checks.
5. Coordinate the live migration with promotion under a designer-write pause using the deployment system's existing controls. Take a fresh backup if data changed since the tested backup. Apply the same reviewed migration to the live database, verify counts and preservation hashes, then promote the accepted candidate. Keep the service's declared connection budget; migration is a separate process and must fit available capacity.
6. Verify real login, repeated saves, tribe filtering and sorting/pagination, 27 tribe options, silhouette URLs under `/dino-tcg`, Public Domain Mark and other citations, CSV Tribe column, backup export/import preview, and shared-species changes. Do not leave test edits in real cards.
7. Confirm the external read-only catalog feed still works. Serialized database/backup key names remain unchanged; any feed provisioning issue belongs to PiWebDeployer. DinoTCGDatabaseAgent remains read-only.

If the candidate fails after the live data migration, coordinate data rollback before returning to the previous application. A pre-migration full backup exists, but do not overwrite intervening user work. The migration report records old classification names and stable species IDs; old catalog rows remain available for a guarded assignment-only reversal after confirming no intervening tribe edits. Do not silently revert an edited species.

No production migration or deployment was performed by the DinoTCG agent.

## Preflight blocker resolved: unused species

The previous deployment attempt stopped before any production change because the 81st species record was unused and unmapped. The fix explicitly assigns `Dinichthys terrelli` to Fish. Preserve species ID `20516194-23af-4abc-a954-cb8e740a9ca6` and the existing name. Do not rename it to Dunkleosteus, merge it, delete it, or omit it from exports.

The updated migration checks all species, including records with zero dinosaur cards, and reports `species`, `assignedSpecies`, and `unusedSpecies` alongside card coverage. For the previously observed live dataset, expect 125 cards, 80 dinosaurs, 81 assigned species, and 1 unused species. Recount rather than assume these numbers remain current. Confirm the unused assignment appears as Abelisaurid → Fish in the dry-run report.

Recheck conversion of the complete real production backup, including all species, against the candidate. A roster-only test is insufficient. Unknown used or unused species must still stop the release. The production database remains unchanged by the DinoTCG agent.

## Pagination blocker resolved

The next isolated rehearsal found duplicate and omitted cards while traversing cost-sorted public pages. The application query now adds the unique `cards.id ASC` tie-breaker after the selected primary sort expression and direction, for every sort key. This is an application-only correction; no extra database migration or card rewrite is needed.

See `docs/card-pagination.md` and run `node scripts/verify-card-pagination.mjs` locally for the disposable PostgreSQL regression. It covers all eight sort keys, both directions, ties, draft exclusion, tribe-filtered results, final partial pages, and empty out-of-range pages.

Retry the isolated production-copy rehearsal from the latest DinoTCG working tree. Preserve the reviewed all 81-species migration and full-backup conversion. Independently traverse the real public roster for Cost ascending and descending, and the other sort keys. Compare the complete slug set against non-draft cards in the authenticated export and verify each appears exactly once. Repeat with a tribe filter. Then complete the pending Chromium 149 rendering matrix, save/reload checks, logout, and all remaining acceptance checks before any live migration or promotion.

The DinoTCG agent has not modified or deployed production. The previous release remains the rollback target managed by PiWebDeployer.
