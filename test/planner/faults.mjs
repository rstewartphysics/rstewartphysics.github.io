// The page faults from the December 2026 audit, on either planner: search, Turn round, legs in Details, an empty check and short links.
//   node test/planner/faults.mjs <page url>
import { ready, checkOn } from './enter.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), url = process.argv[2], sh = process.argv.indexOf('--shots'), dir = sh > 0 && process.argv[sh + 1];
let n = 0, bad = 0; const log = [], is = (what, got, want) => { n++; if (!(want instanceof RegExp ? want.test(got) : got === want)) { bad++; console.log(`FAIL ${what}\n   got  ${got}\n   want ${want}`); } };
const page = await (await browser.newContext({ viewport: { width: 1180, height: 760 } })).newPage(); page.setDefaultTimeout(8000); page.on('pageerror', e => log.push(e.message));
await page.goto(url); await ready(page); const BREAD = await page.evaluate(() => window.PL_BOARD === 'breadboard');
const text = s => page.locator(s).innerText(), hole = async h => { const q = await page.evaluate(h => PL.xy(h), h); await page.mouse.click(q.x, q.y); };
const blank = JSON.parse(await page.evaluate(() => JSON.stringify(PL.state.proj)));
const board = parts => ({ ...blank, title: 'Test', boards: [{ ...blank.boards[0], parts, links: [], cuts: [], offBoard: [], testpoints: [] }] });
const set = p => page.evaluate(p => { PL.setProject(p); }, p), pick = id => page.evaluate(id => { PL.state.sel = { t: 'part', id }; PL.render(true); }, id);

if (await checkOn(page, 'an empty board')) { await page.click('#checkbtn'); is('an empty board: nothing to check', await text('#info'), /There is nothing to check yet\.\s+Place a component first\./); is('and no claim that it is safe', /safe|No problems/.test(await text('#info')), false); }

const found = async q => { await page.fill('#pl-search', q); return page.evaluate(() => [...document.querySelectorAll('.results [data-part]')].map(b => b.dataset.part)); };
for (const [q, first] of [['Resistor', 'Resistor'], ['Diode', 'Diode 1N4001'], ['switch', /switch/i], ['LED', 'LED']]) is(`search: ${q}`, (await found(q))[0], first);
await found('Resistor'); await page.press('#pl-search', 'Enter'); is('Enter picks the first one', await page.evaluate(() => PL.state.tool && PL.state.tool.name), 'Resistor'); await page.keyboard.press('Escape'); await page.fill('#pl-search', '');

const AT = BREAD ? 'E10' : 'D8';
for (const [fp, value] of [['led-2', 'red 5 mm'], ['led-3', 'red 5 mm'], ['diode-4', '1N4001'], ['ecap-2', '100 µF'], ['ecap-3', '1000 µF']]) for (const rot of BREAD ? [0, 180] : [0, 90, 180, 270]) {
  await set(board([{ id: 'X1', footprint: fp, at: AT, rot, value }])); await pick('X1'); const at = () => page.evaluate(() => Object.fromEntries(Object.values(PL.state.model.pins).map(p => [p.pin, p.ref]))), was = await at();
  await page.click('#actbar [data-a=turn]'); const now = await at(), pins = Object.keys(was); is(`${fp} at ${rot}: turned round in the same holes`, now[pins[0]] + now[pins[1]], was[pins[1]] + was[pins[0]]);
  await page.click('#actbar [data-a=turn]'); is(`${fp} at ${rot}: and back`, JSON.stringify(await at()), JSON.stringify(was)); }
