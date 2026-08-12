# 0004 — Art storage adapter and blob lifecycle

Date: 2026-08-12

## Status
Accepted (verified)

## Context
Cards reference art by link. Decision recorded in CONTEXT.md: "Cards reference art
assets by link; image blobs live in storage outside the database — Pi-local disk,
R2 later." The implementation so far was a single local-disk backend
(`.data/art`, served by `/art/[file]`) with three gaps against the spirit of the
decision: no way to enter an external image URL, no object-storage backend, and
orphaned blobs (clear/replace never deleted files).

## Decision
1. **One adapter, two backends.** `src/lib/art-storage.ts` exposes
   `storeArt` / `readArt` / `deleteArt` / `listArtKeys` / `cleanupOrphans`, selected
   by `ART_STORAGE=local|r2` (default `local`).
   - `local`: blobs on disk under `.data/art` (the Pi's `artdata` volume); links
     are `/art/{key}`, served by the existing route.
   - `r2`: blobs in a Cloudflare R2 bucket (S3-compatible, credentials
     `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET`).
     With `R2_PUBLIC_URL` set, stored links point straight at the public URL; without
     it, links stay `/art/{key}` and the route streams from R2, so a private bucket
     works with no UI change.
2. **Only links land in the database — never blobs.** `art_url` stays a text link
   (unchanged schema). `setArtUrl` accepts any http(s) image URL (verified server-side
   by fetching and decoding the image). Remote URLs are never deleted on clear.
3. **Blob lifecycle.** Uploading art over an existing owned link deletes the old
   blob; clearing art deletes the owned blob; `POST /api/art/cleanup` (designer-only)
   sweeps every blob whose key is not referenced by any card.

## Consequences
- Editing a card no longer leaks disk space; historical orphans are reclaimed with a
  single sweep call (`curl -X POST …/api/art/cleanup` with a designer session, or via
  the editor's Remove-replace flow which already deletes eagerly).
- R2 adoption is a config change, not a code change; local stays the Pi default.
- SSRF surface: `setArtUrl` fetches an arbitrary URL server-side. Mitigated by the
  designer-only gate and a 5s timeout; acceptable for a self-hosted single-operator app.