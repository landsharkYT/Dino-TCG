# Unsaved card navigation warning

Status: implemented and verified locally. The user approved behavior and all warning copy before implementation.

The user requested a popup when leaving the card editor with an unsaved card. The user accepted both interview rounds and approved the copy listed below.

## Accepted behavior, round one

- An unsaved card draft differs from its last successfully saved state. Include editable fields, features, applied colors/patterns, artwork and crop. Undoing or manually restoring the saved state makes the card clean again. A new untouched form is clean.
- Warn when navigation would discard edits: site links, another card, logout, browser history navigation, reload, closing a tab/window, and leaving the site. Clicking another field, clicking outside the form, or switching tabs is not a discard and should not warn.
- For navigation controlled by the site, offer Stay and Leave without saving, with Stay as the safe default. Do not add implicit saving to this warning.
- Use the browser's native unsaved-change dialog for document unload. Its wording is controlled by the browser and it may not run for mobile process termination. See https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event.

## Design constraints

The editor already has complete draft snapshots and undo/redo history, but leaving/reloading currently clears that history. Existing glossary definitions distinguish draft history from saved versions and catalog actions. These paths were inspected before implementation and are covered by the checks below.

Do not treat a successful status/version action as proof that unsaved draft contents were saved. Save failures must retain draft protection. New edits made while a save is running require comparison to the submitted snapshot, not merely marking the current form clean when the request finishes. The saved baseline now follows the submitted snapshot and accounts for passive image metadata.

## Pre-change editor behavior

- There was no saved baseline or navigation guard. History cursor zero cannot indicate cleanliness because saves retain history and history is bounded.
- Create and update build a payload before awaiting artwork protection and the server action. Creation replaces the current URL and keeps the form mounted. The baseline must follow the confirmed submitted snapshot, including after creation.
- Status changes and version saves operate on persisted card data. They do not submit current form contents and must not clear unsaved-card protection.
- Artwork metadata can fill in dimensions/default crop asynchronously without a user edit. Comparing raw snapshots without accounting for this would falsely mark an untouched form dirty.
- Header links and the logout server-action form require protection. Next's documented Link.onNavigate supports blocking link navigation; browser close/reload and browser history traversal require separate handling. App Router has no documented global cancellable router.events or beforePopState API.

## Accepted behavior, round two

- Accepted: keep protection during a save and after errors or unconfirmed results. A successful response only marks its submitted snapshot saved; later edits remain dirty. Status/version success does not clear dirty card contents. Hold in-site navigation while a card write is running, then reassess the draft before leaving. Browser close/reload still uses its native warning.
- Accepted: protect an in-progress artwork upload and an unsubmitted version note as unsaved editor work. Temporary preview modes, filters, unapplied color previews, and calculator values do not count as saved card edits. Passive image metadata must not trigger a warning.

## Approved UI copy

| Situation | Copy |
| --- | --- |
| Leave title | Leave without saving? |
| Card changes | Your card has unsaved changes. Are you sure you want to leave? |
| Version note only | Your version note hasn’t been submitted. Leaving will discard it. |
| Upload only | Artwork is still uploading, are you sure you want to leave? |
| Multiple reasons | You have unfinished work in this editor. Leaving may interrupt an upload and will discard unsaved edits or notes. |
| Safe button, initially focused | Stay in editor |
| Discard button | Leave without saving |
| Logout title and discard button | Log out without saving? / Log out without saving |
| In-site navigation attempted during a write | Saving your card. Please wait before leaving. |

Native close/reload dialogs use browser-controlled wording. No new persistent unsaved badge or autosave was added.

## Implementation

- `src/lib/unsaved-card.ts` compares the draft with a separately retained confirmed-save baseline. Comparison sorts selected features and field keys and compares crop/size values rather than object-key ordering. Artwork metadata enriches the matching baseline without replacing a committed crop.
- `src/components/editor/card-form.tsx` records only successful submitted snapshots as saved. An unconfirmed card write retains protection until a subsequent confirmed save. The initial untouched new form is clean. Successful creation may replace its URL without prompting and keeps undo history. Status/version operations never mark unsaved card edits clean. Version notes entered during a version save are not erased by its completion.
- `src/components/editor/editor-navigation-guard.tsx` provides one shared guard for the editor, header links and logout. The native HTML dialog traps focus, focuses Stay, supports Escape/backdrop cancellation and offers the approved copy. Modifier-click, downloads, same-page anchors, external URLs, and links opening a new tab retain their appropriate browser behavior. Outside-app/full-document navigation uses beforeunload.
- `src/lib/editor-navigation.ts` cancels same-document Back/Forward navigation through the Navigation API where available. Older browsers use indexed history entries, preserve Next's history state, and restore the current entry before showing the dialog. The root provider initializes tracking before the editor is entered. No sentinel pages are inserted into history.
- Beforeunload is registered only while unsaved work or a write is present. Browser/mobile termination limitations remain as documented above.
- In-site navigation attempted while a write runs is held with the approved status message; it is not replayed automatically. The user may retry once the operation finishes, when the current draft is reassessed.

## Verification

- Production build and TypeScript checks passed. Existing backup filesystem tracing warnings remain.
- Targeted ESLint passed.
- `pnpm test:editor`: 16 tests passed, including four new saved-baseline, passive metadata, feature comparison and protection-state tests.
- The full browser flow passed in Chrome 158 with Navigation API interception, and in Chromium 149 with the Navigation API disabled to exercise the older history path.
- Browser checks cover untouched/new forms, dirty links, Stay/discard, manual reversion, undo/redo, Back/Forward, cancelled native reload and tab close, unsubmitted notes, status/version actions, pending/failed/successful saves, pending artwork drops, creation with URL replacement, passive artwork metadata, and cancelled/confirmed logout.

Run `scripts/verify-unsaved-editor.mjs` against a running local production app with `PLAYWRIGHT_MODULE` and optionally `CHROME_BIN` configured. The default URL is `http://127.0.0.1:3109/dino-tcg`. It uses a local designer session, disposable uniquely named local cards, and injected upload/save failures. Its finally block removes its test cards and tracked artwork-session leases. Existing card contents and accounts are not edited. Set `DINO_HISTORY_FALLBACK=1` to exercise the older history implementation.

No Pi configuration, production data, schema, secrets, or deployment was changed.
