// Makes the saved-data fixtures for save.mjs: drives the shipped one-board planner
// (classes/electronics/stripboard-planner.html) and keeps what it wrote to localStorage.
// Three boards: empty, small, full (links, cuts, test points, a title).  No pupil data.
//   node test/planner/make-old-fixtures.mjs <site root url, e.g. http://127.0.0.1:8792>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = process.argv[2];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
// [palette key, hole] places a part; ['cut', hole]; ['link', hole, hole]; ['tp', hole]
const boards = {
  empty: { steps: [] },
  small: { steps: [['pos', 'A2'], ['neg', 'I2'], ['res', 'A8'], ['led', 'E12'], ['link', 'F14', 'I14']] },
  full: { large: true, title: 'Night light', steps: [['pos', 'A2'], ['neg', 'X2'], ['555', 'F10'], ['res', 'A8'], ['res', 'B16'], ['ecap', 'L20'], ['cap', 'N24'], ['led', 'D26'], ['tr', 'P12'],
    ['ldr', 'R20'], ['dio', 'T26'], ['mot', 'V30'], ['7408', 'K28'], ['link', 'A14', 'E14'], ['link', 'I8', 'X8'], ['link', 'B20', 'D20'], ['cut', 'G18'], ['cut', 'H18'], ['cut', 'C22'], ['tp', 'A20'], ['tp', 'X20']] }
};
let bad = 0;
for (const [name, spec] of Object.entries(boards)) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }); const log = [];
  page.on('pageerror', e => log.push(e.message));
  page.on('dialog', d => d.accept(spec.title || ''));
  await page.goto(root + '/classes/electronics/stripboard-planner.html'); await page.waitForSelector('#bank .part[data-key=res]');
  if (spec.large) await page.click('[data-board="34-0411"]');
  // the board is driven by its own keyboard control: arrows move the cursor (it starts at A1), Enter acts on the hole
  let cur = { r: 0, c: 1 }; const notes = [];
  const saved = () => page.evaluate(() => { const w = (JSON.parse(localStorage.getItem('el-sbd-v1') || '{}').work || {}).__free; return w ? JSON.stringify(w.a) : ''; });
  const go = async ref => {
    const h = { r: ref.charCodeAt(0) - 65, c: +ref.slice(1) };
    await page.focus('#board');
    for (let i = Math.abs(h.r - cur.r); i > 0; i--) await page.keyboard.press(h.r > cur.r ? 'ArrowDown' : 'ArrowUp');
    for (let i = Math.abs(h.c - cur.c); i > 0; i--) await page.keyboard.press(h.c > cur.c ? 'ArrowRight' : 'ArrowLeft');
    cur = h; await page.keyboard.press('Enter');
  };
  for (const s of spec.steps) {
    const before = await saved();
    if (s[0] === 'cut' || s[0] === 'tp' || s[0] === 'link') { await page.click('.tool[data-tool=' + s[0] + ']'); await go(s[1]); if (s[2]) await go(s[2]); }
    else { await page.click('#bank .part[data-key="' + s[0] + '"]'); await go(s[1]); }
    if (await saved() === before) notes.push('no change: ' + s.join(' '));
  }
  if (spec.title) await page.click('#btnSaveFile');      // asks for the title, then saves it
  if (!spec.steps.length) { await page.click('#bank .part[data-key=res]'); await page.focus('#board'); await page.keyboard.press('Escape'); }
  const out = await page.evaluate(() => {
    const keys = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); keys[k] = localStorage.getItem(k); }
    const w = (JSON.parse(keys['el-sbd-v1'] || '{}').work || {}).__free, a = w ? w.a : null;
    return { keys, title: w ? w.title : null, counts: a ? [a.placements.length, a.links.length, a.cuts.length, (a.testpoints || []).length].join(' ') : 'nothing saved' };
  });
  out.notes = notes;
  fs.writeFileSync(path.join(here, 'old', name + '.json'), JSON.stringify(out.keys, null, 1) + '\n');
  console.log(name + ': parts links cuts test points = ' + out.counts + ' | title ' + JSON.stringify(out.title) + ' | keys ' + Object.keys(out.keys).join(', ') + (out.notes.length ? ' | ' + out.notes.join('; ') : '') + (log.length ? ' | ' + log.join('; ') : ''));
  if (out.notes.length || log.length) bad++;
  await page.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
