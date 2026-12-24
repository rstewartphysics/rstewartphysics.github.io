# Page generators

These scripts build the site's generated pages. **Edit the source here and re-run; never edit
the page.** `tools/` is excluded from the Jekyll build. Each script writes into this repo,
worked out from where the script sits, so it runs from any folder.

| Generator | Run | Writes |
|---|---|---|
| Practice tests | `cd` into the test's folder, then `python3 build.py` / `build_b.py` (S3 Eng and AH Stellar: `build.py a` / `build.py b`; S3 Electricity 1 graphing: `build_graphing.py`) | `classes/{s3-physics/electricity1,s3-engineering,higher/practice-tests,adv/practice-tests}/…` |
| Practice pages (one per deck part) | `python3 tools/generators/practice-pages/build.py` (crops come from the Mac: `_odu6-build/practice/crops_practice.py <part> web`) | `classes/higher/dynamic-universe/*-practice-<n>.html`, `classes/adv/electromagnetism/*-practice-<n>.html` |
| Lessons page cards (one card per topic, one row per deck part) | `python3 tools/generators/lessons/build.py` (edit `src/<course>.json`) | `classes/higher/slides.html`, `classes/adv/slides.html`, between the `lessons:start`/`end` markers |
| Deck answers pages (one per lesson deck; courses in decks/) | `python3 tools/generators/deck-answers/build.py` (Mac only first: `extract.py <course>` reads the answers from the PowerPoints and empties the deck PDF's answer slides) | `*-answers.html` beside each deck’s PDF, in every course |
| Block 6 build guides (Node) | `node tools/build-guides/build-guides.mjs` | `assets/guides/*.json`, read by `assets/js/build-guide.js` |
| Test bench solver (Node) | `npm run bench` (tests, then writes; `-- --check` in CI, `-- --report f.md` for every reading's range) | `assets/js/test-bench-engine.js`, from `test-bench/` and the build guide's layouts |
| Stripboard / breadboard pages | `python3 tools/generators/stripboard/page/build.py` | the four Builder / Planner pages in `classes/electronics/`, and `assets/js/stripboard.js` |

**Retired 22 Dec 2026** (N5 Engineering pare-back): `programmable-control/`, `logic-and-digital-control/` and
`mcq-bank/`. Their pages are now redirects. Do not run them: they would write over the redirects.

**Re-run them all:** `python3 tools/generators/regen_all.py`. With `--check` it then fails if git
sees any change — CI runs that first on every pull request, so a hand edit to a generated page,
or a generator change that was never re-run, is caught before it is lost. Run it from a clean
tree. The packages are pinned in `requirements.txt` to the Mac's versions, because matplotlib's
SVG output changes between releases; CI also installs Trebuchet MS (Microsoft's core fonts),
the graphs' font. A new generator goes in `RUNS` in `regen_all.py` as well as in the table above.

Engine tests (macOS JavaScriptCore, no Node needed): `sh run.sh`, `sh run-bb.sh` and
`sh run-verify.sh` in `stripboard/engine/`. The stripboard `build.py` also writes the shared
engine bundle `assets/js/stripboard.js`, which the four pages load; `npm run stripboard -- --check`
(CI) proves it matches `engine/`.

## Mac-only steps

The repo is public, so some inputs stay on the Mac. Without them every page still builds.

- **Programmable Control.** `--recut` cuts the figures again from the lesson decks into
  `figures/` (commit the result). `--copy-assets` copies the photos, practical sheets (OneDrive)
  and sim file into `assets/`.
- **Logic & Digital Control.** `--redraw` draws the logic diagrams again from the 4a deck artwork
  (`~/claude-work/n5-engineering/b4a/_build/art.py`) into `figures/` (commit the result).
- **Practice tests.** The past-paper blacklists live in `~/claude-work/practice-tests/`. When
  they are there, the Higher and AH builds check every quantity against them; when they are not
  (CI), the build prints "blacklist: not on this machine" and carries on. Planning notes for
  each test are in the `~/claude-work/practice-tests/` copy of its `.md` file.
- **Stripboard.** `build.py --preview --drive=…` reads the UI drivers from
  `~/claude-work/stripboard-builder/page/drivers/`.

Side outputs (marking instructions, answer files, the stand-alone quiz, previews) are written
beside each script and ignored by git.
