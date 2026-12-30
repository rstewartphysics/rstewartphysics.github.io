// Reading the board (planner stage step 3): track picking, Check my board, Lists, test points, copper side.
//   node test/planner/read.mjs <page url>
// PLAYWRIGHT and CHROME can be set in the environment.  STAGE4 points at the stage 4 test projects and
// their expect files (internal, outside the repo); without them the "expect files in the page" part is skipped.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const S4 = process.env.STAGE4 || path.join(os.homedir(), 'claude-work/40 Website/site-audit-2027/stage4');
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const log = [];
page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
await page.goto(process.argv[2]); await ready(page);
const ev = (f, a) => page.evaluate(f, a);
const click = async r => {
  const q = await ev(r => { const s = document.getElementById('pl-sheet'); let q = PL.xy(r); const b = s.getBoundingClientRect();
    s.scrollBy(q.x - (b.left + b.width / 2), q.y - (b.top + b.height / 2)); return PL.xy(r); }, r);
  await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); };
const hint = () => ev(() => document.getElementById('hint').innerText.replace(/\s+/g, ' '));
const info = () => ev(() => document.getElementById('info').innerText.replace(/\s+/g, ' ').trim());
const load = p => ev(p => PL.setProject(p), p);
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
let n = 0, bad = 0;
const is = (what, got, want) => { n++; const ok = want instanceof RegExp ? want.test(got) : JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + JSON.stringify(got) + '\n   want ' + (want instanceof RegExp ? want : JSON.stringify(want))); } };
const A0 = json(path.join(here, 'projects', 'A0.json'));

/* an empty hole on the open board, by what its track is joined to */
const emptyHole = want => ev(want => {
  const m = PL.state.model, b = m.boards[PL.state.board - 1], hits = PL.hits(), skip = window.__skip || (window.__skip = {});
  for (let r = 0; r < b.rows; r++) for (let c = 1; c <= b.cols; c++) {
    const ref = SBD.ref({ r, c }); if (hits[SBD.hid({ r, c })] || skip[PL.state.board + ref]) continue;
    const net = m.netAt(PL.state.board, ref); if (!net) continue;
    const ok = want === 'bare' ? !net.pins.length : want === 'supply' ? net.kind === 'pos'
      : want === 'far' ? net.kind !== 'pos' && net.kind !== 'neg' && net.boards.length > 1
      : net.kind !== 'pos' && net.kind !== 'neg' && net.pins.length > 1;
    if (ok) { skip[PL.state.board + ref] = 1; return { ref, name: net.name, boards: net.boards, pins: net.pins, first: net.pins[0] }; }
  }
  return null;
}, want);
/* is the hole free on the page?  (the page's own map of what is in each hole, whatever its key) */
const free = r => ev(r => { PL.state.sel = null; PL.pick(r); return !!PL.state.sel && PL.state.sel.t === 'track'; }, r);
const firstFree = async want => { await ev(() => { window.__skip = {}; }); for (let i = 0; i < 60; i++) { const h = await emptyHole(want); if (!h) return null; if (await free(h.ref)) return h; } return null; };

/* ---------------------------------------------------------------- track picking */
await load(A0);
is('a new project opens on Details, not checked', await ev(() => PL.state.ptab + ' ' + PL.state.checked + ' ' + PL.state.side), 'details null top');
await page.click('#pl-tab-2');
let h = await firstFree('far');
is('the example has a track that reaches another board', !!h, true);
await ev(() => { PL.state.sel = null; }); await click(h.ref);
is('picking an empty hole picks its track', await ev(() => JSON.stringify(PL.state.sel)), JSON.stringify({ t: 'track', ref: h.ref }));
is('the picked copper is marked', await ev(() => document.querySelectorAll('#pl-ov rect[fill="#0a8f9a"]').length > 0), true);
is('a dot on every other tab the connection reaches', await ev(() => [...document.querySelectorAll('#tabs [role=tab], [role=tablist] [id^=pl-tab-]')].filter(t => t.querySelector('.dot')).map(t => +t.dataset.board).filter((x, i, a) => a.indexOf(x) === i).sort()),
  h.boards.filter(b => b !== 2).sort());
