# Account release and migration

> Accounts are deferred for the current release. Follow [the migration-free release handoff](../accounts-deferred/README.md). Do not execute the account migration or enrollment instructions below for this release. Earlier account browser results describe the future account-enabled implementation.

This release changes the authentication schema. It must not use a code-only deployment or startup schema push. No production migration has been run by the DinoTCG agent.

## Source and review

The approved design is docs/accounts-and-saved-decks-plan.md. UI wording is docs/accounts-ui-copy.md. Better Auth and its Drizzle adapter are pinned to 1.7.30. Resend delivers account emails. The application shares its existing bounded PostgreSQL pool; authentication does not create a second pool.

Legacy HMAC sessions are no longer accepted. Existing user IDs, designer permissions, color preferences and catalog records remain. Legacy password hashes are removed by migration; each existing user needs email enrollment and a one-time password reset. Do not copy old hashes into Better Auth.

The container entrypoint and run.sh now start the application without schema push, seed or designer-password reset. The old db:create-user command fails deliberately. Review these runtime-file changes through PiWebDeployer policy.

## Launch prerequisites

- ACCOUNT_APP_URL is the canonical public application URL, including /dino-tcg in production. Candidate instances need their own reviewed canonical origin and route prefix. Never trust arbitrary Host or forwarded headers as an account redirect origin.
- Keep the existing stable AUTH_SECRET. Better Auth uses it for session and two-factor protection. Configure it through secret management.
- Configure RESEND_API_KEY and ACCOUNT_EMAIL_FROM with a verified sending domain. The owner has not supplied that domain. Do not publish test keys, use a fabricated email address, or bypass verification.
- Configure ACCOUNT_OWNER_CONTACT before releasing recovery instructions. The site must provide a usable operator contact.
- ACCOUNT_REGISTRATION_OPEN defaults to false. Open it only after real email delivery, existing owner recovery, verified email, authenticator setup and all acceptance checks pass.
- Agree a backup-retention duration with the owner. This application change does not alter retention or claim immediate erasure from old backups.
- Arrange deletion-ledger export/mirroring outside the database restore set. A restore must use the latest separately preserved ledger. A database-only ledger from an older backup is insufficient.

No Google-gate, UW access, nginx policy or public access change is included. Those remain PiWebDeployer responsibilities. Public registration in the application does not bypass the outer deployment gate.

## Reviewed migration sequence

1. Freeze the exact source and run local checks. Preserve production cards, versions, accounts, artwork, secrets and connection budgets.
2. Take and restore-test a complete database backup, including accounts. Preserve artwork and runtime secrets separately. A catalog JSON export is not an account backup.
3. Restore into an isolated candidate database. Inspect for case-insensitive username collisions and prepare a private enrollment JSON file using existing account UUIDs and real owner-approved emails. Never include passwords in this file.
4. Run `pnpm accounts:operator migrate reviewed --apply` against the isolated copy. This applies migration.sql in one transaction. Case collisions and incompatible state fail rather than renaming users. Repeat execution must preserve current roles.
5. Run `pnpm accounts:operator enroll /private/enrollment.json --apply`. Its input is an array of `{ "id": "existing UUID", "email": "real email", "owner": true }` records. Only the explicitly selected initial owner gets owner access. Existing accounts retain designer access. Email remains unverified until its owner completes verification.
6. Use the account recovery flow to set new passwords, then complete email verification and authenticator setup. Test real inbox delivery on the candidate using an operator-controlled account. Do not send synthetic acceptance mail to unrelated people.
7. Complete candidate and operator acceptance below, including preserving private deck ownership and last-owner protection. Enable registration only after prerequisites pass.
8. Apply the reviewed migration and enrollment to production using PiWebDeployer's approved database-operation workflow. If that workflow does not support this operation, stop and return a PiWebDeployer handoff. Never substitute an unreviewed command or force code-only promotion.
9. Verify login, owner access, save/reload, isolation and preservation before opening registration. A rollback after schema migration requires the tested full-database restore procedure and matching application release; switching only the application image is insufficient.

