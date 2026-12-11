# Artwork and icon source audit

The source lookup confirmed all four stat-icon foreground paths and all 18 bundled silhouette files against first-party SVG downloads. The two current external card images have identified source pages; no reuse permission for Dino TCG was established.

- [Stat icon sources](stat-icon-source-audit.md)
- [Silhouette sources, group A](silhouette-sources-a.md)
- [Silhouette sources, group B](silhouette-sources-b.md)
- [Current card artwork](card-art-source-audit.md)

## Verification

Run `python3 scripts/verify-stat-icon-sources.py` and `python3 scripts/verify-silhouette-sources.py`. The stat comparison checks SVG path tokens because the cards use custom colors and outlines. The silhouette comparison checks complete file hashes. Both scripts download originals from the credited source hosts.

## Limits

The Creative Commons entries remain licensed works, with their attribution, NonCommercial, and ShareAlike terms as applicable. CC0 entries retain their dedication and original creator credits. A credit or source URL does not independently establish permission for unrelated card art. Uploaded artwork has no recorded external source and cannot be traced reliably from the stored database link alone.

No card artwork or database records were replaced or edited during this research. The original supplied credit files are retained; verified source metadata supplements them on the Citations page.