is('no dot on the open tab', await ev(() => !!document.querySelector('#pl-tab-2 .dot')), false);
is('the panel names the track', await info(), new RegExp('^Track you picked Track ' + h.ref[0] + ', .* board On this board it joins:'));
is('the panel says where else it goes', await info(), /This connection is also on: /);
is('the hint says a track is picked', await hint(), /Track picked/);
is('the bar beside a part is hidden for a track', await ev(() => document.getElementById('actbar').hidden), true);
await page.keyboard.press('Delete'); is('Delete does nothing to a track', await ev(() => PL.state.sel.t + ' ' + PL.state.undo.length), 'track 0');

// rename
const before = h.name;
await page.click('#info [data-a=rename]'); is('Rename opens a box with the name in it', await ev(() => document.activeElement.id + '=' + document.activeElement.value), 'pl-netname=' + (before || '').replace(/^Net (\d+)$/, 'Connection $1'));
await page.keyboard.type('Beam level'); await page.keyboard.press('Enter');
is('the new name is kept in the project', await ev(() => JSON.stringify(PL.state.proj.netNames)), JSON.stringify({ ...A0.netNames, [h.first]: 'Beam level' }).replace(/^\{\}$/, '{}'));
is('the engine uses the new name', await ev(r => PL.state.model.netAt(2, r).name, h.ref), 'Beam level');
is('the panel shows the new name', await info(), /Name of this connection: Beam level Rename/);
await page.click('#info [data-ptab=lists], #ptabs [data-ptab=lists]'); await page.click('#info [data-ltab=conn]');
is('the Connections list shows the new name', await ev(() => [...document.querySelectorAll('#info .net b')].some(b => b.textContent === 'Beam level')), true);
await page.click('#undobtn'); is('undo takes the name back', await ev(r => PL.state.model.netAt(2, r).name, h.ref), before);
await page.click('#redobtn');
await page.click('#ptabs [data-ptab=details]'); await click(h.ref); await page.click('#info [data-a=rename]'); await page.keyboard.press('Backspace'); await page.click('#info [data-a=savename]');
is('an empty name goes back to the engine\'s own', await ev(r => PL.state.model.netAt(2, r).name + ' ' + JSON.stringify(PL.state.proj.netNames), h.ref), before + ' ' + JSON.stringify(A0.netNames || {}));

// a wire in the joined list leads to the other board
const wb = await ev(() => { const b = document.querySelector('#info [data-goto]'); return b ? b.textContent : ''; });
is('a wire to another board is listed as a button', wb, /^Wire \d+, to the .+ board$/);
await page.click('#info [data-goto]');
is('the wire button opens the far board with the same connection picked', await ev(() => { const s = PL.state.sel, n = s && s.t === 'track' && PL.state.model.netAt(PL.state.board, s.ref); return (PL.state.board !== 2) + ' ' + (n ? n.pins.join() : ''); }), 'true ' + h.pins.join());
is('and the dot is now on the board it came from', await ev(() => !!document.querySelector('#pl-tab-2 .dot')), true);

// supply rails and bare tracks
await page.click('#pl-tab-1'); h = await firstFree('supply'); await click(h.ref);
is('a supply rail cannot be renamed', await ev(() => !!document.querySelector('#info [data-a=rename]') + ' ' + document.querySelector('#info .nameline b').textContent), 'false ' + h.name);
h = await firstFree('bare');
if (h) { await click(h.ref); is('a track with nothing on it says so', await info(), /Nothing is joined to this track yet\./); }
await click(await ev(() => PL.state.proj.boards[0].parts[0].at)); is('picking a part drops the track', await ev(() => PL.state.sel.t + ' ' + document.querySelectorAll('#pl-ov rect[fill="#0a8f9a"]').length + ' ' + document.querySelectorAll('.dot').length), 'part 0 0');

/* ---------------------------------------------------------------- Check my board */
if (await checkOn(page, 'a good project')) { await load(A0); await page.click('#ptabs [data-ptab=checks]');
is('Checks before a check', await info(), /^Not checked yet\. Pick Check my board/);
await page.click('#checkbtn');
is('a good project: no problems, and the caution', await info(), /^No problems found\. No unsafe wiring or gaps were found on any of the 4 boards\. This does not mean it is the right circuit\./);
is('no count on the Checks tab', await ev(() => !!document.querySelector('#ptabs .cnt')), false); }

