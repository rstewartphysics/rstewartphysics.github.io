// Saving (SPEC-ELEC-APPS 9): auto-save, My projects, the project file, the old planner's board.
//   node test/planner/save.mjs <page url>
// The old boards in test/planner/old/ are made by make-old-fixtures.mjs from the shipped page.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const url = process.argv[2], KEY = 'el-sbd-proj-v1', log = [];
let n = 0, bad = 0;
const is = (what, got, want) => { n++; const ok = want instanceof RegExp ? want.test(got) : got === want; if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + got + '\n   want ' + want); } };
// one browser profile: a page in it shares localStorage with the next page in it
async function profile(keys) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const open = async () => {
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
    await page.goto(url); await ready(page); return page;
  };
  if (keys) { const p = await open(); await p.evaluate(k => { localStorage.clear(); for (const [a, b] of Object.entries(k)) localStorage.setItem(a, b); }, keys); await p.close(); }
  return { ctx, open };
}
const all = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'el-sbd-how-v1' && k !== 'el-sbd-news-v1') o[k] = localStorage.getItem(k); } return o; });
const store = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const hint = page => page.evaluate(() => document.getElementById('hint').innerText.replace(/\s+/g, ' ').trim());
const pname = page => page.evaluate(() => document.getElementById('pname').textContent);
const click = async (page, r) => { const q = await page.evaluate(r => PL.xy(r), r); await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); };
const place = async (page, name, r) => { await page.evaluate(nm => PL.place(nm), name); await click(page, r); };
const day = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const parts = page => page.evaluate(() => PL.state.proj.boards.map(b => b.parts.map(x => [x.id, x.footprint, x.at].join(' ')).join('; ')).join(' | '));
const rows = page => page.evaluate(() => [...document.querySelectorAll('#pop .proj')].map(r => r.querySelector('b').textContent + (r.hasAttribute('data-now') ? '*' : '')).join(', '));

/* ---------------------------------------------------------------- auto-save */
let pf = await profile(), page = await pf.open();
is('My projects and Save file can be used', await page.evaluate(() => document.getElementById('projbtn').disabled + ' ' + document.getElementById('savebtn').disabled), 'false false');
is('a new page has no banner', await page.locator('#banner').isHidden(), true);
is('an empty board is not saved', JSON.stringify(await store(page)), 'null');
is('its name line', await pname(page), 'Untitled project');
await place(page, 'Resistor', 'E8');
let st = await store(page);
is('one change saves the project', st.projects.length + ' ' + st.projects[0].proj.boards[0].parts.length + ' ' + (st.open === st.projects[0].id), '1 1 true');
is('the name line says saved', await pname(page), 'Untitled project, saved');
await place(page, 'LED', 'C14');
const before = await parts(page); await page.close();
page = await pf.open();
is('the project is there after the page is opened again', await parts(page), before);
is('still one project', (await store(page)).projects.length, 1);
await page.click('#undobtn').catch(() => {});
is('undo starts fresh after a reload', await page.locator('#undobtn').isDisabled(), true);

