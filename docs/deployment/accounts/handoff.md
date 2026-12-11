# PiWebDeployer handoff

> Accounts are deferred for the current release. Follow [the migration-free release handoff](../accounts-deferred/README.md). Do not execute the account migration or enrollment instructions below for this release. Earlier account browser results describe the future account-enabled implementation.

Deploy DinoTCG's approved individual accounts and private saved decks through the reviewed database-operation workflow. This is an authentication-schema migration, not a code-only release.

The release also includes verified deck-snapshot sharing. Read docs/deployment/sharing/README.md and run the required dino-deck-sharing-readonly candidate check. Sharing itself adds no schema change; the account migration requirement remains.

Read these application artifacts first:

- docs/deployment/release.json, including its current source manifest and required candidate checks.
- docs/deployment/accounts/README.md for migration, enrollment, recovery, restore handling and acceptance.
- docs/deployment/accounts/migration.sql and scripts/account-operator.ts for the prepared operations.
- docs/deployment/accounts/local-checks.md for actual local evidence and remaining acceptance.

The code-only planner correctly stops with requires-reviewed-database-operation. It also reports runtime-policy-mismatch for package.json, pnpm-lock.yaml, run.sh and src/db/schema.ts. Review these changes through the project policy process. Do not relabel this as code-only or bypass policy checks. The dependency additions pin Better Auth and its Drizzle adapter to 1.7.30. Normal startup no longer pushes schema, seeds cards or resets a designer password.

Preserve every catalog card, version, artwork file, account UUID, designer permission, color preference, secret and connection budget. Preserve the Google gate and UW access policy. Catalog JSON backups exclude accounts; restore-test a complete database backup before migration. Validate the migration and repeat execution on an isolated production copy first.

Existing account passwords require a one-time reset because legacy scrypt hashes are incompatible with the pinned library. Obtain owner-approved enrollment emails privately, explicitly identify the initial owner, and preserve existing UUIDs. Complete reset, verification and authenticator setup on the candidate. Do not print credentials, fabricate verified accounts or copy legacy hashes.

Keep public registration disabled until a real verified Resend sender, sender domain and usable owner contact are configured, and email/reset/authenticator acceptance passes. These values have not been supplied. Obtain the backup-retention decision and preserve the deletion ledger outside the database restore set before launch. If infrastructure work is needed, handle it within PiWebDeployer's own authorization and policy process.

The new automated account candidate check covers anonymous page/API boundaries and invalid registration rejection. It does not prove real inbox delivery or privileged authenticator recovery. Complete the operator acceptance listed in README.md, plus the existing catalog/filter checks and native Firefox zoom check. Promote only after those pass. If any application issue blocks acceptance, return its reproduction and evidence to DinoTCG without patching application code from PiWebDeployer.

No production operation was performed while preparing this handoff.
