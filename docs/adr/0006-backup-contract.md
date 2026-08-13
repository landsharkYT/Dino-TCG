# 0006 — Backup contract: JSON, merge-on-import, newest-wins

Date: 2026-08-12

## Status
Accepted

## Decision
The editor offers three file operations: **Export backup** (one JSON file with the
entire designer content — cards with art links/crop/color/timestamps, dinosaur
stats, card features, the feature catalog, species and species families, and card
version history), **Export csv** (flat one-row-per-card spreadsheet for humans),
and **Import backup** (merge-restore of a backup file).

Import is a **merge, never a wipe**: rows are keyed by slug (cards, features) or
name (species, species families); a row is only written when the backup's
`updatedAt` is newer than the live row (newest-wins). Nothing is ever deleted.
When a card is overwritten, its version history is replaced wholesale by the
backup's, so version numbers never collide. The importer shows a warning and a
per-row diff (action + changed fields `old → new`) before applying anything, and
applies in a single transaction. Art is carried as links only — image blobs stay
in storage, never in the backup file.

## Why
JSON keeps the heterogeneous, nested data (versions as jsonb, crop windows,
nullable art links) round-trippable with zero parsing risk and validates against
the same zod schemas the editor uses. A `pg_dump` has higher fidelity but is
schema-coupled, not hand-editable, and not portable; YAML adds a parser without
fixing anything; CSV is the human-facing format, not a restore format.

Newest-wins exists so importing a stale backup can never clobber newer work — the
import is always safe, and a bad import is undone by importing an older backup
(the backup is its own undo).