/* ---------------------------------------------------------------- My projects */
await page.click('#projbtn');
is('My projects opens', await page.evaluate(() => document.getElementById('pop-h').textContent), 'My projects 1 of 10');
is('the open project is marked', await rows(page), 'Untitled project*');
await page.click('#pop [data-p=new]'); await page.fill('#np-title', 'Flasher'); await page.check('[name=np-size][value=large]'); await page.click('#pop [data-p=np-start]');
is('New project: a large board with its title', await page.evaluate(() => PL.state.proj.title + ' ' + PL.state.proj.boards[0].size.tracks + 'x' + PL.state.proj.boards[0].size.holes + ' ' + PL.state.proj.boards[0].parts.length), 'Flasher 24x37 0');
is('a titled project is saved at once', (await store(page)).projects.length, 2);
await page.click('#projbtn'); await page.click('#pop [data-p=new]'); await page.check('[name=np-size][value=own]'); await page.fill('#np-t', '3'); await page.click('#pop [data-p=np-start]');
is('a size out of range is refused', await page.evaluate(() => document.getElementById('np-err').textContent), 'Tracks go from 4 to 26. Holes go from 10 to 64.');
await page.fill('#np-t', '12'); await page.fill('#np-h', '30'); await page.keyboard.press('Enter');
is('my own size, started with Enter', await page.evaluate(() => PL.state.proj.boards[0].size.tracks + 'x' + PL.state.proj.boards[0].size.holes), '12x30');
is('an empty project with no title is not saved', (await store(page)).projects.length + ' ' + (await store(page)).open, '2 null');
await page.reload(); await ready(page);
is('after a reload with nothing open, the page is empty', await page.evaluate(() => PL.state.proj.title + '|' + PL.state.proj.boards[0].parts.length), '|0');
await page.click('#projbtn');
is('both projects are listed, none open', await rows(page), /^(Flasher, Untitled project|Untitled project, Flasher)$/);
await page.click('#pop .proj:has(b:text-is("Flasher")) [data-p=open]');
is('Open opens it', await page.evaluate(() => PL.state.proj.title + ' ' + document.getElementById('veil').hasAttribute('data-show')), 'Flasher false');
await page.click('#projbtn');
is('the open one is listed first', await rows(page), 'Flasher*, Untitled project');
await page.click('#pop .proj:nth-of-type(2) [data-p=rename]'); await page.fill('#mp-title', 'Light alarm'); await page.keyboard.press('Enter');
is('rename one that is not open', await rows(page), 'Flasher*, Light alarm');
await page.click('#pop .proj[data-now] [data-p=rename]'); await page.fill('#mp-title', 'Flasher 2'); await page.click('#pop [data-p=rename-ok]');
is('rename the open one', await rows(page) + ' | ' + await pname(page), 'Flasher 2*, Light alarm | Flasher 2, saved');
await page.click('#pop .proj:nth-of-type(2) [data-p=copy]');
is('Make a copy', await rows(page), /^Flasher 2\*, (Copy of Light alarm, Light alarm|Light alarm, Copy of Light alarm)$/);
st = await store(page);
is('the copy holds the same board', st.projects.filter(e => /Light alarm/.test(e.proj.title)).map(e => e.proj.boards[0].parts.length).join(), '2,2');
await page.click('#pop .proj:has(b:text-is("Copy of Light alarm")) [data-p=del]');
is('Delete asks first', (await store(page)).projects.length + ' ' + await page.evaluate(() => document.querySelector('#pop [data-sure]').textContent), '3 Delete? Pick again');
await page.click('#pop [data-sure]');
is('the second press deletes', await rows(page), 'Flasher 2*, Light alarm');
await page.click('#pop .proj[data-now] [data-p=del]'); await page.click('#pop [data-sure]');
is('deleting the open project leaves an empty one', await rows(page) + ' | ' + await page.evaluate(() => PL.state.proj.title + '|' + PL.state.proj.boards[0].parts.length), 'Light alarm | |0');
await page.keyboard.press('Escape');
is('Escape closes My projects', await page.evaluate(() => document.getElementById('veil').hasAttribute('data-show')), false);
// ten is the most
await page.click('#projbtn');
for (let i = 0; i < 9; i++) await page.click('#pop .proj >> nth=0 >> [data-p=copy]');
is('ten projects', await page.evaluate(() => document.getElementById('pop-h').textContent), 'My projects 10 of 10');
await page.click('#pop .proj >> nth=0 >> [data-p=copy]');
is('an eleventh copy is refused', await page.evaluate(() => document.getElementById('mp-err').textContent) + ' ' + (await store(page)).projects.length, 'You have 10 projects. Delete one first. 10');
await page.click('#pop [data-p=new]');
is('a new project is refused', await page.evaluate(() => document.getElementById('pop').dataset.kind + ' ' + document.getElementById('mp-err').hidden), 'projects false');
await page.keyboard.press('Escape');
is('a file is refused too', await page.evaluate(t => PL.openFileText(t), fs.readFileSync(path.join(here, 'projects', 'A0.json'), 'utf8')), 'You have 10 projects. Delete one first.');
await page.close(); await pf.ctx.close();

