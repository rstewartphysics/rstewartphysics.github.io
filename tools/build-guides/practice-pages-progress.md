# Practice pages job: progress log

Brief: `tools/build-guides/practice-pages-job.md`. Branch `claude/practice-pages-all`, one draft pull
request into `main`, never merged by the job. Delete this file with the brief.

States: not started / building / in review / on the branch / left out (and why).

| # | Unit | State | Notes |
|---|---|---|---|
| 1 | Tooling: workflow docs, generator additions, question tool component and its check | on the branch | Built, integrated, reviewed by three independent reviewers (23 findings, fixed). Question tool is off for every course until its unit. |
| 2 | Higher Electricity (5) | in review | All 5 built (gate and shots pass). First review done on all 5: e1, e2, e4, e5 pass with wording notes only; e3 has 1 dispute to fix. Fix and re-review not done. Not wired, not on this branch. |
| 3 | Higher ODU (10) | in review | All 10 built. Reviewed: odu1, 2a, 2b, 3, 4-2, 4-3, 5-1 pass (wording notes); odu5-2 has 1 dispute. Not yet reviewed: odu4-1, odu5-3. Not wired, not on this branch. |
| 4 | Higher PW6 and the four no-deck key areas | building | Built, not reviewed: pw6, standard, nuclear, spectra. h-pw-duality-1 was cut off part-built: build it again from its plan entry. |
| 5 | Higher skills + question tool on | not started | |
| 6 | AH unit 1 | not started | |
| 7 | AH unit 2 | not started | |
| 8 | AH unit 3 | not started | |
| 9 | AH skills + question tool on | not started | |
| 10 | N5 Electricity (S3 lessons) | not started | |
| 11 | N5 Dynamics | not started | |
| 12 | N5 Waves and Radiation | not started | |
| 13 | N5 Properties of matter and remaining Space | not started | |
| 14 | N5 skills + question tool on | not started | |
| 15 | N5 Electronics pages, skills and tool | not started | |
| 16 | N5 Engineering gaps, skills and tool | not started | |

## Restart notes

- **Paused 23 Dec 2026 at the teacher's request (usage limit).** The hourly check-in task is switched off.
- The built but ungated Higher pages (specs, crops, generated pages for units 2 to 4) are NOT on this branch. They
  are saved as one commit on `claude/cool-gates-mcd5sk` of this repo ("WIP safety copy"): to carry on,
  `git fetch origin claude/cool-gates-mcd5sk && git checkout FETCH_HEAD -- assets/higher classes/higher tools/generators/practice-pages/src`
  (then check `git status`: only new `h-*` specs, their pages and new crops should appear).
- Their sidecars are in the private repo `analysis/plans/practice-pages/built/`; every builder's report (badge entry,
  credits lines, Lessons row, teacher reading list) and every reviewer's disputes are in
  `analysis/plans/practice-pages/run-notes/` (`STATE-higher-units-2-4.json` is the summary).

- Page plans (which items go on which page) are done for all five courses and pushed to the private repo:
  `analysis/plans/practice-pages/plan-<course>.json`, with `HANDBOOK.md` (how to write a spec), `CROPS.md` and
  the crop tool `analysis/practice_crops.py`. Do not re-plan. Totals: Higher 20 + 13 skills, AH 18 + 14,
  N5 Physics 33 + 11, Electronics 13 + 5, N5 Engineering 0 gap pages + 16 skills.
- Pages are built by the workflow script kept in the private repo, `analysis/plans/practice-pages/workflows/unit-pages.js`
  (one builder and one independent reviewer a page, in the main checkout; each page's sidecar is in
  `analysis/plans/practice-pages/built/`). Unpushed page work is lost with the container: rebuild only pages with no
  spec on the branch. After the pages of a unit pass, the coordinator wires the shared files (Lessons source, progress
  config, credits, hub), runs the gate and pushes.
- Local preview here: `LANG=C.UTF-8 LC_ALL=C.UTF-8 bundle exec jekyll build` (after `bundle install`, `npm ci`,
  `pip install pymupdf`).
- Built site was 834 MB before this job (Pages limit 1000 MB): watch `du -sm _site` after every unit. Skills
  pages reuse a key-area page's crop with a "Do part ..." line wherever the question is already cropped.

- Private repo tooling (crop script and the like) is on `claude/cool-gates-mcd5sk` of `Qualifications-and-code`.
- Hourly check-in task: "Practice pages job check-in" (delete when §9 is done).
