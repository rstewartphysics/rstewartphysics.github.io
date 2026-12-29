// The five tasks as a pupil uses them, by clicking.   node test/planner/run.mjs --serve   then   node test/learn-bb/tasks.mjs <page url>
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), url = process.argv[2];
let n = 0, bad = 0; const log = [], is = (what, got, want) => { n++; if (!(want instanceof RegExp ? want.test(got) : got === want)) { bad++; console.log(`FAIL ${what}\n   got  ${got}\n   want ${want}`); } };
async function open(o) { const c = await browser.newContext(o), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); p.on('pageerror', e => log.push(e.message)); await p.goto(url); await p.waitForSelector('body[data-ready]');
  return Object.assign(p, { info: () => p.locator('#info').innerText().then(t => t.replace(/\u00a0/g, ' ')), hole: async (r, touch) => { const q = await p.evaluate(r => PL.xy(r), r); await (touch ? p.touchscreen.tap(q.x, q.y) : p.mouse.click(q.x, q.y)); }, ask: (t, i) => p.evaluate(([t, i]) => LEARN.ask(t, i), [t, i]), fits: () => p.evaluate(() => { const s = document.getElementById('pl-sheet'); return s.scrollWidth <= s.clientWidth + 1; }) }); }
const size = { viewport: { width: 1180, height: 760 } };

