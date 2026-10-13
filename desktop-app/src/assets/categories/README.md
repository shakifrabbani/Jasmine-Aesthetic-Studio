# Category photos

The Services screen of the POS opens on the menu categories. Put one photo per
category in this folder, named by the category's number:

| File        | Category            |
| ----------- | ------------------- |
| `CAT1.jpeg`  | Nail Extensions     |
| `CAT2.jpeg`  | Gel Color & Designs |
| `CAT3.jpeg`  | Add-Ons             |
| `CAT4.jpeg`  | Eyelash Extensions  |
| `CAT5.jpeg`  | Hair Services       |
| `CAT6.jpeg`  | Tattoos             |
| `CAT7.jpeg`  | Microblading        |
| `CAT8.jpeg`  | Pedicure Manicure   |
| `CAT9.jpeg`  | Facials             |
| `CAT10.jpeg` | Massage             |

- `.jpg`, `.jpeg`, `.png` and `.webp` all work; upper or lower case (`cat1.jpg`
  is the same as `CAT1.jpg`). Keep one file per number.
- The tile is square and shows the whole picture, like the salon's category
  posters (1254 × 1254 px). Any other shape is cropped to the centre. Every
  photo is packed into the installer, so avoid multi-megabyte originals.
- A category with no photo shows a pink placeholder until one is added.
- A category that is on the menu but not in the list above (one a branch added
  for itself, for example) takes a photo named after it in lower case with
  dashes: `Bridal Makeup` → `bridal-makeup.jpg`.

The numbers follow `MENU_CATEGORIES` in `src/lib/catalog.js`. Photos are read
when the app is built: the dev app (`npm run dev`) picks a new file up straight
away; installed tills get them with the next installer (`npm run dist`).
