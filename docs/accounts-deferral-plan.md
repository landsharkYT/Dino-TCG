# Accounts deferral

Status: all interview decisions approved; migration-free application changes implemented. Verification and handoff evidence are in docs/deployment/accounts-deferred/.

## Required release behavior

- Keep the implemented account and private-deck work in source for later activation.
- Disable public registration, password reset, email verification, authenticator enrollment, account administration and account-owned deck operations.
- Preserve the deployed designer login, password format and existing identity.
- Preserve the Google/UW infrastructure gate.
- Require no account migration or email configuration.
- Never run schema push, seed, enrollment or migration at normal startup.
- Keep unrelated approved catalog, editor and card-rendering changes.
- Label unavailable controls "Coming soon" in hover and keyboard-focus tooltips; retain existing control labels.

## Findings

The current application uses Better Auth for login and session lookup. The current users declaration omits the deployed password_hash column and includes account columns absent from the deployed schema. Account code is reached by the root layout, builder redirect, citations, logout, API handlers and account pages. Hiding buttons alone cannot make this release compatible with the deployed database.

The deferral must isolate the future account schema and implementation from the active designer authentication and runtime queries. Disabled APIs and server actions must reject requests before accessing account tables or initializing email/auth services.

## Approved decisions

1. Keep browser saves, imports, exports and snapshot sharing active for visitors and designers.
2. Gray out registration/reset controls with their existing labels and "Coming soon" tooltips. Do not add status text or new placeholder pages. Direct visits to deferred account pages return 404.
3. Disable accounts in source. Environment settings cannot activate account features before a reviewed future migration.
4. Preserve existing designer sessions with the unchanged AUTH_SECRET, cookie name and signing format.

## Verification requirements

- Run against a disposable database with the deployed pre-account schema and synthetic legacy password hashes.
- Prove designer login, logout, editor authorization and existing password/session compatibility.
- Prove deferred page/API/server-action paths cannot access account tables or send email, including when account environment variables are supplied.
- Prove browser deck storage and sharing still work under the application base path.
- Build and run the appropriate regression checks without Resend or account configuration.
- Prepare a refreshed code-only release handoff only after database compatibility is demonstrated. PiWebDeployer retains runtime-policy review and deployment ownership.
- Never touch the production database during this work.
