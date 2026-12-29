// Screenshots and layout checks for practice pages (tools/generators/practice-pages), in a real
// browser, before a unit is committed (tools/build-guides/practice-pages-job.md, section 3 step 8).
//
//   node scripts/practice-shots.mjs --out <dir> [options] <page or spec id> ...
//
//   <page>        a site path: /classes/higher/particles-waves/interference-practice.html
//   <spec id>     a practice-page spec: h-pw3-1  (its "out" is the page)
//   --all         every practice-page spec;  --new  only specs with "audit": true and a "tool" block
//   --out <dir>   where the pictures go (made if missing)
//   --base <url>  a site already being served, e.g. http://localhost:4173
//                 (left out: the script serves --site itself, default _site, after `jekyll build`)
//   --light-only  the pull-request set: one 1180 x 760 light full-page JPEG a page
//                 (quality 70, or --quality N; about 1 MB a page; a page over 15,000 px is in parts)
//   --open        also save a full-page picture with every "Show the marking" open
//   --no-shots    checks only
//
// For each page, at a landscape iPad (1180 x 760) and a phone (390 x 844), light and dark, it saves
// the full page and the first screen, and fails (exit 1) if:
//   - the page scrolls sideways
//   - an image has not loaded, or a file of the site's own answers 404
//   - a crop (.pp-img) narrower than its box (.pan) is not in the middle of it
//   - the page logs a script error
//   - a link to an #anchor on the page has no target
//   - a "Show the marking" panel does not open, or its picture does not load
// Checks run with every panel shut and again with every panel open.

import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { chromium } from "playwright";

const SPEC_DIR = "tools/generators/practice-pages/src";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2", ".pdf": "application/pdf" };

const opt = { out: null, base: null, site: "_site", lightOnly: false, open: false, shots: true, all: false, fresh: false, quality: 70 };
const targets = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--out") opt.out = argv[++i];
  else if (a === "--base") opt.base = argv[++i].replace(/\/$/, "");
  else if (a === "--site") opt.site = argv[++i];
  else if (a === "--light-only") opt.lightOnly = true;
  else if (a === "--quality") opt.quality = Number(argv[++i]);
  else if (a === "--open") opt.open = true;
  else if (a === "--no-shots") opt.shots = false;
  else if (a === "--all") opt.all = true;
  else if (a === "--new") opt.fresh = true;
  else if (a.startsWith("--")) { console.error(`unknown option ${a}`); process.exit(2); }
  else targets.push(a);
}
if (opt.shots && !opt.out) { console.error("give --out <dir> (or --no-shots)"); process.exit(2); }

