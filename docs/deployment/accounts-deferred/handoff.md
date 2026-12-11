# PiWebDeployer handoff

Deploy the current DinoTCG source as a migration-free, code-only release with accounts deferred.

Read docs/deployment/release.json and docs/deployment/accounts-deferred/README.md. This handoff supersedes the earlier accounts-migration handoff.

Do not run account migration, enrollment, password reset, schema push or seeding. Preserve the existing database, designer UUIDs, password hashes, AUTH_SECRET, artwork, preferences and card history. Keep Google/UW gates and connection budgets unchanged.

The active application uses legacy designer authentication and the pre-account users schema. New account/private-deck features remain in source but are disabled in the UI and backend. Registration and email environment variables cannot activate them. No email configuration is required. Browser-saved decks and sharing remain active.

Review package, startup and active-schema changes through normal runtime policy. Do not bypass mismatches. Take the normal restore-tested backup, run every required candidate check, and verify the existing designer can log in, save a card and log out without changing credentials. Verify browser deck sharing. The account-deferral checker is read-only and needs no credentials.

The local evidence covers 70 passing source tests and 12 Chromium/Firefox/backend acceptance groups on a disposable pre-account database. Local checks do not establish Pi acceptance or alter the Google/UW gate.

If a candidate reveals an application defect, return its reproduction to DinoTCG. Report deployment and preservation results. No account migration or email acceptance belongs to this release.

Retry after the unsaved-editor blocker: the designer logout control now uses the existing editor guard. Fresh Chromium and Firefox production-build acceptance covers both dirty Card database navigation and logout confirmations, cancelling logout, and confirming logout. Rerun the platform unsaved-warning checks without bypassing them.
