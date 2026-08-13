# 0007 — Server-side checkpoint store: snapshots, no deltas

Date: 2026-08-13

## Status
Accepted

## Decision
The app keeps its own server-side backup history in a **backup store** (`.data/backups`,
a gitignored folder on the app's volume; on the Pi this is the `artdata` volume).
A **checkpoint** is a gzipped, self-contained JSON snapshot in the same format as a
full backup. Checkpoints are **activity-triggered, not scheduled**: any designer
mutation marks the content dirty; when ten minutes pass with no further edits, one
checkpoint is written, coalescing the whole burst. Dead zones write nothing, and
identical files are never stored (a checkpoint is only written when the dirty flag
is set). The **Save checkpoint** button writes on demand and is disabled when the
content matches the last stored checkpoint.

Snapshots are full files, never deltas: git-style diff chains were rejected because
at this content scale (tens of KB, 8–50× gzip) byte-level or entity-level deltas buy
almost no space while adding chain-integrity and replay complexity to the one system
that must be boring. Stress-tested at 1000 dense cards with 30 versions each: a
snapshot gzips to ~630 KB, a decade of daily checkpoints to ~2.2 GB — the growth
driver is embedded card-version payloads (95% of the file).

Storage is bounded by two knobs:
1. **Retention tiers**: keep every checkpoint for 90 days, then one per week for a
   year, then one per month. Pruning deletes whole self-contained files; it never
   affects other checkpoints' restorability.
2. **Version-payload carve-out** (`BACKUP_FULL_VERSION_HISTORY=off`, the default for
   checkpoints): checkpoints keep the full version metadata (number, trigger, note,
   date) for every version but the full payload `data` only for the latest — cutting
   the dense snapshot to ~13 KB. The live database keeps full history; the manual
   full backup export always carries full payloads.

Restore reuses the existing import pipeline (validate → diff preview → newest-wins
merge in one transaction), pointed at a checkpoint file instead of an uploaded one.

## Why
Local-first with a mirror seam: the store is a write/list/prune interface with a
no-op mirror, so an R2 or git mirror is a config change later, not a rewrite. Off-
machine protection today is the manual full backup export. The whole system lives
in-process (next start is a long-lived single process), so it runs identically on
the dev machine and the Pi with no host cron.
