// Checks the question tool (question practice) of every course that has one, in a real browser,
// before it reaches pupils (tools/build-guides/practice-pages-job.md, sections 5 and 5a).
//
//   npm run qtool                 check _site (after `jekyll build`)
//   npm run qtool -- path/to/site
//   npm run qtool -- _site higher-physics n5-physics     only these courses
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
// then Find a question:
//   - the list for each filter, for all of them together and for a word search is worked out again here
//     from the data file and compared, question for question, in exam order
//   - a question opens whole: every part's crop and a row of marks for every part, with the part on the
//     chosen topic marked; Next, Previous and Back to the list keep their place; the list is coloured by the marks
//   - a set left unfinished is still there after a list has been worked through
//   - the shared link opens the same list, a link with nonsense in it still works, the QR code is drawn
//   - print makes the pages asked for, and only those, with every picture loaded
//   - every paper called whole adds up to its marks and only those have a timer. A paper is sat: no feedback,
//     answers can change, the clock pauses, hides, comes back paused after a reload and stops at 0;
//     then the multiple choice marks itself, the written questions come round, and the total is out of the paper's marks
// and, dark and at a phone's width (390), that the page loads, a question shows and nothing
// scrolls sideways, and on the phone that a swipe on the question scrolls the page. With no course switched on it says so and passes.
//
// QP_CHROMIUM=/path/to/chrome uses that browser (a machine whose Playwright browser is another build).

import { createHash } from "node:crypto";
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