const haveS4 = fs.existsSync(path.join(S4, 'projects', 'A3.json'));
if (haveS4 && await checkOn(page, 'the expected messages for every test project')) {
  const A3 = json(path.join(S4, 'projects', 'A3.json')), E3 = json(path.join(S4, 'expect', 'A3.json')).messages[0];
  await load(A3); await page.click('#pl-tab-1'); await page.click('#checkbtn');
  is('A3: one problem, in the engine\'s words', await ev(() => [...document.querySelectorAll('#info .prob')].map(b => [b.className, b.querySelector('.lv-w').textContent, b.querySelector('.t').textContent, b.querySelector('.tag').textContent])),
    [['prob l1', E3.label, E3.text, 'On the ' + E3.tab + ' board']]);
  is('A3: the count is on the Checks tab', await ev(() => document.querySelector('#ptabs .cnt').textContent), '1');
  is('A3: the Checks tab is open', await ev(() => PL.state.ptab + ' ' + document.querySelector('#ptabs [data-ptab=checks]').getAttribute('aria-selected')), 'checks true');
  await page.click('#info [data-prob="0"]');
  is('A3: picking the problem opens its board and picks the part', await ev(() => PL.state.board + ' ' + JSON.stringify(PL.state.sel) + ' ' + PL.state.ptab), '3 {"t":"part","id":"IC1"} checks');
  // put IC1 back as the good copy has it
  const good = A0.boards[2].parts.find(x => x.id === 'IC1');
  await ev(g => { PL.state.sel = { t: 'part', id: 'IC1' }; }, good);
  await page.click('#actbar [data-a=rotate]');   // no room for a quarter turn between the links: the planner turns it half way round
  is('A3: IC1 is back where the good copy has it', await ev(() => { const x = PL.state.proj.boards[2].parts.find(x => x.id === 'IC1'); return x.at + ' ' + (x.rot || 0); }), good.at + ' ' + (good.rot || 0));
  is('A3: the list is live, and the fixed problem stays with a tick', await ev(() => [...document.querySelectorAll('#info .prob')].map(b => [b.className, b.disabled, b.querySelector('.lv-w').textContent, b.querySelector('.t').textContent])),
    [['prob fixed', true, 'Fixed', E3.text]]);
  is('A3: with nothing left open it says no problems', await info(), /^No problems found\./);
  is('A3: the count has gone', await ev(() => !!document.querySelector('#ptabs .cnt')), false);
  await page.click('#undobtn');
  is('A3: undo the fix and the problem is open again', await ev(() => [...document.querySelectorAll('#info .prob')].map(b => b.className).join()), 'prob l1');
  await page.click('#redobtn'); await page.click('#checkbtn');
  is('A3: checking again clears the Fixed rows', await ev(() => document.querySelectorAll('#info .prob').length), 0);

  /* every stage 4 copy, opened in the page: its expect file exactly, and the Connections list */
  for (const f of ['stripboard.js', 'stripboard-project.js']) (0, eval)(fs.readFileSync(path.join(here, '../../assets/js', f), 'utf8'));
  const names = fs.readdirSync(path.join(S4, 'projects')).filter(f => /^[ABC]\d+\.json$/.test(f)).map(f => f.slice(0, -5)).sort((a, b) => a[0].localeCompare(b[0]) || a.slice(1) - b.slice(1));
  let okE = 0, okC = 0;
  for (const c of names) {
    const proj = json(path.join(S4, 'projects', c + '.json')), exp = json(path.join(S4, 'expect', c + '.json'));
    await load(proj); await page.click('#checkbtn');
    const got = await ev(() => ({ rows: [...document.querySelectorAll('#info .prob:not(.l4)')].map((b, i) => [PL.state.checked[i].m.code, +b.className.replace(/\D/g, ''), b.querySelector('.lv-w').textContent, b.querySelector('.t').textContent, b.querySelector('.tag').textContent.replace(/^On the (.*?)( board)?$/, '$1'),
        (PL.state.model.boards[PL.state.checked[i].m.board - 1] || {}).name]),
      sum: document.querySelector('#info .sum').textContent, cnt: (document.querySelector('#ptabs .cnt') || {}).textContent || '0', errors: PL.state.model.errors.length }));
    const want = exp.messages.map(x => [x.code, x.level, x.label, x.text, x.tab, x.tab]);
    // things to tidy up are listed and said, but they are not counted as problems
    const nb = want.filter(x => x[1] < 3).length, nt = want.length - nb, tidy = nt ? ', and ' + nt + (nt === 1 ? ' thing' : ' things') + ' to tidy up' : '';
    const sum = nb ? nb + (nb === 1 ? ' problem' : ' problems') + ' found' + tidy + '. Pick one to see it.' : 'No problems found' + tidy + '.';
    if (JSON.stringify(got.rows) === JSON.stringify(want) && got.sum === sum && +got.cnt === nb) okE++;
    else console.log('FAIL expect ' + c + '\n   got  ' + JSON.stringify(got) + '\n   want ' + JSON.stringify(want));
    await page.click('#ptabs [data-ptab=lists]'); await page.click('#info [data-ltab=conn]');
    const conn = await ev(() => [...document.querySelectorAll('#info .net')].map(d => [d.children[0].textContent, d.children[1].textContent, d.children[2].textContent]));
    const m = globalThis.SBD.project.build(proj), pw = id => { const q = m.pins[id], part = proj.boards.flatMap(b => b.parts).find(x => x.id === q.comp);
      return part && part.footprint === 'term-1' ? q.comp + ' pad' : m.parts[q.comp].kind === 'chip' ? q.comp + ' pin ' + q.pin : q.comp + "'s " + globalThis.SBD.project.legWords(m, id); };
    const legs = ws => [...new Set(ws)].map(w => w + (ws.filter(x => x === w).length > 1 ? ' (' + ws.filter(x => x === w).length + ' legs)' : '')).join(', ');
    const wantC = globalThis.SBD.project.netList(m).map(x => [x.name.replace(/^Net (\d+)$/, 'Connection $1'), x.pins.length + ' joined, on ' + (x.boards.length === 1 ? 'board ' : 'boards ') + x.boards.join(', ') + (x.wires.length ? '. Wires ' + x.wires.join(', ') : ''), legs(x.pins.map(pw))]);
    if (JSON.stringify(conn) === JSON.stringify(wantC) && wantC.length) okC++;
    else console.log('FAIL connections ' + c + '\n   got  ' + JSON.stringify(conn).slice(0, 600) + '\n   want ' + JSON.stringify(wantC).slice(0, 600));
  }
  is('expect files in the page (code, level, label, words, board, order)', okE + ' of ' + names.length, names.length + ' of ' + names.length);
  is('Connections list equals SBD.project.netList', okC + ' of ' + names.length, names.length + ' of ' + names.length);
  console.log('     stage 4 copies in the page: ' + names.length);
} else if (!haveS4) console.log('     STAGE4 not found: the expect files were not run in the page');