await set(board([{ id: 'LED1', footprint: 'led-2', at: AT, rot: 0, value: 'red 5 mm' }])); await pick('LED1'); if (dir) await page.screenshot({ path: `${dir}/turn-${BREAD ? 'bb' : 'sb'}.png` });
is('the bar fits', await page.evaluate(() => { const b = document.getElementById('actbar').getBoundingClientRect(); return b.right <= innerWidth && b.left >= 0; }), true); is('the message keeps its room', await page.evaluate(() => document.querySelector('#hint .say').getBoundingClientRect().width > 110), true); is('Turn round is in Details in words', await page.locator('#info [data-a=turn]').innerText(), /Turn round/); is('covers, not apart', await text('#info'), /covers \d holes/);
await set(board([{ id: 'R1', footprint: 'res-4', at: AT, rot: 0, value: '1 kΩ' }])); await pick('R1'); is('a resistor has no Turn round', await page.locator('#actbar [data-a=turn]').count(), 0);
// R4-5: a transistor or MOSFET too.  Its outer legs change places and the middle one stays: hole for hole in a row, or on the same tracks (or in the same columns) for a metal can
for (const [fp, outer, mid] of [['npn-92', 'ce', 'b'], ['pnp-92', 'ce', 'b'], ['mosfet-92', 'sd', 'g'], ['mosfet-3', 'gs', 'd'], ['npn-can', 'ce', 'b'], ['pnp-can', 'ce', 'b']]) for (const rot of [0, 90, 180, 270]) {
  await set(board([{ id: 'X1', footprint: fp, at: BREAD ? 'D10' : AT, rot, value: 'x' }])); await pick('X1'); const at = () => page.evaluate(can => Object.fromEntries(Object.values(PL.state.model.pins).map(p => [p.pin, !can || !p.ref ? String(p.ref) : window.PL_BOARD === 'breadboard' ? p.ref.replace(/^[A-E]/, 'x').replace(/^[F-J]/, 'y') : p.ref.replace(/\d+$/, '')])), /can$/.test(fp)), was = await at(), [a, z] = outer;
  if (new Set(Object.values(was)).size < 3 || /null/.test(Object.values(was).join())) continue;
  await page.click('#actbar [data-a=turn]'); const now = await at(); if (/x/.test(Object.values(was).join()) && /y/.test(Object.values(was).join())) { is(`${fp} at ${rot}, over the middle gap: left as it was`, JSON.stringify(now), JSON.stringify(was)); continue; }
  is(`${fp} at ${rot}: turned round`, [now[a], now[mid], now[z]].join(), [was[z], was[mid], was[a]].join()); await page.click('#actbar [data-a=turn]'); is(`${fp} at ${rot}: and back`, JSON.stringify(await at()), JSON.stringify(was)); }

if (!BREAD) { await set(board([{ id: 'RLY1', footprint: 'relay-g5v1', at: 'B6', rot: 0, value: '5 V relay (G5V-1)' }])); await pick('RLY1'); const t = (await text('#info')).replace(/\s+/g, ' ');
  for (const w of [/pin 2, coil/, /pin 9, coil/, /pin 5, common/, /pin 6, common/, /pin 1, normally closed contact/, /pin 10, normally open contact/]) is('relay legs ' + w, t, w); if (dir) await page.screenshot({ path: `${dir}/relay.png` }); }
await set(board([{ id: 'LED1', footprint: 'led-rgb-rd', at: AT, rot: BREAD ? 0 : 90, value: 'RGB' }])); await pick('LED1'); is('RGB legs', (await text('#info')).replace(/\s+/g, ' '), /1, red \+.*2, common −.*3, blue \+.*4, green \+/);

// the tag of a link between next-door holes leaves the wire in view
{ const p = board([]), L = BREAD ? [['D11', 'D12'], ['D20', 'D25']] : [['C5', 'D5'], ['C10', 'G10']]; p.boards[0].links = L.map(([a, b]) => ({ a, b, colour: 'black' })); await set(p); if (dir) await page.screenshot({ path: `${dir}/links-${BREAD ? 'bb' : 'sb'}.png` });
  const o = await page.evaluate(L => [...document.querySelectorAll('[data-linkno]')].map(g => { const l = L.find(x => g.dataset.link === x.join('-')) || L[0], a = PL.xy(l[0]), b = PL.xy(l[1]), r = g.querySelector('rect').getBoundingClientRect(), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return m.x > r.left && m.x < r.right && m.y > r.top && m.y < r.bottom ? 'on' : 'beside'; }).join(), L);
  is('short link: tag beside the wire, long link: tag on it', o, 'beside,on'); }

