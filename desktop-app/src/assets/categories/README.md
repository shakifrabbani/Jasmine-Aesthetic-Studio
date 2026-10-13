# Category photos

The Services screen of the POS opens on the menu categories. Put one photo per
category in this folder, named by the category's number:

| File        | Category            |
| ----------- | ------------------- |
| `CAT1.jpg`  | Nail Extensions     |
| `CAT2.jpg`  | Gel Color & Designs |
| `CAT3.jpg`  | Add-Ons             |
| `CAT4.jpg`  | Eyelash Extensions  |
| `CAT5.jpg`  | Hair Services       |
| `CAT6.jpg`  | Tattoos             |
| `CAT7.jpg`  | Microblading        |
| `CAT8.jpg`  | Pedicure Manicure   |
| `CAT9.jpg`  | Facials             |
| `CAT10.jpg` | Massage             |

- `.jpg`, `.jpeg`, `.png` and `.webp` all work; upper or lower case (`cat1.jpg`
  is the same as `CAT1.jpg`). Keep one file per number.
- Landscape photos look best — the tile is 16:10 and crops to the centre. About
  800 × 500 px is plenty; every photo is packed into the installer, so avoid
  multi-megabyte originals.
- A category with no photo shows a pink placeholder until one is added.
- A category that is on the menu but not in the list above (one a branch added
  for itself, for example) takes a photo named after it in lower case with
  dashes: `Bridal Makeup` → `bridal-makeup.jpg`.

The numbers follow `MENU_CATEGORIES` in `src/lib/catalog.js`. Photos are read
when the app is built: the dev app (`npm run dev`) picks a new file up straight
away; installed tills get them with the next installer (`npm run dist`).