/* ---------------------------------------------------------------- Lists */
await load(A0); await page.click('#ptabs [data-ptab=lists]'); await page.click('#info [data-ltab=parts]');
const all = A0.boards.flatMap(b => b.parts.concat(b.offBoard || []));
is('Components list: every part once, wire pads left out, terminal strips at the end', await ev(() => [...document.querySelectorAll('#info .ltable tbody tr')].map(r => r.cells[0].textContent)), all.filter(x => x.footprint !== 'term-1').concat(A0.strips).map(x => x.id));
is('Components list: no part without a name', await ev(() => [...document.querySelectorAll('#info .ltable tbody tr')].filter(r => !r.cells[1].textContent.trim()).map(r => r.cells[0].textContent)), []);
await page.click('#info [data-ltab=wires]');
is('Wires list: one row a wire, in number order', await ev(() => [...document.querySelectorAll('#info .wires .wn')].map(s => +s.textContent)), A0.wires.map(w => w.n));
is('Wires list says what each carries', await ev(() => [...document.querySelectorAll('#info .wires .carries')].map(s => s.textContent)), A0.wires.map(w => 'Carries: ' + (w.signal || 'not said')));
is('the list tab keeps the keyboard focus', await ev(() => document.activeElement.dataset.ltab), 'wires');
await page.click('#info [data-ltab=test]');
is('Testing list, no points yet', await info(), /No test points yet\. A test point marks a hole you will test with a meter\. Add a test point$/);

