// Learn Stripboard as a pupil uses it.   node test/planner/run.mjs --serve   then   node test/learn/page.mjs <page url> [--shots <folder>]
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), url = process.argv[2], sh = process.argv.indexOf('--shots'), dir = sh > 0 && process.argv[sh + 1];
let n = 0, bad = 0; const log = [];
const is = (what, got, want) => { n++; if (!(want instanceof RegExp ? want.test(got) : got === want)) { bad++; console.log(`FAIL ${what}\n   got  ${got}\n   want ${want}`); } };
async function open(o) { const c = await browser.newContext(o), page = await c.newPage(); page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push(e.message));
  await page.goto(url); await page.waitForSelector('body[data-ready]'); return page; }
const kit = (page, touch) => { const hole = async r => { const q = await page.evaluate(r => PL.xy(r), r); await (touch ? page.touchscreen.tap(q.x, q.y) : page.mouse.click(q.x, q.y)); };
  return { hole, put: async (k, ...h) => { if (await page.locator('body[data-pal=off]').count()) await page.click('.fold[data-fold=pal]'); await page.click(`[data-part="${k}"]`); for (const x of h) await hole(x); },
    info: () => page.locator('#info').innerText().then(t => t.replace(/\u00a0/g, ' ')), hint: () => page.locator('#hint').innerText(), shot: async s => { if (dir) await page.screenshot({ path: `${dir}/${s}.png` }); } }; };

let page = await open({ viewport: { width: 1180, height: 760 } }), k = kit(page);
is('a new pupil starts with Trace', await page.locator('#lrn-trace[aria-selected=true]').count(), 1); await page.click('#lrn-convert');
const text = s => page.locator(s).innerText();
is('no rules box', await page.locator('#veil[data-show]').count(), 0);
is('fits one screen', await page.evaluate(() => { const i = document.getElementById('infopanel'), s = document.getElementById('pl-sheet'); return i.scrollHeight <= i.clientHeight && s.scrollWidth <= s.clientWidth && s.scrollHeight <= s.clientHeight; }), true);
await k.shot('1-start');
await page.click('#checkbtn'); is('empty board', await k.info(), /Still to place: Bench supply, R1, LED1/);
await k.put('Bench supply', 'B2', 'F2'); await k.put('R1', 'B6'); is('IDs are the diagram\'s', await page.evaluate(() => PL.state.proj.boards[0].parts[0].id), 'R1');
is('a placed part cannot be placed twice', await page.locator('[data-part=R1]').isDisabled(), true); is('count', await text('#palpanel .sub'), '1 left to place');
await k.put('LED1', 'F10');
await page.click('#checkbtn'); is('first check: a hint', await k.info(), /One leg is joined to nothing/); is('first check does not name it', /R1|LED1/.test(await k.info()), false); await k.shot('2-hint');
await page.click('#checkbtn'); is('second check: where', await k.info(), /R1's bottom leg in hole E6 is joined to nothing. In the diagram it joins LED1's anode \(\+\) in hole F10/); is('marked on the board', await page.evaluate(() => (PL.state.marks || []).join()), 'E6,F10'); await k.shot('3-where');
await k.hole('F10'); await page.click('#actbar [data-a=move]'); await k.hole('E10');
await page.click('#pl-pt-checks'); is('a change makes the check old', await k.info(), /You have changed the board/);
await k.hole('E3'); is('a picked track says what it joins', await k.hint(), /Track E joins LED1's anode \(\+\), R1's bottom leg/);
await page.keyboard.press('/'); await page.keyboard.press('w'); await page.keyboard.press('Escape');
await page.click('#checkbtn'); is('right circuit', await k.info(), /This is the right circuit[\s\S]*Why this works/); is('counted', await text('#pname'), '1 of 14 circuits done'); await k.shot('4-right');
await page.keyboard.press('Control+z'); is('undo works', await page.evaluate(() => PL.state.proj.boards[0].parts[1].at), 'F10'); await page.keyboard.press('Control+Shift+z');
await page.click('[data-l=check]'); await page.click('[data-l=next]'); is('next circuit', await page.locator('#lrn-q').inputValue(), 'ldr-divider');
await k.put('Bench supply', 'B2', 'G2'); await k.put('LDR1', 'B6');
await page.click('[data-l=answer]'); is('answer', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 3); is('answer says why', await k.info(), /The middle track joins LDR1/); await k.shot('5-answer');
await k.hole('B6'); await page.keyboard.press('Delete'); is('the answer is locked', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 3);
await page.click('[data-l=mine]'); is('own board is back', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 1); await page.keyboard.press('Control+z'); is('and its undo', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 0); await page.keyboard.press('Control+Shift+z');
await k.put('R1', 'D10'); await k.put('Voutput', 'E15'); await page.click('#checkbtn'); await page.click('#checkbtn'); is('V output in the wrong track', (await k.info()).replace(/\s+/g, ''), /Voutputwireinhole.?E15/);
await k.hole('E15'); await page.click('#actbar [data-a=move]'); await k.hole('D15'); await page.click('#checkbtn'); is('any legs that fit are right', await k.info(), /This is the right circuit[\s\S]*Next circuit/);
await page.click('#clearbtn'); is('start again', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 0); await page.click('#undobtn'); is('undo brings it back', await page.evaluate(() => PL.state.proj.boards[0].parts.length), 3);
await page.click('#flipbtn'); await page.click('#checkbtn'); is('check from the copper side', await page.evaluate(() => PL.state.side), 'top');
await page.reload(); await page.waitForSelector('body[data-ready]'); is('work is kept', await page.evaluate(() => PL.state.proj.boards[0].parts.length + ' ' + LEARN.store().done.length), '3 2');
is('planner projects are not touched', await page.evaluate(() => Object.keys(localStorage).filter(x => /^el-sbd/.test(x)).sort().join()), 'el-sbd-learn-v1');
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('el-sbd-v1', JSON.stringify({ v: 1, done: ['led-resistor', 'tp-led-resistor'], work: {} })); }); await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#lrn-convert'); is('ticks from the old page', await text('#pname'), '1 of 14 circuits done');
await page.evaluate(() => localStorage.setItem('el-sbd-learn-v1', '{"v":1,"task":"convert","at":"nope","work":{"led-resistor":{"boards":[{}]}}}')); await page.reload(); await page.waitForSelector('body[data-ready]'); is('damaged work starts clean', await page.locator('#lrn-q').inputValue(), 'led-resistor');

