# Editor validation and save feedback

Card creation and updates share `validateCardInput`. The server returns field errors as well as a summary, and the editor validates the same payload before making a save request. Errors appear after the first submit attempt, beside the affected fields and in a linked summary. The first invalid control receives focus. Editing the form then rechecks the values.

Empty Species displays "Enter a species name." Empty numeric inputs remain invalid, and invalid HP or Size values are not replaced with defaults. Card-type rules remain unchanged, including the absence of species fields on non-Dinosaur cards.

Successful creation navigates to the edit page with a one-time "Card created." confirmation beside Save changes. The browser removes the confirmation parameter from the URL without a second navigation. Subsequent saves show "Changes saved." Both messages stay until the next card-data edit. Dropdown search text, preview settings, and feature filtering do not count as card-data edits. Card fields are disabled while saving.

## Searchable dropdowns

Every shared Dropdown is an editable combobox. Focusing it opens the choices; typing filters existing options by a case-insensitive substring. Typing never changes the selected value, creates an option, or submits a form.

- Arrow keys move through matching options. Enter selects the highlighted match.
- Escape cancels the search and restores the selected text.
- Leaving the control cancels the search. A saved-deck menu's footer remains reachable with Tab.
- No matches displays an empty-result message, and Enter does nothing.
- GET filters submit after an option is selected, preserving their existing behavior.
- Rich option labels keep their icons and other details. They supply plain `searchText` for filtering, such as a family name or deck name.

## Verification

Run `pnpm test:editor` for validation regressions. Browser verification also covers missing Species, simultaneous errors and focus, correction, creation and save confirmation, confirmation clearing after text/trait/family changes, no submission during dropdown search, filtered keyboard selection, cancellation, GET filters, saved-deck footer access, and mobile overflow.
