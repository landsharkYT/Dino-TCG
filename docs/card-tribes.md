# Card tribes

Each dinosaur card displays one Tribe. All cards with the same Species share that tribe. Tribal effects match the displayed tribe name exactly; there is no inherited membership. These are gameplay groups, not a scientific family catalog.

Species identity remains separate. Pack Animal and Herding Call continue to refer to the same Species. Traits and keywords are unchanged.

The roster below was approved during the classification interview. It covers the 80 dinosaurs in the read-only Pi catalog exported November 30, 2026 at 20:27 Pacific. The manifest in `src/lib/card-tribes.json` records exact species names and card slugs. Future species can use an existing tribe through the editor. Unmapped legacy species require review rather than guessed assignments. Separate explicit legacy mappings are recorded in `src/lib/legacy-species-tribes.json`. The unused `Dinichthys terrelli` record maps to Fish without renaming or merging its species identity.

## Approved roster

| Tribe | Cards | Silhouette |
| --- | --- | --- |
| Tyrannosaurs | albertosaurus, guanlong, nanuqsaurus, tyrannosaurus-rex, yutyrannus | tyrannosaurid.svg |
| Allosaurs | acrocanthosaurus, allosaurus, carcharodontosaurus, concavenator, giganotosaurus, metriacanthosaurus, tyrannotitan | allosaurid.svg |
| Spinosaurs | baryonyx, spinosaurus, suchomimus | spinosaurid.svg |
| Horned Hunters | carnotaurus, ceratosaurus | carnotaurus.svg |
| Crested Hunters | cryolophosaurus, dilophosaurus | dilophosaurus.svg |
| Raptors | deinoychus, troodon, utahraptor, velociraptor | dromaeosaurid.svg |
| Oviraptors | oviraptor | oviraptor.svg |
| Compsognathids | compsognathus | compy.svg |
| Therizinosaurs | therizinosaurus | therizinosaurid.svg |
| Ostrich Dinosaurs | deinocheirus, gallimimus, ornithomimus, struthiomimus | ornithomimid.svg |
| Duckbills | corythosaurus, edmontosaurus, maiasaura, parasaurolophus, shantungosaurus | hadrosaurid.svg |
| Iguanodonts | iguanodon | iguanodontid.svg |
| Horned Dinosaurs | aquilops, styracosaurus, triceratops | ceratopsid.svg |
| Armored Dinosaurs | ankylosaurus, nodosaurus, kentrosaurus, stegosaurus | ankylosaurid.svg |
| Domeheads | pachycephalosaurus, stygimoloch | pachycephalosaurid.svg |
| Longnecks | argentinosaurus, brachiosaurus, diplodocus, dreadnoughtus | sauropoda.svg |
| Pterosaurs | dimorphodon, pteranodon, quetzalcoatlus | pterosaur.svg |
| Crocodile Kin | deinosuchus, fasolasuchus, kaprosuchus, sarcosuchus | crocodilian.svg |
| Amphibians | beelzubufo, diplocaulus | frog.svg |
| Turtles | archelon, carbonemys | turtle.svg |
| Lizards | megalania | lizards.svg |
| Snakes | titanoboa | snakes.svg |
| Sea Reptiles | ichthyosaurus, shastasaurus, plesiosaurus, pliosaurus, mosasaurus | plesiosaur.svg |
| Mammals | basilosaurus, livyatan, paraceratherium, smilodon, woolly-mammoth | mammals.svg |
| Fish | coelacanth, dunkleosteus, helicoprion, leedsichthys, megalodon, xiphactinus | fish.svg |
| Cephalopods (formerly Squid) | tusoteuthis | squid.svg |
| Dimetrodonts | dimetrodon | dimetrodon.svg |
| Birds | Owner assigns Argentavis, Archaeopteryx and Terror Bird through the editor | birds.svg |
| Arthropods | Owner assigns Anomalocaris and Trilobite through the editor | arthropods.svg |

Birds and Arthropods extend the catalog to 29 tribes. The original 80-species roster remains a legacy conversion reference, not a current inventory. The owner controls new assignments. Squid is an accepted old name for Cephalopods; it does not imply every species previously assigned to Squid belongs there permanently. See [owner-run setup and reassignment checklist](deployment/tribe-category-expansion.md). No database changes were run for this expansion.

## Main-site behavior