For a genuinely empty installation, apply the schema and migration first, then use `pnpm accounts:operator bootstrap-owner /private/owner.json --apply` with `{ "username": "chosen_name", "email": "real email" }`. This operation refuses an installation with existing users. Complete reset, email verification and two-factor enrollment as above; no password is passed on the command line.

## Operator commands

Every mutating command requires an explicit input and --apply. These commands are prepared tooling, not authorization to run them on production.

- `pnpm accounts:operator grant-owner <UUID> --apply`: grants owner access to an active, email-verified account with two-factor authentication and revokes its sessions.
- `pnpm accounts:operator recover-owner <UUID> --apply`: after operator identity verification, revokes owner sessions and invalidates the old authenticator and recovery codes. Owner access remains unusable until two-factor setup is completed again. Use password recovery separately if needed.
- `pnpm accounts:operator export-deletions /private/new-ledger.json`: writes a new file with mode 0600. Keep the latest ledger outside the database restore set and mirror it with the infrastructure backups.
- `pnpm accounts:operator reapply-deletions /private/ledger.json --apply`: reapplies recorded account deletions before a restored site is reopened. Last-owner protection remains active. A failure blocks reopening and requires an operator recovery plan.

Suspending or deleting the last active owner is rejected by a PostgreSQL trigger. Normal administration cannot grant owner access or disable two-factor authentication for privileged users. Do not edit password hashes, cookies or encrypted two-factor data manually.

## Acceptance before promotion

Automated source tests exercise real Better Auth handlers with a disposable PostgreSQL engine, including registration defaults, email verification, reset/session revocation, authenticator enrollment, challenge enforcement and one-use recovery codes. Private deck tests cover ownership, revisions, capacity, imports and retained card identity. These source tests do not prove external email delivery or the Pi candidate configuration.

Candidate acceptance must cover:

- Anonymous browsing and browser deck storage, login and registration page access, and denied anonymous access to private/owner/editor APIs.
- Real verification and reset email delivery, expired links, successful reset, and revocation of old sessions.
- An ordinary account cannot edit the catalog or administer accounts. Two accounts cannot list, read, overwrite, export or delete each other's decks.
- Existing owner reset, verified email, authenticator challenge and recovery-code login. A privileged account without completed two-factor setup cannot reach editor/owner actions.
- Explicit deck save, reload, cross-device revisions, Save as new deck, incomplete decks and unavailable cards.
- Browser import previews, repeated-import confirmation, atomic capacity failure at 100 decks and retained guest originals.
- Logout with unsaved work, save failure remaining on the page, account-specific cache cleanup and no draft adoption by the next account.
- Suspension and permission changes taking effect on existing sessions. Last-owner deletion/suspension must fail.
- Account deletion removing private decks while leaving catalog cards intact. Export the new deletion ledger, restore an older backup in isolation and reapply it before allowing access.
- Existing catalog filter/render checks and native Firefox zoom acceptance remain required.

The candidate check interface currently supplies username/password only. It cannot automatically solve email links or authenticator challenges. Complete those through an operator acceptance step on the isolated candidate. Do not add a verification bypass, shared production test account, fixed OTP or test-only public endpoint.

## Manual browser verifier authentication

The legacy local browser verifiers now use scripts/fixtures/editor-account.mjs instead of forging HMAC cookies or borrowing a real designer account. They require DINOTCG_ISOLATED_TESTS=1, a prepared local test database and a local application origin configured for that database. The helper creates a fresh synthetic account, hashes its random test password through Better Auth, completes actual username login and authenticator enrollment, and removes its own fixture afterward. Never point these verifiers at the working catalog or production. Their UI assertions are separate feature-specific checks and were not all rerun during this account update.
