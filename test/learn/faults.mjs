// The faults found in the December 2026 audit, in either Learn app: what Check my board says, how a plan is marked, and saved work in two tabs.
//   node test/learn/faults.mjs <page url>      (Learn Stripboard or Learn Breadboard)
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), url = process.argv[2], shotAt = process.argv.indexOf('--shots'), dir = shotAt > 0 && process.argv[shotAt + 1];
let n = 0, bad = 0; const log = [];
const is = (what, got, want) => { n++; if (!(want instanceof RegExp ? want.test(got) : got === want)) { bad++; console.log(`FAIL ${what}\n   got  ${got}\n   want ${want}`); } };
const wide = { viewport: { width: 1180, height: 760 } };
const tab = async c => { const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => log.push(e.message)); await p.goto(url); await p.waitForSelector('body[data-ready]'); return p; };
const ctx = await browser.newContext(wide), page = await tab(ctx), BREAD = await page.evaluate(() => window.PL_BOARD === 'breadboard');
await page.evaluate(() => {
  const SP = SBD.project, by = id => LEARN.list.find(e => e.id === id);
  window.T = {
    ids: LEARN.list.map(e => e.id), copy: o => JSON.parse(JSON.stringify(o)),
    board: id => { const e = by(id), p = SBD.learn.project(e.q, e.y); p.boards[0].testpoints = []; return p; },
    // what is said about a board, and the marks it gets
    say: (id, p) => { LEARN.open(id); PL.setProject(T.copy(p)); if (SP.build(T.copy(p)).errors.length) return null; const k = LEARN.findProblem(); return k ? k.text.replace(/\u00a0/g, ' ') : 'right'; },
    mark: (id, p) => { const e = by(id); return SBD.learn.mark(e.q, e.y, T.copy(p)); },
    shift: (p, pid, d) => { const x = T.copy(p), t = x.boards[0].parts.find(q => q.id === pid), h = SBD.parseRef(t.at); t.at = SBD.ref({ r: h.r, c: h.c + d }); return x; },
    down: (p, pid, d) => { const x = T.copy(p), t = x.boards[0].parts.find(q => q.id === pid), h = SBD.parseRef(t.at); t.at = SBD.ref({ r: h.r + d, c: h.c }); return x; },
    flip: p => { const x = T.copy(p), l = x.boards[0].offBoard.find(o => o.id === 'PSU1').leads, a = l[0].at; l[0].at = l[1].at; l[1].at = a; return x; },
    // a link between two pins, wherever there is a free hole
    tie: (p, a, b) => { const m = SP.build(T.copy(p)), bd = m.boards[0].board, busy = {}; Object.values(m.pins).forEach(q => { busy[q.ref] = 1; }); p.boards[0].links.forEach(l => { busy[l.a] = busy[l.b] = 1; });
      const holes = id => { const out = [], i = m.netOf(id).i; for (let r = 1; r <= (bd.rows || p.boards[0].size.tracks); r++) for (let c = 1; c <= p.boards[0].size.holes; c++) { const h = SBD.ref({ r, c }); if (busy[h]) continue; let q; try { q = m.netAt(1, h); } catch (e) { continue; } if (q && q.i === i) out.push(h); } return out; };
      for (const x of holes(a)) for (const y of holes(b)) { const z = T.copy(p); z.boards[0].links.push({ a: x, b: y, colour: 'yellow' }); if (!SP.build(T.copy(z)).errors.length) return z; } return null; }
  };
});
const say = (id, f, arg) => page.evaluate(([id, f, arg]) => { const p = T.board(id), q = new Function('p', 'arg', f)(p, arg) || p; return T.say(id, q); }, [id, f, arg]);