async function convert(from, to) {      // build each worked layout by hand, one circuit after another
  const p = await open(size), all = await p.evaluate(() => LEARN.list.map(e => { const b = SBD.learn.project(e.q, e.y).boards[0]; return { id: e.id, b }; }));
  for (const { id, b } of all.slice(from, to)) {
    await p.evaluate(id => LEARN.open(id), id); is(id + ': task panel fits', await p.evaluate(() => { const i = document.getElementById('infopanel'); return Math.max(0, i.scrollHeight - i.clientHeight - 12); }), 0);
    const strip = b.offBoard.find(o => o.kind === 'terminal-strip'), psu = b.offBoard[0];
    for (const x of b.parts) {
      await p.click(`[data-part="${x.id}"]`); const d = await p.evaluate(k => { const t = PL_PARTS[k].types[0]; return { rot: t.rot || 0, fp: t.fp, lengths: t.lengths || [] }; }, x.id);
      const turns = ((x.rot - d.rot + 360) % 360) / 90; for (let i = 0; i < turns; i++) await p.keyboard.press('r');
      await p.hole(await p.evaluate(x => { const h = SBD.cellsOf(SBD.FOOTPRINTS[x.footprint], SBD.parseRef(x.at), x.rot || 0, SBD.project.boardFor('breadboard', 14, 30)).pins[0].hole; return SBD.ref(h); }, x)); const at = await p.evaluate(id => (PL.state.proj.boards[0].parts.find(q => q.id === id) || {}).at, x.id); if (at !== x.at) { is(`${id}: ${x.id} is placed`, at + ' ' + await p.locator('#hint').innerText(), x.at); continue; }
      for (let i = d.lengths.indexOf(d.fp), j = d.lengths.indexOf(x.footprint); j >= 0 && i < j; i++) await p.click('#actbar [data-a="legs+"]');
      for (let i = d.lengths.indexOf(d.fp), j = d.lengths.indexOf(x.footprint); j >= 0 && i > j; i--) await p.click('#actbar [data-a="legs-"]');
      await p.keyboard.press('Escape');
    }
    for (const l of b.links) { await p.evaluate(c => { PL.state.linkColour = c; }, l.colour); await p.click('.lcb[data-t=link]'); await p.hole(l.a); await p.hole(l.b); await p.keyboard.press('Escape'); }
    if (strip) { await p.click('[data-part=PUMP]'); for (const l of strip.leads) await p.hole(l.at); await p.keyboard.press('Escape'); }
    await p.click('[data-part="Bench supply"]'); for (const l of psu.leads) await p.hole(l.at); await p.keyboard.press('Escape');
    is(id + ': all of the board shows', await p.fits(), true);
    await p.click('#checkbtn'); is(id + ': the worked layout, built by hand, is right', await p.info(), /This is the right circuit/);
    if (strip) { await p.evaluate(() => { PL.state.sel = { t: 'off', id: 'TB1' }; PL.render(true); }); await p.focus('#pl-sheet'); await p.keyboard.press('Delete'); is('the pump goes with its strip', await p.evaluate(() => PL.state.proj.boards[0].offBoard.length), 1); is('and can be placed again', await p.locator('[data-part=PUMP]').isDisabled(), false); }
  }
}
async function questions() {
  const p = await open(size), I = await p.evaluate(() => ({ trace: LEARN_TRACE_BB.map(x => [x.id, x.joined]), fault: LEARN_FAULTS_BB.map(x => [x.id, x.is, x.not]), reverse: LEARN_REVERSE_BB.map(x => [x.id, x.type]) }));
  for (const [id, j] of I.trace) { await p.ask('trace', id); await p.click(`[data-v=${j ? 'no' : 'yes'}]`); is(id + ' wrong', await p.info(), /Not right\.[\s\S]*Try again/); await p.click('[data-l=retry]'); await p.click(`[data-v=${j ? 'yes' : 'no'}]`); is(id + ' right', await p.info(), /Right\./); }
  is('trace count', await p.locator('#pname').innerText(), '10 of 10 questions done'); is('last one goes on to Convert', await p.info(), /Go to Convert/);
  for (const [id, k, no] of I.fault) { await p.ask('fault', id); is(id + ' fits', await p.fits(), true); await p.click(`[data-l=pick][data-v=${no[0]}]`); is(id + ' hint', await p.info(), /Not right yet/); await p.click(`[data-l=pick][data-v=${no[1]}]`); is(id + ' answer', await p.info(), /This is the answer\./); is(id + ' ringed', await p.evaluate(() => PL.state.marks.length > 0), true);
    await p.click('[data-l=retry]'); await p.click(`[data-l=pick][data-v=${k}]`); is(id + ' right', await p.info(), /Right\./); }
  await p.ask('fault', 'FF4'); await p.hole('D13'); is('fault: a column says what it joins', await p.locator('#hint').innerText(), /Column 13 \(f to j\) joins/); await p.hole('B5'); await p.focus('#pl-sheet'); await p.keyboard.press('Delete'); is('fault: nothing can be deleted', await p.evaluate(() => PL.state.proj.boards[0].parts.length), 9);
  for (const [id, t] of I.reverse) { await p.ask('reverse', id); const a = await p.evaluate(() => LEARN.reply().key); is(id + ' question', await p.info(), new RegExp(a.ask.replace(/[+?]/g, '\\$&')));
    if (t === 'probe') { const far = await p.evaluate(h => { const m = PL.state.model, w = m.netAt(1, h).i, u = PL.hits(); for (const r of [...'ABCDEFGHIJKLMN'].flatMap(x => [h.slice(1), ...Array.from({ length: 30 }, (_, c) => String(c + 1))].map(c => x + c))) { if (!SBD.isHole(m.boards[0].board, SBD.parseRef(r))) continue; const n = m.netAt(1, r); if (n && n.i === w && r !== h) return r; } return h; }, a.right[0]);
      await p.hole(a.right[0]); await p.hole(far); is(id + ' same connection', await p.info(), /reads 0 V/); await p.hole(a.right[1]); await p.hole(far); }
    else if (t === 'pin') { await p.click(`[data-l=pick]:not([data-v="${a.right[0]}"])`); is(id + ' hint', await p.info(), /Follow the column to IC1/); await p.click(`[data-l=pick][data-v="${a.right[0]}"]`); }
    else { await p.click(`[data-l=box][data-v="${a.options.find(o => !a.right.includes(o))}"]`); await p.click('[data-l=sum]'); is(id + ' hint', await p.info(), /One you chose is not joined/); for (const o of a.options) if (a.right.includes(o) !== (await p.locator(`[data-l=box][data-v="${o}"]`).getAttribute('aria-pressed') === 'true')) await p.click(`[data-l=box][data-v="${o}"]`); await p.click('[data-l=sum]'); }
    is(id + ' right', await p.info(), /Right\./); }
  await p.ask('reverse', 'RV1'); await p.click('[data-l=show]'); is('show the answer does not tick', await p.info(), /The answer\s+The legs of R1/);
}
async function points() {
  const p = await open(size), I = await p.evaluate(() => Object.keys(LEARN_POINTS_BB).map(id => ({ id, tps: LEARN_BOARDS_BB[id].tps, read: Object.values(LEARN_POINTS_BB[id].read) })));
  for (const x of I) { await p.ask('points', 'tp-' + x.id); const tp = async h => { await p.click('.lcb[data-t=tp]'); await p.hole(h); };
    await p.click('#checkbtn'); is(x.id + ': none yet', await p.info(), /There are no test points yet/); await p.click('#pl-pt-task');
    await tp('D25'); await p.click('#checkbtn'); is(x.id + ': wrong column, hint', await p.info(), /One test point is in the wrong column/); await p.click('[data-l=check]'); is(x.id + ': wrong column, where', await p.info(), /TP1 in hole i25 is in the wrong column\. Move it to the column of (pin|the input, where)/);
    await p.keyboard.press('Delete'); if (await p.evaluate(() => PL.state.proj.boards[0].testpoints.length)) { await p.click('#actbar [data-a=delete]'); }
    for (const h of x.tps) await tp(h); await p.click('#pl-pt-task'); await p.click('#checkbtn'); is(x.id + ': no reading', await p.info(), /Choose logic 0 or logic 1/); await p.click('#pl-pt-task');
    for (let i = 0; i < x.tps.length; i++) await p.click(`[data-tp=TP${i + 1}][data-v="${1 - x.read[i]}"]`); await p.click('#checkbtn'); is(x.id + ': wrong reading', await p.info(), /A reading is wrong/); await p.click('#pl-pt-task');
    for (let i = 0; i < x.tps.length; i++) await p.click(`[data-tp=TP${i + 1}][data-v="${x.read[i]}"]`); await p.click('#checkbtn'); is(x.id + ': right', await p.info(), /The test points are right/); }
  await p.ask('points', 'tp-transistor-buzzer'); await p.click('#clearbtn'); await p.click('.lcb[data-t=tp]'); await p.hole('F7'); await p.click('#checkbtn'); await p.click('[data-l=check]'); is('the missing place is said in words', await p.info(), /no test point on the output, where TR1 joins BUZ1/);
  is('Frost warning: R1 is 33 k\u03a9 on the diagram and the board', await p.evaluate(() => { const y = LEARN_BOARDS_BB['frost-comparator'], q = SBD.learn.question(QUESTIONS.find(x => x.id === 'frost-comparator'), y), t = SBD.circuit ? q.circuit(SBD.circuit, {}).body : ''; return (t.match(/33 k/g) || []).length + ' ' + (t.match(/10 k/g) || []).length + ' ' + y.parts[1]; }), '1 2 R1 res-6 J15 0 33 k\u03a9');
  await p.ask('points', 'tp-lift-interlock'); is('test points are kept', await p.evaluate(() => PL.state.proj.boards[0].testpoints.length), 1);
  await p.hole('B5'); await p.focus('#pl-sheet'); await p.evaluate(() => { PL.state.sel = { t: 'part', id: 'R2' }; PL.render(true); }); await p.keyboard.press('Delete'); is('the board cannot be changed', await p.locator('#hint').innerText(), /Only the test points can change/);
  await p.click('[data-l=answer]'); is('answer has its reading', await p.locator('[data-tp=TP1][data-v="0"]').getAttribute('aria-pressed'), 'true'); await p.click('[data-l=mine]');
  await p.click('#clearbtn'); is('start again clears only test points', await p.evaluate(() => PL.state.proj.boards[0].testpoints.length + ' ' + PL.state.proj.boards[0].parts.length), '0 9');
  await p.reload(); await p.waitForSelector('body[data-ready]'); is('opens where it was left', await p.locator('#lrn-points[aria-selected=true]').count(), 1);
}
async function upright() {
  const p = await open({ viewport: { width: 820, height: 1106 }, hasTouch: true, colorScheme: 'dark' }); await p.click('#lrn-reverse'); await p.ask('reverse', 'RV5');
  const under = await p.evaluate(() => ['J18', 'J22'].every(r => { const q = PL.xy(r); return document.elementFromPoint(q.x, q.y).closest('#pl-sheet'); })); is('upright: the panel is not over the holes', under, true);
  await p.hole('J18', true); await p.hole('J22', true); is('upright: by touch', await p.info(), /Right\./);
  for (const [t, i] of [['trace', 'trace-1'], ['fault', 'FF1'], ['reverse', 'RV6'], ['points', 'tp-timer-555']]) { await p.ask(t, i); is(t + ': small targets', await p.evaluate(() => [...document.querySelectorAll('button,select,a,summary')].filter(e => e.offsetParent && !e.closest('.howto')).map(e => [e.id || e.textContent.trim(), e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(x => x[0]).join()), ''); }
  await p.focus('#lrn-trace'); await p.keyboard.press('Enter'); is('tabs by keyboard', await p.locator('#lrn-trace[aria-selected=true]').count(), 1); await p.keyboard.press('ArrowRight'); is('arrow keys move along the tabs', await p.locator('#lrn-convert[aria-selected=true]').count(), 1);
  await p.click('[data-l=big]'); is('bigger diagram', await p.locator('#bigckt[open] svg.sbd-circ').count(), 1); await p.keyboard.press('Escape');
}
await Promise.all([convert(0, 5), convert(5, 10), convert(10, 14), questions(), points(), upright()].map(j => j.catch(e => { bad++; console.log('FAIL ' + e.stack.split('\n').slice(0, 8).join('\n')); })));
is('console', log.join(' | '), ''); console.log(bad ? `${bad} FAILED of ${n}` : `ok  ${n} task checks`); await browser.close(); process.exit(bad ? 1 : 0);
