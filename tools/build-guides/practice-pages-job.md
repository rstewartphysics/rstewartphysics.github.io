# Job brief: all remaining practice pages, skills pages and the question tool

Agreed with the teacher on 23 Dec 2026 (cloud interview). **Plan only: nothing below is built yet.**
Start it in a new cloud session that has this repo and the private `Qualifications-and-code` repo,
with the line: **"Run the practice pages job."** The session then works unattended to the end and
leaves everything in one unmerged pull request for the teacher.
Delete this file when §9 is all ticked.

Every decision marked **(RS)** is the teacher's and is not reopened. Anything marked *(default)* was
chosen by the planning session and may be changed by the teacher before the run.

---

## 1. What gets built

| Piece | What | Rough size |
|---|---|---|
| A. Key-area practice pages | One page per deck part or key area, every course below | 90 to 110 pages |
| B. Skills section | Skills practice pages per course | about 6 pages a course |
| C. Question tool | One app-style page per course: random question, sets, record | 5 pages, one shared component |

**Only official questions (RS).** Every question on a new page is a real SQA past or specimen paper
item from the question bank, `Current = yes`. No original questions are written. Nothing from the
Secure site is ever used.

### Courses and scope (RS: "every key area of every course")

| Course | Build | Notes |
|---|---|---|
| Higher Physics | 16 deck parts with no page: E1 to E5, ODU1, 2a, 2b, 3, ODU4 ×3, ODU5 ×3, PW6. Then the 4 key areas with no deck: Standard Model, nuclear reactions, wave-particle duality, spectra | 10 pages exist |
| Advanced Higher Physics | 9 deck parts: gravitation, general relativity, stellar physics, SHM, interference ×2, polarisation, electric fields ×2. Then no-deck key areas: kinematic relationships, angular motion, rotational dynamics, electromagnetic radiation, uncertainties (the last goes to the skills section) | 11 pages exist |
| S3 / N5 Physics | One set of pages (RS). Where S3 lessons exist the page follows the lesson (Space is done; Electricity 1 to 3 lessons next); every other N5 key area gets a page. Filed under `classes/s3-n5-physics/<unit>/`. Topics come from the ExamBank Scot labels (26 key areas), since the bank's own N5 topic column is mostly empty | 10 pages exist |
| N5 Practical Electronics | One page per key area, under `classes/electronics/` | bank is small (179 parts); pages will be short |
| N5 Engineering Science | Gaps only: any spec key area or deck part with no page among the 18 that exist. Off hold for practice pages only (RS) | audit first; may be few |

Not in this job: S3 Engineering, Higher and AH Engineering Science, a paper builder, a browse and
search page, share-by-link (RS: none of the larger pieces).

### Rules for cutting pages

- **Size (RS):** the existing pattern, about 10 multiple choice and 4 to 5 written questions a page,
  newest and best-rated first. A big key area is split into parts by sub-topic, following the
  deck's parts where it has them (as refraction became three pages).
- **Thin key areas (RS): build it short.** Publish with whatever real items exist, even three.
  A key area with no current item at all gets no page and is listed in the PR.
- **No item on two key-area pages.** A skills page may repeat an item from a key-area page (RS).
- **No outside question links (RS):** new pages carry no "keep going" links to Isaac Science or other
  sites. They keep the "I can" list, the gap-fill ("Say it the exam way"), common errors and the
  slides link.
- **Existing pages stay as they are (RS).** Their ORIGINAL items are left alone and kept out of the
  question tool and skills pages.
- A page with no deck has no slides link. Its "I can" statements come from the course
  specification's wording for that key area; its common errors from the course reports and marking
  instructions.

---

## 2. Where the questions come from

All in the private repo, `analysis/` (read `analysis/data/QUESTION-BANK.md` first):

- `data/question-bank-<course>.csv`: one row per marked part, with marks, key, topic, skill,
  A-type marks, facility, credit wording and the page boxes.
- `bank_query.py` to search, `question_crop.py` to cut the question and its marking instructions.
- `data/exambank-labels.csv`: the ExamBank Scot labels already joined to the bank
  (`exambank_labels.py` re-makes it from a clone of `github.com/Papweer/exambank-scot`).

