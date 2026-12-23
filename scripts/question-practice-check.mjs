// Checks the question tool (question practice) of every course that has one, in a real browser,
// before it reaches pupils (tools/build-guides/practice-pages-job.md, sections 5 and 5a).
//
//   npm run qtool                 check _site (after `jekyll build`)
//   npm run qtool -- path/to/site
//
// A course has a tool when the practice-page generator has written its data file,
// assets/data/question-practice/<course>.json, and a page carrying data-qp-course="<course>".
// For each one, on a landscape iPad (1180 x 760), it works through the tool as a pupil would:
//   - the page loads its data with no script error, and nothing scrolls sideways
//   - a set starts; the question's controls are all in view without scrolling the page
//   - a multiple choice question (where the course has any): the right answer adds points, a
//     wrong first pick adds none and ends the streak, and each pick shows its feedback
//   - a written question: the marking instructions appear, the marks are tapped part by part,
//     and marking it 0 still adds the attempt's points and the question's marks to the
//     "marks tried" counter (points count attempts, never the marks a pupil gives)
//   - a set of about 10 marks is within one question of 10 marks; random questions do not repeat
//   - the set ends with a result line; a set answered to the end earns the course's scored badge,
//     and sets ended early never do, however many there are
//   - review my mistakes appears only once there are some; going back over them fires its trophy
//     with 0 given again for a written question (no trophy reads a self-given mark), and full
//     marks on a question that has already earned add no more points
//   - the backup file holds the tool's record and the course's progress key
//   - the strengths map, the ask-my-teacher list and the sheets panel (where the course has sheets) open
// and, dark and at a phone's width (390), that the page loads, a question shows and nothing
// scrolls sideways, and on the phone that a swipe on the question scrolls the page. With no course switched on it says so and passes.
//
// QP_CHROMIUM=/path/to/chrome uses that browser (a machine whose Playwright browser is another build).

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { chromium } from "playwright";

const SITE = resolve(process.argv[2] || "_site");
const DATA_DIR = join(SITE, "assets", "data", "question-practice");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2", ".pdf": "application/pdf" };

const courses = existsSync(DATA_DIR) ? readdirSync(DATA_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort() : [];
if (!courses.length) {
  console.log("question-practice-check: no course has a question tool yet (no assets/data/question-practice/*.json). Nothing to check.");
  process.exit(0);
}

function htmlFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "pagefind" || name === "assets" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) htmlFiles(p, out);
    else if (name.endsWith(".html")) out.push(p);
  }
  return out;
}
const pageOf = {};
for (const file of htmlFiles(SITE)) {
  const m = /data-qp-course="([^"]+)"/.exec(readFileSync(file, "utf8"));
  if (m) pageOf[m[1]] = "/" + file.slice(SITE.length + 1).replace(/\\/g, "/");
}

const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = join(SITE, p);
  try {
    if ((await stat(file)).isFile()) {
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
      return res.end(await readFile(file));
    }
  } catch {}
  res.writeHead(404).end();
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${server.address().port}`;

const plural = (n) => `${n} question${n === 1 ? "" : "s"}`;
const browser = await chromium.launch(process.env.QP_CHROMIUM ? { executablePath: process.env.QP_CHROMIUM } : {});
const failures = [];
const report = [];

async function open(url, view, errors) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height },
    colorScheme: view.dark ? "dark" : "light", reducedMotion: "reduce", hasTouch: view.width < 800 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`script error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error" || /Failed to load resource/.test(m.text())) return;
    errors.push(`console error: ${m.text()}`);
  });
  page.on("requestfailed", (r) => { if (r.url().startsWith(BASE)) errors.push(`did not load: ${r.url().slice(BASE.length)}`); });
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errors.push(`${r.status()}: ${r.url().slice(BASE.length)}`); });
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForSelector("#qpApp[data-qp-ready]", { timeout: 10000 }).catch(() => {});
  return { ctx, page };
}

