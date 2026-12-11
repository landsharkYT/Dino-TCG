# Handbook definitions and numeric Crush

Status: implemented. TCGRules.md is authoritative for built-in definitions.

## Definitions

`pnpm rules:generate` extracts the handbook's trait and keyword table into `src/lib/official-feature-data.json`. Development startup, builds and tests run generation automatically. Restart development or rerun generation after editing the handbook. Relevant rule sections are appended to definitions that need fuller explanations. Application code imports the generated data through `src/lib/official-features.ts`.

Built-in descriptions and numeric support override stored metadata by slug. Identity, names, classification, aliases and per-card values remain stored as before. Custom definitions remain database-owned. Aquatic and Flying now have built-in descriptions. Ambush remains an Instant.

Raw backups, historical records and the read-only feed retain stored descriptions. No seed, migration, import, catalog correction or database write was run. The seed catalog derives built-in descriptions from the same registry for future explicitly authorized initialization.

## Numeric Crush

Selecting Crush requires a positive whole-number value before saving. Existing assignments without a value remain readable; no number is invented. Deselecting Crush removes that requirement. Status changes, duplication, history and backup imports do not repair assignments or force values.

## Verification

`pnpm test` runs the fast unit suite, including deck limits, base paths, fitting, metadata preservation and handbook extraction. `pnpm test:editor` remains an alias. Tests no longer require pdftotext, PDF hashes or a fixed keyword count.

`pnpm exec tsc --noEmit --incremental false` checks types. `scripts/verify-official-features-browser.mjs` exercises the actual editor and reference components with isolated transport and no database connection.

Candidate checks retain health, public pages, keyword rendering and readable text bounds. Fixed fixtures cover the divider layout; mutable live cards no longer require historical font sizes or flavor text.
