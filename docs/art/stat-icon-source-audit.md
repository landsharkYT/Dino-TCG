# Stat icon source verification

All four local SVGs have foreground path commands matching the credited original SVGs, ignoring whitespace and comma separators. The project adds its own colors and outlines. The original asset pages identify these works and their CC BY 3.0 license:

| Local use | Original title and asset page | Creator |
| --- | --- | --- |
| HP | [Health normal](https://game-icons.net/1x1/sbed/health-normal.html) | sbed |
| ATK | [Claw slashes](https://game-icons.net/1x1/lorc/claw-slashes.html) | Lorc |
| DEF | [Shield](https://game-icons.net/1x1/sbed/shield.html) | sbed |
| Size | [Growth](https://game-icons.net/1x1/delapouite/growth.html) | Delapouite |

The Size icon does not match Lorc's Pine tree; the exact match is Delapouite's Growth. The supplied creator attribution was correct.

Run `python3 scripts/verify-stat-icon-sources.py` to repeat the geometry comparison against the originals downloaded from Game-icons.net. Asset-page URLs and original SVG URLs are stored in `public/card-svg credits/sources.json`. The supplied creator links and license links remain in `credits.txt`.

The [CC BY 3.0 terms](https://creativecommons.org/licenses/by/3.0/) require appropriate credit, license information, and identification of adaptations. These icons are licensed works, not public-domain works. This geometry check establishes which asset is used; it is not a general legal clearance of the project.