for (const course of courses) {
  const data = JSON.parse(readFileSync(join(DATA_DIR, course + ".json"), "utf8"));
  const url = pageOf[course];
  const bad = (msg) => failures.push(`${course}: ${msg}`);
  if (!url) { bad(`data file exists but no page carries data-qp-course="${course}"`); continue; }
  if (!Array.isArray(data.items) || !data.items.length) { bad("the data file has no items"); continue; }
  const byId = Object.fromEntries(data.items.map((i) => [i.id, i]));
  const hasMc = data.items.some((i) => i.type === "mc"), hasWr = data.items.some((i) => i.type === "written");
  const pKey = `progress-${data.ns}-v1`;
  const steps = [];

  const errors = [];
  const { ctx, page } = await open(url, { width: 1180, height: 760 }, errors);
  const store = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), pKey);
  const points = async () => (await store()).points || 0;
  const noSideways = async (where) => {
    const w = await page.evaluate(() => document.scrollingElement.scrollWidth);
    if (w > (await page.viewportSize()).width + 1) bad(`${where}: the page scrolls sideways (${w} px wide)`);
  };
  const inView = async (sel, where) => {
    const r = await page.evaluate((s) => {
      const e = document.querySelector(s);
      if (!e || !e.offsetParent) return null;
      const b = e.getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: innerHeight, w: innerWidth, y: scrollY };
    }, sel);
    if (!r) { bad(`${where}: ${sel} is not on the screen`); return; }
    if (r.y > 0 || r.top < 0 || r.bottom > r.h + 0.5 || r.left < 0 || r.right > r.w + 0.5)
      bad(`${where}: ${sel} is not in view at 1180 x 760 without scrolling (top ${Math.round(r.top)}, bottom ${Math.round(r.bottom)})`);
  };
  const current = async () => byId[await page.getAttribute(".qp-stage", "data-qp-item")];
  const chooseType = async (t) => { if (hasMc && hasWr) await page.click(`.qp-segbtn[data-type="${t}"]`); };
  /* answer the question on screen: right (the key, or full marks), wrong (another letter, or 0),
     or "redo" (the key, but 0 again for a written question) */
  const answer = async (right) => {
    const it = await current();
    if (it.type === "mc") {
      const L = right ? it.key : (it.key === "A" ? "B" : "A");
      await page.click(`.qp-opt[data-l="${L}"]`);
    } else {
      if (await page.isVisible("#qpShow")) await page.click("#qpShow");
      for (const g of await page.$$(".qp-mks")) {
        const bs = await g.$$(".qp-mk");
        await bs[right === true ? bs.length - 1 : 0].click();
      }
    }
    return it;
  };
  const record = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), `qp-${course}-v1`);
  const unlocked = async (id) => { const b = (await store()).badges || {}; return !!(b[id] && b[id].unlocked); };
  const toEnd = async (right) => {            // answer every question left in the run, then the results
    for (let n = 0; n < 200; n++) {
      await answer(right);
      const label = (await page.textContent("#qpNext")).trim();
      await page.click("#qpNext");
      if (label === "See my results") return;
    }
    bad("a set never reached its results");
  };

  try {
    if (!(await page.$("#qpApp[data-qp-ready]"))) throw new Error("the tool did not start (the data file did not load, or a script failed)");
    if (await page.$("#qpMistakes")) bad("review my mistakes is offered before any question has been tried");
    if (!(await page.evaluate(() => !!(window.Progress && window.Progress.count)))) throw new Error("the progress engine (Progress.count) is not on the page");
    const defs = await page.evaluate((id) => {
      const all = window.Progress.all();
      return { badge: all.topic.some((b) => b.def.id === id), ach: all.achievements.map((a) => a.def.id) };
    }, data.badge);
    if (!defs.badge) bad(`the scored badge "${data.badge}" is not in the course's progress config`);
    const trophy = defs.ach.find((id) => /-mistakes$/.test(id));
    if (!trophy) bad("the course's progress config has no practice trophies on this page (add Progress.practiceTrophies(...) to its ach list)");
    await noSideways("start screen");
    for (const sel of ['[data-size="10"]', "#qpRandom", "#qpMap", "#qpAsk", "#qpBackup"]) {
      if (!(await page.$(sel))) bad(`start screen: ${sel} is missing`);
    }
    if (!hasMc && (await page.$(".qp-segbtn[data-type]"))) bad("the question-type filter shows though the course has one type only");
    if (!data.items.some((i) => i.a) && (await page.$("#qpA"))) bad("the A-type filter shows though no question is A-type");

    /* ---- a set of about 10 marks is sized by marks; ended early, twice, it earns no badge ---- */
    const poolMarks = data.items.reduce((s, i) => s + i.marks, 0);
    for (let n = 0; n < 2 && data.items.length >= 6; n++) {
      await page.click('[data-size="10"]');
      const ids = ((await record()).cur || {}).ids || [];
      const set = ids.map((id) => byId[id]).filter(Boolean);
      const total = set.reduce((s, i) => s + i.marks, 0);
      if (!set.length || set.length !== ids.length) bad("a set holds a question that is not in the data file");
      else if (total !== poolMarks && Math.abs(total - 10) >= Math.max(...set.map((i) => i.marks)))
        bad(`a set of about 10 marks came out at ${total} marks, more than one question away`);
      if (!(await page.$("#qpEnd"))) { await page.click("#qpNext"); continue; }     // a one-question set
      await answer(true);
      await page.click("#qpEnd");
      if (defs.badge && (await unlocked(data.badge))) bad(`a set ended early (1 of ${ids.length} answered, time ${n + 1}) earned the scored badge "${data.badge}"`);
      if (n === 1) steps.push(`set of about 10 marks: ${total} marks in ${plural(ids.length)}; ended early twice, no badge`);
      await page.click("#qpHome");
    }

    /* ---- random questions: no repeat while there are questions not yet shown ---- */
    {
      const draws = Math.min(data.items.length, 25);
      await page.click("#qpRandom");
      const seen = [(await current()).id];
      for (let n = 1; n < draws; n++) { await page.click("#qpNext"); seen.push((await current()).id); }
      if (new Set(seen).size !== seen.length) bad(`random questions repeated within ${draws} draws from ${data.items.length}`);
      else steps.push(`random: ${draws} draws, no repeat`);
      await page.click("#qpEnd");
    }

    /* ---- multiple choice: right adds points, wrong adds none and ends the streak ---- */
    if (hasMc) {
      await chooseType("mc");
      await page.click('[data-size="10"]');
      await noSideways("multiple choice question");
      for (const sel of [".qp-opts", "#qpNext", "#qpAskBtn", ".qp-frame"]) await inView(sel, "multiple choice question");
      const p0 = await points();
      const it = await answer(true);
      const p1 = await points();
      if (!(p1 > p0)) bad(`a right multiple choice answer (${it.id}) added no points (${p0} to ${p1})`);
      if (!/Right/.test(await page.textContent("#qpFb"))) bad(`${it.id}: the key's feedback did not show`);
      if (!/1 of 1/.test(await page.textContent("#qpStatus"))) bad(`${it.id}: the mark line does not read 1 of 1`);
      await page.click(`.qp-opt[data-l="${it.key}"]`);
      if ((await points()) !== p1) bad(`${it.id}: picking the answer twice added points twice`);
      steps.push(`multiple choice right: +${p1 - p0} points`);
      const nMc = data.items.filter((i) => i.type === "mc").length;
      if (nMc > 1 && (await page.textContent("#qpNext")).trim() !== "See my results") {
        await page.click("#qpNext");
        const w = await answer(false);
        const s = await store();
        if ((s.points || 0) !== p1) bad(`a wrong multiple choice answer (${w.id}) added points`);
        if ((s.streak || 0) !== 0) bad(`a wrong multiple choice answer (${w.id}) did not end the streak`);
        if (!(await page.textContent("#qpFb")).trim()) bad(`${w.id}: a wrong pick showed no feedback`);
        steps.push("multiple choice wrong: no points, streak 0");
      }
      await page.click((await page.$("#qpEnd")) ? "#qpEnd" : "#qpNext");
      if (!/\d+ of \d+ marks?/.test(await page.textContent("#qpScore"))) bad("the multiple choice set gave no result line");
      await page.click("#qpHome");
    }

    /* ---- written: marking shown, marks tapped part by part, the attempt earns and the marks do not ---- */
    if (hasWr) {
      await chooseType("written");
      await page.click('[data-size="10"]');
      const it = await current();
      await noSideways("written question");
      for (const sel of ["#qpShow", "#qpNext", ".qp-frame"]) await inView(sel, "written question");
      const before = await store();
      await page.click("#qpShow");
      if (!(await page.isVisible("#qpMi"))) bad(`${it.id}: the marking instructions did not show`);
      if (it.mi) {
        const ok = await page.waitForFunction(() => { const i = document.querySelector("#qpMi img"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 8000 }).then(() => true, () => false);
        if (!ok) bad(`${it.id}: the marking-instructions crop did not load`);
      }
      const groups = await page.$$(".qp-mks");
      if (groups.length !== it.parts.length) bad(`${it.id}: ${groups.length} mark rows for ${it.parts.length} parts`);
      for (const sel of [".qp-mks", "#qpNext"]) await inView(sel, "written question, marking shown");
      await noSideways("written question, marking shown");
      await answer(false);                                   // 0 for every part
      const after = await store();
      const dp = (after.points || 0) - (before.points || 0);
      const dm = ((after.counters || {})["qp-marks"] || 0) - ((before.counters || {})["qp-marks"] || 0);
      if (!(dp > 0)) bad(`a self-marked written answer (${it.id}, marked 0) added no points: the attempt must earn`);
      if (dm !== it.marks) bad(`${it.id}: the marks-tried counter rose by ${dm}, not the question's ${it.marks} marks`);
      if (!new RegExp(`0 of ${it.marks}\\b`).test(await page.textContent("#qpStatus"))) bad(`${it.id}: the saved line does not read 0 of ${it.marks}`);
      steps.push(`written marked 0 of ${it.marks}: +${dp} points, marks tried +${dm}`);
      /* the same question at full marks: nothing more (a question earns once, marks earn nothing) */
      const p2 = await points();
      await answer(true);
      if ((await points()) !== p2) bad(`${it.id}: changing the self-given marks to full marks added points`);
      await answer(false);
      /* finish the set: a result, and the scored badge */
      const label = (await page.textContent("#qpNext")).trim();
      await page.click("#qpNext");
      if (label !== "See my results") await toEnd(true);
      const score = (await page.textContent("#qpScore")).trim();
      if (!/\d+ of \d+ marks?/.test(score)) bad("the written set gave no result line");
      if (!(await page.$$(".qp-res")).length) bad("the results list no questions to review");
      steps.push(`set result: ${score}`);
      const badge = await page.evaluate((id) => window.Progress.get(id), data.badge);
      if (defs.badge && !(badge && badge.unlocked)) bad(`finishing a set did not earn the scored badge "${data.badge}"`);
      /* review one */
      await page.click(".qp-res .qp-btn");
      if (!(await page.$("#qpBackResults"))) bad("Review did not open the question");
      else await page.click("#qpBackResults");

      /* ---- review my mistakes, and its trophy ---- */
      if (!(await page.$("#qpMistakes"))) bad("review my mistakes is not offered after marks were dropped");
      else {
        const p3 = await points();
        if (trophy && (await unlocked(trophy))) bad(`the trophy "${trophy}" fired before the mistakes were gone back over (changing a self-given mark must not fire it)`);
        /* every multiple choice mistake got right, every written one tried again and given 0 again:
           the trophy fires all the same, because it does not read a self-given mark */
        await page.click("#qpMistakes");
        await toEnd("redo");
        const s = await store();
        /* a multiple choice question got wrong earns when it is got right; a written one has earned already */
        if (!hasMc && (s.points || 0) !== p3) bad("going back over the mistakes list added points for written questions that had earned already");
        if (trophy && !(await unlocked(trophy))) bad(`going back over every mistake (written ones given 0 again) did not fire the trophy "${trophy}"`);
        else if (trophy) steps.push(`trophy fired with 0 given again: ${trophy}`);
        if (((s.counters || {})["qp-band-climb"] || 0) && !hasMc) bad("the band-climb counter was set in a course with no multiple choice (it must not read self-given marks)");
        await page.click("#qpHome");
        /* the list the pupil sees keeps the real marks: still there at 0, gone at full marks */
        if (!(await page.$("#qpMistakes"))) bad("review my mistakes no longer lists a written question that was given 0 again");
        else {
          const p4 = await points();
          await page.click("#qpMistakes");
          await toEnd(true);
          if ((await points()) !== p4) bad("clearing the mistakes list with full self-given marks added points");
          await page.click("#qpHome");
          if (await page.$("#qpMistakes")) bad("review my mistakes still shows after the list was cleared");
        }
      }
    }

    /* ---- the other views ---- */
    if (!(await page.$("#qpMap")) && (await page.$("#qpHome"))) await page.click("#qpHome");
    await page.click("#qpMap");
    const tiles = await page.$$eval(".qp-tile", (ts) => ts.map((t) => t.textContent));
    if (!tiles.length) bad("the strengths map has no key areas");
    if (tiles.some((t) => !/%|Not tried/.test(t))) bad("a strengths-map tile shows neither a percentage nor Not tried");
    await noSideways("strengths map");
    await page.click(".qp-tile");                             // a tile starts a set on its key area
    if (!(await page.$(".qp-stage"))) bad("a strengths-map tile did not start a set");
    else {
      await page.click("#qpAskBtn");
      const panelSheets = (data.sheets || []).some((s) => s.img || s.pieces);
      if (!panelSheets && (data.sheets || []).some((s) => s.href)) {
        if (!(await page.$("a.qp-sheetlinkbtn[href]"))) bad("the course's sheet link is missing from the question");
        if (await page.$("#qpSheetBtn")) bad("a sheets panel button shows though the course's sheets are links only");
      } else if (panelSheets) {
        await page.click("#qpSheetBtn");
        if (!(await page.isVisible("#qpSheets"))) bad("the sheets panel did not open");
        await inView("#qpSheetClose", "sheets panel");
        await inView(".qp-frame", "sheets panel open: the question");
        await noSideways("sheets panel");
        await page.keyboard.press("Escape");
        if (await page.isVisible("#qpSheets")) bad("Escape did not close the sheets panel");
      } else if (await page.$("#qpSheetBtn")) bad("a sheets button shows though the course has no sheets");
      await page.click((await page.$("#qpEnd")) ? "#qpEnd" : "#qpNext");
      if (!(await page.$("#qpAsk")) && (await page.$("#qpHome"))) await page.click("#qpHome");
      await page.click("#qpAsk");
      if ((await page.$$("#qpAskList .qp-res")).length !== 1) bad("the ask-my-teacher list does not hold the question that was added");
      if (!(await page.$("#qpAskSet"))) bad("the ask-my-teacher list cannot be tried as a set");
      /* ---- backup: the file holds the tool's record and the course's progress key ---- */
      await page.click(".qp-subhead .qp-btn");
      await page.click("#qpBackup");
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }), page.click("#qpSaveFile")]);
      const saved = JSON.parse(readFileSync(await dl.path(), "utf8"));
      const keys = Object.keys(saved.keys || {});
      if (saved.course !== course || !keys.includes(`qp-${course}-v1`) || !keys.includes(pKey)) bad(`the backup file does not hold both records (it holds: ${keys.join(", ") || "nothing"})`);
      else steps.push("backup file: both records");
    }
  } catch (e) {
    bad(e.message.split("\n")[0]);
  }
  for (const msg of [...new Set(errors)]) bad(msg);
  await ctx.close();

  /* dark, and a phone: loads, a question shows, nothing scrolls sideways */
  for (const view of [{ name: "dark", width: 1180, height: 760, dark: true }, { name: "phone", width: 390, height: 844 }]) {
    const errs = [];
    const v = await open(url, view, errs);
    try {
      if (!(await v.page.$("#qpApp[data-qp-ready]"))) throw new Error("the tool did not start");
      const wide = async (where) => {
        const w = await v.page.evaluate(() => document.scrollingElement.scrollWidth);
        if (w > view.width + 1) bad(`[${view.name}] ${where}: the page scrolls sideways (${w} px wide)`);
      };
      await wide("start screen");
      await v.page.click('[data-size="10"]');
      if (await v.page.isVisible("#qpShow")) await v.page.click("#qpShow");
      await wide("question");
      if (view.name === "phone") {
        /* a finger on the question itself must move the page */
        await v.page.evaluate(() => window.scrollTo(0, 0));
        const b = await (await v.page.$("#qpFrame")).boundingBox();
        const x = 150, y0 = Math.min(b.y + b.height - 20, 780), touch = await v.ctx.newCDPSession(v.page);
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
        for (let s = 1; s <= 10; s++) {
          await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 - s * 25 }] });
          await v.page.waitForTimeout(16);
        }
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await v.page.waitForTimeout(300);
        if (!(await v.page.evaluate(() => window.scrollY > 0))) bad("[phone] a swipe on the question does not scroll the page");
      }
      /* a question that goes on past its box says so: below it on a wide screen, sideways on a phone */
      await v.page.waitForTimeout(150);
      const cue = await v.page.evaluate(() => {
        const f = document.querySelector("#qpFrame"), wide = innerWidth > 960;
        return { over: wide ? f.scrollHeight - f.clientHeight - f.scrollTop > 24 : f.scrollWidth - f.clientWidth > 24 && f.scrollLeft < 30,
          shown: !document.querySelector(wide ? ".qp-more" : ".qp-sideways").hidden };
      });
      if (cue.over !== cue.shown) bad(`[${view.name}] the "more of this question" cue is ${cue.shown ? "shown with nothing more to see" : "missing"}`);
      if (view.dark) {
        /* a second tab saves an answer: this tab's next save must keep it */
        const two = await v.ctx.newPage(), id = data.items[0].id, key = `qp-${course}-v1`;
        await two.goto(v.page.url());
        await two.evaluate(([k, i]) => { const r = JSON.parse(localStorage.getItem(k)); r.q[i] = { n: 7, got: 0, max: 1, at: "2026-01-01" }; localStorage.setItem(k, JSON.stringify(r)); }, [key, id]);
        await two.close();
        await v.page.waitForTimeout(150);
        await v.page.click("#qpAskBtn");
        const kept = await v.page.evaluate(([k, i]) => ((JSON.parse(localStorage.getItem(k)).q || {})[i] || {}).n, [key, id]);
        if (kept !== 7) bad("an answer saved in a second tab is overwritten by the first");
      }
      await v.page.click((await v.page.$("#qpEnd")) ? "#qpEnd" : "#qpNext");
      if (await v.page.$("#qpMap")) await v.page.click("#qpMap");
      await wide("strengths map");
    } catch (e) {
      bad(`[${view.name}] ${e.message.split("\n")[0]}`);
    }
    for (const msg of [...new Set(errs)]) bad(`[${view.name}] ${msg}`);
    await v.ctx.close();
  }
  report.push({ course, url, items: data.items.length, marks: data.items.reduce((s, i) => s + i.marks, 0), steps });
}

await browser.close();
server.close();

console.log(`question-practice-check: ${courses.length} course(s) checked.\n`);
for (const r of report) {
  console.log(`  ${r.course}  ${r.url}  ${r.items} questions, ${r.marks} marks`);
  for (const s of r.steps) console.log(`      ${s}`);
}
if (failures.length) {
  console.error(`\n${failures.length} problem(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log("\nEvery question tool works.");
