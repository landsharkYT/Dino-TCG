# Card patterns

Dinosaur cards can use one background texture, selected in Card Patterns below Keywords. New cards default to None. The choice is saved with the card and included in versions, backups, and CSV exports.

All five backgrounds are raster WebP assets in `public/card-patterns/`, rendered at 45% opacity behind the title and card information. The illustration window stays separate. Full art hides the pattern and preserves its selection for Standard.

| Pattern | Asset | Treatment |
| --- | --- | --- |
| Herbivore | `herbivore.webp` | Fern impressions and painted botanical grain |
| Carnivore | `carnivore.webp` | Rough umber surface with claw gouges |
| Omnivore | `omnivore.webp` | Bark, leaf litter, seeds, and earth |
| Flying | `flying.webp` | Open blue sky and cumulus clouds |
| Aquatic | `aquatic.webp` | Sediment, reeds, and refracted light |

The assets were created with the built-in image generation tool and encoded as WebP at quality 90. [card-patterns.json](card-patterns.json) records their prompts and SHA-256 hashes. Runtime paths and opacity are defined in `src/lib/card-patterns.ts`.