// every worked board is still right, whichever way round its own supply is drawn
for (const [id, t, g] of await page.evaluate(() => T.ids.map(id => { const p = T.board(id), m = T.mark(id, p); return [id, T.say(id, p), m.got === m.of]; }))) { is(`${id}: the worked board`, t, 'right'); is(`${id}: full marks`, g, true); }
// A1-01, A2-01: the control pin of a 555
{ const timers = await page.evaluate(() => T.ids.filter(id => T.board(id).boards[0].parts.some(q => q.value === '555')));
  is('there are 555 boards', timers.length >= 2, true); let hit = 0;
  for (const id of timers) { for (const to of ['PSU1.-', 'PSU1.+', 'IC1.3']) { const r = await page.evaluate(([id, to]) => { const p = T.tie(T.board(id), 'IC1.5', to); if (!p) return null; const m = T.mark(id, p); return [T.say(id, p), m.got < m.of]; }, [id, to]); if (!r) continue; hit++;
      is(`${id}: pin 5 to ${to}`, r[0], /IC1 pin 5 (.* )?is joined to .*In the diagram it is joined to nothing|short circuit|same leg/); is(`${id}: pin 5 to ${to} loses a mark`, r[1], true); } }
  is('pin 5 was tried', hit >= 3, true); }
// A3-01: every move of TR1, D1 and the terminal strip on the pump board gives a message
{ const r = await page.evaluate(() => { const out = []; for (const id of ['TR1', 'D1']) for (const f of ['shift', 'down']) for (const d of [-3, -2, -1, 1, 2, 3]) { const p = T[f](T.board('greenhouse-irrigation'), id, d); let t; try { t = T.say('greenhouse-irrigation', p); } catch (e) { t = 'ERROR ' + e.message; } if (t) out.push([id, f, d, t].join(' ')); } return out; });
  is('the pump board: moves tried', r.length >= 6, true); for (const x of r) is('the pump board: a message', x, /^(?!.*(ERROR|null|undefined)).*(right|\.)$/); }
{ await page.evaluate(b => { const p = T.board('greenhouse-irrigation'); LEARN.open('greenhouse-irrigation'); PL.setProject(b ? T.shift(p, 'TR1', 1) : T.down(p, 'TR1', -1)); }, BREAD); await page.click('#checkbtn'); await page.click('#checkbtn'); is('the pump board: Check answers', await page.locator('#info').innerText(), /One thing to fix/);
  is('the pump board: rings on real holes', await page.evaluate(() => (PL.state.marks || []).every(Boolean)), true); }
// A3-02: Finish always marks, even if the line on what to fix fails
await page.evaluate(b => { const p = T.board('greenhouse-irrigation'); LEARN.begin('short', [{ t: 'trace', id: 'trace-1' }, { t: 'convert', id: 'greenhouse-irrigation', work: b ? T.shift(p, 'TR1', 1) : T.down(p, 'TR1', -1) }]); LEARN.testQ(1); LEARN.finishTest(); }, BREAD);
is('a test with the pump board is marked', await page.locator('#ltest').innerText(), /Your result: \d+ out of 11/);
await page.evaluate(() => { LEARN.begin('short', [{ t: 'convert', id: 'led-resistor', work: T.board('led-resistor') }]); const sw = SBD.learn.swapped; SBD.learn.swapped = () => { throw new Error('broken'); }; try { LEARN.finishTest(); } finally { SBD.learn.swapped = sw; } });
is('a fault in the message does not stop the marks', await page.locator('#ltest').innerText(), /Your result: 6 out of 6/);
// A3-05, A3-08: the LED before its resistor is not a swapped supply, and a swapped supply is
is('LED first: worked board', await page.evaluate(() => { const p = T.board('led-resistor'), r = SBD.learn.match(LEARN.list[0].q, LEARN.list[0].y, SBD.project.build(p)); return r.ok; }), true);
for (const id of await page.evaluate(() => T.ids)) { const r = await page.evaluate(id => { const p = T.flip(T.board(id)), m = T.mark(id, p); return [T.say(id, p), m.rows.find(x => x.key === 'supply').why, m.of - m.got]; }, id);
  is(`${id}: swapped supply`, r[0], /^The supply leads are swapped\./); is(`${id}: swapped supply in the marks`, r[1], 'swapped'); is(`${id}: it costs one mark`, r[2], 1); }
{ // +5 V, LED1, R1, 0 V
  const r = await page.evaluate(BREAD => { const e = LEARN.list[0], p = T.board('led-resistor'), m0 = SBD.project.build(T.copy(p)), b = p.boards[0], out = []; const PR = SBD.project;
    // try every place for the two parts until the board is joined +5 V, LED1, R1, 0 V
    const R = b.parts.find(q => q.id === 'R1'), L = b.parts.find(q => q.id === 'LED1'), keep = [R.at, R.rot, L.at, L.rot], net = (m, x) => m.netOf(x) && m.netOf(x).i;
    for (const rr of [0, 90, 180, 270]) for (const lr of [0, 90, 180, 270]) for (let r1 = 1; r1 <= 14 && !out.length; r1++) for (let r2 = 1; r2 <= 14 && !out.length; r2++) for (const [c1, c2] of BREAD ? r1 === 4 && r2 === 6 ? [5, 6, 7, 8, 9].flatMap(x => [5, 6, 7, 8, 9].map(y => [x, y])) : [] : [[4, 8], [6, 12], [8, 8], [8, 12], [12, 8]]) {
      R.rot = rr; L.rot = lr; R.at = SBD.ref({ r: r1, c: c1 }); L.at = SBD.ref({ r: r2, c: c2 }); let m; try { m = PR.build(T.copy(p)); } catch (x) { continue; } if (m.errors.length) continue;
      const s = net(m, 'PSU1.+'), z = net(m, 'PSU1.-'), a = net(m, 'LED1.a'), k = net(m, 'LED1.k'), one = net(m, 'R1.1'), two = net(m, 'R1.2'); if (a === s && a !== undefined && ((one === k && two === z) || (two === k && one === z)) && k !== s && k !== z) { out.push(T.copy(p)); break; } }
    if (!out.length) return null; const mk = T.mark('led-resistor', out[0]); return [T.say('led-resistor', out[0]), mk.rows.map(x => x.key + ' ' + x.got + ' ' + x.why).join('|')]; }, BREAD);
  if (r) { is('LED first', r[0], /^R1 and LED1 are in the other order from the diagram\. The LED still lights/); is('LED first: marks', r[1], /supply 1 right/); } else is('LED first: a board was made', !!r, true); }