/* ---------------------------------------------------------------- test points */
const tps = () => ev(() => JSON.stringify(PL.state.proj.boards.map(b => b.testpoints || [])));
await page.click('#pl-tab-2'); await page.click('#info [data-a=addtp]');
is('Add a test point starts the tool, on Details', await ev(() => PL.state.tool.t + ' ' + PL.state.ptab), 'tp details');
is('the hint for a test point', await hint(), /Test point\. Pick an empty hole on the track you want to test\./);
const usedAt = A0.boards[1].parts[0].at;
await click(usedAt); is('a hole in use is refused', await hint(), /That hole is in use/); is('nothing added', await tps(), '[[],[],[],[]]');
h = await ev(() => { const t = PL.state.tool; PL.tool(null); return t; });
h = await firstFree('far'); const tpAt = h.ref;
await page.click('#pl-search'); await page.keyboard.type('test point'); await page.click('[data-part="Test point"]'); await click(tpAt);
is('a test point goes in an empty hole', await tps(), JSON.stringify([[], [{ id: 'TP1', at: tpAt, desc: '' }], [], []]));
is('it is picked, and the tool stops', await ev(() => JSON.stringify(PL.state.sel) + ' ' + PL.state.tool), '{"t":"tp","id":"TP1"} null');
is('the engine draws it on the board', await ev(() => /TP1/.test(document.querySelector('#pl-board svg').textContent)), true);
is('Details names the hole and the connection', await info(), new RegExp('^Test point TP1, hole ' + tpAt + ' On the connection ' + h.name.replace(/^Net /, 'Connection ').replace(/[+]/g, '\\+') + '\\. Should read'));
await page.fill('#info [data-f=tpdesc]', '5 V when the beam is broken'); await page.keyboard.press('Tab');
is('Should read is kept', await ev(() => PL.state.proj.boards[1].testpoints[0].desc), '5 V when the beam is broken');
await page.click('#ptabs [data-ptab=lists]');
is('the Testing table has the point, its place and its connection', await ev(() => [...document.querySelectorAll('#info .tptable tbody tr')].map(r => [r.cells[0].textContent, r.cells[1].innerText.replace(/\s+/g, ' '), r.cells[2].querySelector('input').value])),
  [['TP1', A0.boards[1].name + ' ' + tpAt + ' ' + h.name.replace(/^Net /, 'Connection '), '5 V when the beam is broken']]);
