// The faults the December 2026 test report found on the page.  Each check carries the report's own number (B1, W4, C6 ...).
//   node test/planner/report.mjs <page url>
// The faults in the checks themselves (W1 to W21 and so on) are in tools/generators/stripboard/engine/project-tests.js.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { ready, checkOn } from './enter.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), url = process.argv[2], KEY = 'el-sbd-proj-v1';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, bad = 0; const log = [], only = process.argv[3];
const is = (what, got, want) => { n++; const ok = want instanceof RegExp ? want.test(got) : JSON.stringify(got) === JSON.stringify(want); if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + JSON.stringify(got) + '\n   want ' + (want instanceof RegExp ? want : JSON.stringify(want))); } };
const A0 = JSON.parse(fs.readFileSync(path.join(here, 'projects/A0.json'), 'utf8'));
const blank = (parts = [], more = {}) => ({ app: 'board-planner', v: 1, title: 'T', name: '', boardType: 'stripboard', supply: null, boards: [{ name: 'Board 1', size: { tracks: 9, holes: 25 }, parts, links: [], cuts: [], offBoard: [], testpoints: [], ...more }], strips: [], wires: [], netNames: {} });
const R = (id, at, rot = 90, value = '330 Ω') => ({ id, footprint: 'res-4', at, rot, value });

async function ctxOf(opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true, ...opt });
  const open = async (enter = true) => {
    const page = await ctx.newPage(); page.setDefaultTimeout(6000); page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
    await page.goto(url); if (enter) await ready(page); else await page.waitForSelector('body[data-ready]');
    page.ev = (f, a) => page.evaluate(f, a);
    page.load = p => page.ev(p => PL.setProject(p), p);
    page.hint = () => page.ev(() => document.getElementById('hint').innerText.replace(/\s+/g, ' ').trim());
    page.hit = async r => { const q = await page.ev(r => PL.xy(r), r); await page.mouse.click(q.x, q.y); };
    page.b = () => page.ev(() => PL.state.proj.boards[PL.state.board - 1]);
    return page;
  };
  return { ctx, open };
}
const titles = page => page.ev(k => JSON.parse(localStorage.getItem(k)).projects.map(e => e.proj.title + ':' + e.proj.boards[0].parts.length), KEY);

