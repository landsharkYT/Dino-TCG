# DinoTCG editor language

Terms for card editing and presentation. Existing game terminology is recorded in [CONTEXT.md](CONTEXT.md).

## Language

**Card edit history**:
The ordered record of reversible draft changes to the card being edited. Saved card versions, status changes, and catalog actions are separate from this history.

**Recent custom colors**:
An account's six most recently applied distinct card colors, excluding **Preset colors**. Reusing a custom color makes it the most recent entry.

**Preset colors**:
The five standard card-frame colors available to every designer. An exact RGB match remains a preset regardless of how the designer enters it.

**Applied card color**:
A color choice accepted for the card draft. A temporary color-picker preview becomes an applied color only when the designer confirms it.

**Card text overflow**:
Card text that cannot fit its allotted area at the minimum readable font size. Overflow requires an editor warning and correction before saving, rather than silent truncation.

**Card text budget**:
The readable space available for a card's traits, keywords, rules, and flavor text together. A shorter description consumes less space but does not necessarily introduce fewer mechanics.

**Card selection**:
The set of cards chosen in the editor catalog as the targets of a bulk action.

**Bulk card action**:
One duplication, deletion, or status change applied to a card selection as a whole. It is separate from the draft changes tracked by card edit history.

**Illustration mount**:
The band immediately surrounding a card's artwork window, separate from the outer card frame.

**Frame gutter**:
The visible card background between the illustration mount and the outer frame.

**Card typography**:
The lettering on the card itself, including its title, classification, rules, flavor text, costs, and statistics. It is separate from the website interface typography.

**Card font fallback**:
The typeface used on a card when the preferred typeface is unavailable. The fallback preserves the card's readable content and layout while allowing differences in letter shapes.

**Unsaved card changes**:
Differences between the current card draft and its last successfully saved state. Returning the draft to that state removes those changes, regardless of the position in **Card edit history**.

**Unsaved editor work**:
**Unsaved card changes**, an unsubmitted version note, or artwork still being uploaded. Saving one kind of work does not save the others.

**Canonical feature order**:
The standard order for displaying a card's traits and keywords, independent of selection order. Traits list diet first, thermoregulation second, and other traits last, alphabetically within each category; keywords are alphabetical by name with their values attached.
