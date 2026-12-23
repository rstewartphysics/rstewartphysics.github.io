# Practice pages job: progress log

Brief: `tools/build-guides/practice-pages-job.md`. Branch `claude/practice-pages-all`, one draft pull
request into `main`, never merged by the job. Delete this file with the brief.

States: not started / building / in review / on the branch / left out (and why).

| # | Unit | State | Notes |
|---|---|---|---|
| 1 | Tooling: workflow docs, generator additions, question tool component and its check | building | |
| 2 | Higher Electricity (5) | not started | |
| 3 | Higher ODU (10) | not started | |
| 4 | Higher PW6 and the four no-deck key areas | not started | |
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

- Page plans (which items go on which page) are done for all five courses and pushed to the private repo:
  `analysis/plans/practice-pages/plan-<course>.json`, with `HANDBOOK.md` (how to write a spec), `CROPS.md` and
  the crop tool `analysis/practice_crops.py`. Do not re-plan. Totals: Higher 20 + 13 skills, AH 18 + 14,
  N5 Physics 33 + 11, Electronics 13 + 5, N5 Engineering 0 gap pages + 16 skills.
- Unit 1 is being built in the main checkout by agents (generator, question tool, gate and shots scripts). If the
  container was lost before unit 1 reached the branch, unit 1 starts again from the brief and the handbook.
- Local preview here: `LANG=C.UTF-8 LC_ALL=C.UTF-8 bundle exec jekyll build` (after `bundle install`, `npm ci`,
  `pip install pymupdf`).
- Built site was 834 MB before this job (Pages limit 1000 MB): watch `du -sm _site` after every unit. Skills
  pages reuse a key-area page's crop with a "Do part ..." line wherever the question is already cropped.

- Private repo tooling (crop script and the like) is on `claude/cool-gates-mcd5sk` of `Qualifications-and-code`.
- Hourly check-in task: "Practice pages job check-in" (delete when §9 is done).