/* ---------------------------------------------------------------- the project file */
pf = await profile(); page = await pf.open();
await page.click('#info [data-a=example]'); await page.waitForFunction(() => PL.state.proj.boards.length === 4);
await page.evaluate(() => PL.openBoard(2)); await page.evaluate(() => PL.place('Test point'));
const free = await page.evaluate(() => { const b = PL.state.model.boards[1], used = PL.hits(); for (let r = 0; r < b.rows; r++) for (let c = 1; c <= b.cols; c++) { const h = SBD.ref({ r, c }); if (!used[SBD.hid({ r, c })] && PL.state.model.netAt(2, h)) return h; } return null; });
await click(page, free);
is('a test point went in before saving', await page.evaluate(() => PL.state.proj.boards[1].testpoints.length), 2);      // the example has one of its own
await page.click('#savebtn'); await page.fill('#sf-name', 'A Pupil');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pop [data-p=sf-save]')]);
const tmp = path.join(os.tmpdir(), 'planner-save-test-' + process.pid + '.json'); await dl.saveAs(tmp);
const title = await page.evaluate(() => PL.state.proj.title);
is('the file name', dl.suggestedFilename(), title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + ' - A Pupil - ' + day() + ' - Plan Stripboard.json');
const fileText = fs.readFileSync(tmp, 'utf8'), file = JSON.parse(fileText);
is('the file is a board-planner file, version 1, with the name', file.app + ' ' + file.v + ' ' + file.name + ' ' + file.boards.length, 'board-planner 1 A Pupil 4');
is('the file is readable (one thing to a line)', fileText.split('\n').length > 50, true);
is('the name line shows the name', await pname(page), title + ', A Pupil, saved');
is('the page says where the file went', await hint(page), /^File saved: .* - Plan Stripboard\.json\. Look in your downloads\.$/);
const savedProj = await page.evaluate(() => JSON.stringify(PL.state.proj)), savedNets = await page.evaluate(() => JSON.stringify(SBD.project.netList(PL.state.model)));
await page.close(); await pf.ctx.close();
// another pupil's machine, or the teacher's: Open a file, through the file picker
pf = await profile(); page = await pf.open();
await place(page, 'Resistor', 'E8');
await page.click('#projbtn');
const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pop [data-p=file]')]); await fc.setFiles(tmp);
await page.waitForFunction(() => PL.state.proj.boards.length === 4);
// (a board with no test points gains an empty list on the way in; nothing else may differ)
const lean0 = t => { const p = JSON.parse(t); p.boards.forEach(b => { if (b.testpoints && !b.testpoints.length) delete b.testpoints; }); return JSON.stringify(p); };
is('a saved file opens as the same project', lean0(await page.evaluate(() => JSON.stringify(PL.state.proj))), lean0(savedProj));
is('with the same connections', await page.evaluate(() => JSON.stringify(SBD.project.netList(PL.state.model))), savedNets);
is('it is a new project: the one before is kept', (await store(page)).projects.map(e => e.proj.boards.length + (e.from || '')).join(), '1,4file');
is('the name line says whose it is and where it came from', await pname(page), title + ', A Pupil, saved (opened from a file)');
is('the page says so', await hint(page), 'Opened ' + title + ' from a file. It is a new project in My projects.');
await page.click('#projbtn');
is('My projects says it came from a file', await page.evaluate(() => document.querySelector('#pop .proj[data-now] small').textContent), 'A Pupil. 4 boards. From a file. Changed today.');
await page.keyboard.press('Escape');
// dropped onto the page
await page.evaluate(t => { const dt = new DataTransfer(); dt.items.add(new File([t], 'x.json', { type: 'application/json' })); document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, fileText);
await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).projects.length === 3, KEY);
is('a file dropped on the page opens as one more project', (await store(page)).projects.length, 3);
// the three good test projects: out to a file and back in, twice, changes nothing
for (const name of ['A0', 'B0', 'C0']) {
  const raw = fs.readFileSync(path.join(here, 'projects', name + '.json'), 'utf8');
  const r = await page.evaluate(raw => {
    const want = JSON.stringify(SBD.project.netList(SBD.project.build(JSON.parse(raw))));
    const m1 = PL.openFileText(raw), t1 = PL.fileText(), n1 = JSON.stringify(SBD.project.netList(PL.state.model));
    PL.store().projects.pop(); PL.state.pid = null;                 // keep the list short of ten
    const m2 = PL.openFileText(t1), t2 = PL.fileText();
    PL.store().projects.pop(); PL.state.pid = null;
    return [m1 + m2, n1 === want, t1 === t2, SBD.project.check(PL.state.model).messages.length].join(' ');
  }, raw);
  is(name + ': file out and in again, same nets, same file, no problems', r, ' true true 0');
}
// files that must not get in
const keep = await page.evaluate(() => JSON.stringify(PL.state.proj)), count = (await store(page)).projects.length;
const BAD = 'This file could not be read.', NEWER = 'This file was made by a newer planner. Refresh the page and try again.';
const good = JSON.parse(fs.readFileSync(path.join(here, 'projects', 'A0.json'), 'utf8'));
const tryFile = async (what, text, want) => {
  is(what, await page.evaluate(t => PL.openFileText(t), text), want);
  is(what + ': the page says so', await hint(page), want);
  is(what + ': nothing else changes', (await page.evaluate(() => JSON.stringify(PL.state.proj)) === keep) + ' ' + (await store(page)).projects.length, 'true ' + count);
};
await tryFile('not a planner file at all', 'hello', BAD);
await tryFile('half a file', fileText.slice(0, 400), BAD);
await tryFile('an empty file', '', BAD);
await tryFile('some other JSON', '{"a":1}', BAD);
await tryFile('a list', '[1,2]', BAD);
await tryFile('another app\'s file', JSON.stringify({ ...good, app: 'stripboard-planner' }), BAD);
await tryFile('a newer version', JSON.stringify({ ...good, v: 2 }), NEWER);
await tryFile('a newer version with a new shape', JSON.stringify({ app: 'board-planner', v: 3, sheets: [] }), NEWER);
await tryFile('no boards', JSON.stringify({ ...good, boards: [] }), BAD);
await tryFile('five boards', JSON.stringify({ ...good, boards: [...good.boards, good.boards[0]] }), BAD);
await tryFile('a board with no size', JSON.stringify({ ...good, boards: [{ name: 'x' }] }), BAD);
await tryFile('a part the planner does not know', JSON.stringify({ ...good, boards: [{ ...good.boards[0], parts: [{ id: 'X1', footprint: 'no-such-part', at: 'B2' }] }] }), BAD);
await tryFile('a part with no hole', JSON.stringify({ ...good, boards: [{ ...good.boards[0], parts: [{ id: 'R1', footprint: 'res-4' }] }] }), BAD);
// an old file with fewer fields still opens
const lean = { app: 'board-planner', v: 1, title: 'Lean', boards: [{ name: 'One', size: { tracks: 9, holes: 25 }, parts: [{ id: 'R1', footprint: 'res-4', at: 'B4', rot: 0, value: '1 k\u03a9' }] }] };
is('a file with only the first fields opens', await page.evaluate(t => PL.openFileText(t), JSON.stringify(lean)), '');
is('and is given the rest', await page.evaluate(() => { const p = PL.state.proj, b = p.boards[0]; return [p.title, Array.isArray(p.wires), Array.isArray(p.strips), typeof p.netNames, Array.isArray(b.links), Array.isArray(b.cuts), Array.isArray(b.offBoard), Array.isArray(b.testpoints)].join(' '); }), 'Lean true true object true true true true');
await place(page, 'LED', 'E14');
is('it can be worked on', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 2);
// a browser that will not save
await page.evaluate(k => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { if (a === k) throw new Error('full'); return real.call(this, a, b); }; }, KEY);
await place(page, 'Diode 1N4001', 'F6');
is('a browser that cannot save: the name line says so', await pname(page), /, not saved/);
is('and the page says what to do', await hint(page), 'This browser cannot save your project. Use Save file to keep it.');
fs.unlinkSync(tmp); await page.close(); await pf.ctx.close();
// a store that is damaged does not stop the page
pf = await profile({ [KEY]: '{"v":1,"projects":[{"id":"p1"' }); page = await pf.open();
is('a damaged save does not stop the page', await page.evaluate(() => PL.state.proj.boards.length + ' ' + document.body.dataset.ready), '1 1');
await page.close(); await pf.ctx.close();
pf = await profile({ [KEY]: JSON.stringify({ v: 1, open: 'p1', projects: [{ id: 'p1', proj: { boards: [{ size: 1, parts: [{ id: 'X', footprint: 'nope', at: 'A1' }] }] } }, null, 7] }) }); page = await pf.open();
is('a saved project that cannot be built does not stop the page', await page.evaluate(() => PL.state.proj.boards[0].parts.length + ' ' + document.body.dataset.ready), '0 1');
await page.close(); await pf.ctx.close();