// A1-04 to A1-06, A3-06: chip inputs
{ const g = 'and-gate-led', r = await page.evaluate(g => { const p = T.board(g), out = []; p.boards[0].links.forEach((l, i) => { const x = T.copy(p); x.boards[0].links.splice(i, 1); const m = T.mark(g, x); out.push([T.say(g, x), m.rows.find(z => z.key === 'inputs').got]); }); return out; }, g);
  is('a spare input left loose', r.map(x => x[0]).join(' '), /IC1 pins? [\d, and]+ (is a|are) spare inputs?\. Join (it|them) to 0 V\./); is('never sent to a resistor for a spare input', /pin (4|5|9|10|12|13) has no pull-down/.test(r.map(x => x[0]).join(' ')), false);
  is('a spare input loses the inputs mark', r.filter(x => /spare input/.test(x[0])).every(x => x[1] === 0), true); }
// what each message says is never about a pin the diagram does not use, except to say so
{ const r = await page.evaluate(() => T.ids.flatMap(id => { const p = T.board(id), out = []; for (const what of ['links', 'cuts', 'parts']) (p.boards[0][what] || []).forEach((_, i) => { const x = T.copy(p); if (what === 'parts') return; x.boards[0][what].splice(i, 1); const t = T.say(id, x); if (t) out.push([id, what, i, t].join(' | ')); }); return out; }));
  is('one thing missing: always a message', r.filter(x => /\| right$/.test(x)).length === 0 || r.filter(x => /\| right$/.test(x)).join('\n'), true);
  is('no loose output on a spare gate', r.filter(x => /and-gate-led.*IC1 pin (6|8|11) is an output/.test(x)).join('\n'), ''); }
