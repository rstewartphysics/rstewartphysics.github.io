// The editing actions on a breadboard, by mouse, touch and keyboard.
//   node test/planner/run.mjs --page breadboard-planner-beta.html edit
import { open, tools, is, done } from './kit.mjs';
let page = await open(), { ev, xy, click, parts, links, hint, info } = tools(page);
const place = async (name, r) => { await ev(n => PL.place(n), name); await click(r); };
const clear = () => ev(() => PL.setProject({ ...PL.state.proj, title: 'x', supply: null, wires: [], strips: [], boards: [{ name: 'Board 1', size: { tracks: 14, holes: 30 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }] }));

// parts lie along a row, one leg to a column
await page.click('#pl-search'); await page.keyboard.type('resistor'); await page.click('[data-part="Resistor"]'); await click('E8');
is('a resistor lies along a row', await parts(), 'R1 res-4 E8 0');
await page.click('#actbar [data-a="legs+"]'); is('legs +', await parts(), 'R1 res-5 E8 0');
await page.click('#actbar [data-a="legs-"]'); is('legs -', await parts(), 'R1 res-4 E8 0');
await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp'); is('arrow keys move it', await parts(), 'R1 res-4 D9 0');
for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); is('the down key crosses the channel', await parts(), 'R1 res-4 H9 0');
await page.click('#actbar [data-a=move]'); await click('K3'); is('Move, then a hole', await parts(), 'R1 res-4 K3 0');
let a = await xy('K4'), z = await xy('F12'); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(z.x, z.y, { steps: 8 }); await page.mouse.up();
is('drag by the body keeps the grip, over the channel', await parts(), 'R1 res-4 F11 0');
await page.keyboard.press('Control+z'); is('undo', await parts(), 'R1 res-4 K3 0'); await page.keyboard.press('Control+Shift+z'); is('redo', await parts(), 'R1 res-4 F11 0');
await place('LED', 'F11'); is('two legs in one hole is refused, and the hole has its real name', await hint(), /in g1[12]\b/); await page.keyboard.press('Escape');
await place('Resistor', 'E29'); is('off the end is refused', await hint(), /miss the holes|would hang/); is('nothing was added', await parts(), 'R1 res-4 F11 0'); await page.keyboard.press('Escape');
// turning
await clear(); await place('Resistor', 'D5'); await page.click('#actbar [data-a=rotate]'); is('rotate turns it about leg 1', await parts(), /^R1 res-4 \w+ (90|180)$/);
let seen = new Set(); for (let i = 0; i < 4; i++) { seen.add((await parts()).split(' ').pop()); await page.keyboard.press('r'); } is('R turns it more than one way', seen.size > 1, true);
is('every leg is still in a hole', await ev(() => PL.state.model.errors.length), 0);
await clear(); await place('npn transistor', 'D5'); is('a plastic transistor has a leg in each of three columns', await parts(), 'TR1 npn-92 D5 0');
is('its tip says which leg is which', await info(), /c, b, e from the left/);
await page.click('#info [data-f="type"], #info [data-f="tr-type"]', { timeout: 500 }).catch(() => {});
await clear(); await ev(() => { PL.place('npn transistor'); }); await page.locator('#hint [data-f="pl-type"][data-v="1"]').click(); await click('E5');
is('a metal can goes in with its legs in three columns', await parts(), /^TR1 npn-can \w+ 90$/); is('and it fits', await ev(() => PL.state.model.errors.length), 0);

// chips and switches go across the channel
await clear();
for (const [r, why] of [['H5', 'row e'], ['G5', 'row f']]) { await place('7408 AND', r); is('a chip put in at ' + why + ' goes across the channel', await parts(), 'IC1 dip-14-bb G5 0'); await page.keyboard.press('Control+z'); }
await place('7408 AND', 'D5'); is('a chip cannot go in above the channel', await hint(), /channel|miss the holes/i); is('it was not added', await parts(), ''); await page.keyboard.press('Escape');
await place('555 timer', 'G5'); await page.click('#actbar [data-a=rotate]'); is('a chip turns half round, in the same holes', await parts(), 'IC1 dip-8-bb G5 180');
is('there is no socket to choose', await info(), /^(?!.*socket).*$/i);
await place('Push switch, board', 'G15'); is('a push switch goes across the channel', await parts(), 'IC1 dip-8-bb G5 180; SW1 button-4 G15 0');
is('it only goes one way round', await page.locator('#actbar [data-a=rotate]:not([disabled])').count(), 0);