/* ---------------------------------------------------------------- the old planner's board (SPEC 9.2, plan T5) */
const OTHER = { 'el-sbd-prog-plan': '["q1","q2"]', 'el-blk-done': '{"a":1}', 'tbx-sound-v1': 'off' };
for (const name of ['empty', 'small', 'full']) {
  const keys = { ...JSON.parse(fs.readFileSync(path.join(here, 'old', name + '.json'), 'utf8')), ...OTHER };
  const old = JSON.parse(keys['el-sbd-v1']).work.__free, a = old.a;
  // a motor, buzzer, lamp and so on was a 2-way block named for the part: here it is the part itself, off the board, with a lead in each of the two holes
  const OFF = ['mot', 'sol', 'buz', 'lp', 'spk', 'fuse'], keyOf = id => (old.comps.find(c => c.id === id) || {}).key, isOff = q => q.footprint === 'term-2' && OFF.includes(keyOf(q.id)), offs = a.placements.filter(isOff).length;
  const same = async (what, page) => { const now = await all(page); delete now[KEY]; is(name + ': ' + what + ': every old key is byte for byte as it was', JSON.stringify(now, Object.keys(now).sort()), JSON.stringify(keys, Object.keys(keys).sort())); };
  // Open my old board
  pf = await profile(keys); page = await pf.open();
  if (name === 'empty') {
    is('empty: an old board with nothing on it shows no banner', await page.locator('#banner').isHidden(), true);
    await same('page opened', page); await page.close(); await pf.ctx.close(); continue;
  }
  is(name + ': the banner shows', await page.evaluate(() => document.getElementById('banner').innerText.replace(/\s+/g, ' ').trim()), 'You have a board saved from the old planner. Open my old board Start new');
  is(name + ': it is not a pop-up', await page.evaluate(() => document.getElementById('veil').hasAttribute('data-show')), false);
  is(name + ': banner buttons are 44 px', await page.evaluate(() => [...document.querySelectorAll('#banner button')].every(b => b.getBoundingClientRect().height >= 44)), true);
  await same('banner showing', page);
  await page.click('#banner [data-ob=open]');
  const sizes = { '34-0410': '9x25', '34-0411': '24x37' };
  is(name + ': Open copies it into a 1-board project', await page.evaluate(() => { const p = PL.state.proj, b = p.boards[0]; return [p.boards.length, b.size.tracks + 'x' + b.size.holes, b.parts.length + b.offBoard.reduce((n, o) => n + o.leads.length, 0), b.links.length, b.cuts.length, b.testpoints.length, p.title].join(' '); }),
    [1, sizes[old.board], a.placements.length + offs, a.links.length, a.cuts.length, a.testpoints.length, old.title || 'My old board'].join(' '));
  is(name + ': every part is in its old holes', await page.evaluate(() => { const b = PL.state.proj.boards[0];   // the first + and 0 V terminals are now the supply's two leads
      return b.parts.map(x => x.footprint + ' ' + x.at + (x.footprint === 'term-1' ? '' : ' ' + (x.rot || 0))).concat(b.offBoard.flatMap(o => o.leads.map(l => 'term-1 ' + l.at))).sort().join('; '); }),
    a.placements.flatMap(q => isOff(q) ? [q.at, String.fromCharCode(q.at.charCodeAt(0) + 2) + q.at.slice(1)].map(h => 'term-1 ' + h)      // turned a quarter turn: two tracks apart
      : [q.footprint + ' ' + q.at + (q.footprint === 'term-1' ? '' : ' ' + (q.rot || 0))]).sort().join('; '));
  is(name + ': links and cuts are where they were', await page.evaluate(() => { const b = PL.state.proj.boards[0]; return b.links.map(l => l.a + '-' + l.b).join() + ' | ' + b.cuts.join(); }), a.links.map(l => l.a + '-' + l.b).join() + ' | ' + a.cuts.join());
  is(name + ': the engine builds it with nothing wrong', await page.evaluate(() => PL.state.model.errors.map(e => e.msg).join('; ')), '');
  // the old engine and the new one agree on which legs share copper
  const groups = await page.evaluate(({ old }) => {
    const topo = SBD.topology(SBD.BOARDS[old.board], old.a), og = {}, ng = {}, ids = {};
    { const b = PL.state.proj.boards[0];      // matched by hole: the first + and 0 V terminals are now the supply's leads
      old.a.placements.forEach(q => { const x = b.parts.find(x => x.at === q.at && x.footprint === q.footprint), o = b.offBoard.find(o => o.leads.some(l => l.at === q.at)); ids[q.id] = x ? x.id : o && o.id; }); }
    old.a.placements.forEach(q => { SBD.cellsOf(SBD.FOOTPRINTS[q.footprint], SBD.parseRef(q.at), q.rot || 0).pins.forEach(z => { const k = String(topo.dsu.find(topo.nodeOf.get(SBD.hid(z.hole)))); (og[k] = og[k] || []).push(ids[q.id] + '@' + SBD.ref(z.hole)); }); });
    const m = PL.state.model; Object.keys(m.pins).forEach(id => { const q = m.pins[id], k = String(q.net); (ng[k] = ng[k] || []).push(q.comp + '@' + q.ref); });
    const norm = g => Object.values(g).map(v => v.sort().join(' ')).sort().join(' | ');
    return [norm(og), norm(ng)];
  }, { old }).catch(e => ['old engine: ' + e.message, 'new']);
  is(name + ': the legs share copper as they did on the old planner', groups[1], groups[0]);
  is(name + ': Check my board runs on it', await page.evaluate(() => { PL.check(); return document.querySelector('#info') ? 'ok' : 'no panel'; }), 'ok');
  is(name + ': the banner hides once chosen', await page.locator('#banner').isHidden(), true);
  st = await store(page);
  is(name + ': it is saved as a project from the old planner', st.projects.length + ' ' + st.projects[0].from + ' ' + st.oldDone, '1 old true');
  await page.click('#projbtn');
  is(name + ': My projects says where it came from', await page.evaluate(() => document.querySelector('#pop .proj[data-now] small').textContent), '1 board. From the old planner. Changed today.');
  await page.keyboard.press('Escape');
  await page.click('#zoom [data-z=fit]'); await place(page, 'Resistor', name === 'small' ? 'A18' : 'A30');
  await same('opened and worked on', page);
  await page.close(); page = await pf.open();
  is(name + ': the banner stays hidden next time', await page.locator('#banner').isHidden(), true);
  is(name + ': the copied project is open, with the new part', await page.evaluate(() => { const b = PL.state.proj.boards[0]; return b.parts.length + b.offBoard.reduce((n, o) => n + o.leads.length, 0); }), a.placements.length + offs + 1);
  await same('page opened again', page);
  await page.close(); await pf.ctx.close();
  // Start new
  pf = await profile(keys); page = await pf.open();
  await page.click('#banner [data-ob=new]');
  is(name + ': Start new hides the banner and leaves the page empty', (await page.locator('#banner').isHidden()) + ' ' + await page.evaluate(() => PL.state.proj.boards[0].parts.length + ' ' + PL.store().projects.length), 'true 0 0');
  await same('Start new', page);
  await page.close(); page = await pf.open();
  is(name + ': and it stays hidden next time', await page.locator('#banner').isHidden(), true);
  await same('Start new, page opened again', page);
  await page.close(); await pf.ctx.close();
}
// ten projects already: the old board waits
pf = await profile({ ...JSON.parse(fs.readFileSync(path.join(here, 'old', 'small.json'), 'utf8')),
  [KEY]: JSON.stringify({ v: 1, open: null, oldDone: false, projects: Array.from({ length: 10 }, (_, i) => ({ id: 'p' + (i + 1), changed: '2026-12-01T10:00:00.000Z', proj: { ...JSON.parse(JSON.stringify(lean)), title: 'P' + i } })) }) });
