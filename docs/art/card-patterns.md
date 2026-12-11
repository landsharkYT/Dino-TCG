# Card patterns

Dinosaur cards can use one background texture, selected in Card patterns below Keywords. New cards default to None. The choice is saved with the card and included in versions, backups, and comma-separated values (CSV) exports.

All eight backgrounds are raster WebP assets in `public/card-patterns/`, rendered at 45% opacity behind the title and card information. The illustration window stays separate. Full art hides the pattern and preserves its selection for Standard.

| Pattern | Asset | Treatment |
| --- | --- | --- |
| Herbivore | `herbivore.webp` | Fern impressions and painted botanical grain |
| Carnivore | `carnivore.webp` | Rough umber surface with claw gouges |
| Omnivore | `omnivore.webp` | Bark, leaf litter, seeds, and earth |
| Flying | `flying.webp` | Open blue sky and cumulus clouds |
| Aquatic | `aquatic.webp` | Sediment, reeds, and refracted light |
| Amphibious | `amphibious.webp` | Above-water wetland shoreline, exposed mud and shallow water |
| Ectotherm | `ectotherm.webp` | Sun-baked cracked clay, sandstone and desert dunes |
| Endotherm | `endotherm.webp` | Blizzard, deep snow, windblown powder and buried rocks |

The assets were created with the built-in image generation tool and encoded as WebP at quality 90. [card-patterns.json](card-patterns.json) records prompts or prompt summaries and file checksums. Runtime paths and opacity are defined in `src/lib/card-patterns.ts`.

## Approved expansion

The owner approved Amphibious, Ectotherm, and Endotherm and their actual-renderer previews. Their WebP assets now live in `public/card-patterns/` and are selected through the shared pattern catalog. Existing editor validation, backup/import validation, versions and exports derive from or preserve that catalog value. No database migration or update to existing cards is needed.

Amphibious depicts an above-water wetland shoreline with exposed mud, wet sand, shallow water and scattered reeds. It is distinct from the existing underwater Aquatic treatment. Ectotherm depicts a scorching desert with cracked clay, weathered sandstone and sparse dunes. Endotherm depicts thick snowy tundra during a blizzard, with windblown snowfall, deep accumulation and partially buried rocks.

These names are decorative associations, not trait requirements. Selection remains manual, new cards default to None, and full art hides the pattern without clearing it. Opacity remains 45%.

`pattern-proposals/preview.html` now uses the integrated runtime patterns through the actual renderer, without fixture-only texture substitution. It contains three full texture plates and six card fixtures, showing matching frame colors and an identical-green-frame comparison. All use the same Gallimimus fixture to compare the patterns without assigning their names as traits. `manifest.json` records the approved runtime asset paths and checksums. Candidate files were moved to their final locations rather than duplicated.

Regenerate the offline sheet with `node --import tsx scripts/card-pattern-expansion-preview.tsx`. Browser checks confirmed the primary fixtures loaded their assets, used 45% pattern opacity and kept text within horizontal bounds. Boundary checks confirmed all nine selections, the default None, full-art hiding with preserved selection, and exact approved asset checksums. Type checking and targeted lint passed. `pnpm exec next build --webpack` completed successfully. The default Turbopack build could not complete in this environment because its CSS worker was denied a local port; the earlier restricted attempt also could not fetch Google Fonts. No build configuration was changed.
