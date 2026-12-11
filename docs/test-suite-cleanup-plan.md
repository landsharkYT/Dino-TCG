# Test cleanup and handbook alignment

Status: implemented after owner approval.

## Findings

The 41 editor tests ran in approximately 326 ms. The main cost is maintenance and rejected deployments, rather than unit-test execution time.

- PDF provenance duplicates checks in the generator and tests, depends on the complete PDF hash, and treats PDF wording as authoritative despite the handbook revisions.
- Candidate checks require exact font sizes and flavor text on named live cards. Legitimate card edits can violate these release snapshots.
- The UI candidate runner requires exact promotional and explanatory sentences. These assertions belong to a wording review rather than a permanent deployment gate.
- Validation, undo history, unsaved-change detection, database budgets, deck limits, import preservation and text overflow tests cover real failures.
- The editor test command omits the deck and base-path tests.

## Approved scope

1. Make TCGRules.md authoritative for built-in definitions, including Aquatic and Flying. Preserve custom definitions, stored identities, assignments and numeric values. Do not write to the database.
2. Remove PDF provenance dependencies and duplicate definition sources. Prefer deriving application definitions from the handbook over maintaining a second manually synchronized copy. Keep focused coverage for parsing and metadata preservation.
3. Keep functional deployment checks. Remove exact marketing-copy assertions and historical font-size/flavor expectations on live cards. Test layout regressions with fixed fixtures and readable bounds.
4. Explanations referencing handbook sections must include the relevant wording or provide a working rulebook link. Plain section numbers in isolation are insufficient.
5. Run the useful fast unit tests together, including deck and base-path coverage.

PiWebDeployer-owned policy changes remain that project's responsibility. Refresh the release handoff after implementation and verification.

## Approved implementation

The owner approved all three interview recommendations. Handbook definitions, expanded references and the cleanup above are implemented. The PDF generator and provenance assertions are removed. Fast test discovery includes previously omitted deck and base-path tests. PiWebDeployer still owns the external policy entry that invokes the removed script; its agent must update that policy before deployment.
