# Stable card pagination

The public card database ordered each page only by the selected sort expression. Equal-cost cards and other tied values had no unique secondary order, so PostgreSQL could return different tie orders for separate limit/offset queries. A static catalog could repeat cards on later pages and omit others.

`searchCards` now orders by the existing primary expression and direction, followed by `cards.id ASC`. Card IDs are unique. This applies to Name, Cost, Type, Created, Edited, Size, ATK, and HP. It preserves the chosen primary ordering, filtering, draft visibility, and 24-card page size. No schema migration or card rewrite is required.

## Regression verification

Run:

```sh
node scripts/verify-card-pagination.mjs
```

The runner creates a disposable local PostgreSQL database, applies the schema only there, and calls the real `searchCards` function. It removes the disposable database even if verification fails. The configured development and Pi databases are not populated or changed. The local database role must be allowed to create a database.

The fixture has 125 cards, including one draft. It deliberately repeats names, costs, types, timestamps, and dinosaur stats, and inserts records in reverse ID order. Checks cover all eight sort keys in both directions against 124 public cards across six pages, plus 55 tribe-filtered cards across three pages. Each traversal verifies exact expected order, uniqueness, complete membership, draft exclusion, the final partial page, and the empty page beyond the end.

Before the fix, the actual query reproduced duplicate/omitted results: 124 public cards returned only 123 unique slugs for tied names. With the unique tie-breaker, all 32 traversals passed.

The guarantee concerns an unchanged catalog. Concurrent additions, deletions, or sort-value edits can still move records between offset-based pages; this change does not introduce a multi-request snapshot.

The corrected query passed all 32 traversals against real PostgreSQL. All 26 existing editor/unit tests, TypeScript, scoped ESLint, and a fresh production webpack build also passed. No development or Pi records were changed; the disposable test database was removed. The production-copy browser rehearsal remains PiWebDeployer's acceptance step.
