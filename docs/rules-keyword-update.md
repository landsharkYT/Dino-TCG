# Rules keyword update

Source: `docs/Dinosaur TCG-1.pdf`, read in full. The updated Proposed skills list adds Bleed and Runner. Amphibious is explicitly called a keyword in the Wetlands rules and appears in the skills list, but the old editor catalog classified it as a trait.

Implemented:

- Bleed: attacks inflict Bleed; at its controller's Upkeep, a dinosaur with Bleed takes 1 damage that bypasses DEF.
- Runner: exhaust/tap to Migrate for 0 Biomass once per turn.
- Amphibious: keep its existing feature ID, behavior and card assignments, but move the legacy trait classification into Keywords.
- Ambush remains an Instant only, as explicitly confirmed by the user. Thermoregulation and diet classifications retain their existing treatment.

`src/lib/rules-keyword-updates.ts` supplies the new definitions to both fresh seeding and the targeted update. Existing definitions are preserved on slug conflicts. Only the legacy Amphibious trait kind is corrected in place; no other existing keyword descriptions are overwritten. This request adds missing keywords rather than rewriting every changed card/rule description in the PDF.

## Deploying to the Pi

Deploy the updated source, including the new keyword definition and sync modules. In the configured DinoTCG application environment, run:

```sh
pnpm db:sync-rules-keywords
```

This command performs a transaction limited to the feature catalog. It inserts missing entries and reclassifies Amphibious in place. It requires no schema change, full seed, card import, or account update. Repeating it makes no changes once the entries are synchronized. Retain the existing Pi database and secret configuration. Do not run `db:seed` or `db:push` for this update.

Reload the card editor to receive the new server-provided options. Confirm Bleed, Runner, and Amphibious can be found in the Keywords search and Amphibious is absent from Traits. Existing cards assigned Amphibious should retain that assignment.

## Local verification

`scripts/verify-rules-keywords.ts` applies the targeted sync only against a local database and checks the actual `getEditOptions()` results. It confirmed two additions and one reclassification, preserved every existing feature ID and unrelated definition, preserved cards, card-feature assignments and accounts, and verified that a second sync reports no changes. No Pi changes were performed.
