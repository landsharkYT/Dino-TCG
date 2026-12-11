# Positive and negative catalog filters

Status: implemented after the owner approved behavior and all UI wording.

## Previous behavior

The catalog accepts one card type and one tribe. Its feature query supports any matching feature, but the UI selects only one. There is no exclusion operation. The search box currently treats its entire input as a substring across card name, rules text and flavor text. A minus sign has no special meaning.

Feature aliases and numeric values exist in storage, but filter options do not expose the aliases. The builder has a separate client-side search. Public catalog searches exclude drafts independently of user filters.

## Approved behavior

- Replace the type dropdown with four checkboxes. All start checked. Checked types combine with OR. No checked types means no results.
- Tags mean assigned traits and keywords. Support neutral, Include and Exclude states with explicit labels, not color alone. Included tags offer Match all / Match any, default all. Any excluded tag rejects the card.
- Combine text, types, numeric ranges, tribes and tag groups with AND. Match assigned metadata, not incidental mentions in card text.
- Support type:, tag: and tribe: query terms, a minus prefix, and quoted multiword values. Recognize -dinosaurs and -aquatic as exclusion shortcuts. Ordinary words retain text-search meaning. Explicit unknown categories report an error.
- Show contradictions rather than silently selecting a winner. Preserve existing URL links, page size, stable sorting and draft visibility. Reset to page 1 when filters change.
- Start with the public catalog. Defer builder integration, parentheses, arbitrary Boolean expressions and numeric keyword comparisons until separately requested.

## Typed terms and visible controls

Applying recognized terms moves them into the visible type, tag and tribe selections. Only ordinary text remains in the search box. Canonical navigation carries the structured selections, so removing an exclusion also removes its effect. Multiple included tribes match any selected tribe. Unknown explicit terms, missing values, unclosed quotes and contradictory requirements show errors and do not execute an unrestricted search. Invalid query text stays available for correction.

Ordinary words retain substring text search across name, rules and flavor. Known negative type/tag shorthands are recognized. Quoted standalone text remains literal on later navigation. Numeric tag comparisons, parentheses and arbitrary Boolean expressions remain deferred.

## Approved UI wording

The owner approved the proposed text with these exact revisions:

- Select all/Clear Selection
- Include/Exclude
- All/Any
- Use type:, tag:, tribe:.

Other approved text: Card types; Traits and keywords; Tribes; Match included tags; Find a trait or keyword; Find a tribe; No matching traits or keywords.; No matching tribes.; Search syntax. Checkbox accessible names use Include {name} and Exclude {name}.

Approved errors: Unknown card type: {value}.; Unknown trait or keyword: {value}.; Unknown tribe: {value}.; Missing closing quotation mark.; Enter a value after {field}:.; {name} is both included and excluded.

## Verification and preservation

All 56 tests, TypeScript, changed-file ESLint and whitespace checks passed. Four focused parser/navigation tests cover syntax, aliases, legacy links, contradictions and removal of typed constraints. One SQL behavior test executes the production PostgreSQL-dialect conditions against disposable in-memory SQLite rows. It checks all/any matching, exclusions, absent metadata, tribe aliases, combined ranges, literal text, bound input and draft exclusion. This is not a PostgreSQL server integration test.

Firefox and Chrome checks exercised the actual catalog components with the same production SQL conditions and an isolated in-memory fixture. They covered typed-to-visible synchronization, removal of exclusions, repeated URL values, filtered hidden selections, all/any mode, all-off/all-on types, multiple tribes, page-size preservation, error rendering without a broad query, and layouts at 1440, 960 and 390px. Firefox screenshots are in docs/art/advanced-filters/. Fixture rows and card art are illustrative; no live database was connected.

Existing type, feature, tribe and legacy family URLs remain readable. Sorting, pagination and page-size changes retain every repeated selection. A legacy database pagination verifier was updated for the new tribe array and the already-approved last-page clamping behavior; it was not run because it writes fixture rows to a PostgreSQL test database.

No schema migration, catalog write, metadata correction, account change, seed or deployment was performed. The deck builder is unchanged. The test command now discovers the focused JavaScript SQL test as well as TypeScript tests; PiWebDeployer must review the resulting package.json pin change through its own policy process.