page = await pf.open(); await page.click('#banner [data-ob=open]');
is('with ten projects the old board waits, and the banner stays', await hint(page) + ' ' + await page.locator('#banner').isVisible(), 'You have 10 projects. Delete one first. Then open your old board. true');
await page.click('#projbtn');
is('a project changed on another day shows its date', await page.evaluate(() => document.querySelector('#pop .proj small').textContent), '1 board. Changed 1 Dec.');
await page.close(); await pf.ctx.close();

/* ---------------------------------------------------------------- the site's progress tests still pass */
const prog = url.replace(/\/classes\/.*$/, '/test/progress.html');
pf = await profile(); page = await pf.ctx.newPage(); const res = await page.goto(prog).catch(() => null);
if (res && res.ok()) { await page.waitForFunction(() => /PASSED|FAILED/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {}); is('test/progress.html', await page.evaluate(() => (document.body.innerText.match(/ALL \d+ ASSERTIONS PASSED|\d+ FAILED, \d+ passed/) || ['no result'])[0]), /^ALL \d+ ASSERTIONS PASSED$/); }
else console.log('skip test/progress.html (not served at ' + prog + ')');
await page.close(); await pf.ctx.close();

is('no console errors', JSON.stringify(log), '[]');
console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} saving checks`);
await browser.close(); process.exit(bad ? 1 : 0);
import { ready } from './enter.mjs';