### ExamBank Scot (RS: labels for picking and ordering)

Its public repo holds question labels (CC BY 4.0) and code (AGPL); it holds no question content.
Use the **labels only**, never its code:

- `EB_topic`: the key area for N5 Physics; a cross-check on the bank's topic elsewhere. Where the
  two disagree, read the question and decide; log each in the PR.
- `EB_kind`, `EB_relationships`: split a big key area into sub-topic parts; pick skills-page items.
- `EB_routine`, `EB_challenging`: place unrated items easy to hard (the generator's `order` field)
  and feed the A-type filter beside the bank's `A_type_marks`.
- `EB_skills` (`SKILLS.uncertainty`, `SKILLS.experimental`): skills-page selection.

Credit "ExamBank Scot" (question labels, CC BY 4.0) once on the credits page, in `CREDITS.md` and
in the provenance checklist.

### Crops in the cloud (RS: yes)

The cloud session cuts the crops itself and commits the PNGs to this repo under
`assets/<course>/`, as the existing pages do. **Never committed here:** bank CSVs, label CSVs, box
coordinates, selection files or question text pulled from the papers (alt text describing a crop
is the existing, allowed exception). First commit of the job updates
`tools/build-guides/site-workflow.md` and `tools/generators/README.md` to say practice-page crops
may now be made in a cloud session that has the private repo.

Crop standard, from the existing specs: 1500 px wide PNG, `w`, `h`, `minw`, tall crops cut into
`pieces` at paragraph gaps, the marking instructions as a separate crop, a full alt text.

---

## 3. Piece A: key-area practice pages

Generator: `tools/generators/practice-pages/build.py`, one `src/<id>.json` per page. Copy the
newest spec of the same course as the model (`h-pw3-1.json` for Higher; `ah-p-qt-1.json` AH;
`s3-space-l*.json` S3/N5; `n5e-b5-d*.json` N5 Engineering). Never edit a generated page.

For each page:

1. Pick the items (§2), write the selection to the session scratchpad only.
2. Cut question and marking-instruction crops; look at every crop (nothing clipped, no neighbour
   question showing, readable at iPad width).
3. Write the spec: `ican`, `cloze`, `mc` (key, feedback for **every** option: wrong picks say why
   without naming a letter, the key starts "Right."), `paper2` with parts, `errors`, `credits`,
   `xb`, `next`, `description`, `search_keywords`, `store` prefix unique to the page. Facility
   chips only where the bank has a real Scotland mean (teacher, 23 Nov 2026); estimated facilities
   only set `order`.
4. Add the course to `AUDIT_2027` behaviour if not already in it, so new pages get easy-to-hard
   order and the "do this first" line. If that would change an existing page's bytes, leave that
   course out and say so in the PR.
5. Run the generator; run `python3 tools/generators/regen_all.py --check` on a clean tree.
6. Wire it in: the Lessons source (`tools/generators/lessons/src/higher.json` / `ah.json`,
   `practice` on the part, then re-run that generator); the unit or level hub for S3/N5,
   Electronics and Engineering (`tools/build-guides/hub-tiles.md`); a badge in
   `assets/js/progress/<ns>.js` (`docs/progress-system-guide.md`); the `COURSES` line in
   `scripts/build-search.mjs` for any new folder.
7. Credits, in the same commit: rows in `classes/credits.html`, `CREDITS.md` and
   `copyright-provenance-checklist.csv`, using the bank's `Credit` wording. Page foot keeps the one
   credit line.
8. Screenshot at 1180 × 760 and 390 wide, light and dark. No sideways scroll, crops centred.

New course chrome the generator does not have yet (N5 Physics key-area pages outside a unit hub,
Electronics) is added as a `course` block in the spec, following how AH, S3 Space and Engineering
were added, with the subject's banner and stylesheet from CLAUDE.md.

---

## 4. Piece B: skills section (RS)

Per course, linked from the course hub and its Lessons page as a "Skills" group. Same generator,
same page pattern, items chosen by skill rather than key area. Reuse of key-area items is allowed.

| Page | Items from |
|---|---|
| Uncertainties | bank topic `UNC`, working skill `UNC`, `SKILLS.uncertainty` |
| Experiments, data and graphs | bank topic `RP`, skills `DATA`, `GRAPH`, `SKILLS.experimental`, kind `graph` |
| Open-ended questions | the 3-mark open-ended items, with the marking instructions' 1, 2 and 3 mark guidance |
| "Show that" questions | working skill `SHOW` |
| "Explain" questions | working skill `EXPL` |
| "Must justify" questions | working skill `JUST` |

Engineering Science and Electronics get the nearest equivalents their papers have (for example
describe / explain, calculations with a data booklet, fault finding and testing); a skill with no
items in a course has no page. Where a skill has many items, split by unit.

---

## 5. Piece C: the question tool (RS)

One page per course (`<course>/question-practice.html`, name *(default)*), linked from the course
hub. Inspired by the Delta Physics multiple choice app and ExamBank Scot's Practice page; no code
copied from either. Built as one shared component (`assets/js/question-practice.js` + a stylesheet)
and a generated data file per course.

**Pool (RS):** every official item on that course's practice and skills pages. No extra crops.
ORIGINAL items are excluded. The data file is written by the practice-page generator from the same
specs (reference, image paths and sizes, alt, marks, key, feedback, parts, key area, skill tags,
A-type flag, the page it belongs to). It holds no box coordinates and no bank columns beyond those.

**Features agreed:**

- **Random question:** one question at a time from the filters, no repeat until the pool is used.
- **Filters:** unit, key area, skill, multiple choice or written, **A-type only**.
- **Sets with results, sized by marks, not questions (RS):** about 10, 20 or 40 marks *(default
  sizes)*; the tool fills to the nearest whole question. At the end: marks overall and by key area,
  every question reviewable.
- **Review my mistakes:** a playlist of questions answered wrong or with marks dropped; shown only
  when there are some.
- **Practise similar:** after a set, one button starts a set on the key areas where marks were
  lost, from questions not yet tried.
- **Marking:** multiple choice marked on screen with the option's feedback. Written questions
  reveal the marking-instructions crop and the pupil taps the marks earned **part by part**.
- **Relationships and data sheet** in a panel beside the question (the course's SQA sheets, already
  on the site where a course has them; credited).
- **Ask-my-teacher list:** bookmark a question; the list shows paper and question references and
  can be attempted as its own set.
- **Key-area strengths map:** the course's key areas as a grid coloured by the pupil's own
  percentage in grade bands, each tile starting a set on that key area. Colour is never the only
  signal: each tile shows its percentage.
- **Backup and restore:** save the record to a file and load it on another device.

**Not included (RS):** timed exam mode, streak challenge with lifelines, sketchpad.

**Site rules that apply:** one-screen rule at 1180 × 760 (question in its own scrolling frame, the
controls always in view; tall crops pan inside the frame); `{% include feedback-button.html %}`;
Pointer Events, tap and keyboard; results through `aria-live="polite"`, no `alert()`; no emojis;
both appearances; reduced-motion block; record kept on the device through `window.Progress`
(`Progress.record`, a badge per course) plus the tool's own key for the detailed record; the
drawn banner with `tool=1`. Each question links back to its practice page.

Add a Playwright check (`scripts/`, run in the PR build beside `npm run sims`) that loads each
course's tool, starts a set, answers a multiple choice item and a written item, and reads the
result.

---

## 5a. Progress, badges and trophies (RS, 23 Dec 2026)

Pupils earn progress while they work, through the one engine (`assets/js/progress.js`) and each
course's config (`assets/js/progress/<ns>.js`). No second system and no fork of the engine: read
`docs/progress-system-guide.md` and run `/add-progress` for any course not yet on it (N5
Electronics pages, N5 Physics key-area pages). If the tool needs something the engine cannot do
from a config (for example a counter of marks attempted), add it to the engine once, as a
subject-neutral feature, in the tooling step.

**Badges**

- Every key-area practice page and every skills page has its own badge, `unlock:"page"`, as the
  existing practice pages do ("Finish the gap-fill and get every multiple choice right").
- The question tool has one scored badge per course, through `Progress.markSeen` / `Progress.record`.
- Hub tiles and Lessons rows show the earned chips (`data-prog-badges`).

**Points and streak in the question tool (RS: count attempts, not marks)**

- Multiple choice earns by being right; a wrong pick breaks the streak.
- A written question earns for being attempted and self-marked, whatever marks the pupil gives.
  Self-given marks never earn points, badges or trophies, so there is no reason to over-mark.
- The strengths map and results still use the real self-given marks.
- A question earns points once; repeats update the record but add nothing.

**Trophies (RS: all four groups).** Built as the config's `ach` entries, each derived from the
record by a pure test, never stored as truth:

| Group | Trophies |
|---|---|
| Completion | every practice badge in a unit; every unit in the course |
| Marks milestones | 50, 200, 500 and 1,000 marks' worth of official questions attempted in the tool |
| Skills | each skills page finished; the whole skills section |
| Tool habits | review-my-mistakes list cleared; every key area practised at least once; a key area moved from the lowest band to the top band on the strengths map; a set of A-type questions completed |

A milestone a course's pool cannot reach (N5 Electronics is small) is left out of that course.

**How it shows (RS: as the site does now).** The engine's existing toast and corner counter, the
badge panel on each course hub, and trophies as a row at the top of that panel. No new visuals, no
blocking dialogs, drawn sprite marks and no emojis on anything new. Earning is announced through
the engine's `aria-live` region.

**Backup and restore** (§5) carries the course's `progress-<ns>-v1` key as well as the tool's own
record, so badges and trophies move with the pupil.

The tool's Playwright check also proves: a right multiple choice answer adds points, a self-marked
written answer adds the attempt and not the marks, and one trophy test fires.

---

## 6. Order and delivery

**Order (RS): Higher, then Advanced Higher, then N5 / S3 Physics**, then N5 Electronics, then N5
Engineering gaps. Within a course: key-area pages, then skills pages. The question tool component
is built once with Higher, then switched on for each course as its pages land.

**Nothing goes live until the teacher has seen it (RS, 23 Dec 2026; replaces "one PR per unit,
auto-merged").** Everything is built on one branch, `claude/practice-pages-all`, and held in **one
pull request into `main`, opened as a draft at the first push and never merged by the job.** The
teacher merges it.

The work still lands in unit-sized commits on that branch, in this order, so the PR can be read a
unit at a time:

1. Tooling: workflow docs, generator additions, the question-tool component and its check (no pages)
2. Higher Electricity (5) · 3. Higher ODU (10) · 4. Higher PW6 and the four no-deck key areas
5. Higher skills + Higher question tool on
6. AH unit 1 · 7. AH unit 2 · 8. AH unit 3 · 9. AH skills + tool on
10. N5 Electricity (S3 lessons) · 11. N5 Dynamics · 12. N5 Waves and Radiation
13. N5 Properties of matter and remaining Space · 14. N5 skills + tool on
15. N5 Electronics pages, skills and tool · 16. N5 Engineering gaps, skills and tool

**Unit gate (RS): checks plus independent review.** A unit is committed to the branch only when:

- the Pages workflow passes on the PR (generators `--check`, sims, search, the new tool check);
- every multiple choice key equals the bank's `MC_key`, and every written part's marks equal the bank's;
- every crop has been looked at and every page screenshotted (§3 step 8);
- a **separate reviewer agent**, given the pages and the marking-instruction crops but not the
  builder's reasoning, has re-worked every question, read every line of feedback, the gap-fill and
  the errors list, and checked each against the marking instructions and the course specification.
  Anything it disputes is fixed and re-reviewed; an item still disputed is dropped from the page
  and listed in the PR.

**Keeping one long-lived branch sound**

- Merge `origin/main` into the branch before each unit (never rebase or force-push it), re-run
  `regen_all.py --check`, and fix any clash in the shared files before building on.
- Stylesheet `?v=` bumps are made once, in the last commit of the job.
- Only `main` deploys, so nothing on the branch reaches pupils. New pages are linked from hubs and
  Lessons pages on the branch only.

**What the teacher gets to look at.** The PR body is kept up to date after every unit and holds:

- a table of every new page by course and unit, with items per page, thin pages marked;
- dropped items, label disagreements and anything a reviewer agent flagged, per unit;
- a reading list for physics and wording;
- how to see it: on the Mac, `git fetch && git checkout claude/practice-pages-all`, then the
  CLAUDE.md build and preview lines. Screenshots of every page (1180 × 760, light) are attached to
  the PR as a build artifact *(default)*, so the pages can also be skimmed without a build.

**Private repo:** any tooling the job adds there (for example a script that fills N5 topics from
the labels) goes on its own branch and PR into `main`, per that repo's CLAUDE.md. That repo is
private and publishes nothing. No crops, no pupil data.

---

## 7. How the run is staffed (RS: parallel agents per unit)

A coordinating session owns the one branch, the shared files and the pull request. Each unit goes to one
builder agent and, when built, one reviewer agent; two or three units at a time.

- **Shared files are edited by the coordinator only, one unit at a time:** `build.py`, the Lessons
  sources, `progress/<ns>.js`, `classes/credits.html`, `CREDITS.md`, the provenance CSV, hubs,
  `build-search.mjs`, stylesheets (`?v=` bumped only in a unit's last commit). Builders hand back
  the rows to add; they write only their own specs and crops.
- Builders work in their own worktrees; the coordinator brings each finished, reviewed unit onto
  `claude/practice-pages-all` in the §6 order. Never commit to `main`, and never merge the PR.
- A builder's brief is this file plus its unit's row in §6, the model spec to copy and the
  private repo's bank guide.

### Stopping and resuming (usage limits, restarts)

The run must be able to stop at any moment and pick up without redoing or losing work.

- **Everything worth keeping is pushed.** Commit and push each unit as it passes its gate; the
  container is temporary.
- **A progress log on the branch**, `tools/build-guides/practice-pages-progress.md`: one line per
  unit (not started / building / in review / on the branch / left out, and why) and, for a unit in
  hand, the pages done so far. Update it at every change of state. Delete it with this file.
- **A wake-up task.** At the start, create an hourly scheduled task into this same session with the
  message "Practice pages job check-in: if the job is not finished and nothing is running, read
  the progress log and the pull request, then carry on from the first unit not on the branch."
  A check-in that finds work running does nothing. Delete the task when §9 is done.
- **On waking:** fetch the branch, read the progress log, check which agents or workflow run are
  still alive, resume the workflow run where one exists, and rebuild only what was never pushed.
  Never start a unit again that is already on the branch.

### When something goes wrong

- A unit that cannot be made to pass its gate is left off the branch, with what failed written in
  the PR body; the run carries on with the next unit.
- A crop that cannot be made clean: drop the item, note it.
- Never skip or weaken a check to get a unit in. Never hand-edit a generated page.
- At the end, mark the PR ready for review and write what is left to `tools/open-jobs.md` (on the
  branch) under a new numbered job: units left out, dropped items, thin pages, and the teacher's
  reading list.

---

## 8. Things only the teacher can do afterwards

- **Merge the pull request.** Until then nothing is live.
- Read the physics and wording of feedback, gap-fills and error lists (listed per PR).
- Try the question tool on a real iPad in Safari.
- Decide whether thin pages stay, and whether any no-deck page should wait for its deck.

## 9. Done when

- [x] Tooling on the branch; workflow docs say cloud may crop
- [x] Higher: 16 deck-part pages, 4 no-deck pages, skills pages, question tool
- [x] Advanced Higher: 9 deck-part pages, no-deck pages, skills pages, question tool
- [x] S3 / N5 Physics: Electricity lesson pages, every other key area, skills pages, question tool
- [x] N5 Practical Electronics: key-area pages, skills pages, question tool
- [x] N5 Engineering Science: gaps filled, skills pages, question tool
- [x] Every new page has a badge; each course has its trophies; the tool earns points as §5a
- [x] Credits page, `CREDITS.md` and provenance checklist (Mac: open-jobs 8) cover every new crop and ExamBank Scot
- [x] `tools/open-jobs.md` holds the leftovers and the teacher's reading list
- [x] One pull request, checks green, marked ready for review, **not merged**
