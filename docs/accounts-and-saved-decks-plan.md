# Accounts and saved decks

> Accounts are deferred for the current release. Follow [the migration-free release handoff](deployment/accounts-deferred/README.md). Do not execute the account migration or enrollment instructions below for this release. Earlier account browser results describe the future account-enabled implementation.

Status: account design, screen mockups, wording and final implementation choices approved. Application implementation complete locally; production migration and launch configuration remain pending. No production database changes authorized.

## Existing domain

Before this design, a Designer was the sole catalog editor and a Visitor was an anonymous browser and deck builder. Saved decks belonged to a browser-side library. Share links encoded deck contents.

The approved account model adds persistent ownership and player identity while retaining anonymous browsing. The glossary now records the approved terms.

## Pre-implementation findings

Read-only source inspection found a users table with UUID, username, password hash and creation time. There are no player roles or server-side deck tables. `requireDesigner` accepts a valid signed session without checking a current user record or role. Adding player logins to the current authentication path would therefore grant catalog-editing access. Role enforcement is a prerequisite for player accounts.

The current app has no registration, password-recovery or account-settings interface. The deck library uses localStorage. Source inspection did not access credentials, databases or the Pi.

## Approved scope

- Public self-registration through a "Create account" button beside login.
- First release: individual accounts, private server-saved decks, account settings and password recovery.
- Username/password sign-in initially. Google application sign-in remains deferred and separate from the deployment access gate.
- Each account starts with player permissions. Designer permissions require an explicit grant. The same account can have both.
- Anonymous browsing and browser-saved deck building remain available.
- Permanent account identity supports future features. Match play, leaderboards, collections, rarities and gacha remain deferred.

## Approved authentication library

The owner requested a maintained authentication library instead of expanding the custom login implementation. Better Auth is approved. Its official documentation covers a Drizzle adapter, PostgreSQL support, username sign-in, email/password registration and reset flows. Auth.js Credentials leaves password management, reset and registration logic to the application, which conflicts with the owner's reason for adopting a library.

Sources reviewed:

- https://better-auth.com/docs/adapters/drizzle
- https://better-auth.com/docs/plugins/username
- https://better-auth.com/docs/authentication/email-password
- https://authjs.dev/getting-started/authentication/credentials

A library does not enforce DinoTCG deck ownership or designer permissions automatically. Application authorization remains necessary. Better Auth and its Drizzle adapter are now pinned to 1.7.30. Integration preserves the Pi connection budget and the deployed route prefix. Existing account migration, credential compatibility and session invalidation need explicit acceptance before database operations.

## Approved account and deck behavior

- Require username, email and password. Email remains private. Require verified email before account deck saving; use email for recovery.
- Login usernames are unique without case distinctions. Public display names can change independently of login details and account identity.
- Offer a one-time, selectable import of browser decks into the signed-in account. Preserve browser originals; do not assign them automatically on shared devices.
- Start with explicit Save. Preserve unsaved work locally. Concurrent edits report a conflict and offer a separate copy instead of overwriting silently.
- Account decks are private. Existing content-encoded share links remain independent snapshots without account details or edit access.
- Save incomplete or illegal decks with validation errors. Future match entry will require a legal deck.
- Use current card definitions. Retain selections when a card changes or becomes unavailable; flag availability and legality issues instead of silently removing account deck entries.

## Approved settings, lifecycle and administration

- Use an external transactional email service for verification and recovery. Resend is selected; the verified sender remains unconfigured.
- Account settings include display name, private email, password, active sessions, deck export and account deletion. Avatars, biographies and public profiles remain deferred.
- Sessions last up to 30 days. Provide logout everywhere. Password resets revoke existing sessions. Password and email changes require recent authentication.
- Account deletion requires authentication and confirmation, and removes the account and its server-saved decks. Shared content snapshots remain independent. Account deletion never deletes catalog cards.
- Existing designer migration preserves account IDs, designer access and passwords where compatible. Enroll verified email through a controlled migration, invalidate old sessions, and verify designer access before registration opens. Actual database operations require a separate deployment handoff.
- Add a My decks page beside Deck builder. The library provides browsing, renaming, duplication and deletion; the builder edits decks.
- Limit accounts to 100 server-saved decks, including imports and duplicates. Later limit changes never delete existing decks.
- Isolate unsaved drafts by account. Logout warns about unsaved work before clearing that account's local draft cache. Logging in as another account never adopts those drafts.
- Provide minimal owner-only administration for account suspension, session revocation and granting or removing designer permissions. Never display passwords. Protect the last owner account from accidental removal.

