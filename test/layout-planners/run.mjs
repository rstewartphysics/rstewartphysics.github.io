// Stripboard Planner and Breadboard Planner (the two layout planners): saving, undo, files, print and the result wording.
//   node test/layout-planners/run.mjs [http://127.0.0.1:4000]
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:4000', b = await chromium.launch(); let n = 0, bad = 0;
const ok = (v, what) => { n++; if (!v) { bad++; console.log('  FAIL ' + what); } };
const STORE = { stripboard: '__free', breadboard: '__free_bread' };
const part = (id, key, footprint, at, x = {}) => ({ c: { id, key, footprint, name: id, ...x }, p: { id, footprint, at, rot: x.rot || 0 } });
const rec = (board, parts, a = {}) => ({ tool: 'stripboard-planner', v: 1, board, title: '', comps: parts.map(x => x.c), a: { cuts: [], placements: parts.map(x => x.p), links: [], testpoints: [], stage: 0, ...a } });
const BOARD = { stripboard: '34-0410', breadboard: 'bb-400' };
const pos = at => part('+5V(1)', 'pos', 'term-1', at, { pos: true }), neg = at => part('0V(1)', 'neg', 'term-1', at, { neg: true });
const simple = kind => kind === 'stripboard'
  ? rec(BOARD[kind], [pos('A1'), neg('I1'), part('R1', 'res', 'res-4', 'A5', { rot: 90 })])
  : rec(BOARD[kind], [pos('A1'), neg('N1'), part('R1', 'res', 'res-4', 'D5')]);
