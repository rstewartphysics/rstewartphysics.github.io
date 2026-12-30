# Page generators

These scripts build the site's generated pages. **Edit the source here and re-run; never edit
the page.** `tools/` is excluded from the Jekyll build. Each script writes into this repo,
worked out from where the script sits, so it runs from any folder.

| Generator | Run | Writes |
|---|---|---|
| Practice tests | `cd` into the test's folder, then `python3 build.py` / `build_b.py` (S3 Eng and AH Stellar: `build.py a` / `build.py b`; S3 Electricity 1 graphing: `build_graphing.py`) | `classes/{s3-physics/electricity1,s3-engineering,higher/practice-tests,adv/practice-tests}/…` |
| Practice pages, skills pages and the question tool | `python3 tools/generators/practice-pages/build.py` (one page: add its spec id; details below) | `classes/{higher,adv,s3-n5-physics,n5-engineering,electronics}/…-practice*.html` and `*-questions.html`; with a course's tool switched on, `assets/data/question-practice/<course>.json` and its `question-practice.html` |
| Notes pages (one per lesson, in place of the deck PDF) | `python3 tools/generators/notes/build.py` (one `src/<lesson>.json` each; drawings in `figures/`) | `classes/s3-n5-physics/space/*-notes.html` |
| Lessons page cards (one card per topic, one row per deck part) | `python3 tools/generators/lessons/build.py` (edit `src/<course>.json`) | `classes/higher/slides.html`, `classes/adv/slides.html`, between the `lessons:start`/`end` markers |
| Deck answers pages (one per deck that still has a PDF; courses in `decks/`) | `python3 tools/generators/deck-answers/build.py` (edit `src/<deck>.json`) | `<deck>-answers.html` beside the deck PDF |
| Block 6 build guides (Node) | `node tools/build-guides/build-guides.mjs` | `assets/guides/*.json`, read by `assets/js/build-guide.js` |
| Test bench solver (Node) | `npm run bench` (tests, then writes; `-- --check` in CI, `-- --report f.md` for every reading's range) | `assets/js/test-bench-engine.js`, from `test-bench/` and the build guide's layouts |
| Stripboard / breadboard pages | `python3 tools/generators/stripboard/page/build.py` | the four Builder / Planner pages in `classes/electronics/`, and `assets/js/stripboard.js` |

## Practice pages, skills pages and the question tool

One `practice-pages/src/<id>.json` per page. `build.py` with no argument checks every spec, writes
every page and then the question tool files; `build.py <id>` writes that page only; `build.py --tool`
writes only the tool files. A mistake stops the run with a list (exit 1) before anything is written.

**Crops.** The question and marking-instruction pictures are cut from the SQA papers with
`analysis/practice_crops.py` in the private `Qualifications-and-code` repo, on the Mac or in a cloud
session that has that repo (teacher, 23 Dec 2026). Only the PNGs come here (`assets/<course>/`).
Never here: bank or label CSVs, box coordinates, selections, question text.

**Spec fields added 23 Dec 2026** (older specs do not have them and are not edited):

| Field | Type | Meaning |
|---|---|---|
| `audit` | `true` | A new page of any course: easy-to-hard order, the "Start with the warm-up" line, the gap-fill instruction, `description` in the front matter. Same as a course in `AUDIT_2027`, but for this page only. Needs `tool`, and `parts` on every written item |
| `tool` | object | `{"course", "unit", "ka", "ka_name"}` on a key-area page, `{"course", "skill", "skill_name"}` on a skills page. `course` is a file in `tool/`; `unit` and `skill` are ids from it |
| `parts[].facility` | number or `null` | `null` = no Scotland mean for that part: no chip and no figure for it. With any `null`, the question is placed by its `order` |
| `order` | number | Now optional; 50 when missing |
| `skills`, `a` (item) | list, bool | Working-skill codes (`CALC`, `SHOW` …) and the A-type flag, for the question tool |
| `ka`, `unit` (item) | ids | On a skills page: the key area and unit the question belongs to |
| `lead` (item) | HTML | A line above the crop ("Do part (b)(ii) only."). Now on multiple choice too |
| `p2_title` | text | Heading of the written-questions section for this page ("Open-ended questions") |
| `guidance` | HTML, or `{"title", "html"}` | A panel above the written questions (how a 3 mark open-ended answer is marked) |

No deck, examples or links: no pill row. No `xb`, `keep_going` or `next`: no "Keep going" panel.
The `out` folder is made if it is missing.

**Question tool.** `practice-pages/tool/<course>.json`, one per course (`higher-physics`,
`ah-physics`, `n5-physics`, `n5-electronics`, `n5-engsci`):

| Key | Meaning |
|---|---|
| `on` | `true` writes the data file and the tool page in the full run |
| `name`, `ns`, `badge`, `out`, `theme_color`, `course` | Course name, progress namespace, the tool's scored badge, the tool page, and the chrome block a spec's `course` takes |
| `units`, `skills` | `[{"id", "name"}]` in course order. A skill may add `"codes": ["SHOW"]`: questions tagged with that code get the skill |
| `sheets` | Relationships and data sheets: `[{"title", "img", "w", "h", "alt"}]` or `[{"title", "href"}]` |
| `ka_order` | Optional key-area ids in course order (otherwise unit by unit, as first met) |
| `pages` | For specs older than the tool: `{"<spec id>": {"unit", "ka", "ka_name"}}` |
| `items` | For their questions: `{"<item id>": {"parts": [{"label", "marks"}], "skills": [...], "a": true}}`. A written question with no parts here or in its spec is marked in the tool as one "whole question" row; the run lists those of more than 1 mark on stderr, to be filled before the course is switched on |
| `rename` | `{"<spec id>": {"<item id>": "<id in the tool>"}}` where two old pages show different parts of a question under one id |

The data file, `assets/data/question-practice/<course>.json`, holds `course`, `name`, `ns`, `badge`,
`units`, `key_areas` (`id`, `unit`, `name`, `page`), `skills`, `sheets` and `items`: every official
question on the course's pages, once each (`id`, `type` `mc` or `written`, `ref`, `year`, `marks`,
`unit`, `ka`, `skills`, `a`, `page`, `q`, and where they apply `lead`, `key`, `fb`, `mi`, `mi_note`;
`parts` as label and marks). The key-area page's copy of a question wins; a skills page adds its
skill. The teacher's own questions, check questions and booklet answers are left out. It is what
the pages already show: no boxes, no bank columns. The page comes from `tool_page.py`.

The run stops on: one id with two different crops; a multiple choice item without five `fb` lines,
with a key outside A to E, or whose key's feedback does not start "Right."; parts that do not add
up to `marks`; an `audit` spec with no `tool`; a `store` or `out` used twice.

**Lessons source** (`lessons/src/<course>.json`), added 23 Dec 2026: a topic with no deck takes
`"parts": []` and its own `"practice"` (`{"href", "badge"}`, or a list of `{"label": "Practice 1",
"say", "href", "badge"}`); a unit with `"practice_only": true` (a Skills group) has a two-column
table, name and Practice (`"head"` names the first column, default "Skill"). A topic keeps its
Topic page and practice test links when it gains practice pages.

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