- The editor, catalog, public filters, card faces, CSV export, and citations use the tribe labels. New dinosaurs require an explicit tribe choice; no first-option default is applied.
- Changing a species' tribe affects its other cards. The editor explains this beside the field. Species updates are part of the card-save transaction.
- Bulk selection revisions include the shared species and tribe, so a changed assignment invalidates a previous selection.
- Existing database table names and schema-version-1 backup keys remain unchanged for compatibility with deployment and the external read-only feed. They now carry tribe values.
- New browse links use `?tribe=`. Existing `?family=` links remain accepted when their value names a current tribe. Ambiguous old families are not silently mapped to a tribe.
- Older backup imports convert legacy assignments by exact species membership, never by a blanket family alias. The import preview lists conversions. Explicit current tribe assignments are preserved. Unknown legacy species stop the import for review. Timestamp merge rules still keep newer local records.
- Historical snapshot contents are not rewritten. Unused old classification rows and silhouettes are retained but excluded from current tribe choices.

## Silhouette credits

`public/species-family-icons/licenses/sources.json` is the structured source for the citations page. All 33 retained silhouettes have an explicit filename, creator, title, license, source page, vector URL, and SHA-256. The 13 original additions and the Birds/Arthropods additions were matched byte-for-byte to original PhyloPic vectors. `svgcredit.txt` remains the supplied credit record; runtime rendering no longer parses prose lines.

The active tribes use 29 silhouettes. Archived assets remain credited. Turtle uses Public Domain Mark 1.0, distinct from CC0. The original SVG bytes are unchanged; new filenames were normalized to lowercase.

Verify local hashes with `python scripts/verify-silhouette-sources.py`. Add `--remote` to download and compare original vectors again.

## Migration and verification

The migration only creates missing tribe catalog rows and updates shared species assignments and their edit timestamps. It does not seed cards or alter card IDs, species identities, artwork, stats, features, rules, statuses, historical snapshots, accounts, or preferences.

Preview:

```sh
pnpm db:migrate-tribes --report=/secure/path/tribes-before.json
```

Apply after reviewing the target database and assignment list:

```sh
pnpm db:migrate-tribes --apply --report=/secure/path/tribes-applied.json
```

Application uses one serializable transaction, table locks, synchronous commit, a lock timeout, coverage checks for every species including unused records, and preservation hashes for every other public table and species identity fields. A failed invariant rolls back the transaction. Repeating the migration preserves already assigned tribes and reports zero species changes.

Local checks:

```sh
pnpm test:editor
node --import tsx scripts/verify-card-tribes.ts
pnpm exec tsc --noEmit
pnpm exec next build --webpack
```

Browser checks are in `scripts/verify-card-tribes-browser.mjs`; set `PLAYWRIGHT_MODULE`, `CHROME_BIN`, and optionally `DINO_TEST_ORIGIN` and `DINO_TEST_BASE_PATH` for the local candidate. They inspect citations, every SVG URL, tribe selection, filter behavior, CSV, and the visible legacy-backup conversion preview without applying an import.

## Completed local verification

The local development migration changed two shared species assignments covering all nine local dinosaurs. The database remained at 48 cards. Reapplying reported zero changes. Preservation hashes for all other public tables and species identity fields still matched after verification. This does not migrate the separate Pi roster.

Validation passed: 24 editor/unit tests, all 80 species/tribe header-fit checks, all 31 bundled silhouette hashes, TypeScript, scoped ESLint, production webpack build, local browser checks, shared-species update/rollback checks, and real HTTP backup imports against a disposable PostgreSQL database. A forced later-card insert failure rolled back earlier species changes. The disposable database was removed.

Run the isolated import check with `node scripts/verify-tribe-import.mjs`. It requires a local database role with permission to create a temporary database and uses port 3111. It never imports fixtures into the configured development database.

## Unused-species preflight correction

PiWebDeployer reported 81 species records for 80 dinosaur cards. The unused record `20516194-23af-4abc-a954-cb8e740a9ca6`, named `Dinichthys terrelli`, had legacy classification Abelisaurid. The original preflight covered only species joined to current cards, while backups included every species. This allowed an incomplete preview to pass.

The migration now uses a left join, reports total/assigned/unused species counts, and validates all species before writing. `Dinichthys terrelli` explicitly maps to Fish. Its ID, name, and historical references remain unchanged. Harvard's museum catalog records this name under Placodermi: https://mczbase.mcz.harvard.edu/name/Dinichthys%20terrelli . No general genus aliasing, renaming, merging, deletion, or exclusion is applied. Unknown unused species still abort the migration and backup conversion.

Regression coverage includes the 80 approved roster names plus this unused record, unchanged identity and snapshots, real migration of an unused species, rejection and rollback for another unknown unused species, and legacy HTTP backup imports that retain unused records.

The correction passed all 26 editor/unit tests, scoped ESLint, TypeScript during the production webpack build, and the expanded isolated PostgreSQL/HTTP integration test. The integration test verified unused-species migration with the reported stable ID, idempotence, rejection of another unknown unused species before any writes, legacy backup conversion, preserved snapshots, and rollback after a later card failure. Its disposable database was removed. No production or development record was modified during this correction.
