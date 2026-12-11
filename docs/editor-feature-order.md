# Canonical trait and keyword order

Status: implemented locally after both ordering and presentation/export scope were accepted.

The user requested consistent trait and keyword order regardless of checkbox selection order, while preserving existing cards.

## Accepted ordering

- Traits: diet first, thermoregulation second, remaining traits such as Aquatic/Flying last. Sort alphabetically within each category. Example: Herbivore, Endotherm, Flying.
- Keywords: alphabetically by the complete keyword name. Keep any numeric value attached to its keyword and do not use the value as the primary sort key. Example: Bone Collector, Haste, Venomous 2.
- Preserve assigned feature identities, values, classifications, and card wording. Sorting changes presentation, not which abilities a card has.
- Apply the same canonical ordering to measurement and rendering so wrapping and save validation agree.
- Audit layout after reordering because different word sequences can produce different line breaks even when all names and values are preserved.

## Investigation

Read-only inspection is checking draft selection order, live preview, saved card queries, builder, validation, exports/backups and version snapshots. The accepted scope and implementation are recorded below. No production database changes were performed.

## Verified storage and rendering facts

Card-feature links contain membership and optional numeric values, with no stored display position. Selection appends in click order and saved queries do not guarantee order. The shared cardTextLayout function assembles feature lines for rendered cards and save validation, making it the primary place to apply canonical ordering. Group metadata is currently lost in parts of the editor and server-validation path and needs to be propagated consistently.

Feature IDs, slugs, values, dirty-state identity and revision hashes need not change. The current dirty comparator already treats feature membership as unordered. No category exclusivity rule is added by sorting.

The detail explanation list and CSV bypass the card layout and require the same sorting policy separately if included. Historical versions are raw JSON snapshots that lack category metadata. Backup data already treats feature order as semantically irrelevant.

## Accepted scope

- Apply canonical order to live card faces, detail explanations, editor checkbox lists and CSV output, so selecting, previewing, reopening and exporting all follow the same rule. Search remains independently scoped to traits and keywords.
- Preserve existing historical snapshots and raw backup data. Do not rewrite saved cards or change timestamps just to enforce display order. Existing cards adopt the order when rendered.
- Audit existing card fit after sorting. Keep all selected features, values and wording; report overflow instead of removing features or shrinking below existing minimum sizes.

## Implementation

`src/lib/feature-order.ts` provides a pure, nonmutating canonicalFeatureOrder helper. It orders diet traits, thermoregulation traits, other traits, then keywords, using explicit English alphabetical comparison within categories. Trait/both classification is shared with the fitter and editor. Keyword values stay attached; slugs and values resolve otherwise identical labels deterministically. Unknown or ungrouped traits go in the final trait category. Categories use metadata rather than hardcoded names, so renaming a diet trait preserves its category priority.

The editor draft and card-face feature types now retain category and slug metadata. getCardForEdit and server overflow validation propagate the same information already present in list/detail/builder queries. cardTextLayout orders features once before wrapping and measuring, covering every card face. Checkbox lists, detail explanations and CSV presentation use the same helper separately. CSV decorates feature links from the existing backup dictionary without modifying the backup payload or raw backup format.

No writes, migrations, changes to membership/value storage, saved timestamps, snapshots or backup data are required. Existing cards adopt canonical order when displayed after deployment. Search filters remain independent and do not modify selection state. Dirty-state and revision identity retain their existing behavior.

## Verification

- Production build, TypeScript and targeted ESLint passed.
- All 19 editor tests passed. New tests exercise all 720 selection permutations of a six-feature card, identical feature text and fitting, array/object preservation, renamed/custom categories and editor metadata/value propagation.
- `scripts/verify-feature-order.ts` read-only audit: 48 local cards, zero overflow; reversed assignments produce the same layout. Editor, saved public detail and builder results agree. Drafts remain hidden from public detail. Card rows, membership/value links and historical versions remain unchanged.
- `scripts/verify-feature-order-browser.mjs` verifies the real editor checkbox order, reversed selection/reselection, numeric keyword values, independent search, and authenticated CSV output for all 48 local cards. It makes no card saves or data rewrites.

Reproduce the read-only audit with `node --import tsx scripts/verify-feature-order.ts`. Run the browser check against a local production server using `PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_BIN=/path/to/chrome node --import tsx scripts/verify-feature-order-browser.mjs`. Its default origin is `http://127.0.0.1:3109/dino-tcg` and can be overridden with DINO_TEST_ORIGIN. It uses an existing local designer session without printing credentials and cleans up its own artwork-session leases.

No deployment was performed. The Pi catalog is separate; have the deployment agent check layout on production-only cards before promotion. This change itself requires application deployment only, with no database sync or full seed. Any pending missing-keyword sync remains a separate operation described in rules-keyword-update.md.
