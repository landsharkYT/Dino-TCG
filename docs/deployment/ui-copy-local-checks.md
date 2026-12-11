# UI wording and deck limits

This code-only update applies the approved UI wording, adds status tooltips, and enforces four copies of each dinosaur and one copy of each other card. Existing decks and imports retain excess copies and display validation errors.

Local checks passed:

- Six deck tests: `node --import tsx --test --test-isolation=none src/lib/decklist.test.ts`.
- TypeScript: `pnpm exec tsc --noEmit --incremental false`.
- ESLint on the changed TypeScript files.
- Actual builder and tooltip components in a local browser fixture: typed copy limits, excess drag-and-drop imports, hover, keyboard focus/Escape, touch dismissal, and tooltip placement outside clipped containers.

These checks used fixture cards, not the production database. The candidate UI check makes public GET requests only. Existing candidate spacing/rules checks remain required.

Sharing remains enabled. Browser clipboard and deployed share-link tests are deferred at the owner's request. No Pi operation, production verification, database write or deployment was performed by the application agent.

Preserve the existing database, artwork, accounts, secrets, authentication configuration and connection budgets. This release requires no migration, seed, catalog rewrite or database reset.

## Handbook alignment and test cleanup

TCGRules.md now supplies built-in trait and keyword definitions. Development startup, builds and unit tests generate the importable data. Expanded references include Double Strike with Stampede, Aquatic blocking, Fearsome, Bleeding and Hatchlings. PDF provenance tests, fixed keyword counts and duplicate seed descriptions are removed.

The fast suite includes deck and base-path regressions. All 49 tests passed in about 0.31 seconds. TypeScript and ESLint passed. Actual editor/reference browser checks passed with isolated transport, including expanded handbook descriptions and unchanged custom fallback. Candidate-runner fixtures accepted readable size-22 cards without flavor, rejected text overflow and rejected stale definitions. Public-page checks retain HTML/HTTP smoke checks without locking UI prose.

No build against a real database, Pi operation or production verification occurred. Database records, identities, card assignments and numeric values were not changed.

## PiWebDeployer policy update required

The external deployment policy is owned by PiWebDeployer. Its agent must review these intentional application changes before retrying:

- Update the package.json runtime-file pin after reviewing generation and test commands.
- Retire the local rules-provenance check that invokes the removed scripts/update-official-feature-definitions.mjs. The unit step generates directly from the handbook; no replacement full-file hash test is needed.
- Update deployment-workflows/checks/dinotcg-official.mjs to remove the fixed count of 44 and its old Double Strike sentence assertion. Consume generated definitions rather than expecting historical prose. Preserve numeric persistence, validation and actual reference rendering checks.
- Ensure handbook generation runs before any build that bypasses pnpm build. The unit command already generates; pnpm rules:generate is available explicitly.

Retain backup/restore verification, isolated candidate checks, authentication, connection budgets and database preservation. No policy changes were made by the DinoTCG agent.

## Approved website hierarchy update

The editor and card-detail pages now follow the approved flatter mockups. The card renderer is unchanged. All 49 unit tests, TypeScript, changed-file ESLint, the existing editor/reference browser check and styled desktop/mobile component fixtures passed. See docs/ui-visual-audit.md and docs/art/ui-hierarchy/*-implemented.png for scope and fixture evidence. No database writes or production operations occurred.

## Catalog layout and page size

The approved catalog mockup is implemented. Filters collapse at narrow effective widths; card columns use minimum widths instead of fixed viewport column counts. Page size is adjustable from 1 to 200 at both ends of results, persists in a browser cookie, and survives filtering/sorting. Explicit URL values take precedence. Stale pages clamp to the last available page. No schema change or database write is required.

All 51 unit tests, TypeScript, changed-file ESLint and isolated Firefox/Chrome catalog checks passed. These used simulated query data, not a live database. Native Firefox toolbar zoom could not be exercised with the headless shortcut; effective widths from 1440 to 390px were checked without overflow. Include a manual Firefox zoom check in candidate review. Detailed evidence and limitations are in docs/catalog-layout-pagination-plan.md.

## Positive and negative catalog filtering

The approved type checkboxes, Include/Exclude tag and tribe selections, All/Any matching, typed type:/tag:/tribe: terms and negative shortcuts are implemented. Recognized search terms become visible selections. All 56 tests, TypeScript, ESLint, and Firefox/Chrome component plus production-condition fixture checks passed. See docs/catalog-advanced-filters-plan.md for exact scope and limitations. No live database was accessed or changed.

The unit command now includes src/lib/*.test.mjs to execute the focused SQL behavior test with Node's in-memory SQLite support. Review package.json and update its external runtime-file pin before deployment. No external policy was edited.