if (process.argv.includes('-v')) console.log((await page.evaluate(() => T.ids.flatMap(id => { const p = T.board(id); return ['links', 'cuts'].flatMap(w => (p.boards[0][w] || []).map((l, i) => { const x = T.copy(p); x.boards[0][w].splice(i, 1); return id + ' no ' + JSON.stringify(l) + ' ' + T.say(id, x); })); }))).join('\n'));
// A3-12: two inputs swapped on one gate are refused, in words that say why; swapped onto different gates they are not called the same
{ const gates = { 'and-gate-led': ['A', 'B'], 'lift-interlock': ['A', 'B', 'C'], 'kiln-interlock': ['D', 'T', 'H'], 'carpark-full': ['S1', 'S2', 'S3'], 'greenhouse-irrigation': ['SD', 'TK', 'EN'] };
  const swap = "const f = i => p.boards[0].parts.find(x => x.id === i), [a, b] = arg.map(f); [a.at, b.at] = [b.at, a.at];";
  for (const [id, [a, b, c]] of Object.entries(gates)) {
    is(`${id}: ${a} and ${b} swapped`, await say(id, swap, [a, b]), `${a} and ${b} are swapped on one gate of IC1. The circuit works the same, but a layout must match its diagram. Swap them over.`);
    is(`${id}: ${a} and ${b} swapped costs one mark`, await page.evaluate(([id, a, b]) => { const p = T.board(id), f = i => p.boards[0].parts.find(x => x.id === i), A = f(a), B = f(b); [A.at, B.at] = [B.at, A.at]; const m = T.mark(id, p); return m.of - m.got; }, [id, a, b]), 1);
    if (c) is(`${id}: ${b} and ${c} are on different gates`, /works the same|^right$/.test(await say(id, swap, [b, c])), false); }
  await page.evaluate(() => { const p = T.board('and-gate-led'), f = i => p.boards[0].parts.find(x => x.id === i), a = f('A'), b = f('B'); [a.at, b.at] = [b.at, a.at]; LEARN.open('and-gate-led'); PL.setProject(p); }); await page.click('#checkbtn');
  is('the hint says it works the same', await page.locator('#info').innerText(), /The circuit works the same, but a layout must match its diagram/); if (dir) await page.screenshot({ path: `${dir}/swap-${BREAD ? 'bb' : 'sb'}.png` }); }
// A1-07: a chip board with no cuts keeps its other marks and says not to switch it on
if (!BREAD) { const r = await page.evaluate(() => T.ids.filter(id => T.board(id).boards[0].cuts.length).map(id => { const p = T.board(id); p.boards[0].cuts = []; const m = T.mark(id, p); LEARN.begin('short', [{ t: 'convert', id, work: p }]); LEARN.finishTest(); return [id, m.got + '/' + m.of, document.getElementById('ltest').innerText]; }));
  is('chip boards tried', r.length, 11); for (const [id, got, t] of r) { is(`${id}, no cuts: marks`, got, '9/10'); is(`${id}, no cuts: do not switch on`, /^Do not switch this board on until the tracks are cut\.$/m.test(t) || t, true); }
  if (dir) await page.screenshot({ path: `${dir}/uncut.png` }); }
// A3-23: active-low in plain words
await page.evaluate(() => LEARN.open('two-inverters')); is('active-low is explained', await page.locator('#info').innerText(), /come from active-low sensors\. Each one gives logic 0 when it is on/); if (dir) await page.screenshot({ path: `${dir}/active-low-${BREAD ? 'bb' : 'sb'}.png` });
// A3-10: how a breadboard is joined, over question 1 of Trace until it is folded or the question is answered
for (const [w, h, act] of BREAD ? [[1180, 760, 'fold'], [820, 1106, 'answer']] : [[1180, 760, '']]) { const c = await browser.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(), go = async () => { await p.goto(url); await p.waitForSelector('body[data-ready]'); }, open = () => p.locator('details.lhow[open]').count(); await go();
  if (!BREAD) { is('no breadboard panel on stripboard', await p.locator('.lhow').count(), 0); await c.close(); continue; }
  is(`${w}: open for a new pupil`, await open(), 1); is(`${w}: its three lines`, await p.locator('.lhow li').allInnerTexts().then(x => x.join(' ')), 'The five holes in a half-column are joined. The centre gap separates the two halves. Each long rail is joined along its length.'); is(`${w}: the picture has a title`, await p.locator('.lhow svg[role=img] > title').count(), 1);
  is(`${w}: question 1 is still on the screen`, await p.evaluate(() => { const b = document.querySelector('.lq').getBoundingClientRect(), i = document.getElementById('info').getBoundingClientRect(); return b.bottom <= Math.min(innerHeight, i.bottom); }), true);
  if (act === 'fold') await p.click('.lhow summary'); else await p.click('[data-l=pick][data-v=yes]'); await p.waitForTimeout(150); is(`${w}: ${act} folds it`, await open(), 0); is('it is still there', await p.locator('.lhow').count(), 1); if (act === 'answer') is('and not in the way of the reason', await p.locator('#info .lfb').innerText(), /Right/);
  await go(); is(`${w}: folded next time`, await open(), 0); await p.click('.lhow summary'); is('it opens again', await open(), 1); await p.evaluate(() => LEARN.ask('trace', 'trace-2')); is('only over question 1', await p.locator('.lhow').count(), 0); await c.close(); }