const only = process.argv.slice(3);
const courses = existsSync(DATA_DIR) ? readdirSync(DATA_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((c) => !only.length || only.includes(c)).sort() : [];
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

async function open(url, view, errors, reloads = false) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height },
    colorScheme: view.dark ? "dark" : "light", reducedMotion: "reduce", hasTouch: view.width < 800 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`script error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error" || /Failed to load resource/.test(m.text())) return;
    errors.push(`console error: ${m.text()}`);
  });
  page.on("requestfailed", (r) => { if (r.url().startsWith(BASE)) errors.push(`did not load: ${r.url().slice(BASE.length)}${reloads && r.failure()?.errorText === "net::ERR_ABORTED" ? " [dropped by a reload]" : ""}`); });
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errors.push(`${r.status()}: ${r.url().slice(BASE.length)}`); });
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForSelector("#qpApp[data-qp-ready]", { timeout: 10000 }).catch(() => {});
  return { ctx, page };
}

/* ---- Find a question ---- */
async function findChecks(course, data, url, bad, steps) {
  const items = Object.fromEntries(data.items.map((i) => [i.id, i])), papers = Object.fromEntries(data.papers.map((p) => [p.id, p]));
  const Q = data.questions, KA = Object.fromEntries(data.key_areas.map((k) => [k.id, k.name])), UN = Object.fromEntries(data.units.map((u) => [u.id, u.name]));
  const all = (q) => [...q.ids, ...(q.also || [])].map((i) => items[i]);
  const marks = (q) => q.ids.reduce((s, i) => s + items[i].marks, 0);

  /* the data itself */
  const held = new Set(Q.flatMap((q) => [...q.ids, ...(q.also || [])]));
  for (const i of data.items) if (!held.has(i.id)) bad(`find: ${i.id} is in no question, so it cannot be found`);
  for (const p of data.papers) {
    const total = Q.filter((q) => q.p === p.id).reduce((s, q) => s + marks(q), 0);
    if (p.full !== (total === p.marks)) bad(`find: ${p.name} is ${p.full ? "" : "not "}called whole, but its questions add up to ${total} of ${p.marks} marks`);
    if (p.full && !p.minutes) bad(`find: ${p.name} is whole but has no time`);
  }

  const errors = [];
  const { ctx, page } = await open(url, { width: 1180, height: 760 }, errors, true);
  const rows = () => page.$$eval(".qp-row", (rs) => rs.map((r) => r.dataset.q));
  const key = `qp-${course}-v1`;
  const record = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), key);
  const same = async (want, what) => {
    const got = await rows();
    if (got.join() !== want.map((q) => q.id).join()) bad(`find: ${what} lists ${got.length} questions, expected ${want.length}${got.length === want.length ? " (another order or other questions)" : ""}`);
    if (want.length) {
      const head = await page.textContent("#qpFound"), m = want.reduce((s, q) => s + marks(q), 0);
      if (!head.startsWith(`${plural(want.length)}, ${m} mark`)) bad(`find: ${what} says "${head}", expected ${want.length} questions, ${m} marks`);
    }
  };
  const inside = async (sel, where) => {
    const b = await (await page.$(sel))?.boundingBox();
    if (!b || b.y < 0 || b.y + b.height > 760.5 || b.x < 0 || b.x + b.width > 1180.5) bad(`${where}: ${sel} is not in view at 1180 x 760`);
  };
  /* the two boxes side by side end on the same lines (teacher, 24 Dec 2026) */
  const level = async (a, b, where) => {
    const [x, y] = [await (await page.$(a))?.boundingBox(), await (await page.$(b))?.boundingBox()];
    if (!x || !y || Math.abs(x.y - y.y) > 1 || Math.abs(x.height - y.height) > 1) bad(`${where}: ${a} and ${b} are not the same height`);
  };
  const find = async (hash) => { await page.evaluate((h) => { location.hash = h; }, "#find" + (hash ? "?" + hash : "")); await page.waitForTimeout(30); };

  await page.click("#qpHow");
  if (!(await page.$(".qp-pop .qp-steps li"))) bad("How to use does not open");
  await page.keyboard.press("Escape");
  if (await page.$(".qp-pop") || (await page.evaluate(() => document.activeElement.id)) !== "qpHow") bad("Escape does not close How to use and go back to its button");

  /* a set is left unfinished first: nothing done here may lose it */
  await page.click("#qpGoRandom");
  await page.click('[data-size="20"]');
  const left = JSON.stringify((await record()).cur.ids);
  await page.reload(); await page.waitForSelector("#qpApp[data-qp-ready]");
  await page.click("#qpGoFind");
  await same(Q, "no filter");
  if (await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth + 1)) bad("find: the page scrolls sideways");
  for (const sel of ["#qpWords", "#qpTop", "#qpShare", "#qpPrintBtn", ".qp-row"]) await inside(sel, "find a question");
  if (await page.isVisible("#qpMoreBody")) bad("find a question: the second row of filters is open before it is asked for");
  await page.click("#qpMore");
  if (!(await page.isVisible("#qpMoreBody"))) bad("find a question: More filters does not open the second row");
  for (const sel of ["#qpSelFrom", "#qpTop", ".qp-row"]) await inside(sel, "find a question, more filters");

  /* each filter on its own, from its own control, then together */
  /* a filter in the second row is reached as a pupil reaches it: More filters first */
  const sel = async (id, v) => { if (!(await page.isVisible(id))) await page.click("#qpMore"); await page.selectOption(id, v); };
  for (const k of data.key_areas) {
    const want = Q.filter((q) => all(q).some((i) => i.ka === k.id));
    if (!want.length) continue;
    await find(`ka=${encodeURIComponent(k.id)}`);
    await same(want, `key area ${k.name}`);
  }
  await find("");
  const u = data.units.find((x) => data.items.some((i) => i.unit === x.id));
  if (await page.$("#qpSelUnit")) { await sel("#qpSelUnit", u.id); await same(Q.filter((q) => all(q).some((i) => i.unit === u.id)), `unit ${u.name}`); await page.click("#qpClear"); }
  for (const p of data.papers) { await sel("#qpSelPaper", p.id); await same(Q.filter((q) => q.p === p.id), `paper ${p.name}`); if (!!(await page.$("#qpSit")) !== p.full) bad(`find: ${p.name}: the timer is ${p.full ? "missing" : "offered, but the paper is not whole"}`); }
  await page.click("#qpClear");
  const year = (q) => papers[q.p].year || items[q.ids[0]].year || 0;
  const ys = [...new Set(Q.map(year).filter(Boolean))].sort(), y1 = ys[1], y2 = ys[ys.length - 2];
  await sel("#qpSelFrom", String(y1)); await sel("#qpSelTo", String(y2));
  await same(Q.filter((q) => year(q) >= y1 && year(q) <= y2), `${y1} to ${y2}`);
  await page.click("#qpClear");
  if (await page.$("#qpSelType")) { await sel("#qpSelType", "mc"); await same(Q.filter((q) => all(q).some((i) => i.type === "mc")), "multiple choice"); await page.click("#qpClear"); }
  if (await page.$("#qpSelSkill")) { const s = data.skills.find((x) => data.items.some((i) => i.skills.includes(x.id))); await sel("#qpSelSkill", s.id); await same(Q.filter((q) => all(q).some((i) => i.skills.includes(s.id))), `skill ${s.name}`); await page.click("#qpClear"); }
  if (await page.$("#qpFindA")) { await page.check("#qpFindA"); await same(Q.filter((q) => all(q).some((i) => i.a)), "A-type"); await page.click("#qpClear"); }
  /* a word search: every word, from the start of a word, whatever the capitals and apostrophes */
  const word = (() => { const n = {}; for (const q of Q) for (const w of new Set(all(q).map((i) => i.q.alt || "").join(" ").toLowerCase().match(/\b[a-z]{6,9}[^s\W]\b/g) || [])) n[w] = (n[w] || 0) + 1; return Object.keys(n).filter((w) => n[w] >= 3 && n[w] <= 12).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1))[0]; })();
  await page.fill("#qpWords", word.toUpperCase()); await page.waitForTimeout(300);
  const text = (q) => " " + [q.ref, ...all(q).map((i) => `${KA[i.ka]} ${UN[i.unit]} ${i.q.alt || ""}`)].join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " ");
  const hits = Q.filter((q) => text(q).includes(" " + word));
  await same(hits, `the word "${word}"`);
  await page.fill("#qpWords", word + " zzqx"); await page.waitForTimeout(300);
  if ((await rows()).length || !/No questions match/.test(await page.textContent("#qpFound"))) bad("find: a word in no question does not say that nothing matches");
  await page.click("#qpClear");
  steps.push(`find: ${Q.length} questions, every filter and "${word}" (${hits.length}) list the right ones`);

  /* a whole question, opened by a topic that only some of it is on */
  const mixed = Q.map((q) => ({ q, on: q.ids.filter((i) => items[i].ka === items[q.ids[0]].ka) })).find(({ q, on }) => on.length < q.ids.length && Q.filter((x) => all(x).some((i) => i.ka === items[q.ids[0]].ka)).length > 2);
  if (mixed) {
    const { q, on } = mixed, ka = items[q.ids[0]].ka;
    const list = Q.filter((x) => all(x).some((i) => i.ka === ka)), at = list.indexOf(q);
    await find(`ka=${encodeURIComponent(ka)}`);
    await page.click(`.qp-row[data-q="${q.id}"]`);
    if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== q.ids.join(" ")) bad(`${q.id}: the whole question did not open`);
    await level(".qp-frame", ".qp-side", q.id);
    if ((await page.$$(".qp-item")).length !== q.ids.length) bad(`${q.id}: ${q.ids.length} parts are held but not all are shown`);
    if ((await page.$$(".qp-item.is-hit")).length !== on.length) bad(`${q.id}: the part on the topic is not marked`);
    if (!new RegExp(`on this topic: ${on.reduce((s, i) => s + items[i].marks, 0)} mark`).test(await page.textContent("#qpTopic"))) bad(`${q.id}: the topic line is wrong: ${await page.textContent("#qpTopic")}`);
    await inside("#qpShow", "a question from the list"); await inside("#qpList", "a question from the list");
    await page.click("#qpShow");
    const groups = await page.$$(".qp-mks"), parts = q.ids.reduce((s, i) => s + items[i].parts.length, 0);
    if (groups.length !== parts) bad(`${q.id}: ${groups.length} mark rows for ${parts} parts`);
    const labels = await page.$$eval(".qp-partlab", (ns) => ns.map((n) => n.textContent.split(":")[0]));
    if (new Set(labels).size !== labels.length || labels.includes("Whole question")) bad(`${q.id}: the parts are not each named: ${labels.join(", ")}`);
    for (const id of q.ids) if (items[id].mi && !(await page.$(`.qp-mi img[src="${(items[id].mi.pieces || [items[id].mi])[0].img}"]`))) bad(`${id}: its marking is not shown`);
    for (const g of groups) { const bs = await g.$$(".qp-mk"); await bs[bs.length - 1].click(); }
    if (!new RegExp(`${marks(q)} of ${marks(q)}\\b`).test(await page.textContent("#qpStatus"))) bad(`${q.id}: the saved line does not read ${marks(q)} of ${marks(q)}`);
    const r = await record();
    for (const id of q.ids) if (!r.q[id] || r.q[id].got !== items[id].marks) bad(`${id}: its marks were not saved from the whole question`);
    if (JSON.stringify((r.cur || {}).ids) !== left) bad("working through a list lost the unfinished set");
    /* next, previous, back: the place is kept */
    if (at < list.length - 1) {
      await page.click("#qpNext");
      if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== list[at + 1].ids.join(" ")) bad("Next in the list does not follow the list");
      await page.click("#qpPrev");
      if (!new RegExp(`${marks(q)} of ${marks(q)}`).test(await page.textContent("#qpStatus"))) bad("Previous lost the marks just given");
    }
    await page.click("#qpList");
    await same(list, "back to the list");
    const row = await page.$eval(`.qp-row[data-q="${q.id}"]`, (n) => { const b = n.getBoundingClientRect(); return { cls: n.className, got: n.textContent, focus: document.activeElement === n, seen: b.top >= 0 && b.bottom <= innerHeight }; });
    if (!row.focus || !row.seen) bad("Back to the list does not come back to the question just left");
    if (!/qp-band-top/.test(row.cls) || !row.got.includes(`${marks(q)} of ${marks(q)}`)) bad("the list does not show the marks just given");
    await sel("#qpSelShow", "new");
    if ((await rows()).includes(q.id)) bad("Not tried yet still lists a question that has been marked");
    await sel("#qpSelShow", "");
    steps.push(`whole question ${q.ref}: ${parts} parts marked, topic part shown, place kept`);
  } else await find("");

  /* colours: under 50, 50 to 69, 70 and over */
  const three = Q.filter((q) => q.ids.length === 1 && !q.also).slice(0, 4);
  await page.evaluate(([k, ids]) => { const r = JSON.parse(localStorage.getItem(k)); [[49, 100], [50, 100], [69, 100], [70, 100]].forEach(([got, max], n) => { r.q[ids[n]] = { n: 1, got, max, at: "2026-01-01" }; }); localStorage.setItem(k, JSON.stringify(r)); }, [key, three.map((q) => q.ids[0])]);
  await page.evaluate(() => history.replaceState(null, "", location.pathname + "#find")); await page.reload(); await page.waitForSelector(".qp-row");
  const bands = await page.evaluate((ids) => ids.map((i) => /qp-band-(\w+)/.exec(document.querySelector(`.qp-row[data-q="${i}"]`).className)[1]), three.map((q) => q.id));
  if (bands.join() !== "under,low,low,top") bad(`find: 49, 50, 69 and 70% are coloured ${bands.join(", ")}`);
  await sel("#qpSelShow", "lost");
  if (!(await rows()).includes(three[0].id)) bad("Marks dropped does not list a question with marks dropped");
  await page.click("#qpClear");

  /* share: the link opens the same list; nonsense is left out */
  await sel("#qpSelFrom", String(y1)); await page.fill("#qpWords", word); await page.waitForTimeout(300);
  const before = await rows();
  /* Safari does not focus a button when it is tapped: do the same here, so closing the window is tested as an iPad does it */
  await page.evaluate(() => { document.activeElement.blur(); document.addEventListener("mousedown", (e) => e.preventDefault(), { once: true, capture: true }); });
  await page.click("#qpShare");
  const link = await page.inputValue("#qpLink");
  if (!(await page.waitForSelector("#qpQr svg path", { timeout: 5000 }).catch(() => null))) bad("the QR code was not drawn");
  /* the code for this address was read back correctly by a separate QR reader when it was stored */
  const qr = await page.evaluate(() => (/ d="([^"]+)"/.exec(window.QRCode.svg("https://mrstewartphysics.co.uk/classes/higher/question-practice.html#find?paper=2025-p2", "x")) || [])[1] || "");
  if (createHash("sha256").update(qr).digest("hex").slice(0, 16) !== "ebf0f6ef960d0ed5") bad("the QR code encoder has changed: decode a code with a QR reader, then store its new hash here");
  await inside("#qpCopy", "share");
  await page.keyboard.press("Escape");
  if (await page.$(".qp-pop")) bad("Escape did not close the share window");
  if (!(await page.evaluate(() => document.activeElement.id === "qpShare"))) bad("closing the share window loses the place");
  const other = await ctx.newPage();
  await other.goto(link); await other.waitForSelector("#qpFound");
  if ((await other.$$eval(".qp-row", (rs) => rs.map((r) => r.dataset.q))).join() !== before.join()) bad("the shared link opens another list");
  await other.goto("about:blank");
  await other.goto(BASE + url + "#find?unit=nope&paper=%E0%A4%A&from=abc&show=x&junk&q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E"); await other.waitForSelector("#qpFound");
  if (await other.$("#qpApp img[src='x']")) bad("a link can put markup on the page");
  await other.goto("about:blank");
  await other.goto(BASE + url + "#find?unit=nope&ka=nope&paper=nope&from=1999"); await other.waitForSelector("#qpFound");
  if ((await other.$$(".qp-row")).length !== Q.length) bad("a link with unknown filters does not show every question");
  await other.close();
  steps.push("shared link and QR code open the same list");

  /* print: the pages asked for */
  await page.evaluate(() => { window.prints = 0; window.print = () => { window.prints++; setTimeout(() => { const o = document.getElementById("qpPrint"); window.printed = { secs: [...o.querySelectorAll(".qpp-sec > h1")].map((h) => h.textContent), qs: o.querySelectorAll(".qpp-sec:not(.qpp-log) .qpp-q").length, broken: [...o.querySelectorAll("img")].filter((i) => !i.naturalWidth).length, boxes: o.querySelectorAll(".qpp-box").length, alone: [...o.querySelectorAll(".qpp-q h2")].filter((h) => !h.closest(".qpp-keep") || !h.closest(".qpp-keep").querySelector("img, p")).length, on: document.body.classList.contains("qp-printing") }; }, 200); }; });      /* print() returns before an iPad draws the pages */
  await page.click("#qpPrintBtn");
  if (before.length > 1) { await page.click(".qp-choose summary"); await page.uncheck("#qpPr0"); }
  await page.check("#qpPrLog");
  await page.click("#qpPrintGo");
  await page.waitForFunction(() => window.printed, null, { timeout: 15000 }).catch(() => bad("print never opened"));
  const pr = await page.evaluate(() => window.printed), had = new Set();
  /* a question the SQA used in two papers prints once: all but its first is left unticked */
  const once = before.map((id) => { const ids = Q.find((q) => q.id === id).ids, fresh = ids.some((i) => !had.has(i)); ids.forEach((i) => had.add(i)); return fresh; });
  const np = Math.max(1, once.filter((fresh, n) => fresh && (n > 0 || before.length === 1)).length);
  if (pr) {
    if (pr.secs.length !== 3 || !/revision log/.test(pr.secs[0]) || !/^Marking/.test(pr.secs[2])) bad(`print made the wrong pages: ${pr.secs.join(" | ")}`);
    if (pr.qs !== np * 2) bad(`print holds ${pr.qs / 2} questions, ${np} were chosen`);
    if (pr.broken) bad(`print: ${pr.broken} pictures did not load`);
    if (pr.alone) bad(`print: ${pr.alone} question headings can be left at the foot of a page, away from their question`);
    if (pr.boxes < np) bad("the revision log leaves questions out");
    if (!pr.on) bad("the page left its printed form as soon as print() returned: an iPad would print the wrong thing");
    await page.emulateMedia({ media: "print" });
    if (!(await page.isVisible("#qpPrint")) || (await page.isVisible("#qpApp"))) bad("the printed page is not the questions alone");
    await page.emulateMedia({ media: "screen" });
    steps.push(`print: ${np} questions, marking and revision log`);
  }
  await page.keyboard.press("Escape");
  if (await page.evaluate(() => document.body.classList.contains("qp-printing"))) bad("closing the Print window leaves the page in its printed form");
  /* closed while the pictures load: nothing prints */
  await page.click("#qpPrintBtn");
  const late = await page.evaluate(async () => {
    const n = window.prints, d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "complete");
    Object.defineProperty(HTMLImageElement.prototype, "complete", { configurable: true, get: () => false });
    document.getElementById("qpPrintGo").click(); document.getElementById("qpPopClose").click();
    Object.defineProperty(HTMLImageElement.prototype, "complete", d);
    document.querySelectorAll("#qpPrint img").forEach((i) => i.dispatchEvent(new Event("load")));
    await new Promise((r) => setTimeout(r, 100));
    return window.prints - n;
  });
  if (late) bad("Print opens after its window was closed");

  /* the word search: a word and a filter one straight after the other, and Back straight after a word */
  await find("");
  await page.evaluate((w) => { const i = document.getElementById("qpWords"); i.value = w; i.dispatchEvent(new Event("input")); const y = document.getElementById("qpSelShow"); y.value = "new"; y.dispatchEvent(new Event("change")); }, word);
  await page.waitForTimeout(300);
  if ((await page.inputValue("#qpWords")) !== word || !(await page.evaluate(() => location.hash)).includes("q=")) bad("a filter changed just after a word is typed loses the word");
  await page.evaluate(() => { const i = document.getElementById("qpWords"); i.value = "zz"; i.dispatchEvent(new Event("input")); document.querySelector('[aria-label="Back to the start"]').click(); });
  await page.waitForTimeout(300);
  if (await page.evaluate(() => location.hash)) bad("a word typed just before Back changes the start screen's address");

  /* a written question left with a part untapped: the marks given are kept, the rest count as 0 */
  const some = Q.find((q) => q.ids.length === 1 && items[q.ids[0]].type !== "mc" && (items[q.ids[0]].parts || []).length > 1);
  if (some) {
    await find(`paper=${some.p}`); await page.click(`.qp-row[data-q="${some.id}"]`); await page.click("#qpShow");
    const first = await (await page.$(".qp-mks")).$$(".qp-mk"); await first[first.length - 1].click();
    if (!/No mark yet for .*0 when you move on/.test(await page.textContent("#qpStatus"))) bad("a part with no mark is not pointed out");
    await page.click("#qpList");
    const r = (await record()).q[some.ids[0]] || {}, m = items[some.ids[0]];
    if (r.got !== m.parts[0].marks || r.max !== m.marks) bad(`${some.id}: marks given are lost when one part is left untapped`);
    steps.push("a part left untapped counts as 0");
  }

  /* a whole paper, the shortest there is of each kind the course has: with and without multiple choice */
  const full = data.papers.filter((p) => p.full).map((p) => ({ p, qs: Q.filter((q) => q.p === p.id) }));
  const kinds = [full.filter((x) => x.qs.some((q) => items[q.ids[0]].type === "mc")), full.filter((x) => x.qs.some((q) => items[q.ids[0]].type !== "mc"))]
    .map((xs) => xs.sort((a, b) => a.qs.length - b.qs.length)[0]).filter((x, n, xs) => x && xs.indexOf(x) === n);
  for (const { p, qs } of kinds) {
    const clock = async () => { const [h, m, s] = (await page.textContent("#qpClock")).split(":").map(Number); return h * 3600 + m * 60 + s; };
    await find(`paper=${p.id}`);
    const was = JSON.stringify((await record()).q);
    await page.click("#qpSit"); await page.click("#qpSitGo");
    await inside("#qpClock", "a paper"); await inside("#qpEnd", "a paper"); await inside("#qpNext", "a paper");
    if (Math.abs((await clock()) - p.minutes * 60) > 3) bad(`${p.name}: the clock starts at ${await clock()} s, not ${p.minutes} minutes`);
    if (await page.$("#qpShow, .qp-ka a, #qpAskBtn")) bad(`${p.name}: marking or a practice-page link can be reached while the paper is being sat`);
    let mcMarks = 0;
    for (let n = 0; n < qs.length; n++) {
      if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== qs[n].ids.join(" ")) { bad(`${p.name}: question ${n + 1} is out of order`); break; }
      const it = items[qs[n].ids[0]];
      if (it.type === "mc") {
        /* right, wrong, or left out, in turn; each right one is changed to from a wrong pick */
        if (n % 3 !== 2) {
          await page.click(`.qp-opt[data-l="${it.key === "A" ? "B" : "A"}"]`);
          if (n % 3 === 0) { await page.click(`.qp-opt[data-l="${it.key}"]`); mcMarks += it.marks; }
        }
        if (await page.$("#qpFb, .qp-opt.is-right, .qp-opt.is-wrong")) bad(`${p.name}: a pick says whether it is right while the paper is being sat`);
      }
      if (n < qs.length - 1) await page.click("#qpNext");
    }
    if (JSON.stringify((await record()).q) !== was) bad(`${p.name}: an answer went on the record before the paper was finished`);
    /* pause, reload: paused, at the same question, with the same time left */
    await page.click("#qpPause");
    const t = await clock(); await page.waitForTimeout(1300);
    if ((await clock()) !== t) bad(`${p.name}: Pause does not stop the clock`);
    await page.click("#qpPause"); await page.waitForTimeout(1600);
    if ((await clock()) >= t) bad(`${p.name}: the clock does not start again`);
    await page.click("#qpHide"); if (await page.isVisible("#qpClock")) bad(`${p.name}: Hide the clock does not hide it`); await page.click("#qpHide");
    const t2 = await clock();
    await page.reload();
    if (!(await page.waitForSelector("#qpExam", { timeout: 5000 }).catch(() => null))) { bad(`${p.name}: a reload during the paper does not offer to carry on`); continue; }
    if (JSON.stringify(((await record()).cur || {}).ids) !== left) bad("sitting a paper lost the unfinished set");
    await page.click("#qpExam");
    if (Math.abs((await clock()) - t2) > 2 || !/Start the clock/.test(await page.textContent("#qpPause"))) bad(`${p.name}: after a reload the clock is not paused where it was`);
    if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== qs[qs.length - 1].ids.join(" ")) bad(`${p.name}: a reload lost the place`);
    await page.click("#qpAll");
    if ((await page.$$(".qp-cell")).length !== qs.length) bad(`${p.name}: All questions does not show every question`);
    await page.click(".qp-cell");
    if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== qs[0].ids.join(" ")) bad(`${p.name}: All questions does not go to the question`);
    /* the end of the time: put the saved clock at one second and come back */
    await page.click("#qpAll"); await page.click("#qpLeave");
    await page.evaluate((k) => { const r = JSON.parse(localStorage.getItem(k)); r.exam.clock.left = 1; localStorage.setItem(k, JSON.stringify(r)); }, key);
    await page.reload(); await page.waitForSelector("#qpExam"); await page.click("#qpExam"); await page.click("#qpPause");
    if (!(await page.waitForSelector("#qpUpMark", { timeout: 5000 }).catch(() => null))) { bad(`${p.name}: nothing happens when the time is up`); continue; }
    await page.reload(); await page.waitForSelector("#qpExam"); await page.click("#qpExam");
    if (!(await page.$("#qpUpMark"))) { bad(`${p.name}: a reload at "Time is up" leaves a dead clock`); continue; }
    await page.click("#qpUpGo");
    if (await page.$("#qpClock")) bad(`${p.name}: Carry on without the clock keeps the clock`);
    await page.click("#qpEnd"); await page.click("#qpFinishYes");
    /* marking: the written questions, marking open; full marks for all but the first part */
    let want = mcMarks;
    const wr = qs.filter((q) => items[q.ids[0]].type !== "mc");
    for (let n = 0; n < wr.length; n++) {
      if (!(await page.isVisible("#qpMi")) || (await page.getAttribute(".qp-stage", "data-qp-item")) !== wr[n].ids.join(" ")) { bad(`${p.name}: marking does not go through the written questions in order`); break; }
      const groups = await page.$$(".qp-mks");
      for (let g = 0; g < groups.length; g++) { if (n === 1 && g === 1) continue;      /* one part left untapped: 0 */
        const bs = await groups[g].$$(".qp-mk"); const k = n === 0 && g === 0 ? 0 : bs.length - 1; await bs[k].click(); want += k; }
      await page.click("#qpNext");
    }
    const line = (await page.textContent("#qpScore")).trim();
    if (!line.startsWith(`${want} of ${p.marks} marks`)) bad(`${p.name}: the result reads "${line}", expected ${want} of ${p.marks} marks`);
    if ((await page.$$(".qp-res")).length !== qs.length) bad(`${p.name}: the results do not list every question`);
    await page.click(".qp-res .qp-btn");
    if ((await page.getAttribute(".qp-stage", "data-qp-item")) !== qs[0].ids.join(" ")) bad(`${p.name}: Review opens another question`);
    await page.click("#qpBackResults");
    await page.click("#qpHome");
    if (await page.$("#qpExam")) bad(`${p.name}: a finished paper is still offered to carry on`);
    steps.push(`sat ${p.name}: ${qs.length} questions, ${line}`);
  }
  if (!(await page.$("#qpResume")) || JSON.stringify(((await record()).cur || {}).ids) !== left) bad("the set left unfinished at the start is gone");
  /* this part reloads the page on purpose: a picture still on its way then is dropped by the browser, not missing
     (a file that is not there answers 404, which open() reports separately) */
  for (const msg of [...new Set(errors)].filter((m) => !m.endsWith("[dropped by a reload]"))) bad(`find: ${msg}`);
  await ctx.close();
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
  /* the random and set buttons are one tap in from the start screen */
  const toRandom = async () => { if (await page.$("#qpGoRandom")) await page.click("#qpGoRandom"); };
  const toStart = async () => { if (!(await page.$("#qpGoRandom"))) await page.click(".qp-subhead .qp-btn"); };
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
    const rep = await page.$eval(".feedback-btn", (a) => ({ words: a.textContent.trim(), h: a.getBoundingClientRect().height, about: a.href.includes("?about="), tab: a.target, flag: !!a.querySelector("svg") }));
    if (rep.words !== "Report a problem" || rep.h < 44 || !rep.about || rep.tab !== "_blank" || !rep.flag) bad(`the Report a problem button is not the shared one: ${JSON.stringify(rep)}`);
    for (const sel of ["#qpGoRandom", "#qpGoFind", "#qpMap", "#qpAsk", "#qpBackup"]) {
      if (!(await page.$(sel))) bad(`start screen: ${sel} is missing`);
      else await inView(sel, "start screen");
    }
    await toRandom();
    await noSideways("random questions");
    for (const sel of ['[data-size="10"]', "#qpRandom"]) {
      if (!(await page.$(sel))) bad(`random questions: ${sel} is missing`);
    }
    if (!hasMc && (await page.$(".qp-segbtn[data-type]"))) bad("the question-type filter shows though the course has one type only");
    if (!data.items.some((i) => i.a) && (await page.$("#qpA"))) bad("the A-type filter shows though no question is A-type");

    /* ---- a set of about 10 marks is sized by marks; ended early, twice, it earns no badge ---- */
    const poolMarks = data.items.reduce((s, i) => s + i.marks, 0);
    for (let n = 0; n < 2 && data.items.length >= 6; n++) {
      await toRandom();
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
      await toRandom();
      await page.click("#qpRandom");
      const seen = [(await current()).id];
      for (let n = 1; n < draws; n++) { await page.click("#qpNext"); seen.push((await current()).id); }
      if (new Set(seen).size !== seen.length) bad(`random questions repeated within ${draws} draws from ${data.items.length}`);
      else steps.push(`random: ${draws} draws, no repeat`);
      await page.click("#qpEnd");
    }

    /* ---- multiple choice: right adds points, wrong adds none and ends the streak ---- */
    if (hasMc) {
      await toRandom();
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
      await toRandom();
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
    if (await page.$("#qpHome")) await page.click("#qpHome");
    await toStart();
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

  try { await findChecks(course, data, url, bad, steps); }
  catch (e) { bad(`find a question: ${e.message.split("\n")[0]}`); }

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
      await v.page.click("#qpGoFind");
      await wide("find a question");
      if (view.name === "phone") {
        if (await v.page.isVisible("#qpMoreBody")) bad("[phone] the second row of filters is open before it is asked for");
        await v.page.click("#qpMore");
        if (!(await v.page.isVisible("#qpMoreBody"))) bad("[phone] More filters does not open the second row");
        await wide("find a question, filters open");
        const small = await v.page.$$eval(".qp-row, .qp-listhead .qp-btn, .qp-filters button, .qp-filters select", (ns) => ns.filter((n) => n.offsetParent && n.getBoundingClientRect().height < 44).length);
        if (small) bad(`[phone] ${small} button(s) in the list are under 44 px high`);
        await v.page.click("#qpMore");
      }
      await v.page.click(".qp-row");
      await wide("a question from the list");
      await v.page.click("#qpList");
      await v.page.click("#qpFindBack");
      await v.page.click("#qpGoRandom");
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
        /* a set begun in one tab outlives a paper being sat in the other; a paper finished in one does not come back from the other */
        const whole = data.papers.find((p) => p.full), base = v.page.url().split("#")[0];
        const A = await v.ctx.newPage(), B = await v.ctx.newPage(), rec = () => B.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
        await A.goto(base + `#find?paper=${whole.id}`); await A.click("#qpSit"); await A.click("#qpSitGo");
        await B.goto(base); await B.waitForSelector("#qpExam");
        await B.evaluate(([k, i]) => { const r = JSON.parse(localStorage.getItem(k)); r.cur = { mode: "set", ids: [i], i: 0, ans: {}, target: 10 }; localStorage.setItem(k, JSON.stringify(r)); }, [key, id]);
        await A.waitForTimeout(150); await A.click("#qpHide");
        if (!(await rec()).cur) bad("a set begun in a second tab is lost while a paper is sat in the first");
        const late = await A.evaluate((k) => localStorage.getItem(k), key);
        await B.reload(); await B.click("#qpExam"); await B.click("#qpEnd"); await B.click("#qpFinishYes");
        await A.waitForTimeout(150);
        if (await A.$("#qpClock")) bad("a paper finished in one tab is still being sat in the other");
        if (((await rec()).exam || { stage: "mark" }).stage !== "mark") bad("a paper finished in one tab comes back unfinished from the other");
        /* the first tab's clock saves every 10 s; that save can land just after the other tab finished */
        await A.evaluate(([k, was]) => localStorage.setItem(k, was), [key, late]);
        await B.waitForFunction((k) => (JSON.parse(localStorage.getItem(k)).exam || {}).stage !== "sit", key, { timeout: 3000 })
          .catch(() => bad("a late save from the first tab brings a finished paper back unfinished"));
        /* the same with every other tab shut (its own context): the tab that lets the paper go must put it right */
        const done = await B.evaluate((k) => localStorage.getItem(k), key);
        const alone = await browser.newContext({ viewport: { width: view.width, height: view.height } }), C = await alone.newPage();
        await C.goto(base); await C.evaluate(([k, was]) => localStorage.setItem(k, was), [key, late]);
        await C.reload(); await C.click("#qpExam"); await C.waitForSelector("#qpEnd");
        const stage = await C.evaluate(([k, was, now]) => {
          localStorage.setItem(k, was);
          window.dispatchEvent(new StorageEvent("storage", { key: k, newValue: now }));
          return (JSON.parse(localStorage.getItem(k)).exam || {}).stage;
        }, [key, late, done]);
        if (stage === "sit") bad("a finished paper comes back unfinished once every other tab is shut");
        await alone.close();
        await A.close(); await B.close();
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
