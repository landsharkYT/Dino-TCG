# Deck sharing verification

> Accounts are deferred for the current release. Follow [the migration-free release handoff](../accounts-deferred/README.md). Do not execute the account migration or enrollment instructions below for this release. Earlier account browser results describe the future account-enabled implementation.

Implemented and checked December 10, 2026. New links contain a versioned snapshot in the URL fragment. The snapshot includes the deck name, stable public card IDs, fallback names/slugs and quantities. It excludes account identity and private saved-deck IDs. Legacy `?d=slug:quantity` links remain readable.

Opening a link previews its contents. Saving explicitly creates a separate browser or account copy. Pending snapshots survive login, registration, email verification and authenticator challenges. Existing account drafts remain separate. New links retain unavailable card identity when a slug is renamed, deleted or reused. Resharing also keeps both entries distinct when an unavailable original and its replacement have the same old slug, regardless of entry order. Legacy links cannot recover IDs they never recorded.

Browser copies and exports retain identity metadata. Guest JSON exports use version 2; version 1 imports remain supported. Account JSON exports keep their existing format. Sharing adds no database migration beyond the pending account release.

## Run the checks

The source suite uses disposable PGlite engines:

```sh
pnpm test
```

For the complete browser suite, install Playwright with Chrome and Firefox, and make `initdb` and `pg_ctl` available. Run from this repository. `PLAYWRIGHT_MODULE` can point to an existing Playwright module; otherwise the script imports `playwright`. `CHROME_BIN` and `FIREFOX_BIN` override local browser executable paths.

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
  node scripts/verify-deck-sharing.mjs --build
```

The runner creates a fresh PostgreSQL cluster under `/tmp`, builds the production `/dino-tcg` route, starts a loopback application, and captures email through a loopback Resend-compatible server. It overrides database and mail settings for its own child processes and stops those services afterward. It never uses the configured working or Pi database. Independent browser and authenticator scenarios start with fresh disposable rate-limit counters; application rate limits remain enabled.

Use `--candidate-only` to run just the read-only candidate protocol against a fresh local fixture. Omit `--build` only when the current source is already built. Optional `SHARING_BROWSER=chromium` or `firefox` selects one browser for diagnosis.

## Results

- Full source suite: 67 passed, zero failed.
- TypeScript and targeted ESLint: passed.
- Production Webpack build: passed.
- Chrome and Firefox: all six browser acceptance groups passed in each browser. See browser-results.json.
- Read-only candidate protocol: all four checks passed against a disposable local build. See candidate-results.json. This is local evidence, not a Pi candidate result.
- Mobile preview bounds: checked at 390 pixels in both browsers. Fictional screenshots are in docs/art/deck-sharing.

| Coverage | Automated proof |
| --- | --- |
| Current unsaved edits, title and source preservation | Browser copy/reopen plus unchanged PostgreSQL source row |
| Snapshot privacy and account ownership | Whitelisted payload assertions, independent receiver save, denied source-deck mutation |
| Login, registration, verification and two-factor continuation | Real application/library handlers; verification email opened in a second tab using local captured mail |
| Existing browser library and account drafts | Before/after content comparisons when opening, saving and failing a save |
| Rename, deletion, slug reuse and source-account deletion | Disposable PostgreSQL fixtures plus browser preview; source integration test |
| Unavailable cards across save/reload/export/reshare | Browser checks, browser-to-account import and source round trips |
| Legacy links, malformed payloads and bounds | Parser tests, browser rejection and read-only candidate checks |
| Clipboard success and rejection | Actual Chromium clipboard round trip; forced rejection and manual-copy fallback in both browsers |
| Repeated clicks, retries, capacity and failed writes | Browser checks and idempotent create-ID integration test |
| Illegal quantities and incomplete decks | Source round trip and legacy browser preview retaining excess quantities |

## Candidate and deployment acceptance

The release handoff includes `dino-deck-sharing-readonly`. It uses the supplied Chrome executable and candidate URL to check versioned/legacy previews, unavailable entries, malformed input and clipboard fallback. It performs no server mutations and needs no account credentials.

The full local browser runner creates synthetic accounts and catalog records only in its own temporary database. Do not repoint it at an existing database or rewrite the candidate script to seed production fixtures.

Account deployment prerequisites still apply. Real inbox delivery, the operator's own recovery procedure, the reviewed account migration and existing catalog/native-Firefox zoom acceptance remain separate release requirements. No production database, access policy or deployment was changed during this work.
