# Species family icons

The editor list shows a family silhouette after biomass cost. Non-Dinosaur cards, unassigned families, and families without an asset have blank cells. The species-family selector shows each silhouette alongside its family name.

The 18 source SVGs live in `public/species-family-icons/`. CSS masks preserve their proportions and use the surrounding text color. Keep the author and license records in [svgcredit.txt](../../public/species-family-icons/licenses/svgcredit.txt) with the assets.

`src/lib/species-families.ts` lists the supported names. Filenames use the lowercase family name. The catalog includes broader groups such as Sauropoda and Pterosaur; the game's Species Family label does not imply a uniform scientific taxonomic rank.

Corrected catalog names:

| Previous spelling | Corrected name |
| --- | --- |
| Stegosorid | Stegosaurid |
| Dromeasaur | Dromaeosaurid |
| Pachycephasaurid | Pachycephalosaurid |
| Ichtyosaur | Ichthyosaur |

The Natural History Museum documents [Stegosauridae](https://www.nhm.ac.uk/discover/dino-directory/stegosaurus.html), [Pachycephalosauridae](https://www.nhm.ac.uk/discover/dino-directory/pachycephalosaurus), and the spelling [ichthyosaurs](https://www.nhm.ac.uk/discover/what-are-dinosaurs.html). The [Carnegie Museum's published classification](https://file.iflora.cn/fastdfs/group3/M00/00/EE/wKhnrV3GtuGAOXLpAMQOBlhmY8o183.pdf) includes Dromaeosauridae.

Run `pnpm db:fix-family-names` to correct an existing database. The seed command also runs this correction before inserting families. Renaming preserves family IDs; if both spellings already exist, the correction moves species links to the correctly named entry before removing the duplicate. Repeating the command makes no further changes. Backup parsing corrects the same spellings in family names and species references so old backups do not recreate them.

SVG filename corrections also include `ornithimimid` to `ornithomimid`, `theriozinosaurid` to `therizinosaurid`, and `iguanodonid` to `iguanodontid`. The Mosasaur, Plesiosaur, and Ichthyosaur assets now use the catalog names.
