# Stripboard Planner test: overnight plan to finish

Report-only job on `classes/electronics/board-planner-beta.html` (live, `bp-20261222d`).
The first run stopped on 23 Dec 2026 when the usage limit was reached. Nothing in the page
or its code has been changed. The Mac builds the fixes.

## Done so far (in `raw/`, screenshots in `img/`)

| Area | Tester | Findings | Verifier |
|---|---|---|---|
| Components on one board | `test-parts.json` | 11 | done: 8 confirmed, 3 partly |
| Pupil and teacher usability | `test-usability.json` | 17 | done: 10 confirmed, 7 partly |
| Check my board, several boards | `test-check-multi.json` | 13 | done: 13 confirmed |
| Check my board, logic and switching | `test-check-logic.json` | 15 | **not verified** |
| Check my board, timers | `test-check-timers.json` | 11 | **not verified** |
| Links, cuts, boards, views | `test-wiring.json` | 18 | **not verified** |
| Projects, saving, printing | `test-files.json` | 11 | **not verified** |
| Tablets and touch | `test-touch.json` | 14 | **not verified** |
| Accessibility and site rules | `test-a11y.json` | 18 | **not verified** |
| Robustness and existing tests | none | | **not run** |

Unverified findings are claims, not results, until someone repeats them.

## Jobs left, in order

Run **one job at a time**, never in parallel, on a lower model (`claude-opus-5-6`; jobs 8
and 9 can be `claude-sonnet-5-6`). If the usage limit stops a job, wait for the reset and
carry on with the same job. Commit to `claude/gifted-dijkstra-ifdnky` after every job so
nothing is lost. Each job tests the live page in headless Chromium (Playwright is installed;
do not run `playwright install`; iPad results are emulated, there is no WebKit), keeps
scripts out of the repo, and writes only into this folder.

1. **Verify the check findings** (`test-check-logic.json`, `test-check-timers.json`). Many
   overlap with `test-check-multi.json`, already confirmed: merge duplicates first, then
   repeat only what is new. Re-derive the electronics; decide whether each "correct" layout
   really is correct. Write `raw/verify-check-logic.json` and `raw/verify-check-timers.json`.
2. **Verify `test-files.json`**, starting with the one "blocks" finding (two tabs: one wipes
   the other's projects).
3. **Verify `test-a11y.json`**, starting with its "blocks" finding.
4. **Verify `test-wiring.json`.**
5. **Verify `test-touch.json`.** Mark anything that may be a Chromium touch-emulation quirk.
6. **Robustness pass** (never run): the existing suites in `test/planner/` and
   `tools/generators/stripboard/engine/run-all.sh` as a baseline; live page against `main`
   byte for byte; fast clicks, actions mid-drag, a full board with the CPU throttled 4x,
   offline after load, a crafted saved file with HTML in the names. Then verify its own findings.
7. **Compare with the old planner, thoroughly.** Old: `classes/electronics/stripboard-planner.html`
   ("Plan your own Stripboard Schematic", v3.4) with its guide `stripboard-planner-guide.html`.
   New: `board-planner-beta.html`. Use both on the live site, PC 1366x768 and iPad 1180x820
   (emulated), and build the same three circuits in each (LED and switch; 555 astable; logic gate
   with pull-downs). Write `raw/compare-old-new.json` and a table for the report covering:
   every feature in one and not the other (both directions); the parts list and footprints;
   what each check finds on the same faulty board, fault by fault (the old one reports missing
   cuts under a chip, the new one does not); taps and time for the same job; saving, opening and
   printing; how an old saved board opens in the new one and what is lost or changed; wording and
   names for the same thing; reading load; touch and one-screen fit; accessibility; what the old
   one taught that the new one contradicts. End with three lists: keep from the old, better in the
   new, must fix before the new one replaces the old. Verify the "missing from new" list twice.
8. **Suggest a name.** The working description is "Mr Stewart's stripboard schematic app". Offer
   six to eight names that sound like an app (short, sayable by a 14-year-old, fine as a home
   screen label of about 12 characters, still true if breadboards are added later), each with a
   one-line reason, then recommend one and a runner-up. Web-search each shortlisted name and say
   plainly if an electronics product, app or trade mark already uses it. No school branding. The
   teacher decides; change nothing on the site.
9. **Write the report** `docs/board-planner-test-report-2026-12.md`: merge duplicates across
   areas, drop refuted findings, rank blocks, wrong, confusing, polish; for each give devices,
   steps, what happened, what was expected, screenshot, cause with file and line. Include the old-against-new comparison and the name suggestions as their own sections. Add what
   passed, what could not be tested, and a hands-on checklist for a real iPad in Safari.
   Delete unused screenshots, then add a pointer to `tools/open-jobs.md`.

Verdicts per finding: confirmed, partly (give the correction), refuted (say why), could not
check. Same JSON shape as the three `verify-*.json` files already here.