// jumper wires
await clear(); await page.keyboard.press('l'); is('the jumper wire hint', await hint(), /^Jumper wire\. Pick the first hole\./);
await click('B4'); is('the first hole is named', await hint(), /top \+ rail 4/); await click('C4'); is('a jumper wire', await links(), 'B4-C4');
await click('B8'); await click('C10'); is('a jumper wire at an angle is refused', await links(), 'B4-C4'); is('and says why', await hint(), /angle/);
await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('l'); await click('C4'); is('a hole in use is refused', await hint(), /in use/); await page.keyboard.press('Escape');
await page.keyboard.press('Escape'); await ev(() => { PL.state.tool = null; PL.render(true); });
await page.keyboard.press('c'); is('C does nothing', await ev(() => !PL.state.tool && PL.state.proj.boards[0].cuts.length), 0);
is('there is no cut button and no copper side', await page.locator('[data-t=cut], #flipbtn').count(), 0);
// holes that are not there
const hole = (x, y) => ev(([x, y]) => { const u = PL.xy('G5'), v = PL.xy('H5'), w = PL.xy('A5'), t = PL.xy('A7'); return { mid: { x: u.x, y: (u.y + v.y) / 2 }, gap: { x: (w.x + t.x) / 2, y: w.y } }; }, [x, y]);
const spots = await hole(0, 0); await ev(() => { PL.state.sel = null; PL.render(true); });
await page.mouse.click(spots.mid.x, spots.mid.y); is('the channel is not a hole', await ev(() => PL.state.sel), null);
await page.mouse.click(spots.gap.x, spots.gap.y); is('the gap in a rail is not a hole', await ev(() => PL.state.sel), null);

// supply, boards, settings
await clear(); await ev(() => PL.place('Battery')); await click('B1'); await click('A1'); is('a battery sets the supply', await ev(() => PL.state.model.supply.volts), 9);
is('its lead is named by its rail', await info(), /top \+ rail, column 1/);
await ev(() => PL.place('Bench supply')); is('one supply only', await hint(), /already has a supply/);
await page.click('#pl-addboard'); await page.click('#pl-tab-1'); await page.keyboard.press('w'); await click('C22'); await page.click('#pl-tab-2'); await click('D4');
is('a wire to another board', await ev(() => PL.state.proj.wires.length + ' ' + PL.state.proj.wires[0].from + ' ' + PL.state.proj.wires[0].to), '1 P1.1 P2.1');
await page.click('#pl-tab-1'); await page.click('#boardbtn'); is('two boards to choose from', await page.locator('[name=bs-size]').count(), 2); is('no size of your own', await page.locator('.ownsize').count(), 0);
await page.check('[name=bs-size][value=full]'); await page.fill('#bs-name', 'Main'); await page.click('[data-b=save]');
is('the board is now full size', await ev(() => JSON.stringify(PL.state.proj.boards[0].size) + PL.state.proj.boards[0].name), '{"tracks":14,"holes":63}Main');
is('everything moved along two columns, into the holes a full board has', await ev(() => PL.state.proj.boards[0].offBoard[0].leads.map(l => l.at).join() + ' ' + PL.state.proj.boards[0].parts[0].at + ' ' + PL.state.model.errors.length), 'B3,A3 C24 0');
await page.click('#boardbtn'); await page.check('[name=bs-size][value=half]'); await page.click('[data-b=save]'); is('and back again', await ev(() => PL.state.proj.boards[0].offBoard[0].leads.map(l => l.at).join() + ' ' + PL.state.proj.boards[0].parts[0].at + ' ' + PL.state.model.errors.length), 'B1,A1 C22 0');

// keyboard only
await clear(); await ev(() => { PL.state.cur = null; }); await page.focus('#pl-sheet'); await ev(() => PL.place('Resistor')); await page.focus('#pl-sheet');
for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'Enter']) await page.keyboard.press(k); is('place with the keyboard', await parts(), /^R1 res-4 [DE]2 0$/);
await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await ev(() => { PL.state.sel = null; PL.state.cur = { r: 6, c: 9 }; PL.render(true); }); await page.focus('#pl-sheet'); await page.keyboard.press('ArrowDown');
is('the cursor crosses the channel and says the hole', await ev(() => document.getElementById('pl-say').textContent), /^e9, /);
for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); is('and goes on to a rail', await ev(() => document.getElementById('pl-say').textContent), /^bottom \u2212 rail 9, /);
await page.context().close();

// touch: pick a part, then a hole; and a finger drag moves the board, not the part
page = await open({ ctx: { viewport: { width: 1180, height: 760 }, hasTouch: true } }); ({ ev, xy, click, parts, links, hint, info } = tools(page));
const tap = async r => { const q = await xy(r); await page.touchscreen.tap(q.x, q.y); };
await page.locator('[data-part="Resistor"]').first().tap(); await tap('E8'); is('tap, then tap, places a part', await parts(), 'R1 res-4 E8 0');
await page.locator('.lcb[data-t=link]').tap(); await tap('B8'); await tap('C8'); is('tap, tap, draws a jumper wire', await links(), 'B8-C8');
await page.keyboard.press('Escape'); await ev(() => { PL.state.tool = null; PL.render(true); }); await tap('E9'); await page.locator('#actbar [data-a=move]').tap(); await tap('J8'); is('Move, then a tap', await parts(), 'R1 res-4 J8 0');
await done('editing checks');