await page.fill('#info .tptable input', '0 V'); await page.keyboard.press('Tab');
is('Should read can be changed in the table', await ev(() => PL.state.proj.boards[1].testpoints[0].desc), '0 V');
await page.click('#ptabs [data-ptab=details]');
await ev(() => PL.place('Resistor')); await click(tpAt); is('a part cannot go in a test point\'s hole', await hint(), /Test point TP1 is in hole/); await page.keyboard.press('Escape');
await page.keyboard.press('l'); await click(tpAt); is('a link cannot start on a test point', await hint(), /in use|Test point TP1 is in hole/); await page.keyboard.press('Escape');
await page.keyboard.press('c'); await click(tpAt); is('a cut cannot go under a test point', await ev(() => PL.state.proj.boards[1].cuts.indexOf(PL.state.proj.boards[1].testpoints[0].at)), -1); await page.keyboard.press('Escape');
const h2 = await firstFree('near'); await ev(() => PL.place('Test point')); await click(h2.ref);
is('a second point is TP2', await ev(() => PL.state.proj.boards[1].testpoints.map(t => t.id).join()), 'TP1,TP2');
await ev(() => PL.place('Test point')); await click(tpAt);
is('with the tool, picking a test point takes it away', await ev(() => PL.state.proj.boards[1].testpoints.map(t => t.id).join()), 'TP2'); await page.keyboard.press('Escape');
await page.click('#boardbtn'); await page.click('[data-b=renumber]');
is('Renumber counts the test points again', await ev(() => PL.state.proj.boards[1].testpoints.map(t => t.id).join()), 'TP1');
await click(h2.ref); is('picking a test point on the board', await ev(() => JSON.stringify(PL.state.sel)), '{"t":"tp","id":"TP1"}');
await page.keyboard.press('Delete'); is('Delete key', await tps(), '[[],[],[],[]]');
await page.click('#undobtn'); is('undo brings it back', await ev(() => PL.state.proj.boards[1].testpoints.length), 1);
await ev(() => PL.setProject({ app: 'board-planner', v: 1, title: '', name: '', boardType: 'stripboard', supply: null, boards: [{ name: 'Board 1', size: { tracks: 9, holes: 25 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }], strips: [], wires: [], netNames: {} }));
await ev(() => PL.place('Test point')); await click('H20');
is('a test point on an empty board', await ev(() => JSON.stringify(PL.state.proj.boards[0].testpoints)), '[{"id":"TP1","at":"H20","desc":""}]');
is('a track with only a test point on it', await ev(() => { PL.pick('H3'); return document.getElementById('info').innerText.replace(/\s+/g, ' ') + ' | ' + document.querySelectorAll('#pl-ov rect[fill="#0a8f9a"]').length; }), /^Track you picked Track H, Board 1 Nothing is joined to this track yet\. \| 1$/);
await page.click('#boardbtn'); await page.check('[name=bs-size][value=own]'); await page.fill('#bs-t', '4'); await page.click('[data-b=save]');
is('a board cannot shrink and leave a test point off it', await page.locator('#bs-err').innerText(), /TP1/);
await page.keyboard.press('Escape');
is('the board settings close', await ev(() => document.getElementById('veil').hasAttribute('data-show')), false);

/* ---------------------------------------------------------------- copper side */
const cutProj = haveS4 ? json(path.join(S4, 'projects', 'B0.json')) : A0;
await load(cutProj);
const cb = await ev(() => { let i = PL.state.proj.boards.findIndex(b => b.cuts.length); if (i < 0) i = 0; PL.openBoard(i + 1); const b = PL.state.proj.boards[i]; return { cuts: b.cuts, cols: PL.state.model.boards[i].cols, name: b.name, n: i + 1 }; });
const topCount = await ev(() => document.querySelectorAll('#pl-board svg *').length);
await page.click('#flipbtn');
is('Copper side: the button flips to Component side', await ev(() => { const b = document.getElementById('flipbtn'); return b.textContent.trim() + ' ' + b.getAttribute('aria-pressed') + ' ' + b.getAttribute('aria-label'); }), 'Component side true Flip back to the component side');
is('the board says it is the copper side', await ev(() => document.getElementById('pl-board').getAttribute('aria-label')), new RegExp('copper side, seen from below\\. \\d+ solder joints, ' + cb.cuts.length + ' track cuts\\. Each component shows through as a faint shadow with its ID\\.$'));
is('a solder joint for every leg, lead, link end and test point', await ev(() => { const b = PL.state.proj.boards[PL.state.board - 1], s = new Set(); const m = PL.state.model;
  Object.values(m.pins).forEach(q => { if (q.board === PL.state.board && q.ref) s.add(q.ref); }); b.links.forEach(l => { s.add(l.a); s.add(l.b); });
  return s.size + ' ' + document.querySelectorAll('#pl-board svg circle[r="7"]').length; }), /^(\d+) \1$/);
is('one cut mark for every cut', await ev(() => document.querySelectorAll('#pl-board svg path[stroke="#c0392b"]').length), cb.cuts.length);
is('it is turned over: hole 1 is at the right', await ev(() => { const t = [...document.querySelectorAll('#pl-board svg text.cl')].filter(t => /^\d+$/.test(t.textContent)); const x = v => +t.find(e => e.textContent === String(v)).getAttribute('x'); return x(1) > x(5); }), true);
is('the hint says parts cannot be moved', await hint(), /Copper side, seen from below\. The faint shapes are the components\. Nothing can be moved on this side\./);
const pj = await ev(() => JSON.stringify(PL.state.proj));
const mid = await ev(() => { const r = document.querySelector('#pl-board svg').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await page.mouse.click(mid.x, mid.y); await page.keyboard.press('Delete');
is('a click on the copper side picks nothing and changes nothing', await ev(() => PL.state.sel + ' ' + (JSON.stringify(PL.state.proj))) , 'null ' + pj);
if (await ev(() => PL.state.model.boards.length > 1)) { const other = await ev(() => PL.state.board === 1 ? 2 : 1); await page.click('#pl-tab-' + other); is('the copper side stays on when the board changes', await ev(() => PL.state.side), 'copper'); }
await page.keyboard.press('l');
is('picking a tool turns the board back over', await ev(() => PL.state.side + ' ' + PL.state.tool.t + ' ' + document.getElementById('flipbtn').getAttribute('aria-pressed') + ' ' + !!document.getElementById('pl-ov')), 'top link false true');
await page.keyboard.press('Escape');
await page.click('#pl-tab-' + cb.n); await page.click('#flipbtn'); await page.click('#flipbtn');
is('flip twice is the component side again', await ev(() => PL.state.side + ' ' + document.querySelectorAll('#pl-board svg *').length), 'top ' + topCount);
if (await ev(() => !!document.getElementById('pl-tab-all'))) { await page.click('#flipbtn'); await page.click('#pl-tab-all');
  is('All boards: no copper side', await ev(() => document.getElementById('flipbtn').disabled + ' ' + PL.state.side), 'true top'); }

is('no console errors', log, []);
console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} reading checks`);
await browser.close(); process.exit(bad ? 1 : 0);
import { ready, checkOn } from './enter.mjs';
