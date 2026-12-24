# Practice pages: audit job

Brief for the audit of pull request #372 (143 practice pages, five question tools, hubs, badges, credits).
Asked for by the teacher, 23 Dec 2026. **Never merge.** Fix what is found on the branch, then push once.
Delete this file with `practice-pages-job.md`.

Rules: check everything a script can check on every page, and read what it cannot. A finding needs evidence.
Every fault that got past the first checks gets a permanent check where one is possible. No check is weakened.

| # | Area | What is checked | How |
|---|---|---|---|
| 1 | Facts against the bank | Keys, marks, parts, question references, Scotland percentages (real means only) | script, every item |
| 2 | Words that name parts | "This page is about part ..." lines, and every paper cited in "Errors that cost marks" | script, then read |
| 3 | Physics in our own words | Every feedback line, gap-fill, "errors", "I can" and note: right physics, right numbers and units, agrees with the marking instructions, right level | recalculate every sum by script; full read of every line by a fresh reader, each finding then checked against the paper
| 4 | Files | Missing or wrong-size pictures, unused crops, repeated questions, links, anchors, credits | script |
| 5 | AI tells and house style | Stock phrases, repeated wording, talk about how a page was made, spelling, plain English for S3 | script, then read |
| 6 | Question tool | Touch, keyboard, rotate, resume, damaged or full storage, no data, sheet over the marks, strengths map, results | browser |
| 7 | Layout | Banner art under titles, overlaps, sideways scroll, small text: iPad both ways, phone, dark | browser, every page |
| 8 | Badges | Every badge can be earned, each page's id is in its config, older trophies unchanged | script and browser |
| 9 | Public repository | Nothing private: bank rows, private paths, people's names, credentials | script |
| 10 | Weight | Site size, heaviest pages, late loading of pictures | script |

## Findings (23 Dec 2026)

**Found correct, no change:** every answer key, mark, part and Scotland percentage against the question bank; every
"This page is about part ..." line; 263 sums recalculated; no missing, wrong-size or unused picture; no broken link;
nothing private in the public files; saved records survive damage, a full device, rotation and a reload.

**Fixed, physics wording (36 findings):** one wrong statement (the photoelectric effect does not need energy levels, AH open-ended
notes, also on the live Quantum pages); missing conditions (level ground, no external forces, same mass, ignoring air
resistance); feedback that described the wrong diagram as if it were true; photon energy confused with the number of
electrons; claims of "many candidates" that the course reports do not support.

**Fixed, pages:** Oscilloscope page labelled Unit 1 (it is Unit 4); Advanced Higher banner lines repeated the title;
long titles hard to read over the banner drawing; straight quote marks; two notes credited to the teacher that they did not
write; a note where the SQA guidance says pin 3 for pin 1.

**Fixed, question tool:** swiping up on a question did nothing on a phone; no sign that a question went on below its box
or past the side; two open tabs overwrote each other's record; the strengths map turned green after one right answer; a
full device gave no warning; a report did not say which question; "Other questions" renamed "Uncertainties and
experiments"; on phones and upright iPads the banner pushed the question down.

**New permanent checks:** `scripts/question-practice-check.mjs` (swipe, cue, two tabs). The bank and wording checks are in the
private repo, `analysis/practice_audit.py`.

**Left as they are:** the data sheet covers the marks buttons on a wide screen until it is closed; a phone still needs a
sideways swipe on wide questions, because smaller text could not be read; five near-identical questions from different
years stay, because each is a real past-paper question.