// R-N8: swapped supply leads are named at every check, not only the first, and after a reload
if (await checkOn(page, 'swapped supply leads')) { { const { board: make } = await import('../learn-bb/wire.mjs'), small = { ...board([{ id: 'R1', footprint: 'res-4', at: 'B4', rot: 90, value: '330 Ω' }, { id: 'LED1', footprint: 'led-2', at: 'E6', rot: 90, value: 'red' }]) };
  small.boards[0].offBoard = [{ id: 'PSU1', kind: 'supply', value: '5 V', leads: [{ pin: '+', colour: 'red', at: 'B2' }, { pin: '-', colour: 'black', at: 'F2' }] }];
  const p = BREAD ? make({ R1: ['res-4', '330 Ω'], LED1: ['led-2', 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], () => 0) : small, l = p.boards[0].offBoard[0].leads, t = l[0].at; l[0].at = l[1].at; l[1].at = t;
  const says = async w => { await page.click('#checkbtn'); const s = (await text('#info')).replace(/\s+/g, ' '); is(`${w}: the supply leads are named`, s, BREAD ? /supply leads look swapped/ : /supply leads look swapped|Or the supply leads are swapped/); if (BREAD) is(`${w}: the LED is not blamed`, /LED1 is the wrong way round/.test(s), false); return s; };
  await set({ ...blank, ...JSON.parse(JSON.stringify(p)), title: 'Swapped' }); const first = await says('check 1'); is('check 2 says the same', (await says('check 2')).replace(/Fixed.*/, ''), first.replace(/Fixed.*/, '')); await says('check 3');
  await page.waitForTimeout(700); await page.reload(); await ready(page); await says('after a reload'); await says('and again'); } }

// P3: an output that never changes has its own heading.  And a board with nothing wrong says what the check cannot do
if (await checkOn(page, 'an output that never changes, and a right board')) { { const { board: make } = BREAD ? await import('../learn-bb/wire.mjs') : await import('../fixtures/wire.mjs'), put = async (a, k) => { const p = BREAD ? make(a, k, () => 0) : make(a, k); await set({ ...blank, ...JSON.parse(JSON.stringify(p)), title: 'Heading' }); await page.click('#checkbtn'); return (await text('#info')).replace(/\s+/g, ' '); };
  const LEDS = { R3: ['res-4', '330 Ω'], LED1: ['led-2', 'red'] }, stuck = await put({ VR1: ['pot-3', '10 kΩ'], R2: ['res-4', '1 kΩ'], TR1: ['npn-92', 'BC547B'], ...LEDS }, [['+', 'VR1.1', 'R3.1'], ['VR1.w', 'VR1.2', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c'], ['TR1.e', '-']]);
  is('P3: its own heading', stuck, /^The output never changes\./); is('P3: not "no problems"', /No problems found|gaps were found/.test(stuck), false); if (dir) await page.screenshot({ path: `${dir}/stuck.png` });
  // R3-10: with a second output that does change, it is "an" output.  R3-5: the advice is followed, and the board then works
  { const two = await put({ VR1: ['pot-3', '10 kΩ'], R2: ['res-4', '1 kΩ'], TR1: ['npn-92', 'BC547B'], S1: [BREAD ? 'button-4' : 'button-s4', 'push switch'], R4: ['res-4', '330 Ω'], LED2: ['led-2', 'green'], ...LEDS }, [['+', 'VR1.1', 'R3.1', 'S1.1'], [BREAD ? 'S1.2' : 'S1.3', 'R4.1'], ['R4.2', 'LED2.a'], ['VR1.w', 'VR1.2', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c'], ['TR1.e', 'LED2.k', '-']]);
    is('R3-10: two outputs', two, /^An output never changes\./); }
  is('a right board: what the check cannot do', await put(LEDS, [['+', 'R3.1'], ['R3.2', 'LED1.a'], ['LED1.k', '-']]), /^No problems found.*The check cannot see every mistake, so compare the board with your circuit diagram before you switch on\./); if (dir) await page.screenshot({ path: `${dir}/none.png` }); } }

if (dir) { await page.click('#projbtn'); await page.screenshot({ path: `${dir}/projects.png` }); await page.click('#pop [data-b=cancel]'); }
is('errors', log.join(' | '), ''); console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} page checks from the audit, ${BREAD ? 'breadboard' : 'stripboard'}`); await browser.close(); process.exit(bad ? 1 : 0);