const T = {
async tabs() {
  const { ctx, open } = await ctxOf(), a = await open(); await a.ev(() => PL.place('Resistor')); await a.hit('C5');
  const b = await open(); is('B1 the second tab shows the same project', (await b.b()).parts.length, 1);
  await a.click('#projbtn'); await a.click('#pop [data-p=new]'); await a.fill('#np-title', 'Second project'); await a.click('#pop [data-p=np-start]');
  await a.ev(() => PL.place('Resistor')); await a.hit('C5');
  await b.ev(() => PL.place('LED')); await b.hit('C10');
  is('B1 both projects are kept', (await titles(b)).sort(), [':2', 'Second project:1']);
  await a.reload(); await ready(a); is('B1 a reload keeps this tab\'s own project', await a.ev(() => PL.state.proj.title), 'Second project');
  // the same project in both tabs: a tab with nothing unsaved follows the other
  const c = await open(); await c.click('#projbtn'); await c.click('#pop .proj:has(b:text-is("Untitled project")) [data-p=open]');
  await c.ev(() => PL.place('Resistor')); await c.hit('C15'); await b.waitForFunction(() => PL.state.proj.boards[0].parts.length === 3);
  is('B1 the other tab says so', await b.hint(), /changed in another tab/);
  // and when it could not know (no message reached it), both are kept
  await b.ev(k => { const s = JSON.parse(localStorage.getItem(k)), e = s.projects.find(e => !e.proj.title); e.changed = '2027-01-01T00:00:00.000Z'; e.proj.boards[0].parts.pop(); localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await b.ev(() => PL.place('Resistor')); await b.hit('C20');
  is('B1 a clash keeps both copies', (await titles(b)).sort(), [':2', 'Second project:1', 'Untitled project (2nd copy):4']); is('B1 and says so', await b.hint(), /second copy/);
  // a project deleted in one tab stays deleted
  await a.click('#projbtn'); await a.click('#pop .proj:has(b:text-is("Untitled project (2nd copy)")) [data-p=del]'); await a.click('#pop [data-sure]');
  await a.keyboard.press('Escape'); await a.ev(() => PL.place('LED')); await a.hit('C10');
  is('B1 a deleted project stays deleted', (await titles(a)).length, 2);
  // an entry this page cannot read is not thrown away
  await a.ev(k => { const s = JSON.parse(localStorage.getItem(k)); s.projects.push({ id: 'zz', odd: 1 }); localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await a.reload(); await ready(a); await a.ev(() => PL.place('Resistor')); await a.hit('C15');
  is('B1 an unreadable entry is kept', await a.ev(k => JSON.parse(localStorage.getItem(k)).projects.some(e => e.id === 'zz'), KEY), true);
  await ctx.close();
},
async zoomed() {
  for (const [w, h] of [[683, 384], [780, 440], [600, 700]]) {
    const { ctx, open } = await ctxOf({ viewport: { width: w, height: h } }), p = await open();
    is(`B2 ${w}x${h}: the planner shows, not the phone notice`, await p.ev(() => [getComputedStyle(document.querySelector('.nophone')).display, getComputedStyle(document.querySelector('.main')).display !== 'none', document.scrollingElement.scrollHeight > innerHeight]), ['none', true, h < 560]);
    const box = await p.ev(() => { const r = document.getElementById('pl-sheet').getBoundingClientRect(); return r.width > 200 && r.height > 200; }); is(`B2 ${w}x${h}: there is room for the board`, box, true);
    await ctx.close();
  }
  const { ctx, open } = await ctxOf({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await open(false);
  is('B2 a phone still gets the notice', await p.ev(() => getComputedStyle(document.querySelector('.nophone')).display), 'block'); await ctx.close();
  const t = await ctxOf({ viewport: { width: 590, height: 820 }, hasTouch: true, isMobile: true }), q = await t.open();
  is('B2 half an iPad gets the planner', await q.ev(() => getComputedStyle(document.querySelector('.nophone')).display), 'none'); await t.ctx.close();
},
async bar() {
  const { ctx, open } = await ctxOf(), p = await open();
  for (const at of ['A5', 'E1', 'C12', 'E25']) {
    await p.load(blank([R('R1', at)])); await p.ev(at => PL.pick(at), at);
    const o = await p.ev(() => { const a = document.getElementById('actbar').getBoundingClientRect(), s = document.getElementById('pl-sheet').getBoundingClientRect(); return [document.getElementById('actbar').hidden, a.bottom <= s.top || a.top >= s.bottom, a.left >= 0 && a.right <= innerWidth]; });
    is('W4, C18 the bar is clear of the board and in view: ' + at, o, [false, true, true]);
  }
  // W5: the board does not move whatever the hint says
  await p.load(blank([R('R1', 'C5')])); const y0 = (await p.ev(() => PL.xy('E10'))).y, ys = [];
  for (const f of [() => PL.tool({ t: 'cut' }), () => PL.pick('A5'), () => PL.pick('C5'), () => PL.tool(null), () => PL.tool({ t: 'link' }), () => PL.pick('A12'), () => PL.pick('E14'), () => PL.tool(null)]) { await p.ev(f); ys.push((await p.ev(() => PL.xy('E10'))).y); }
  is('W5 the board stays still under every hint', ys.every(y => Math.abs(y - y0) < 0.5), true);
  is('W5 no hint is cut off', await p.ev(() => { const s = document.querySelector('#hint .say'); return s.scrollHeight <= s.clientHeight + 1; }), true);
  // C16
  await p.load(blank([], { testpoints: [{ id: 'TP1', at: 'C5', desc: '' }], offBoard: [{ id: 'BZ1', kind: 'buzzer', value: 'buzzer', leads: [{ pin: '+', colour: 'red', at: 'B8' }, { pin: '-', colour: 'black', at: 'D8' }] }] }));
  const drag = async (a, b) => { const x = await p.ev(r => PL.xy(r), a), y = await p.ev(r => PL.xy(r), b); await p.mouse.move(x.x, x.y); await p.mouse.down(); await p.mouse.move((x.x + y.x) / 2, (x.y + y.y) / 2, { steps: 4 }); await p.mouse.move(y.x, y.y, { steps: 4 }); await p.mouse.up(); };
  await drag('C5', 'E6'); is('C16 a test point can be dragged', (await p.b()).testpoints[0].at, 'E6');
  await drag('B8', 'B12'); is('C16 a lead can be dragged', (await p.b()).offBoard[0].leads.map(l => l.at), ['B12', 'D8']);
  await p.ev(() => PL.pick('E6')); await p.click('#actbar [data-a=move]'); await p.hit('G6'); is('C16 Move on a test point', (await p.b()).testpoints[0].at, 'G6');
  await p.ev(() => PL.pick('G6')); await p.focus('#pl-sheet'); await p.keyboard.press('ArrowRight'); is('C16 an arrow moves a test point', (await p.b()).testpoints[0].at, 'G7');
  await p.ev(() => PL.pick('D8')); await p.click('#actbar [data-a=movelead]'); await p.hit('D10'); is('C16 Move this lead', (await p.b()).offBoard[0].leads.map(l => l.at), ['B12', 'D10']);
  // P17, P18, P16, C36
  await p.load(blank([R('R1', 'C5')])); await p.ev(() => PL.pick('C5')); await p.focus('#undobtn').catch(() => {}); await p.click('#zoom [data-z=fit]'); await p.keyboard.press('ArrowRight');
  is('P17 the arrows still move the part after a button', (await p.b()).parts[0].at, 'C6');
  await p.click('#undobtn'); is('P18 after Undo the part is still picked', await p.ev(() => PL.state.sel), { t: 'part', id: 'R1' });
  const lb = await p.ev(() => { const r = document.querySelector('#pl-board [data-label=R1]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.ev(() => PL.pick('H20')); await p.mouse.click(lb.x, lb.y); is('P16 a click on the label picks the part', await p.ev(() => PL.state.sel), { t: 'part', id: 'R1' });
  await p.click('#actbar [data-a=delete]'); is('C36 after Delete the board has the focus', await p.ev(() => document.activeElement.id), 'pl-sheet');
  // W16: parts that go one way round
  await p.load(blank([], { size: { tracks: 24, holes: 37 } })); await p.ev(() => PL.place('Relay')); await p.hit('D10');
  is('W16 no Rotate for a relay', await p.ev(() => [PL.state.proj.boards[0].parts.length, !!document.querySelector('#actbar [data-a=rotate]')]), [1, false]);
  const rot = (await p.b()).parts[0].rot; await p.focus('#pl-sheet'); await p.keyboard.press('r'); is('W16 key R does not turn it', (await p.b()).parts[0].rot, rot);
  // C1
  await p.load(blank([R('R1', 'C5')])); const link = async (a, b) => { await p.ev(() => PL.tool({ t: 'link' })); await p.ev(r => PL.pick(r), a); await p.ev(r => PL.pick(r), b); const h = await p.hint(); await p.ev(() => PL.tool(null)); return [(await p.b()).links.length, h]; };
  let l = await link('A10', 'C14'); is('C1 a diagonal link is refused', l[0], 0); is('C1 with a reason', l[1], /straight/i);
  l = await link('E3', 'E7'); is('C1 a link under a part is refused', l[0], 0);
  l = await link('A10', 'E10'); is('C1 a straight one goes in, numbered', [(await p.b()).links[0].n, l[0]], [1, 1]);
  // P19, C30
  await p.click('#pl-addboard'); await p.click('#pl-addboard'); await p.ev(() => PL.openBoard(2)); await p.click('#boardbtn'); await p.click('[data-b=del]'); const again = p.locator('[data-b=del][data-sure]'); if (await again.count()) await again.click();
  await p.click('#pl-addboard'); is('C30 a new board takes the free number', (await p.ev(() => PL.state.proj.boards.map(b => b.name))).sort(), ['Board 1', 'Board 2', 'Board 3']);
  await ctx.close();
},
async checks() {
  const { ctx, open } = await ctxOf(), p = await open();
  if (await checkOn(p, 'W22, C4 to C7 and C36, the list of problems')) {
  // W22, C5: a short hides the other checks; nothing else is ticked
  const led = blank([R('R1', 'B10', 90), { id: 'LED1', footprint: 'led-2', at: 'F14', rot: 90, value: 'red 5 mm' }], { offBoard: [{ id: 'B1', kind: 'battery', value: '9 V', leads: [{ pin: '+', colour: 'red', at: 'A2' }, { pin: '-', colour: 'black', at: 'I2' }] }] });
  await p.load(led); await p.click('#checkbtn'); const open1 = await p.locator('#info .prob:not(.fixed)').count(); is('W22 set-up: there are problems', open1 > 0, true);
  await p.ev(() => PL.tool({ t: 'link' })); await p.ev(() => PL.pick('A20')); await p.ev(() => PL.pick('I20')); await p.ev(() => PL.tool(null)); await p.click('#ptabs [data-ptab=checks]');
  is('W22 the short is found and nothing is ticked', await p.ev(() => [document.querySelectorAll('#info .prob.fixed').length, /short/i.test(document.getElementById('info').innerText)]), [0, true]);
  is('C6 picking the short lights the link', await p.ev(() => { document.querySelector('#info .prob').click(); return PL.state.sel; }), { t: 'link', i: 0 });
  is('C36 and the board has the focus', await p.ev(() => document.activeElement.id), 'pl-sheet');
  await p.keyboard.press('Delete'); await p.click('#ptabs [data-ptab=checks]'); is('W22 with the short gone, it alone is ticked', await p.ev(() => document.querySelectorAll('#info .prob.fixed').length), 1);
  const f0 = await p.locator('#info .prob.fixed').count(); await p.ev(() => PL.pick('F14')); await p.focus('#pl-sheet'); await p.keyboard.press('ArrowRight'); await p.click('#ptabs [data-ptab=checks]');
  is('C5 moving a part does not tick its problem', await p.locator('#info .prob.fixed').count(), f0);
  // C7
  await p.load({ ...blank([R('R1', 'U34')], { size: { tracks: 24, holes: 37 } }) }); await p.click('#checkbtn'); for (let i = 0; i < 6; i++) await p.click('#zoom [data-z="1"]'); await p.ev(() => { const s = document.getElementById('pl-sheet'); s.scrollLeft = s.scrollTop = 0; });
  await p.ev(() => [...document.querySelectorAll('#info .prob')].find(b => /R1/.test(b.textContent)).click());
  is('C7 the part is scrolled into view', await p.ev(() => { const q = PL.xy('U34'), s = document.getElementById('pl-sheet').getBoundingClientRect(); return q.x > s.left && q.x < s.right && q.y > s.top && q.y < s.bottom; }), true);
  // C4: a tidy-up is not a problem
  await p.load(A0); await p.ev(() => { PL.state.proj.boards[2].links[0].colour = 'pink'; PL.setProject(PL.state.proj); }); await p.click('#checkbtn');
  is('C4 no problem count for something to tidy', await p.ev(() => !!document.querySelector('#ptabs .cnt')), false);
  }
  // C8, C27
  const pick = async r => { await p.ev(r => PL.pick(r), r); await p.click('#info [data-a=rename]'); };
  await p.load(blank([R('R1', 'A5'), R('R2', 'A9')])); await pick('A12'); await p.fill('#pl-netname', 'Signal'); await p.keyboard.press('Enter');
  await pick('D12'); await p.fill('#pl-netname', 'signal'); await p.keyboard.press('Enter');
  is('C8 a name in use is refused', await p.hint(), /already called signal/); is('C8 one name kept', Object.values(await p.ev(() => PL.state.proj.netNames)), ['Signal']);
  await pick('D12'); await p.fill('#pl-netname', '0 V'); await p.keyboard.press('Enter'); is('C8 a supply name is refused', await p.hint(), /supply connection/);
  // W18
  await p.load(blank([{ id: 'C1', footprint: 'ecap-2', at: 'C5', rot: 90, value: '100 µF', type: 'electrolytic' }])); await p.ev(() => PL.pick('C5'));
  const val = async v => { await p.fill('#info [data-f=value]', v); await p.keyboard.press('Enter'); };
  await val('1000 µF'); is('W18 the leg move is said', await p.hint(), /leg has moved to hole/); is('W18 it keeps its name', await p.ev(() => PL.defFor(PL.state.proj.boards[0].parts[0]).name), 'Electrolytic capacitor');
  const big = (await p.b()).parts[0].footprint; await p.ev(() => PL.pick('C5')); await val('10 μF'); is('W18 it shrinks again, with either sort of mu', [big, (await p.b()).parts[0].footprint], ['ecap-3', 'ecap-2']);
  await ctx.close();
},
async boards() {
  const { ctx, open } = await ctxOf(), p = await open();
  const two = { ...blank([{ id: 'P1', footprint: 'term-1', at: 'C5', rot: 0, value: 'Signal', colour: 'blue' }]), wires: [{ n: 1, from: 'P1.1', to: 'P2.1', colour: 'blue' }] };
  two.boards.push({ name: 'Board 2', size: { tracks: 9, holes: 25 }, parts: [{ id: 'P2', footprint: 'term-1', at: 'C5', rot: 0, value: 'Signal', colour: 'blue' }], links: [], cuts: [], offBoard: [], testpoints: [] });
  const sure = async () => { const s = p.locator('#pop [data-sure]'); if (await s.count()) await s.first().click(); };
  await p.load(two); await p.ev(() => PL.openBoard(2)); await p.click('#boardbtn'); await p.click('[data-b=del]'); await sure();
  is('W27 the far pad goes with the board', await p.ev(() => [PL.state.proj.boards.length, PL.state.proj.boards[0].parts.length, PL.state.proj.wires.length]), [1, 0, 0]);
  // W28
  await p.load(blank([R('R4', 'A5'), R('R2', 'A9')])); await p.click('#boardbtn'); await p.click('[data-b=renumber]'); await sure();
  is('W28 renumbered, on the board too', await p.ev(() => [PL.state.proj.boards[0].parts.map(x => x.id).sort(), [...document.querySelectorAll('#pl-board [data-label]')].map(e => e.dataset.label).sort()]), [['R1', 'R2'], ['R1', 'R2']]);
  // W29, W30, P20
  const size = async (t, h) => { await p.keyboard.press('Escape'); await p.click('#boardbtn'); await p.check('[name=bs-size][value=own]'); await p.fill('#bs-t', String(t)); await p.fill('#bs-h', String(h)); await p.click('[data-b=save]'); return p.ev(() => { const e = document.getElementById('bs-err'); return e && document.getElementById('veil').hasAttribute('data-show') ? e.textContent : ''; }); };
  await p.load(blank([], { links: [{ a: 'B20', b: 'E20', colour: 'blue' }], cuts: ['H22'] }));
  is('W29 the reason names the link', await size(9, 15), /link B20-E20 would be off the board/i); is('W30 27 tracks are refused', await size(27, 25), /4 to 26/);
  await p.load(blank([], { cuts: ['H22'] })); is('P20 it asks before a cut is lost', await size(9, 15), /track cut at H22 would be off the board/); await p.click('[data-b=save]'); is('P20 then does it', (await p.b()).cuts, []);
  await p.load(blank([], { size: { tracks: 26, holes: 25 } })); await p.ev(() => { PL.place('Test point'); PL.pick('Z5'); }); is('W30 track Z works', (await p.b()).testpoints[0].at, 'Z5');
  // C28, C31, P11
  await p.load(A0); await p.click('#pl-tab-all'); is('C28 each wire number is on top, once at each end', await p.ev(() => { const g = [...document.querySelectorAll('#pl-strip [data-ringno]')]; return g.length > 0 && g.every(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e || !!e.closest('#pl-strip'); }); }), true);
  await p.ev(() => PL.place('Resistor')); is('C31 a part in All boards says what to do', await p.hint(), /Open a board first/);
  await p.ev(() => PL.fold('info', true)); await p.click('#ptabs [data-ptab=details]'); const add = p.locator('#info [data-a=addtp]'); if (await add.count()) { await add.first().click(); is('C31 Add a test point opens a board and starts', await p.ev(() => [PL.state.view, PL.state.tool.t]), ['board', 'tp']); }
  // W25, C32
  await p.load(A0); await p.click('#ptabs [data-ptab=lists]'); await p.click('#info [data-ltab=links]');
  is('W25 every link is listed, in number order', await p.ev(() => [...document.querySelectorAll('#info [data-golink]')].map(b => +b.textContent)), A0.boards.flatMap(b => b.links).map((_, i) => i + 1));
  is('W25 and the cuts', await p.ev(() => /Track cuts .*cuts?, [A-Z]\d+/.test(document.getElementById('info').innerText.replace(/\s+/g, ' '))), true);
  await p.ev(() => PL.openBoard(3)); is('W25, C39 numbers and colour letters on the board', await p.ev(() => /^\d+ [A-Z][a-z]?$/.test(document.querySelector('#pl-board [data-linkno] text, #pl-board text[data-linkno]').textContent.trim())), true);
  await p.click('#ptabs [data-ptab=lists]'); await p.click('#info [data-ltab=links]'); await p.click('#info [data-golink]'); is('W25 a number finds its link', await p.ev(() => PL.state.sel.t), 'link');
  await p.click('#ptabs [data-ptab=lists]'); await p.click('#info [data-ltab=parts]'); is('C32 terminal strips are listed', await p.ev(() => [...document.querySelectorAll('#info .ltable tbody tr')].map(r => r.cells[0].textContent).filter(t => /^TB[1-5]$/.test(t)).length), A0.strips.length);
  await ctx.close();
},
async saving() {
  const { ctx, open } = await ctxOf(), p = await open();
  await p.ev(() => PL.place('Resistor')); await p.hit('C5');
  await p.ev(k => { const real = Storage.prototype.setItem; window.__on = true; Storage.prototype.setItem = function (a, b) { if (a === k && window.__on) throw new Error('full'); return real.call(this, a, b); }; }, KEY);
  for (const c of ['C9', 'C13', 'C17']) { await p.ev(() => PL.place('Resistor')); await p.hit(c); is('W23 the warning stays: ' + c, await p.hint(), /cannot save your project/); }
  await p.click('#projbtn'); is('W23 My projects says so', await p.ev(() => document.querySelector('#pop .err').textContent), /cannot save/); await p.keyboard.press('Escape');
  await p.ev(() => { window.__on = false; }); await p.ev(() => PL.place('Resistor')); await p.hit('G9'); is('W23 it goes when saving works', /cannot save/.test(await p.hint()), false);
  // W24
  await p.ev(([k, b]) => { localStorage.setItem(k, JSON.stringify({ v: 1, open: null, projects: Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i, changed: '2026-12-01T10:00:00.000Z', proj: { ...b, title: 'P' + i, name: 'Pupil ' + i } })) })); sessionStorage.clear(); }, [KEY, blank()]);
  await p.reload(); await ready(p); await p.ev(() => PL.place('Resistor')); await p.hit('C5'); is('W24 an eleventh project says it is not saved', await p.hint(), /not saved\. You have 10 projects\. Delete one first/);
  await p.click('#projbtn'); is('C25 My projects shows the name', await p.ev(() => document.querySelector('#pop .proj small').textContent), /^Pupil \d\. /);
  // C25: look at a file with ten saved
  await p.keyboard.press('Escape'); is('C25 a file can be looked at with ten saved', await p.ev(t => PL.openFileText(t, true), JSON.stringify({ ...A0, name: 'Ann' })), '');
  is('C25 it is not saved', [(await titles(p)).length, await p.ev(() => document.getElementById('pname').textContent)], [10, A0.title + ', Ann, only looking']);
  await p.click('#projbtn'); await p.click('#pop .proj >> nth=0 >> [data-p=del]'); await p.click('#pop [data-sure]'); await p.click('#pop [data-p=keep]'); is('C25 Keep it saves it', (await titles(p)).includes(A0.title + ':' + A0.boards[0].parts.length), true); await p.keyboard.press('Escape');
  // C24, W30, C17, P7
  is('C24 the file name has the name and date', await p.ev(() => PL.fileName()), / - Ann - \d{4}-\d\d-\d\d - Plan Stripboard\.json$/);
  const now = async () => JSON.stringify([await titles(p), await p.ev(() => PL.state.proj.title)]), was = await now();
  is('C17 a part turned by 45 degrees is refused', await p.ev(t => PL.openFileText(t, true), JSON.stringify(blank([R('R1', 'C5', 45)]))), 'This file could not be read.');
  is('P7 a very big file is refused', await p.ev(() => PL.openFileText('x'.repeat(1000001), true)), /too big/); is('C17 a refused file leaves nothing', await now(), was);
  await p.ev(() => { PL.store().projects.length; }); const diag = blank([], { links: [{ a: 'A5', b: 'C9', colour: 'blue' }] });
  is('C1 a saved file with a diagonal link still opens', await p.ev(t => PL.openFileText(t, true), JSON.stringify(diag)), ''); if (await checkOn(p, 'C1, a diagonal link is reported')) { await p.click('#checkbtn'); is('C1 and the check reports it', await p.ev(() => document.getElementById('info').innerText), /A5.*C9|straight/s);
  }
  is('names: a file from before still opens', await p.ev(t => PL.openFileText(t, true), JSON.stringify({ app: 'board-planner', v: 1, title: 'Old', boards: [{ name: 'One', size: { tracks: 9, holes: 25 }, parts: [] }] })), '');
  is('W30 a saved file with 40 tracks still opens', await p.ev(t => PL.openFileText(t, true), JSON.stringify(blank([], { size: { tracks: 40, holes: 25 } }))), '');
  // P4, P12
  await p.load({ ...blank([R('R1', 'C5')]), title: 'W'.repeat(40), name: 'Jamie Macdonald' }); is('P12 the name and "not saved" stay in view', await p.ev(() => { const w = document.querySelector('#pname .who') || document.querySelector('.who'), r = w.getBoundingClientRect(), o = w.closest('.name').getBoundingClientRect(); return w.scrollWidth <= w.clientWidth + 1 && r.right <= o.right + 1; }), true);
  await p.click('#projbtn'); is('P4 a long title leaves the buttons in the box', await p.ev(() => { const b = document.getElementById('pop').getBoundingClientRect(); return [...document.querySelectorAll('#pop .proj button')].every(x => x.getBoundingClientRect().right <= b.right); }), true);
  await ctx.close();
},
async old() {
  const keys = JSON.parse(fs.readFileSync(path.join(here, 'old/full.json'), 'utf8')), rec = JSON.parse(keys['el-sbd-v1']), o = rec.work.__free;
  const add = (id, key, footprint, at, extra = {}) => { o.comps.push({ id, key, name: id, ...extra }); o.a.placements.push({ id, footprint, at, rot: 90 }); };
  o.comps.find(c => c.id === 'LED1').colour = 'green'; add('BZ1', 'buz', 'term-2', 'V34'); add('RLY1', 'rly', 'term-2', 'A34'); add('Q9', 'trp92', 'pnp-92', 'H34'); o.title = 'x'.repeat(50); keys['el-sbd-v1'] = JSON.stringify(rec);
  const { ctx, open } = await ctxOf(), a = await open(); await a.ev(k => { localStorage.clear(); for (const x in k) localStorage.setItem(x, k[x]); }, keys); await a.close();
  const p = await open(); await p.click('#banner [data-ob=new]'); is('C11 Start new keeps a way back', await p.hint(), /still there/); await p.click('#projbtn'); await p.click('#pop [data-p=old]');
  is('C9 the LED keeps its colour', await p.ev(() => PL.state.proj.boards[0].parts.find(x => x.id === 'LED1').value), /^green/);
  is('W26 the motor and buzzer are real parts', await p.ev(() => PL.state.proj.boards[0].offBoard.map(x => x.kind).filter(k => /motor|buzz/.test(k)).length), 2);
  is('W26, C9 it says what to replace and what was cut', await p.hint(), /title was cut to 40 letters\. Replace RLY1 \(relay\) and Q9 \(pnp transistor\)/);
  is('no pnp transistor to pick', await p.ev(() => /pnp(?! )|PNP/.test(document.getElementById('palpanel').innerText)), false);
  await ctx.close();
},
async rules() {
  const { ctx, open } = await ctxOf(), p = await open(false), box = () => p.ev(() => { const a = document.activeElement; return !!a && !!a.closest('#pop'); });
  await p.click('#news-go');
  let out = 0; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if (!await box()) out++; } for (let i = 0; i < 5; i++) { await p.keyboard.press('Shift+Tab'); if (!await box()) out++; }
  is('W31 Tab stays in the rules box', out, 0); await p.keyboard.press('Escape'); is('W31 Escape does not shut it', await p.locator('#veil').isVisible(), true);
  is('W31 the page behind cannot be used', await p.ev(() => document.querySelector('.top').inert), true);
  await p.ev(() => { document.getElementById('agree').checked = true; window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }); is('C12 the button follows the tick', await p.ev(() => document.getElementById('rules-go').disabled), false);
  await p.click('#rules-go'); await p.click('#how-go'); is('W31 then the page works', await p.ev(() => document.querySelector('.top').inert), false);
  for (const [name, btn] of [['My projects', '#projbtn'], ['Save', '#savebtn'], ['Print', '#printbtn'], ['Board', '#boardbtn']]) {
    await p.click(btn); is('C35 ' + name + ' takes the focus', await box(), true); let o = 0; for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); if (!await box()) o++; } is('C34 Tab stays in ' + name, o, 0); await p.keyboard.press('Escape'); }
  // C26
  await p.ev(() => PL.place('Resistor')); await p.hit('C5'); await p.reload(); await p.waitForSelector('body[data-ready]'); await p.click('#news-go'); await p.check('#agree'); await p.click('#rules-new'); is('New pupil sees How to use full screen', await p.locator('#howto[data-full]').count(), 1); await p.click('#how-go');
  is('C26 New pupil starts empty and keeps the last project', [(await p.b()).parts.length, (await titles(p)).length], [0, 1]);
  // P27, P14, C23, C33, C37
  is('P27 one h1', await p.ev(() => [...document.querySelectorAll('h1')].map(h => h.textContent)), ['Plan Stripboard']); is('P14 Report opens a new tab', await p.getAttribute('.feedback-btn', 'target'), '_blank');
  // C23: every clip box has a real clip, the clip plays, and the dialog gives the keyboard back
  const clips = await checkOn(p, 'C23, the clip of the check') ? 9 : 8; is('C23 every clip, each with its files', await p.ev(async () => { const c = [...document.querySelectorAll('.clip')]; const ok = await Promise.all(c.flatMap(b => ['.mp4', '.jpg'].map(x => fetch('/assets/electronics/planner-clips/' + b.dataset.clip + x, { method: 'HEAD' }).then(r => r.ok)))); return [c.length, ok.every(Boolean), c.every(b => b.dataset.says && b.innerText.trim())]; }), [clips, true, true]);
  await p.click('#howtobtn');
  for (const k of await p.ev(() => [...document.querySelectorAll('.clip')].map(b => b.dataset.clip))) {
    await p.click(`[data-clip="${k}"]`); await p.waitForFunction(() => document.getElementById('clip-v').currentTime > .1);
    const v = await p.ev(() => { const v = document.getElementById('clip-v'); return [v.videoWidth, v.videoHeight, v.duration > 6 && v.duration < 14, v.muted, document.getElementById('clipbox').contains(document.activeElement)]; });
    is('C23 the ' + k + ' clip plays', v, [960, 540, true, true, true]); await p.keyboard.press('Escape');
    is('C23 Esc closes only the ' + k + ' clip', await p.ev(() => [document.getElementById('clipbox').open, document.getElementById('howto').hasAttribute('data-show'), document.activeElement.dataset.clip]), [false, true, k]);
  }
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.click('[data-clip=place]'); is('C23 with reduced motion the clip waits for Play', await p.ev(() => new Promise(r => setTimeout(() => r(document.getElementById('clip-v').paused), 300))), true);
  await p.click('#clip-x'); await p.emulateMedia({ reducedMotion: null }); await p.click('#how-x');
  // How to use fills the screen for a new user, once, and for New pupil
  const nctx = await p.context().browser().newContext({ viewport: { width: 1180, height: 820 } }), q = await nctx.newPage(), how = () => q.evaluate(() => { const h = document.getElementById('howto'), r = h.getBoundingClientRect(); return [h.hasAttribute('data-show'), r.width === innerWidth && r.height === innerHeight, document.querySelector('.top').inert]; });
  await q.goto(p.url()); await q.waitForSelector('body[data-ready]');
  // The opening note: before the rules, on every open until its tick, and only Next shuts it
  const kind = () => q.evaluate(() => document.getElementById('pop').dataset.kind);
  is('new user: the opening note comes first', [await kind(), await q.evaluate(() => document.activeElement.id), await how()], ['news', 'news-go', [false, false, true]]);
  is('the note fits with no scrolling', await q.evaluate(() => { const e = document.getElementById('pop'); return e.scrollHeight <= e.clientHeight; }), true);
  await q.keyboard.press('Escape'); await q.mouse.click(5, 400); for (let i = 0; i < 4; i++) await q.keyboard.press('Tab'); is('Esc, a click outside and Tab stay on the note', [await kind(), await q.evaluate(() => document.activeElement.id)], ['news', 'news-go']);
  await q.reload(); await q.waitForSelector('body[data-ready]'); is('not read yet: it shows again', await kind(), 'news');
  await q.keyboard.press('Enter'); is('Next opens the rules box', [await kind(), await q.evaluate(() => document.activeElement.id)], ['rules', 'agree']);
  await q.reload(); await q.waitForSelector('body[data-ready]'); is('with no tick the note shows every time', await kind(), 'news'); await q.check('#again'); await q.click('#news-go');
  await q.reload(); await q.waitForSelector('body[data-ready]'); is('ticked, the note stays away and the rules still show', await kind(), 'rules'); is('new user: the rules box comes next', await how(), [false, false, true]); await q.check('#agree'); await q.click('#rules-go');
  is('new user: How to use fills the screen', await how(), [true, true, true]); is('new user: the keyboard starts on Go to my board', await q.evaluate(() => document.activeElement.id), 'how-go');
  for (let i = 0; i < 30; i++) await q.keyboard.press('Tab'); is('new user: Tab stays in How to use', await q.evaluate(() => !!document.activeElement.closest('#howto')), true);
  await q.click('#how-size'); is('Side panel puts it beside the board', await how(), [true, false, false]); await q.click('#how-size'); is('Full screen brings it back', await how(), [true, true, true]);
  await q.click('#how-go'); is('Go to my board closes it', await how(), [false, false, false]); await q.click('#howtobtn'); is('later it opens beside the board', await how(), [true, false, false]); await q.click('#how-x');
  await q.evaluate(() => PL.place && PL.place('Resistor')); await q.keyboard.press('Escape'); await q.reload(); await q.waitForSelector('body[data-ready]'); is('with no tick the rules show every time', await kind(), 'rules'); await q.check('#again'); is('the tick alone does not start planning', await q.locator('#rules-go').isDisabled(), true); await q.check('#agree'); await q.click('#rules-go'); is('second open: straight to the board', await how(), [false, false, false]);
  await q.reload(); await q.waitForSelector('body[data-ready]'); is('both ticked: it opens on the board', [await q.locator('#veil').isVisible(), await how(), await q.evaluate(() => document.activeElement.id)], [false, [false, false, false], 'pl-sheet']);
  await q.evaluate(() => localStorage.removeItem('el-sbd-news-v1')); await q.reload(); await q.waitForSelector('body[data-ready]'); await q.click('#news-go'); is('rules ticked only: the note, then the board', [await q.locator('#veil').isVisible(), await how()], [false, [false, false, false]]);
  await nctx.close();
  await p.keyboard.press('Tab'); await p.focus('#projbtn'); is('C33 the ring on the top bar is white', await p.ev(() => getComputedStyle(document.activeElement).outlineColor), 'rgb(255, 255, 255)');
  await p.addStyleTag({ content: 'html{font-size:200%}' }); if (await checkOn(p, 'C37, the button with larger text')) is('C37 Check my board stays on the page with larger text', await p.ev(() => { const r = document.getElementById('checkbtn').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), true);
  await ctx.close();
},
async page() {
  const { ctx, open } = await ctxOf(), p = await open();
  const find = async w => { await p.fill('#pl-search', w); return p.ev(() => [...document.querySelectorAll('[data-part]')].filter(b => b.offsetParent).map(b => b.dataset.part).join()); };
  for (const [w, part] of [['bulb', /Lamp/], ['speaker', /Loudspeaker/], ['transistor', /ransistor/], ['pot', /ariable|otentio/], ['op amp', /741/], ['battery', /Battery/]]) is('C20 search: ' + w, await find(w), part);
  await p.fill('#pl-search', '');
  // C19: drag from the list
  const s = await p.locator('[data-part=Resistor]').first().boundingBox(), t = await p.ev(() => PL.xy('C8')); await p.mouse.move(s.x + 20, s.y + 20); await p.mouse.down(); await p.mouse.move(400, 400, { steps: 5 }); await p.mouse.move(t.x, t.y, { steps: 5 }); await p.mouse.up();
  is('C19 a component can be dragged on', (await p.b()).parts.map(x => x.at), ['C8']);
  // C38
  await p.ev(() => PL.tool(null)); await p.focus('#pl-sheet'); await p.ev(() => { PL.state.sel = null; }); await p.keyboard.press('ArrowRight'); is('C38 the hole is read out', await p.ev(() => document.getElementById('pl-say').textContent), /^[A-Z]\d+, /);
  // P23, P24, P21
  await p.ev(() => PL.tool({ t: 'link' })); await p.click('#info [data-f=linkcolour][data-v=red], #hint [data-f=linkcolour][data-v=red], [data-f=linkcolour] >> nth=0').catch(() => {}); const lc = await p.ev(() => PL.state.linkColour); await p.reload(); await ready(p); is('P23 the link colour is kept', await p.ev(() => PL.state.linkColour), lc);
  await p.focus('#ptabs [aria-selected=true]'); const pt = await p.ev(() => PL.state.ptab); await p.keyboard.press('ArrowRight'); is('P24 an arrow moves along the panel tabs', [await p.ev(() => PL.state.ptab) !== pt, await p.ev(() => !!document.activeElement.dataset.ptab)], [true, true]);
  // P6, P8, P15
  await p.load({ ...blank([]), title: 'Mine' }); await p.ev(() => PL.example()); await p.waitForFunction(() => PL.state.proj.boards.length === 4); is('P6 the example does not replace a titled project', (await titles(p)).some(x => /^Mine/.test(x)), true);
  is('P15 the example has test points', await p.ev(() => PL.state.proj.boards.reduce((a, b) => a + (b.testpoints || []).length, 0) > 0 && SBD.project.check(PL.state.model).messages.length === 0), true);
  await p.route('**/light-alarm.json*', r => r.abort()); log.length; const l0 = log.length; await p.ev(() => PL.example()); await p.waitForFunction(() => /internet/.test(document.getElementById('hint').innerText)); log.length = l0; is('P8 offline: check your internet', await p.hint(), /Check your internet connection/);
  // P22, C13
  await p.load(A0); await p.ev(() => PL.openBoard(3)); await p.click('#flipbtn'); is('P22 wire joints are named on the copper side', await p.ev(() => [...document.querySelectorAll('[data-jointname]')].some(t => /wire \d/.test(t.textContent))), true); await p.click('#flipbtn');
  await p.ev(() => { PL.printOpt.side = 'copper'; }); is('C13 the picture follows the side', [await p.ev(() => PL.pictureName()), (await p.ev(() => PL.pictureText())).length > 500], [await p.ev(() => PL.pictureName()), true]); is('C13 and says so in its name', await p.ev(() => PL.pictureName()), /copper side - Plan Stripboard\.svg$/);
  await ctx.close();
},
async polish() {
  const { ctx, open } = await ctxOf(), p = await open();
  is('P13 a first visit does not say Recently used', await p.ev(() => /Recently used/i.test(document.getElementById('palpanel').innerText)), false);
  is('P28 contrast of the search words and the row letters', await p.ev(() => { const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => (x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const i = document.getElementById('pl-search'), bg = getComputedStyle(i).backgroundColor, box = getComputedStyle(i.closest('.search')).backgroundColor, on = /, 0\)$/.test(bg) ? box : bg; const t = [...document.querySelectorAll('#pl-board text')].find(t => t.textContent === 'A'); return [ratio(getComputedStyle(i, '::placeholder').color, on) >= 4.5, ratio(getComputedStyle(t).fill, 'rgb(251,253,252)') >= 4.5]; }), [true, true]);
  // P13: folded panels, and a cap on the ticks
  await p.load(blank([R('R1', 'C5')])); await p.ev(() => { PL.fold('info', false); PL.pick('C5'); }); is('P13 the hint does not point at a folded panel', /on the right/.test(await p.hint()), false); await p.ev(() => PL.fold('info', true));
  if (await checkOn(p, 'P13, the ticks')) { const many = Array.from({ length: 8 }, (_, i) => R('R' + (i + 1), 'A' + (i * 2 + 2))); many.forEach((x, i) => { x.at = 'ABCDE'[i % 5] + (i * 2 + 2); }); await p.load(blank(many)); await p.click('#checkbtn'); await p.ev(() => { PL.state.proj.boards[0].parts = []; const c = PL.state.checked; PL.setProject(PL.state.proj); PL.state.checked = c; PL.state.ptab = 'checks'; PL.fold('info', true); document.querySelector('#ptabs [data-ptab=checks]').click(); });
  is('P13 at most five ticks are shown', await p.ev(() => document.querySelectorAll('#info .prob.fixed').length <= 5), true);
  }
  // P2
  if (await checkOn(p, 'P2, board names in the list')) { await p.load({ ...blank([R('R1', 'C5')]) }); await p.click('#checkbtn'); is('P2 no "the Board 1"', /the Board \d|all 2 boards/.test(await p.ev(() => document.getElementById('info').innerText)), false);
  }
  // P25
  await p.emulateMedia({ forcedColors: 'active' }); await p.load(blank([], { links: [{ a: 'A5', b: 'C5', colour: 'red' }] })); await p.ev(() => PL.pick('B5')); await p.ev(() => PL.pick('A5')); const c = p.locator('#info [data-f=colour], #info .colbtn, #actbar .colbtn').first(); if (await c.count()) await c.click();
  is('P25 colour names show in high contrast', await p.ev(() => { const e = [...document.querySelectorAll('.sw em')].filter(x => x.offsetParent); return e.length >= 10 && e.every(x => getComputedStyle(x).display !== 'none' && x.textContent); }), true); await p.keyboard.press('Escape'); await p.emulateMedia({ forcedColors: 'none' });
  // P26
  await p.ev(() => { const h = [...document.querySelectorAll('#palpanel button')].find(b => /^Connectors/.test(b.textContent.trim())); h.click(); });
  is('P26 no words overlap in Connectors', await p.ev(() => [...document.querySelectorAll('#palpanel .grp li button')].filter(b => b.offsetParent).every(b => { const r = [...b.children].filter(x => x.tagName === 'SPAN' && x.textContent.trim()).map(x => x.getBoundingClientRect()); return r.every((a, i) => r.every((q, j) => i >= j || a.right <= q.left + 1 || q.right <= a.left + 1 || a.bottom <= q.top + 1 || q.bottom <= a.top + 1)); })), true);
  // C18
  await p.load(blank([R('R1', 'C5')])); await p.ev(() => PL.place('Battery')); await p.hit('A2').catch(() => {}); await p.ev(() => PL.pick('I2')); await p.ev(() => PL.tool(null)); is('C18 the last hole is in view after a supply is added', await p.ev(() => { const q = PL.xy('I25'), r = document.getElementById('pl-sheet').getBoundingClientRect(); return q.x < r.right && q.x > r.left; }), true);
  await ctx.close();
},
async touch() {
  const { ctx, open } = await ctxOf({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }), p = await open();
  is('C21 one panel starts folded on a tablet', await p.ev(() => PL.shown().info), false);
  is('C21 holes are at least 20 px apart', await p.ev(() => PL.xy('A2').x - PL.xy('A1').x >= 20), true);
  await p.ev(() => PL.place('Resistor')); const cdp = await ctx.newCDPSession(p), sc = () => p.ev(() => { const s = document.getElementById('pl-sheet'); return [s.scrollLeft, s.scrollTop, PL.state.zoom]; }); await p.ev(() => PL.tool(null)); for (let i = 0; i < 6; i++) await p.click('#zoom [data-z="1"]'); await p.ev(() => { const s = document.getElementById('pl-sheet'); s.scrollLeft = s.scrollTop = 0; });
  // the fingers' moves arrive one at a time, at full zoom: the zoom limit must not make the board shrink
  const uneven = async () => { const at = (type, a, b) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: a === null ? [] : [{ x: a, y: 400, id: 1 }, { x: b, y: 400, id: 2 }] }); const a0 = await sc(); await at('touchStart', 620, 740); for (let x = 600; x >= 460; x -= 20) { await at('touchMove', x, x + 140); await sc(); await at('touchMove', x, x + 120); await sc(); } await at('touchEnd', null); return Math.abs((await sc())[2] / a0[2] - 1) < 0.02; };
  is('P9 a two-finger drag at full zoom does not shrink the board', await uneven(), true); await p.ev(() => { const s = document.getElementById('pl-sheet'); s.scrollLeft = s.scrollTop = 0; });
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === null ? [] : [{ x, y: 400, id: 1 }, { x: x + 120, y: 400, id: 2 }] }), z0 = await sc();
  await touch('touchStart', 620); for (let x = 600; x >= 460; x -= 20) await touch('touchMove', x); await touch('touchEnd', null); const z1 = await sc(); is('P9 two fingers move the board', [z1[0] > z0[0] + 80, Math.abs(z1[2] / z0[2] - 1) < 0.08], [true, true]);
  await p.setViewportSize({ width: 1024, height: 768 }); await p.click('#printbtn'); is('P10 the Print box fits, or its foot shade shows there is more', await p.ev(() => { const b = document.getElementById('pop'); return b.scrollHeight <= b.clientHeight + 1 || /gradient/.test(getComputedStyle(b).backgroundImage); }), true); await p.keyboard.press('Escape'); await p.setViewportSize({ width: 1180, height: 820 }); await p.ev(() => PL.place('Resistor'));
  is('C22 no key names on a tablet', /\bEsc\b|Key R/.test(await p.hint()), false);
  is('C22 Copper side and Report have words', await p.ev(() => ['#flipbtn', '.feedback-btn'].map(q => [...document.querySelectorAll(q + ' span')].some(s => s.offsetParent && s.textContent.trim()))), [true, true]); await ctx.close();
  const u = await ctxOf({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }), q = await u.open(); is('C22 and upright', await q.ev(() => ['#flipbtn', '.feedback-btn'].map(x => [...document.querySelectorAll(x + ' span')].some(s => s.offsetParent && s.textContent.trim()))), [true, true]);
  await q.load(A0); await q.click('#pl-tab-all'); const two = await q.ev(() => { const y = [...document.querySelectorAll('#pl-strip rect[data-board]')].map(r => Math.round(r.getBoundingClientRect().y)); return [new Set(y).size, PL.state.zoomAll]; });
  is('P11 All boards is two rows on an upright iPad', [two[0], two[1] > 0.4], [2, true]); await q.setViewportSize({ width: 1180, height: 820 }); await q.waitForFunction(() => new Set([...document.querySelectorAll('#pl-strip rect[data-board]')].map(r => Math.round(r.getBoundingClientRect().y))).size === 1); is('P11 and one row when it is turned', 1, 1); await q.setViewportSize({ width: 820, height: 1180 });
  is('nothing runs off an upright iPad', await q.ev(() => document.documentElement.scrollWidth <= innerWidth), true); await u.ctx.close();
} };
await Promise.all(Object.keys(T).filter(k => !only || k === only).map(async k => { try { await T[k](); } catch (e) { bad++; n++; console.log('FAIL ' + k + ' stopped: ' + e.stack.split('\n').slice(0, 6).join('\n')); } }));
is('no errors in the console', log, []);
console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} report checks`); await browser.close(); process.exit(bad ? 1 : 0);
