# Account implementation checks

> Accounts are deferred for the current release. Follow [the migration-free release handoff](../accounts-deferred/README.md). Do not execute the account migration or enrollment instructions below for this release. Earlier account browser results describe the future account-enabled implementation.

Checked December 9, 2026. All database writes used disposable PGlite engines or a separate PostgreSQL cluster under /tmp, listening on loopback port 55472. No working catalog, Pi database or production account was changed.

## Executed checks

- The complete source suite passed: 61 tests, zero failures. Command: `node --import tsx --test --test-isolation=none src/lib/*.test.ts src/lib/*.test.mjs scripts/generate-official-features.test.mjs`, after generating official feature definitions.
- Real Better Auth handlers passed registration restrictions, verification, password reset, old-session revocation, authenticator challenge and one-use recovery-code checks. Tests use a captured mail transport, not external email delivery.
- PostgreSQL deck tests passed ownership, revision conflicts, atomic capacity/import handling, deleted-card identity retention and account deletion cascades. Migration repetition and last-owner protection passed.
- Targeted ESLint and the production TypeScript build passed. `next build --webpack` completed with the production /dino-tcg prefix. The default Turbopack build encountered a sandbox port-binding restriction; no application build setting was changed to hide it.
- Chrome and Firefox drove actual Next.js pages backed by the disposable PostgreSQL server. Login, explicit save/reload, stable card IDs, stale-revision rejection, draft recovery, settings and cross-account write denial passed.
- The approved leave dialog passed Stay and Discard changes behavior. Logout with unsaved edits showed its separate save/discard/cancel dialog.
- Chrome and Firefox also passed selectable browser import, preservation of browser originals, repeated-import confirmation, JSON preview/import, unavailable-card display and current-session logout.
- A privileged synthetic account completed real library login and authenticator enrollment. Editor access was blocked before enrollment. Owner administration, ordinary-player denial, role revocation and last-owner suspension protection passed.
- The built application passed scripts/check-account-candidate.mjs under /dino-tcg. Login, registration and reset pages returned HTML; private deck, owner and editor APIs denied anonymous requests; invalid registration was rejected.
- Firefox mobile account and administration layouts had no horizontal document overflow at 390 pixels. Screenshots in docs/art/accounts contain fictional fixture data. This is not a substitute for the existing native Firefox catalog zoom acceptance.

## Route-prefix correction

Next.js supplies auth route handlers with a URL whose application prefix may already be stripped. The Better Auth adapter now restores the configured prefix and canonical origin before dispatch. A source regression test covers stripped and prefixed URLs, POST body preservation and removal of an internal port. Actual production-prefix login and session cookies were checked in the browser.

## Release limits

The local checks do not prove production inbox delivery, expired live links, the operator's real authenticator recovery or a restore of the actual production backup. Those remain candidate/operator acceptance steps in README.md. The sending domain, sender address, owner contact, backup retention and separate deletion-ledger preservation must be settled before registration opens.

The eight historical editor browser verifiers were migrated from forged cookies to the isolated Better Auth fixture helper. Syntax and targeted lint passed, and the helper's real login, two-factor setup and editor access were exercised. Their full feature-specific suites were not all rerun in this account pass.

No production migration, deployment, commit or push was performed.

## Handoff preflight

The source manifest was refreshed after application checks. The code-only planner reports requires-reviewed-database-operation and runtime-policy-mismatch for package.json, pnpm-lock.yaml, run.sh and src/db/schema.ts. These are release review requirements, not candidate test failures. No policy was altered or bypassed. See handoff.md.