for (const kind of ['stripboard', 'breadboard']) {
  const url = `${base}/classes/electronics/${kind}-planner.html`, ctx = await b.newContext({ viewport: { width: 1180, height: 760 }, acceptDownloads: true });
  await peek(ctx);
  const open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => ok(false, kind + ' error: ' + e.message)); p.on('dialog', d => d.accept(d.defaultValue())); await p.goto(url); await p.waitForSelector('#btnCheck'); return p; };
  const imp = async (p, r) => { await p.setInputFiles('#fileIn', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(typeof r === 'string' ? r : JSON.stringify(r)) }); await p.waitForTimeout(200); };
  const check = async p => { await p.click('#btnCheck'); await p.waitForTimeout(100); return p.locator('#feedback').innerText(); };
  const placed = p => p.evaluate(() => T('A').placements.map(x => x.id).sort().join());
  const hole = (p, ref) => p.evaluate(r => { T('act')(T('SBD').parseRef(r)); }, ref);
  const p = await open();

  await imp(p, simple(kind));
  ok(await placed(p) === '+5V(1),0V(1),R1', kind + ' an ordinary saved file opens');
  let t = await check(p);
  ok(/checks the layout only/.test(t) && /LEDs, diodes and capacitors are the right way round, or that an LED has a resistor/.test(t), kind + ' the result says what it does not check: ' + t);
  ok(/could be built/.test(t) && !/gate input/.test(t), kind + ' no gate sentence without a gate chip: ' + t);
  await p.evaluate(() => { const A = T('A'), F = T('FREEC'); A.placements = A.placements.filter(x => x.id !== '0V(1)'); F.splice(F.findIndex(c => c.id === '0V(1)'), 1); T('paint()'); });
  t = await check(p); ok(/^1 thing to fix/.test(t.trim()) && /no 0 V terminal/.test(t) && /checks the layout only/.test(t), kind + ' no 0 V terminal: ' + t);

  // files
  await imp(p, '{"x":1}'); ok(/not a board file this planner can open/.test(await p.locator('body').innerText()), kind + ' a wrong file is said on the screen');
  await imp(p, simple(kind === 'stripboard' ? 'breadboard' : 'stripboard'));
  ok(new RegExp(`from the ${kind === 'stripboard' ? 'Breadboard' : 'Stripboard'} Planner`).test(await p.locator('body').innerText()), kind + ' a file from the other planner is named');
  ok(await placed(p) === '+5V(1),R1', kind + ' and the board has not changed');

  // undo: the part goes back in the hand, then away
  await imp(p, simple(kind)); await p.click('[data-tool="place"]');
  const free = kind === 'stripboard' ? 'E10' : 'E12';
  await p.locator('#bank .part', { hasText: 'LED' }).first().click(); await hole(p, free);
  ok(/LED1/.test(await placed(p)), kind + ' LED placed: ' + await placed(p));
  await p.click('#btnUndo'); ok(!/LED1/.test(await placed(p)) && await p.evaluate(() => T('pending')) === 'LED1', kind + ' first Undo puts it back in the hand: ' + await p.evaluate(() => T('pending')));
  await p.click('#btnUndo'); ok(await p.evaluate(() => T('pending') === null && !T('FREEC').some(c => c.id === 'LED1')), kind + ' second Undo takes it away');
  await p.click('#btnRedo'); await p.click('#btnRedo'); ok(/LED1/.test(await placed(p)), kind + ' Redo twice puts it on again');

  // a part picked up off the board is still there after a reload
  await p.click('[data-tool="place"]'); await hole(p, free);
  ok(await p.evaluate(() => T('pending')) === 'LED1', kind + ' picked up'); await p.reload(); await p.waitForSelector('#btnCheck');
  ok(/LED1/.test(await placed(p)), kind + ' a part in the hand is not lost on reload: ' + await placed(p));

  // testing table follows Undo
  await p.click('[data-tool="tp"]'); await hole(p, kind === 'stripboard' ? 'A9' : 'A9'); await p.click('#btnTpTable').catch(() => {});
  if (await p.locator('#tpTablePanel').isVisible()) { ok(/TP1/.test(await p.locator('#tpTablePanel').innerText()), kind + ' table has TP1'); await p.click('#btnUndo'); ok(!/TP1/.test(await p.locator('#tpTablePanel').innerText()), kind + ' Undo takes TP1 out of the table'); }
  else ok(false, kind + ' testing table did not open');

  // a leg stops a cut and a link at the first tap
  await p.click('[data-tool="link"]'); const leg = kind === 'stripboard' ? 'A5' : 'D5'; await hole(p, leg);
  ok(await p.evaluate(() => T('linkStart')) === null, kind + ' a link cannot start on a leg');
  if (kind === 'stripboard') { await p.evaluate(() => { T('A').testpoints.push({ id: 'TP1', at: 'A5' }); }); await p.click('[data-tool="cut"]'); await hole(p, 'A5'); ok(await p.evaluate(() => !T('A').cuts.length), 'no cut under a leg that has a test point on it'); await p.evaluate(() => { T('A').testpoints = []; T('saveStore()'); }); }

  // two tabs: the older tab takes the newer board and does not save over it
  const q = await open(); await q.click('[data-tool="tp"]'); await hole(q, kind === 'stripboard' ? 'A12' : 'A12'); await q.waitForTimeout(200);
  ok(await p.evaluate(() => T('A').testpoints.length) === 1, kind + ' the first tab shows the newer board');
  await p.click('[data-tool="tp"]'); await hole(p, kind === 'stripboard' ? 'A15' : 'A15'); await p.waitForTimeout(200);
  const saved = await p.evaluate(([k]) => JSON.parse(localStorage.getItem('el-sbd-v1')).work[k].a.testpoints.length, [STORE_KEY(kind)]);
  ok(saved === 2, kind + ' work from both tabs is kept: ' + saved); await q.close();
  // and with the storage event lost (a tab that slept)
  await p.evaluate(([k]) => { const s = JSON.parse(localStorage.getItem('el-sbd-v1')); s.work[k].a.testpoints = []; localStorage.setItem('el-sbd-v1', JSON.stringify(s)); }, [STORE_KEY(kind)]);
  await hole(p, 'A18'); ok(await p.evaluate(([k]) => JSON.parse(localStorage.getItem('el-sbd-v1')).work[k].a.testpoints.length, [STORE_KEY(kind)]) === 0, kind + ' a stale tab does not save over the newer board');

  // print and picture
  await p.evaluate(() => { window.print = () => {}; T('buildPrintSheet()'); });
  const pr = await p.evaluate(() => document.getElementById('printSheet').textContent);
  ok(/For planning only\. Do not hand this in for your assignment\./.test(pr) && !/September/.test(pr), kind + ' print says planning only');
  ok(kind === 'breadboard' ? /Breadboard layout/.test(pr) && !/track cut|Stripboard/.test(pr) : /Stripboard layout/.test(pr), kind + ' print names the right board: ' + pr.slice(0, 160));

  // storage full or blocked
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; T('saveStore()'); });
  ok(await p.locator('#noSave').isVisible(), kind + ' says when the browser is not saving');
  // portrait iPad: the parts list scrolls by itself, so Check is near the board
  await p.setViewportSize({ width: 820, height: 1106 }); await p.waitForTimeout(200);
  const h = await p.evaluate(() => document.getElementById('bank').getBoundingClientRect().height); ok(h <= 270, kind + ' portrait parts list is ' + Math.round(h) + ' px high');
  // an old save with a part that was in the hand
  const old = simple(kind); old.comps.push({ id: 'LED9', key: 'led', footprint: 'led-2', name: 'LED' });
  const c2 = await b.newContext(); await peek(c2); const o = await c2.newPage(); await o.goto(url);
  await o.evaluate(([k, r]) => { const s = JSON.parse(localStorage.getItem('el-sbd-v1') || '{}'); localStorage.setItem('el-sbd-v1', JSON.stringify({ v: 1, hash: T('BANK_HASH'), done: [], work: { [k]: r } })); }, [STORE_KEY(kind), old]);
  await o.reload(); await o.waitForSelector('#btnCheck'); ok(await placed(o) === '+5V(1),0V(1),R1', kind + ' an old saved board opens: ' + await placed(o)); await c2.close(); await ctx.close();
}
// the page keeps its state private: the test opens a window on it
async function peek(c) { await c.route('**/*-planner.html', async r => { const res = await r.fetch(); const t = await res.text(); await r.fulfill({ response: res, body: t.replace('(function(){\n"use strict";', '(function(){\n"use strict";\nwindow.T = s => eval(s);') }); }); }
function STORE_KEY(k) { return STORE[k]; }
console.log(`${n} checks, ${bad} failures`); await b.close(); process.exit(bad ? 1 : 0);