// every link left its first colour, blue: one message for all of them, not one a check
await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#lrn-convert'); await page.selectOption('#lrn-q', 'and-gate-led');
const blue = await page.evaluate(() => { const e = LEARN.list.find(x => x.id === 'and-gate-led'), w = SBD.learn.project(e.q, e.y), was = w.boards[0].links.filter(l => /red|black/.test(l.colour)).length; w.boards[0].links.forEach(l => { l.colour = 'blue'; }); PL.setProject(w); return was; });
await page.click('#checkbtn'); is('blue links: the first check counts them', await k.info(), new RegExp(`The connections are right. ${blue} link wires are the wrong colour`)); is('and names none', /Links? \d/.test(await k.info()), false);
await page.click('#checkbtn'); is('blue links: the second check lists them all', ((await k.info()).match(/Links? [\d, and]+ (?:is|are) on (?:0|\+5)/g) || []).join().match(/\d+(?= |,)/g).length >= blue, true); is('no ring hides a link number', await page.evaluate(() => (PL.state.marks || []).length), 0);

// a browser that cannot save says so; two tabs keep each other's work
{ const c = await browser.newContext({ viewport: { width: 1180, height: 760 } }); await c.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  const p = await c.newPage(); await p.goto(url); await p.waitForSelector('body[data-ready]'); await p.waitForTimeout(100); is('cannot save: it says so', await p.locator('#hint').innerText(), /This browser cannot save your work\. Keep this page open/);
  await p.click('#lrn-convert'); await p.click('[data-part=R1]'); const q = await p.evaluate(() => PL.xy('B6')); await p.mouse.click(q.x, q.y); is('and keeps saying it', await p.locator('#pname').innerText(), /not saved/); await c.close(); }
{ const c = await browser.newContext({ viewport: { width: 1180, height: 760 } }), tab = async id => { const p = await c.newPage(); await p.goto(url); await p.waitForSelector('body[data-ready]'); await p.click('#lrn-convert'); await p.evaluate(id => LEARN.open(id), id); return p; };
  const put = async p => { await p.bringToFront(); await p.click('[data-part=R1]'); const q = await p.evaluate(() => PL.xy('B6')); await p.mouse.click(q.x, q.y); };
  const A = await tab('led-resistor'), B = await tab('ldr-divider'); await put(A); await put(B); const kept = await B.evaluate(() => { const w = JSON.parse(localStorage.getItem('el-sbd-learn-v1')).work; return ['led-resistor', 'ldr-divider'].map(k => w[k] ? w[k].boards[0].parts.length : 0).join(); });
  is('two tabs: both boards are kept', kept, '1,1'); await c.close(); }

// keyboard only
await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#lrn-convert');
await page.focus('[data-part=R1]'); await page.keyboard.press('Enter'); is('and the keys are on the board', await page.evaluate(() => document.activeElement.id), 'pl-sheet'); await page.focus('#pl-sheet'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); is('keyboard places a part', await page.evaluate(() => PL.state.proj.boards[0].parts.map(x => x.at).join()), 'B2');
is('small targets', await page.evaluate(() => [...document.querySelectorAll('button,select,a')].filter(e => e.offsetParent && !e.closest('.howto')).map(e => [e.id || e.textContent.trim(), e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(x => x[0]).join()), '');

// iPad by touch, upright and in the dark, then landscape
page = await open({ viewport: { width: 820, height: 1106 }, hasTouch: true, colorScheme: 'dark' }); k = kit(page, true); await page.click('#lrn-convert'); is('upright: opens on the task', await page.locator('#lrn-q').isVisible(), true); await k.shot('6-upright');
await k.put('Bench supply', 'B2', 'F2'); await k.put('R1', 'B6'); await k.put('LED1', 'F10'); await page.click('#checkbtn'); is('upright: hint is on the board', await k.hint(), /One leg is joined to nothing/); await page.click('#checkbtn'); is('upright: where', await k.hint(), /R1's bottom leg/); await k.shot('7-upright-where');
page = await open({ viewport: { width: 1180, height: 760 }, hasTouch: true, colorScheme: 'dark' }); k = kit(page, true); await page.click('#lrn-convert'); is('touch: both panels open', await page.locator('body[data-pal=on][data-info=on]').count(), 1);
await k.put('Bench supply', 'B2', 'F2'); await k.put('R1', 'B6'); await k.put('LED1', 'E10'); await page.click('#checkbtn'); is('touch: right', await k.info(), /right circuit/); await k.shot('8-dark');
await page.click('#howtobtn'); is('how to use opens', await page.locator('#howto').innerText(), /same as in Plan Stripboard/); await k.shot('9-howto');
is('console', log.join(' | '), ''); console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} Learn Stripboard checks`); await browser.close(); process.exit(bad ? 1 : 0);
