# Electronics circuit/stripboard pairs

The four tap-to-match pairs on the N5 Electronics unit 2 learn pages. Approved by the teacher on 15 Dec 2026.

| Pair id | Page | Output |
|---|---|---|
| `ldr-divider` | `classes/electronics/voltage-dividers.html` | `assets/boards/elec-ldr-divider.json` |
| `thermistor-divider` | `classes/electronics/voltage-dividers.html` | `assets/boards/elec-thermistor-divider.json` |
| `bipolar-switch` | `classes/electronics/transistor-switching.html` | `assets/boards/elec-bipolar-switch.json` |
| `mosfet-switch` | `classes/electronics/transistor-switching.html` | `assets/boards/elec-mosfet-switch.json` |

- `pairs.js`: the source for each pair. It holds the parts, the hole for every leg, the nets, the circuit
  diagram and the labels for the Parts and Connections buttons. It is plain data, kept apart from any one
  engine's drawing code.
- `build.mjs`: loads the stripboard engine from `tools/generators/stripboard/engine/`, checks each board
  against its own netlist (`SBD.check`) and writes the JSON. If a board fails the check, its file is not written.
- In the browser, `assets/js/board-figure.js` draws the board and `assets/js/elec-pair.js` draws the circuit
  diagram and the tap areas.

## Figures (figures.mjs)

`figures.mjs` draws the other learn-page figures with the same engine (PLAN-ELEC E21, E22, teacher 15 Dec 2026):
circuit diagrams for every example, practice and check question (`_includes/elec-figs/<id>.svg`), and each part's
symbol and stripboard footprint for the "Symbols and footprints" table (`sym-<part>.svg`, `fp-<part>.svg`). It also
copies the engine's drawing styles to `assets/css/sbd-figs.css`. Run `node tools/generators/elec-pairs/figures.mjs`
(`--check` to test for stale files). Pages include the SVGs with `{% include elec-figs/<id>.svg %}`.

## Testing-job boards (testing-boards.mjs)

The physical half of the six testing-job pairs on `classes/electronics/testing.html` (teacher 17 Dec 2026: each job
shows the circuit diagram beside the real parts). Each board is drawn by the engine (`renderBoard`) with its test
points, and the meter leads are the engine's own `flyingLeads`. Writes `_includes/elec-figs/tjb-<job>.svg`.
Run `node tools/generators/elec-pairs/testing-boards.mjs` (`--check` to test for stale files). The circuit half is
`tj-<job>` in `figures.mjs`.

## When the new stripboard generator lands (due early 2027)

1. Copy the new engine into `tools/generators/stripboard/` (`npm run stripboard -- --check`).
2. If the API has changed, update the loader at the top of `build.mjs` and the field mapping in its loop.
   Keep `pairs.js` as it is: the layouts were approved as drawn.
3. Run `node tools/generators/elec-pairs/build.mjs` and `node tools/generators/elec-pairs/figures.mjs`, then both with `--check`. All must pass.
4. If the board JSON format has changed, update `board-figure.js` (or switch it to the new renderer).
   Keep the `data-board`, `data-crop` and `data-pair` attributes on the pages.
5. Look at both pages in headless Chrome, light and dark, at 1280 and 390 wide. Tap one part and one
   connection on each pair. Re-shoot: `drafts/elec-1b/shoot_pairs.mjs` in the site-audit project folder.

House rules for the layouts: an npn transistor on stripboard is the metal can (`npn-can`); the MOSFET is
the 2N7000 (`mosfet-92`). The stripboards come from the engine, never drawn by hand.
