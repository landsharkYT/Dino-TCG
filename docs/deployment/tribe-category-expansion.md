# Birds, Arthropods and Cephalopods

The application recognizes 29 tribes. Birds and Arthropods use the supplied silhouettes, with verified PhyloPic credits. Cephalopods replaces the name Squid and keeps `squid.svg`.

The agent has not changed any database records or run the setup SQL. There is no automatic species reassignment in this change.

## Owner-run catalog setup

Run this yourself against the intended database, after preserving a backup. It only adds tribe catalog choices and renames the existing Squid row in place. Its ID and all species references are preserved. No cards, species assignments, accounts, artwork, stats, traits, keywords or saved versions are edited.

From the repository, with the intended database connection already configured in the shell:

```sh
psql "$DATABASE_URL" -X --set=ON_ERROR_STOP=1 --file=scripts/setup-tribe-categories.sql
```

This command reads the shell's `DATABASE_URL`; it does not load `.env`. Use your existing database access workflow rather than copying credentials into a command or chat. The local and Pi databases are separate targets. Do not replace the Pi database with a local export.

Run setup before starting a release whose seed would create a separate Cephalopods row. The SQL uses one transaction, a catalog write lock, timeouts and synchronous commit. Repeating it is safe. If both Squid and Cephalopods rows already exist, it aborts without changes rather than merging rows or changing species links. That conflict needs explicit review.

If you cannot access the Pi database yourself, give PiWebDeployer this document and authorize this specific catalog operation. Deployment and Pi access remain that project's responsibility.

Until setup, existing Squid records remain selectable under the display name Cephalopods and retain their IDs. Birds and Arthropods become selectable after their database rows exist. Old `?tribe=squid` / `?family=squid` links and new Cephalopods filters match both stored names. Card faces, editor labels, deck-builder data, silhouettes and CSV use Cephalopods. Raw full backups and saved historical payloads retain stored values; an explicitly requested backup import recognizes Squid as the old name for Cephalopods. Complete setup before importing backups.

## Owner's editor checklist

After setup, edit and save these assignments yourself:

| Card | Choose tribe |
| --- | --- |
| Argentavis | Birds |
| Archaeopteryx | Birds |
| Terror Bird | Birds |
| Dire Wolf | Mammals |
| Anomalocaris | Arthropods |
| Trilobite | Arthropods |

Keep Pterosaurs separate from Birds. Ammonite and Tusoteuthis remain in the renamed Cephalopods tribe. Other existing Squid assignments also display Cephalopods until you reassign them; the application does not guess which species should move.

Saving a tribe applies to every card sharing that species. Save, reload and check each assignment. Check the public filters and exported CSV afterward.

## Verification

Database-free checks:

```sh
pnpm test:editor
pnpm exec tsc --noEmit
python scripts/verify-silhouette-sources.py
```

The new SVGs match official PhyloPic downloads byte-for-byte. There are 33 credited silhouettes. The two new categories have no entries in the historical 80-species migration roster; adding categories does not authorize moving existing species. Do not use `db:migrate-tribes` for this expansion, since that older command updates species assignments.

The SQL setup is provided for the owner to execute. It was not executed or tested against a database during this implementation, including disposable or rolled-back transactions.

Implementation checks passed: 28 unit tests, TypeScript, scoped ESLint, all 33 local silhouette hashes and the production webpack build. A local Chrome session used database connections forced to `default_transaction_read_only=on`. It verified all 33 citation rows and SVG responses, Birds/Arthropods/Cephalopods credits, the old Squid ID in the editor response, its Cephalopods selector label, and old/new browse filter URLs. The catalog rows were identical before and after. The post-setup choices and SQL transaction still require owner verification after setup.
