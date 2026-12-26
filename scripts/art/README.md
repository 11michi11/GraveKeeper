# Art import

Cuts a generated picture into game files: background removal, exact scaling, clean dark outline.

| Command | What it does |
| :--- | :--- |
| `npm run art:import -- 5 --try <picture>` | Shows how a candidate for Order 5 would look in the game. Changes no game file. |
| `npm run art:import -- 5` | Writes the game files. Only if Order 5 is `Approved` or `Integrated` in `ORDERS.md`. |

Both write into `docs/art-samples/work/order-<N>/import/`: `compare.png` (original beside result; icons also at 44 px) and, for sheets, `walk.gif` (all directions moving, above the sheet they must match).

`FAIL` stops the import: an empty cell, art that touches its cell edge, art cut off in the game file, or background colour left in the art. `NOTE` is only worth a look. Running it again changes nothing, so `0 changed` means the game files match the recipe. The script cannot judge style, poses or mirrored rows: look at the pictures.

## Recipe

A `json` block in the order's section of `docs/art-samples/ORDERS.md`: a list with one entry per source picture.

| Field | Meaning |
| :--- | :--- |
| `source` | The approved picture in `docs/art-references/`. |
| `key` | Background: `cyan`, `magenta`, or `none` for full pictures. |
| `grid`, `size` | Columns and rows; size of one finished cell in pixels. Cells are never stretched, other shapes get empty sides. |
| `out`, `cells` | For single files: path with `{name}`, and the names row by row (`null` skips a cell). |
| `sheet` | For a spritesheet instead: the one file that gets all cells. Cells are called `R1C1`, `R1C2`, ... |
| `feetRow` | Pixel row right below the feet, the same in every cell. Characters use `152`. |
| `swap` | Pairs of cells that change places, for example `[["R3C2", "R3C4"]]`. |
| `mirrorRows` | For a sheet: pairs of rows, counted from 1; the second becomes the mirror image of the first, for example `[[2, 3]]`. |
| `scale` | Extra scale inside the cell, for example `0.94`. Cells of a padded picture are longer than the game file: use long side / short side, for example `1.40625` for `512x720`. |
| `touchesEdge` | Cells whose art must reach the edge, such as a beam or a wall piece. They are not checked for cut-off art, so look closely. |
| `keepColours` | Cells with real art close to the background colour, such as glass. Leftover background is not checked there, so look closely. |
| `tints` | Turns bluish pixels in an area (left, top, right, bottom as fractions) into shades of one colour. Only if the user asked for it. |
| `wallKit`, `pillars` | For a wall kit picture (Option A walls) instead of `grid`. `{}` finds all pieces and the joints of the vertical run by itself; `pieces` (boxes `[left, top, right, bottom]`) and `joints` replace a wrong measurement. `"cornerFronts": "tee"` gives the two corners with a wall below the front of the T-piece, for a picture whose corner arches are wider than the square. `sheet` gets the 18 wall frames, `pillars` replaces its frames in the shared pillar sheet. `yard.png` shows a small yard as the game draws it. The rules are in `wallKit.mjs` and `wallKitLayout.mjs`. |
| `secondSheet` | Wall kits: the left half of the run goes to `sheet`, the right half to this one (skull and plain ossuary squares). |
| `blueprint` | Wall kits: colours, arches, skulls and style crop for `npm run art:blueprint -- <N>`, which prepares the attachments of the order. |
| `ground`, `beside`, `frameMs` | Preview only: floor tile, sheet to compare with, time per frame. |

The pixel rules are in `convert.mjs` (tested in `tests/artConvert.test.ts`). After changing them, import Orders 1 and 4 again and compare: they were approved as they are.
