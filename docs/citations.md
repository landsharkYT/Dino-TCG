# Citations

`/citations` is public and appears between Editor and Log out in the navigation.

The page lists PhyloPic first and Game-icons.net second, followed by silhouette credits read from `public/species-family-icons/licenses/svgcredit.txt`. Each silhouette row includes the family, the recorded creator or modifiers, and its license. Public-domain entries retain that designation without inventing an author.

The Card stat icons section follows silhouette credits. It reads `public/card-svg credits/credits.txt` and shows HP, ATK, DEF, and Size in separate rows with the actual colored icons, linked creators, and linked licenses. A note identifies the color and outline adaptations made for the cards. Original titles and asset-page links come from `public/card-svg credits/sources.json`; `python3 scripts/verify-stat-icon-sources.py` compares the local SVG paths with those originals.

The artwork table contains every non-draft card, including cards with no artwork. Signed-in designers also see drafts, marked as such. Draft filtering happens in the database query before sending rows to the browser.

Artwork source means the direct external image URL currently used by the card. Uploaded files and missing artwork have empty source cells. App-owned local URLs and URLs under the configured `R2_PUBLIC_URL` are excluded. Historical uploads under a retired storage hostname cannot be identified without retaining that hostname or adding provenance metadata. A pasted URL does not establish authorship or a license; artist names come from the separate Artist field.

The table searches card names, artist names, and source URLs. It preserves alphabetical order, displays full URLs with wrapping, and scrolls horizontally on small screens. It does not load artwork thumbnails.

The page reflects current card content. It does not list old artwork from card-version history. It adds no fields to the database or backup format.

Source research lives in `docs/art/*source-audit.md`. The current externally linked card images have identified source pages but no reuse permission established by this audit. Those cards display the researched source and creator alongside the supplied URL, without changing card data. Matches are tied to image URLs, not card names, so replacing an image does not retain its former attribution.

Confirmed silhouette originals are recorded in `public/species-family-icons/licenses/sources.json`. These supplement the supplied credits with original titles, links, and source metadata. Unmatched originals display "Not yet verified". Run `python3 scripts/verify-silhouette-sources.py` to compare each credited download and saved checksum with the bundled file.