## Approved email, privileged access and backup handling

- Use Resend for transactional verification and recovery emails. A verified sender domain/address and API key still need configuration. The owner has not provided a domain name.
- Require authenticator-app two-factor authentication and recovery codes for owners and designers. Offer it optionally to players.
- Delete account data from active storage immediately. Retained backups may contain older copies until expiry. Record deletions and reapply them before reopening a restored database.
- PiWebDeployer owns backup-retention configuration and restore orchestration. No retention duration has been selected or changed by this design.

## Review artifacts and remaining prerequisites

- UI wording for approval: docs/accounts-ui-copy.md.
- Interactive screen mockup: docs/art/accounts/proposal.html. Fictional data and placeholder two-factor setup only; no requests or credentials.
- The wording document identifies proposed field constraints and administrative details that need approval alongside the text.
- Sending domain, sender address, site-owner contact and backup retention period remain configuration prerequisites.
- Owner grants and emergency recovery need a controlled operator procedure. UI administration grants designer access only.
- Implementation, reviewed migration and deployment acceptance follow design/text approval. No production database changes are authorized by these design approvals.

Any new UI wording will be submitted to the owner for approval. Application design belongs to DinoTCG. Deployment access-policy changes belong to PiWebDeployer and require a separate handoff.

## Additional next-pass requirement

The owner reported misaligned Search and catalog controls after the previous filter pass. Include the separately reviewed catalog alignment correction in the next-pass plan. Its design interview is recorded in docs/catalog-layout-pagination-plan.md. Account UI/text approval does not implicitly approve the catalog proposal or production database operations.

## Implementation interview continuation

The owner requested another grill before account implementation. Approved scope remains in force. Catalog alignment has been implemented separately. This interview preceded implementation. The approved application changes are now implemented; no production migration has been performed.

This round will settle the remaining proposed field limits, owner bootstrap/recovery, email configuration prerequisites and account-deletion details. Read-only source investigation is checking legacy credential encoding, card deletion and backup contents before asking questions that depend on those facts.

### Confirmed continuation findings

- Current content backup export/import/checkpoints exclude users and sessions. Account data must not enter designer-accessible content backups by accident.
- Card deletion is permanent in both single-card and bulk actions. Existing deck selections use slugs; missing selections may be retained internally while disappearing from rendered rows. Account decks need an explicit unavailable-card representation that survives catalog deletion.
- Legacy DinoTCG password hashes and the currently documented Better Auth implementation use different scrypt parameters despite a similar serialized format. A synthetic local test rejected a legacy hash under the current Better Auth parameters. This used no account credentials. Direct hash copying cannot be assumed to preserve login. The chosen pinned library version must be checked during implementation.

The decisions below resolve field constraints, legacy password reset, controlled owner recovery, catalog backup isolation and stable card identity. Domain configuration remains pending and blocks production email readiness, not local implementation.

## Final implementation approvals

- Use the account mockup and full UI wording, including proposed field limits, as the implementation baseline.
- Existing accounts take a one-time reset after email enrollment; preserve IDs and permissions instead of copying incompatible password hashes.
- Explicitly enroll the initial owner. Owner grants and emergency recovery are controlled operator operations, never first-registration behavior.
- Catalog backup exports/imports/checkpoints remain catalog-only. Players export their own decks; infrastructure backups protect the complete database.
- Account decks preserve stable card identity across catalog deletion. Recreated names do not replace deleted entries. Legacy slug-based imports show matches and unresolved cards before saving.

## Local implementation evidence

See docs/deployment/accounts/local-checks.md for the executed checks and docs/deployment/accounts/README.md for migration, mail and launch prerequisites. The approved unsaved-deck dialog uses "Your deck has unsaved changes. Are you sure you want to leave?" with "Stay" and "Discard changes".
