// Makes the saved-data fixtures for save.mjs: drives the old one-board Breadboard Planner
// (classes/electronics/breadboard-planner.html) and keeps what it wrote to localStorage.  No pupil data.
//   node test/breadboard/make-old-fixtures.mjs <site root url, e.g. http://127.0.0.1:8123>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
// [palette key, hole] places a part; ['link', hole, hole]; ['tp', hole].  Row letters are the old page's, counted from the top
const boards = {
  small: [['pos', 'A2'], ['neg', 'B2'], ['link', 'A4', 'C4'], ['res', 'D4'], ['led', 'E7'], ['link', 'B8', 'C8']],
  full: { large: true, title: 'Night light', steps: [['pos', 'A2'], ['neg', 'B2'], ['555', 'G10'], ['res', 'C20'], ['ecap', 'I22'], ['led', 'D26'], ['tr', 'I30'], ['mot', 'D40'], ['7408', 'G45'], ['link', 'A20', 'D20'], ['link', 'B12', 'D12'], ['tp', 'F20'], ['tp', 'A30']] }
};
let bad = 0;
for (const [name, given] of Object.entries(boards)) {
  const spec = Array.isArray(given) ? { steps: given } : given;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }); const log = [];
  page.on('pageerror', e => log.push(e.message)); page.on('dialog', d => d.accept(spec.title || ''));
  await page.goto(process.argv[2] + '/classes/electronics/breadboard-planner.html'); await page.waitForSelector('#bank .part[data-key=res]');
  if (spec.large) await page.locator('[data-board]').last().click();
  let cur = { r: 0, c: 1 }; const notes = [];
  const saved = () => page.evaluate(() => { const w = (JSON.parse(localStorage.getItem('el-sbd-v1') || '{}').work || {}).__free_bread; return w ? JSON.stringify(w.a) : ''; });
  const go = async ref => { const h = { r: ref.charCodeAt(0) - 65, c: +ref.slice(1) }; await page.focus('#board');
    for (let i = Math.abs(h.r - cur.r); i > 0; i--) await page.keyboard.press(h.r > cur.r ? 'ArrowDown' : 'ArrowUp');
    for (let i = Math.abs(h.c - cur.c); i > 0; i--) await page.keyboard.press(h.c > cur.c ? 'ArrowRight' : 'ArrowLeft');
    cur = h; await page.keyboard.press('Enter'); };
  for (const s of spec.steps) { const before = await saved();
    if (s[0] === 'tp' || s[0] === 'link') { await page.click('.tool[data-tool=' + s[0] + ']'); await go(s[1]); if (s[2]) await go(s[2]); }
    else { await page.click('#bank .part[data-key="' + s[0] + '"]'); await go(s[1]); }
    if (await saved() === before) notes.push('no change: ' + s.join(' ')); }
  if (spec.title) await page.click('#btnSaveFile');
  const keys = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return o; });
  fs.writeFileSync(path.join(here, 'old', name + '.json'), JSON.stringify(keys, null, 1) + '\n');
  const w = JSON.parse(keys['el-sbd-v1']).work.__free_bread; console.log(name, w.board, JSON.stringify(w.a.placements), JSON.stringify(w.a.links), JSON.stringify(w.a.testpoints), notes.join('; '), log.join('; '));
  if (notes.length || log.length) bad++;
  await page.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