function specOut(id) {
  const file = join(SPEC_DIR, id.replace(/\.json$/, "") + ".json");
  if (!existsSync(file)) return null;
  return "/" + JSON.parse(readFileSync(file, "utf8")).out;
}
const pages = [];
for (const t of targets) {
  if (t.includes("/") || t.endsWith(".html")) pages.push("/" + t.replace(/^\/+/, "").replace(/^_site\//, ""));
  else {
    const out = specOut(t);
    if (!out) { console.error(`no spec ${SPEC_DIR}/${t}.json and not a page path`); process.exit(2); }
    pages.push(out);
  }
}
if (opt.all || opt.fresh) {
  for (const name of readdirSync(SPEC_DIR).filter((n) => n.endsWith(".json")).sort()) {
    const d = JSON.parse(readFileSync(join(SPEC_DIR, name), "utf8"));
    if (opt.all || (d.audit === true && d.tool)) pages.push("/" + d.out);
  }
}
const PAGES = [...new Set(pages)];
if (!PAGES.length) { console.error("no pages: name site paths or spec ids, or use --all / --new"); process.exit(2); }

let BASE = opt.base, server = null;
if (!BASE) {
  const SITE = resolve(opt.site);
  if (!existsSync(SITE)) { console.error(`${SITE} is not there: build the site first, or give --base`); process.exit(2); }
  server = createServer(async (req, res) => {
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
  BASE = `http://127.0.0.1:${server.address().port}`;
}

const VIEWS = opt.lightOnly
  ? [{ w: 1180, h: 760, scheme: "light" }]
  : [{ w: 1180, h: 760, scheme: "light" }, { w: 1180, h: 760, scheme: "dark" },
     { w: 390, h: 844, scheme: "light" }, { w: 390, h: 844, scheme: "dark" }];
// The browser cannot paint one picture taller than this; a longer page is saved in numbered parts.
const MAX_SHOT = 15000;

if (opt.shots) await mkdir(opt.out, { recursive: true });
const browser = await chromium.launch().catch((err) => {
  // A container whose installed Chromium is another build than this Playwright expects: use it anyway.
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH;
  const exe = process.env.PRACTICE_SHOTS_CHROME || (root && existsSync(root) && readdirSync(root)
    .filter((n) => n.startsWith("chromium_headless_shell-")).sort()
    .map((n) => join(root, n, "chrome-headless-shell-linux64", "chrome-headless-shell")).filter(existsSync).pop());
  if (!exe) throw err;
  return chromium.launch({ executablePath: exe });
});
const failures = [];
let saved = 0;

// Runs in the page. Images are lazy, so each is asked for now and waited on.
async function loadImages() {
  const imgs = [...document.querySelectorAll("img")];
  for (const im of imgs) im.loading = "eager";
  await Promise.all(imgs.map((im) => (im.complete ? null : new Promise((ok) => {
    im.addEventListener("load", ok, { once: true });
    im.addEventListener("error", ok, { once: true });
    setTimeout(ok, 15000);
  }))));
}

function inspect(state) {
  const out = [];
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1)
    out.push(`scrolls sideways: the page is ${de.scrollWidth} px wide in a ${de.clientWidth} px window`);
  const shown = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const name = (im) => (im.getAttribute("src") || "(no src)").split("/").pop();
  const where = (el) => { const q = el.closest("[id]"); return q ? `#${q.id}` : "the page"; };
  for (const im of document.querySelectorAll("img")) {
    if (!(im.complete && im.naturalWidth > 0)) out.push(`image not loaded in ${where(im)}: ${im.getAttribute("src")}`);
  }
  for (const im of document.querySelectorAll(".pan .pp-img")) {
    if (!shown(im)) continue;
    const pan = im.closest(".pan");
    const a = im.getBoundingClientRect(), b = pan.getBoundingClientRect();
    const cs = getComputedStyle(pan);
    const left = b.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const right = b.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
    if (a.width < right - left - 2 && pan.scrollWidth <= pan.clientWidth + 1) {
      const l = a.left - left, r = right - a.right;
      if (Math.abs(l - r) > 2)
        out.push(`crop not centred in ${where(im)}: ${name(im)} is ${Math.round(a.width)} px in a ${Math.round(right - left)} px box, ${Math.round(l)} px from the left and ${Math.round(r)} px from the right`);
    }
  }
  if (state === "shut") {
    const here = location.pathname;
    for (const a of document.querySelectorAll('a[href*="#"]')) {
      const raw = a.getAttribute("href");
      let u;
      try { u = new URL(raw, location.href); } catch { continue; }
      if (u.origin !== location.origin || u.pathname !== here || u.hash.length < 2) continue;
      const id = decodeURIComponent(u.hash.slice(1));
      if (!document.getElementById(id) && !document.getElementsByName(id).length) out.push(`link to ${u.hash} has no target on the page`);
    }
    if (!document.getElementById("mainContent")) out.push('no id="mainContent"');
  } else {
    for (const d of document.querySelectorAll("details.reveal")) {
      const body = d.querySelector(".reveal-body");
      const label = (d.querySelector("summary") || {}).textContent || "panel";
      if (!d.open || !body || body.getBoundingClientRect().height < 4) { out.push(`"${label.trim()}" did not open in ${where(d)}`); continue; }
      if (/marking/i.test(label) && !body.querySelector("img") && !body.textContent.trim())
        out.push(`"${label.trim()}" is empty in ${where(d)}`);
      for (const im of body.querySelectorAll("img"))
        if (!shown(im)) out.push(`marking picture not shown in ${where(d)}: ${name(im)}`);
    }
  }
  return out;
}

async function shoot(page, file, type) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const width = page.viewportSize().width;
  const extra = type === "jpeg" ? { type, quality: opt.quality } : { type };
  if (height <= MAX_SHOT) {
    await page.screenshot({ path: file, fullPage: true, ...extra });
    saved++;
    return;
  }
  const ext = extname(file);
  for (let y = 0, n = 1; y < height; y += MAX_SHOT, n++) {
    await page.screenshot({ path: file.slice(0, -ext.length) + `-part${n}` + ext, fullPage: true,
      clip: { x: 0, y, width, height: Math.min(MAX_SHOT, height - y) }, ...extra });
    saved++;
  }
}

for (const url of PAGES) {
  const slug = url.replace(/^\/+/, "").replace(/\.html$/, "").replace(/^classes\//, "").replace(/\//g, "--");
  const before = failures.length;
  for (const v of VIEWS) {
    const tag = `${v.w} ${v.scheme}`;
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, colorScheme: v.scheme,
      reducedMotion: "reduce", hasTouch: v.w < 800, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`script error: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() !== "error" || /Failed to load resource/.test(m.text())) return;   // 404s are reported by address below
      const src = m.location().url;
      if (src && !src.startsWith(BASE)) return;
      errors.push(`console error: ${m.text()}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400 && r.url().startsWith(BASE)) errors.push(`${r.status()} for ${r.url().slice(BASE.length)}`);
    });
    page.on("requestfailed", (r) => {
      if (r.url().startsWith(BASE) && !/ERR_ABORTED/.test(r.failure()?.errorText || "")) errors.push(`failed to load ${r.url().slice(BASE.length)}`);
    });
    const resp = await page.goto(BASE + url, { waitUntil: "load" }).catch((e) => ({ err: e.message }));
    if (!resp || resp.err || resp.status() >= 400) {
      failures.push(`${url} [${tag}]: page did not load (${resp && resp.err ? resp.err : resp ? resp.status() : "no response"})`);
      await ctx.close();
      continue;
    }
    await page.evaluate(loadImages);
    await page.waitForTimeout(300);
    const found = await page.evaluate(inspect, "shut");
    if (opt.shots) {
      const stem = join(opt.out, opt.lightOnly ? slug : `${slug}--${v.w}-${v.scheme}`);
      if (opt.lightOnly) await shoot(page, `${stem}.jpg`, "jpeg");
      else {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: `${stem}-top.png` });
        saved++;
        await shoot(page, `${stem}-full.png`, "png");
      }
    }
    // every panel open, as a pupil who has checked every answer
    await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await page.evaluate(loadImages);
    await page.waitForTimeout(200);
    found.push(...(await page.evaluate(inspect, "open")).filter((x) => !found.includes(x)).map((x) => `${x} (panels open)`));
    if (opt.shots && opt.open && !opt.lightOnly) await shoot(page, join(opt.out, `${slug}--${v.w}-${v.scheme}-open.png`), "png");
    // one line for the crops that are off-centre, however many: they share one cause (the stylesheet)
    const off = [...new Set(found.filter((x) => x.startsWith("crop not centred")).map((x) => x.replace(" (panels open)", "")))];
    const rest = found.filter((x) => !x.startsWith("crop not centred"));
    if (off.length) rest.push(off.length === 1 ? off[0] : `${off.length} crops not centred in their box; the first: ${off[0].replace("crop not centred in ", "")}`);
    for (const f of [...new Set([...rest, ...errors])]) failures.push(`${url} [${tag}]: ${f}`);
    await ctx.close();
  }
  console.log(`${failures.length === before ? "ok  " : "FAIL"} ${url}`);
}

await browser.close();
if (server) server.close();

console.log(`\n${PAGES.length} page(s), ${VIEWS.length} view(s) each` + (opt.shots ? `, ${saved} picture(s) in ${opt.out}` : ""));
if (failures.length) {
  console.error(`\n${failures.length} problem(s):`);
  for (const f of failures) console.error("  " + f);
  process.exit(1);
}
console.log("No sideways scroll, every picture loaded, crops centred, anchors and marking panels sound.");
