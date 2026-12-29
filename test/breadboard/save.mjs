// Saving: this browser, files, the other planner's files, and a board from the old Breadboard Planner.
//   node test/planner/run.mjs --page breadboard-planner-beta.html save
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { open, tools, is, done, json, ready, here } from './kit.mjs';
let page = await open(), { ev, click, parts, hint } = tools(page); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-save-'));
const keys = () => ev(() => Object.keys(localStorage).sort().join());
await ev(() => PL.place('Resistor')); await click('E8'); await page.waitForTimeout(700);
is('its own places in the browser, and no stripboard ones', await keys(), /^(?!.*sbd).*el-bb-proj-v1/);
await page.reload(); await ready(page); is('the work comes back after a reload', await parts(), 'R1 res-4 E8 0');
const pick = async f => { await page.click('#projbtn'); const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#pop [data-p=file]')]); await fc.setFiles(f); await page.waitForTimeout(300); };
const said = async () => (await hint()) + ' ' + await ev(() => { const p = document.getElementById('pop'); return p.offsetParent || p.getBoundingClientRect().width ? p.innerText.replace(/\s+/g, ' ') : ''; });
// a file out, and in again
await ev(() => PL.example()); await page.waitForFunction(() => PL.state.proj.boards[0].parts.length === 5);
await page.click('#savebtn'); await page.fill('#sf-name', 'A Pupil'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pop [data-p=sf-save]')]); const f = path.join(tmp, 'a.json'); await dl.saveAs(f);
is('the file name ends with the tool', dl.suggestedFilename(), /^Light alarm \(example\) - A Pupil - \d{4}-\d\d-\d\d - Breadboard Planner\.json$/);
const file = JSON.parse(fs.readFileSync(f, 'utf8')); is('the file says it is a breadboard', file.app + ' ' + file.v + ' ' + file.boardType, 'board-planner 1 breadboard');
const nets = await ev(() => JSON.stringify(SBD.project.netList(PL.state.model)));
await page.context().close(); page = await open(); ({ ev, click, parts, hint } = tools(page));
await pick(f); is('the file opens with the same circuit', await ev(() => JSON.stringify(SBD.project.netList(PL.state.model))), nets); is('and the name', await ev(() => PL.state.proj.name), 'A Pupil');
// files that are refused, in plain words, with the open project left alone
const before = await ev(() => JSON.stringify(PL.state.proj)), strip = json('../../assets/boards/planner/light-alarm.json');
const put = (n, o) => { const p = path.join(tmp, n); fs.writeFileSync(p, typeof o === 'string' ? o : JSON.stringify(o)); return p; };
const oldStrip = { tool: 'stripboard-planner', v: 1, board: '9x25', a: { placements: [], links: [], cuts: [] } }; oldStrip.board = await ev(() => Object.keys(SBD.BOARDS).find(k => SBD.BOARDS[k].topo === 'strip'));
const noType = JSON.parse(JSON.stringify(strip)); delete noType.boardType;
const own = JSON.parse(JSON.stringify(file)), relay = JSON.parse(JSON.stringify(file)), cut = JSON.parse(JSON.stringify(file)); own.boards[0].size = { tracks: 14, holes: 40 }; relay.boards[0].parts.push({ id: 'RLY1', footprint: 'relay-g5v1', at: 'E20', rot: 0 }); cut.boards[0].cuts = ['C4'];
for (const [n, o, want] of [['a stripboard file', strip, /stripboard project\. Open it in Plan Stripboard/], ['a stripboard file with no board type', noType, /Open it in Plan Stripboard/], ['a file from the old Stripboard Planner', oldStrip, /Open it in Plan Stripboard/],
  ['not a planner file', '{"a":1}', /could not be read/], ['not JSON', 'hello', /could not be read/], ['another board type', { ...file, boardType: 'pcb' }, /could not be read/], ['a board that is not a real size', own, /could not be read/], ['a part no breadboard takes', relay, /could not be read/], ['a track cut', cut, /could not be read/], ['a newer file', { ...file, v: 9 }, /newer planner/]]) {
  await pick(put('x.json', o)); is(n + ' is refused in plain words', await said(), want); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); is(n + ' changes nothing', await ev(() => JSON.stringify(PL.state.proj)), before);
}
await page.context().close();
// damaged work is put by
page = await open({ storage: { 'el-bb-proj-v1': '{broken' } }); is('damaged work is kept, not thrown away', await page.evaluate(() => localStorage.getItem('el-bb-proj-v1-damaged')), '{broken'); await page.context().close();
// the stripboard planner's work is neither read nor written
page = await open({ storage: { 'el-sbd-proj-v1': '{"v":1,"open":null,"projects":[]}' } }); ({ ev, click, parts, hint } = tools(page)); await ev(() => PL.place('LED')); await click('E8'); await page.waitForTimeout(700);
is('stripboard work is left alone', await ev(() => localStorage.getItem('el-sbd-proj-v1')), '{"v":1,"open":null,"projects":[]}'); is('no old board, no banner', await page.locator('#banner').isHidden(), true); await page.context().close();
// a board from the old Breadboard Planner: the same circuit, in the holes a real board has
for (const [name, cols, count, joins] of [['small', 30, 4, [['R1.1', '+'], ['LED1.a', 'R1.2']]], ['full', 63, 9, [['R1.1', '+'], ['LED1.a', 'LED1.a']]]]) {
  const st = json('old/' + name + '.json'); page = await open({ storage: st }); ({ ev, click, parts, hint } = tools(page));
  is(name + ': the banner offers the old board', await page.locator('#banner').innerText(), /old planner/); await page.click('#banner [data-ob=open]'); await page.waitForTimeout(300);
  is(name + ': its size', await ev(() => PL.state.proj.boards[0].size.holes), cols);
  is(name + ': every part came, on the board or off it, and the two supply pads are now a supply', await ev(() => PL.state.proj.boards[0].parts.length + PL.state.proj.boards[0].offBoard.length), count - 1);
  is(name + ': nothing misses a hole', await ev(() => PL.state.model.errors.map(e => e.msg)), []);
  is(name + ': + goes to the + rail and 0 V to the \u2212 rail', await ev(() => PL.state.proj.boards[0].offBoard.find(o => /supply/.test(o.kind)).leads.map(l => l.pin + ' ' + SBD.project.netWords(PL.state.model.boards[0].board, l.at)).join()), '+ the top + rail,- the top \u2212 rail');
  is(name + ': the same connections', await ev(j => j.map(([a, b]) => { const n = PL.state.model.nets.find(n => n.pins.includes(a)); return !!n && (b === '+' ? n.kind === 'pos' : n.pins.includes(b)); }).join(), joins), 'true,true');
  is(name + ': the pupil is told the names changed', await ev(() => document.body.innerText), /Row a is now at the bottom/);
  is(name + ': the old save is untouched', await ev(() => localStorage.getItem('el-sbd-v1')), st['el-sbd-v1']);
  if (name === 'full') { is('full: chips are still across the channel', await ev(() => PL.state.proj.boards[0].parts.filter(x => /^dip/.test(x.footprint)).map(x => x.at + x.footprint).join()), 'G10dip-8-bb,G45dip-14-bb'); is('full: test points came', await ev(() => PL.state.proj.boards[0].testpoints.length), 2); }
  await page.context().close();
}
fs.rmSync(tmp, { recursive: true }); await done('saving checks');
