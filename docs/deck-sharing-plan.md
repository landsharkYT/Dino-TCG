# Deck sharing and account integration

Status: approved behavior and UI wording implemented. Source tests, Chrome/Firefox acceptance and the read-only local candidate check passed. See docs/deployment/sharing/README.md.

## Established behavior

A shared deck snapshot contains deck contents independently of an account's private saved deck. It grants no account access or permission to edit the original. Editing or deleting the original does not alter an existing snapshot. Recipients resolve cards against the current public catalog, not frozen card definitions.

These decisions already appear in CONTEXT.md and the approved account plan. Public application sharing remains subject to PiWebDeployer's outer access policy.

## Pre-implementation findings

- Copy share link serializes the current visible card quantities into a d query parameter. It omits the deck name and account identity.
- Account-mode generation converts stable card IDs back to slugs. Links therefore lose the identity guarantee used by saved account decks. A renamed slug becomes unresolved; a deleted-and-recreated slug can resolve to a different card.
- The generated path retains /dino-tcg and points to /builder. Signed-in visitors redirect to /my-decks with the d parameter, where the snapshot becomes a selectable import preview. Importing creates a separate saved deck.
- Guest visitors open the snapshot as an unsaved builder state. Unknown cards remain in its state and validation but are omitted from the visible card rows. Editing creates a browser-saved copy.
- The legacy parser tolerates malformed input, discards invalid quantities and overwrites repeated slug entries. Invalid and empty links lack a distinct error result.
- A visitor who logs in or registers after opening a share link loses the share context. Login finishes at /my-decks without the original snapshot.
- Clipboard failure has no handled fallback in the sharing action.

## Approved decisions

- Copy exactly the currently visible deck, including unsaved edits. Copying does not save or change the source deck.
- Guests and account holders receive the same snapshot preview. Saving a separate copy is explicit. Guests save in their browser; verified accounts save in My decks.
- Preserve the received snapshot through login, registration, verification and two-factor challenge. An existing deck or draft is never replaced automatically.
- Use a versioned format with stable public card IDs. Continue reading legacy slug links. Legacy links cannot recover identity information they never recorded.
- Include the deck name, card selections and quantities. Exclude account identity, email, private deck ID, revision and account-specific metadata.
- Keep incomplete decks, excess quantities and unavailable cards, with validation. Reject malformed payloads explicitly without partial import.
- Every identified sharing gap requires meaningful automated regression coverage, including the account/browser interaction.
- All new UI wording requires owner approval. Existing approved sharing labels and clipboard-failure wording can be reused.

## Verification baseline before implementation

Existing source tests cover deck copy limits, import quantities and validation. Account integration tests cover private ownership, revisions, migration and authentication. Neither constitutes end-to-end share-link acceptance.

Before release, verify generating and opening links in guest and signed-in sessions, production route prefix, preservation of unrelated drafts, no original-deck mutation, unavailable cards, malformed inputs and clipboard failure. Use disposable fixtures. Do not alter production cards or account data to test sharing.

## Required regression checks

| Gap or guarantee | Required check |
| --- | --- |
| Sharing unsaved contents | Copy in a real browser and reopen; visible edits and title survive while the server deck revision and contents remain unchanged. |
| Private account boundaries | Account A shares; guest and account B can preview. B explicitly saves an independently owned copy; neither recipient can read or mutate A's private deck record. |
| Identity after catalog changes | Rename a fixture card; the new link resolves the same ID. Delete/recreate its slug; the original selection remains unavailable and never binds to the replacement. Use only disposable catalog fixtures. |
| Compatibility | Valid legacy links open. New links round-trip names, IDs, quantities and unavailable entries without collapsing selections. |
| Login continuation | Guest opens a snapshot, logs in and returns to it. Repeat with registration, verification, and authenticator challenge through real library handlers and disposable captured mail. Existing account drafts remain intact. |
| Recipient preview | Guest and account previews show every entry, quantity, title and validation. Opening alone changes no browser deck library or account deck. |
| Unavailable cards | Deleted and unresolved selections stay visible through preview, explicit save, reload, export and resharing. |
| Malformed inputs | Truncated, unsupported, duplicate-identity, excessive-size and invalid-quantity inputs produce explicit errors; no partial import or empty fallback is saved. |
| Clipboard rejection | Deny clipboard permission in the browser; the approved failure message and selectable full link remain usable. Successful copying reports success. |
| Route prefix | Copy/open/login/save works with /dino-tcg, not just the unprefixed development route. |
| Snapshot independence | Later edits or deletion of the source saved deck/account do not change the snapshot contents. Current public card definitions still apply. |
| Explicit saves and capacity | Cancel or leave preview without saving changes nothing. Repeated clicks cannot create accidental duplicates. Capacity, verification and network failures preserve the preview and unrelated draft. |

Run focused format/parser tests, real PostgreSQL identity/ownership checks and browser acceptance in Chrome and Firefox. Assertions must check observable results, not source text or implementation details. External email delivery remains a separate deployment acceptance requirement.
