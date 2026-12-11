# Catalog acceptance before promotion

Status: candidate execution and native Firefox zoom pending. Local runner verification passed against a disposable HTTP/SQLite fixture. The runner rejected a deliberately broken exclusion. This verifies the runner, not PostgreSQL or the deployed application.

## Candidate filter check

The required `dino-catalog-filters-readonly` check runs `scripts/check-catalog-candidate.mjs` through the standard candidate stdin interface and reviewed Chrome executable. It uses only unauthenticated GETs to the candidate. No database credentials, fixtures, migrations or catalog writes are needed.

Run against the isolated candidate connected to its restored PostgreSQL copy. Confirm that database connection through the existing deployment workflow. The check cannot establish the server's database identity from public HTML.

The check reads every unfiltered public card, including pagination beyond 200 cards. It derives expected sets from displayed card types, assigned traits/keywords and tribes independently of filter SQL. It compares complete returned card identities for:

- No types, multiple types, included tags and excluded tags.
- All/Any tag matching and combined inclusion/exclusion.
- Multiple included tribes and an excluded tribe.
- Typed constraints moving into visible selections and removing an exclusion.
- Cost sorting in both directions with 17-card pages, repeated selections, no duplicates or omissions.
- Invalid explicit search returning an error and zero cards.

A mismatch, insufficient roster coverage, HTTP failure or wrong page fails acceptance. The check needs five public cards, two differently assigned tags and two displayed tribes. It records counts and scenario results in `output/result.json`, or the failing phase in `output/failure.json`.

This check compares public results. It does not independently prove draft exclusion because its baseline is already public. Keep the existing policy checks and unit coverage for draft visibility. Existing isolated browser checks cover client interaction and layout; this candidate check exercises real server queries.

## Native Firefox zoom gate

An operator must complete this check on the candidate before promotion. Viewport resizing, CSS zoom and device-scale emulation do not satisfy it. The handoff runner has no manual-approval field; passing its automated checks alone does not complete this gate.

1. Open the candidate `/cards` in desktop Firefox. Use the same window throughout. Set card size to Medium and close Filters when it becomes collapsible.
2. Set Firefox's browser zoom through its toolbar to 60%, 100%, 120%, 140%, 150% and 160%. Confirm the displayed zoom percentage at each step.
3. At each zoom level, verify that cards remain visible and the page has no horizontal scrollbar. Below 1100 CSS pixels the filter sidebar must collapse into the Filters button. Open and close it, and confirm the search and result controls remain usable.
4. Include one tag and exclude another. Apply, change sorting, and move between pages. Confirm both selections persist. Remove the exclusion and apply again.
5. Apply page sizes 1, 24 and 200. Confirm the count updates and navigation retains filters. Reload and confirm the chosen size persists.
6. Save screenshots for every zoom level and record Firefox version, window size, displayed zoom, `window.innerWidth`, `window.devicePixelRatio`, and each result. Inspect card borders, image alignment and cost badges as well. Record any defect separately; do not mark it passed because the responsive layout works.

Return the evidence paths and an explicit pass/fail report. If native Firefox or candidate access is unavailable, leave promotion pending and request the operator check. Do not remove the gate, substitute viewport tests, change access policies or claim it passed. If the deployment workflow cannot hold a candidate for operator review, use verification-only mode and return that PiWebDeployer limitation to its owner. Do not assume a later run reuses the tested candidate.

## Preservation

Preserve production data, artwork, accounts, secrets, Google authentication, access policies and PostgreSQL connection budgets. This remains a code-only release. Sharing remains enabled and deployed sharing tests remain deferred.
