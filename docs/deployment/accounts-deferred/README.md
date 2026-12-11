# Accounts-deferred release

This supersedes the earlier account-migration handoff for the current release. Do not run docs/deployment/accounts/migration.sql or enroll/reset any existing account.

## Runtime contract

- Use the existing database unchanged. Active users columns remain id, username, password_hash and created_at.
- Keep AUTH_SECRET unchanged so existing signed designer sessions remain valid. Password hashes retain their original scrypt salt:hash format.
- Preserve designer UUIDs, preferences, cards, versions and artwork.
- Keep Google/UW access rules and PostgreSQL connection budgets unchanged.
- No Resend or account environment settings are required. Registration flags and email credentials cannot activate accounts in this source.
- Startup performs no schema push, seeding, enrollment or password reset.
- Browser deck save/import/export and snapshot sharing remain active, including for signed-in designers.
- Account/private-deck pages return 404. Account API requests return 503. Account server actions reject direct invocation.
- Disabled controls retain their labels and show "Coming soon" on hover and keyboard focus.

## Retained implementation

Future account auth, private-deck storage, pages, settings, administration, migration and tests remain in source. Their schema is src/db/deferred-account-schema.ts; the normal Drizzle configuration reads only src/db/schema.ts. The future session implementation and account operator reject activation in this release.

The full browser account suite scripts/verify-deck-sharing.mjs and its migrated fixture are retained for the future account release. They require the account-enabled implementation and are not acceptance checks for this deferred release. The migrated account library integration tests remain runnable in the normal source suite.

## Local verification

Run:

```sh
pnpm test
pnpm exec tsc --noEmit
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/verify-accounts-deferred.mjs --build
```

The browser verifier creates a fresh local PostgreSQL database and production server under /tmp, uses synthetic passwords and identities, and closes both services afterward. It never connects to the working or Pi database. It tests real login and editor saves in Chromium and Firefox, unsaved navigation/logout confirmation, cancelled logout preserving edits and session, confirmed logout discarding unsaved edits, browser sharing, deployed-cookie compatibility, deleted-user denial, deferred pages/APIs, direct account server actions, unchanged schema/hash and inability to enable accounts with environment variables. The completed run passed 12 acceptance groups. All 70 source tests passed. The production Webpack build, TypeScript and targeted lint passed. See results.json for the browser/backend evidence and [handoff.md](handoff.md) for the deployment prompt.

The read-only candidate checker scripts/check-accounts-deferred-candidate.mjs accepts the existing version-1 candidate-check context. It checks deferred routes and the usable designer login page without credentials or database writes. Run all other required release checks as well.

## Deployment

Use docs/deployment/release.json. This is a code-only release because the active runtime requires no schema changes. Runtime package/startup/schema policy review may still be necessary; do not bypass it. Preserve the database and restore-tested backup using the normal deployment workflow. Do not apply the previously prepared account migration.

Verify existing designer login, an editor save and browser-deck sharing on the candidate. Leave live designer credentials private. Any application failure returns to the DinoTCG agent; deployment infrastructure remains PiWebDeployer's responsibility.

## Planner preflight

The refreshed source manifest contains 458 files. Planner preflight reports only runtime-policy-mismatch for package.json, pnpm-lock.yaml, run.sh and src/db/schema.ts. It reports no migration requirement or source-manifest mismatch. PiWebDeployer must review those runtime inputs through its normal policy workflow. No platform policy was changed.

## Unsaved-editor deployment regression

The deferred-release designer logout button called the logout action directly, bypassing the existing editor navigation guard. It now submits through GuardedLogoutForm. The Chromium and Firefox verifier checks dirty Card database navigation, both logout choices, unchanged persisted card cost after discarding, and session retention/removal. The deployment report did not identify which dialog timed out; local checks now cover both. No schema or data changes are required.