// A1-15: a damaged test starts
await page.evaluate(() => { const s = LEARN.store(), k = window.PL_BOARD === 'breadboard' ? 'el-bb-learn-v1' : 'el-sbd-learn-v1'; localStorage.setItem(k, JSON.stringify({ v: 1, task: 'test', done: [], work: {}, test: { len: 'short', qs: [{ t: 'trace', id: 'trace-1' }], at: 7, done: false } })); });
await page.reload(); await page.waitForSelector('body[data-ready]', { timeout: 8000 }).catch(() => {}); is('a damaged test still opens', await page.locator('body[data-ready]').count(), 1); is('at its first question', await page.locator('#info').innerText(), /Question 1/);
// A1-02, A3-03, A3-04: two tabs
{ const c = await browser.newContext(wide), A = await tab(c), B = await tab(c), key = BREAD ? 'el-bb-learn-v1' : 'el-sbd-learn-v1', kept = () => B.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return { test: s.test && (s.test.qs[0].a || 'started') + (s.test.done ? ' done' : ''), work: Object.keys(s.work).map(i => i + ' ' + s.work[i].boards[0].parts.length).join() }; }, key);
  await B.evaluate(() => { LEARN.begin('short', [{ t: 'trace', id: 'trace-1' }, { t: 'convert', id: 'led-resistor' }]); }); await B.click('[data-v=yes]');
  await A.click('#lrn-fault'); is('an older tab keeps a newer test', (await kept()).test, 'yes'); await A.click('#lrn-test'); is('and can go on with it', await A.locator('#info').innerText(), /Question 1/);
  await B.evaluate(() => LEARN.finishTest()); await A.waitForTimeout(150); is('a test finished in one tab shows its result in the other', await A.locator('#ltest').innerText(), /Your result/); await A.click('#lrn-trace'); is('an older tab keeps a finished test', (await kept()).test, 'yes done');
  await A.click('#lrn-convert'); await B.click('#lrn-convert'); const half = k => { const e = LEARN.list[0], p = SBD.learn.project(e.q, e.y); p.boards[0].parts.length = k; return p; };
  for (const [p, k] of [[A, 1], [B, 2]]) { await p.evaluate(k => LEARN.open('led-resistor'), k); await p.evaluate(k => { const e = LEARN.list[0], w = SBD.learn.project(e.q, e.y).boards[0].parts; PL.apply(p => { p.boards[0].parts = w.slice(0, k); }); }, k); }
  is('two parts in the second tab', (await kept()).work, 'led-resistor 2'); await A.waitForTimeout(150); is('the older tab shows them', await A.evaluate(() => PL.state.proj.boards[0].parts.length), 2);
  await A.click('#lrn-trace'); is('a click in the older tab keeps them', (await kept()).work, 'led-resistor 2'); await c.close(); }
// A3-18: one hole is not two probes
{ const id = await page.evaluate(() => LEARN.sets.reverse.find(x => x.type === 'probe').id); await page.evaluate(id => LEARN.ask('reverse', id), id); const h = await page.evaluate(() => { const r = Object.values(PL.state.model.pins).find(q => q.ref).ref; const q = PL.xy(r); return [q.x, q.y]; });
  await page.mouse.click(...h); await page.mouse.click(...h); is('the same hole twice', await page.locator('#hint').innerText(), /Pick a different hole for the second probe\./); }
is('errors', log.filter(x => !/broken/.test(x)).join(' | '), ''); console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} audit checks, ${BREAD ? 'Learn Breadboard' : 'Learn Stripboard'}`); await browser.close(); process.exit(bad ? 1 : 0);
