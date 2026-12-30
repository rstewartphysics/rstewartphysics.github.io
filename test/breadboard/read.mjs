// Reading a breadboard: joined holes, Check my board, Lists, test points, All boards, and the words a pupil sees.
//   node test/planner/run.mjs --page breadboard-planner-beta.html read
import { open, tools, is, done, json } from './kit.mjs'; import { checkOn } from '../planner/enter.mjs';
const page = await open(), { ev, click, hint, info } = tools(page), P2 = json('projects/two-switches.json'), EX = json('../../assets/boards/planner/breadboard-light-alarm.json');
const load = p => ev(p => PL.setProject(p), p), ringed = () => ev(() => [...document.querySelectorAll('#pl-ov [data-net]')].map(r => Math.round(r.getAttribute('width') / 24) + 'x' + Math.round(r.getAttribute('height') / 24)).join(' '));

// joined holes
await load(EX); is('the example has nothing wrong with it', await ev(() => PL.state.model.errors.length + ' ' + SBD.project.check(PL.state.model).messages.length), '0 0');
await click('K20'); is('an empty column of five lights up', await ringed(), '1x5'); is('and is named', await info(), /^Holes you picked Column 20 \(a to e\), Light alarm board Nothing is joined to it yet\./);
is('the hint says so', await hint(), /^Joined holes picked\./);
await click('N9'); is('an empty rail lights up all along', await ringed(), '29x1'); is('and is named', await info(), /Bottom \+ rail/);
await click('E6'); is('a leg picks its part', await ev(() => PL.state.sel.id), /LDR1|R1|R2/);
await click('G10'); await click('F4'); is('a column with a leg in it says what it joins', await info(), /LDR1/); is('and lights with every column and rail joined to it', await ringed(), /5.*29x1|29x1.*5/);
await page.keyboard.press('Delete'); is('Delete does nothing to a column', await ev(() => PL.state.proj.boards[0].parts.length), 5);
await load(P2); is('two boards, nothing wrong', await ev(() => PL.state.model.errors.length + ' ' + SBD.project.check(PL.state.model).messages.length), '0 0');
await click('I5'); await click('D7'); is('a column that reaches the other board puts a dot on its tab', await ev(() => !!document.querySelector('#pl-tab-2 .dot')), true);
is('the tab says so in words', await ev(() => document.getElementById('pl-tab-2').getAttribute('aria-label') || document.getElementById('pl-tab-2').title || document.getElementById('pl-tab-2').innerText), /holes you picked join this board too|Logic/);
await click('J7'); is('the inside of a switch joins the two halves', await info(), /SW1/);

// Check my board
if (await checkOn(page, 'nothing to fix, a part in one column, a rail with no supply')) {
await page.click('#checkbtn'); is('nothing to fix', await info(), /No problems found|Nothing/i);
const bad = JSON.parse(JSON.stringify(EX)); bad.boards[0].parts.find(x => x.id === 'R1').rot = 90; bad.boards[0].parts.find(x => x.id === 'R1').at = 'I15'; bad.boards[0].parts.find(x => x.id === 'R1').at = 'H15';
await load(bad); await page.click('#checkbtn'); is('both legs in one column is found', await info(), /R1/); is('in breadboard words', await info(), /^(?!.*\b(track|strip|copper|cut|link|solder))/i);
await page.click('#info [data-prob="0"]'); is('picking a problem finds it on the board', await ev(() => document.querySelectorAll('#pl-ov > *').length > 0), true);
const rail = JSON.parse(JSON.stringify(EX)); rail.boards[0].links[0] = { a: 'N4', b: 'L4', colour: 'red', n: 1 }; rail.boards[0].parts.push({ id: 'R9', footprint: 'res-4', at: 'I4', rot: 0, value: '1 k\u03a9' });
await load(rail); await page.click('#checkbtn'); is('a rail with no supply is found', await info(), /bottom \+ rail/i);

}

// Lists
await load(EX); await page.click('#ptabs [data-ptab=lists]'); is('the lists are the breadboard ones', await ev(() => [...document.querySelectorAll('#info [data-ltab]')].map(b => b.textContent.trim()).join('|')), /Jumper wires/);
await page.click('#info [data-ltab=links]'); is('jumper wires, by hole', await info(), /top \+ rail 4 j4/); is('no track cuts section', await info(), /^(?!.*cut)/i);
is('five jumper wires', await page.locator('#info tbody tr').count(), 5);
await page.click('#info [data-ltab=parts]'); is('components', await info(), /LDR1.*BZ1|BZ1.*LDR1/);
await page.click('#info [data-ltab=conn]'); is('connections', await info(), /0 V/);
await page.click('#info [data-ltab=test]'); is('testing, with the hole', await info(), /TP1.*f6|Light alarm f6/);
// test points
await ev(() => PL.place('Test point')); is('the test point hint', await hint(), /^Test point\. Pick an empty hole in the column or rail you want to test\./);
await click('B4'); is('a hole in use is refused', await hint(), /in use/); await click('K22'); is('a test point goes in', await ev(() => PL.state.proj.boards[0].testpoints.map(t => t.at).join()), 'G6,K22'); await page.keyboard.press('Escape');

// All boards
await load(P2); await page.click('#pl-tab-all'); is('All boards shows both', await ev(() => document.querySelectorAll('#pl-board svg').length > 0 && PL.state.view), /all/); await page.click('#pl-tab-1');

// no stripboard words anywhere a pupil can look
const BADWORDS = /\btracks?\b|\bcopper\b|stripboard|\blink wires?\b|\blinks?\b|\bcuts?\b|solder|\bsocket\b|component side/i;
const words = async what => is('no stripboard words: ' + what, (await ev(() => { const w = [document.body.innerText]; document.querySelectorAll('[aria-label],[title]').forEach(e => { if (e.closest('#printout')) return; w.push(e.getAttribute('aria-label') || '', e.getAttribute('title') || ''); }); return w.join('\n'); })).split('\n').filter(l => BADWORDS.test(l)).join(' / '), '');
await words('the page'); for (const t of ['details', ...(await checkOn(page, 'the Checks panel') ? ['checks'] : []), 'lists']) { await page.click(`#ptabs [data-ptab=${t}]`); await words(t); }
for (const t of ['parts', 'conn', 'links', 'wires', 'test']) { await page.click(`#info [data-ltab=${t}]`); await words('list ' + t); }
for (const r of ['G5', 'C5', 'K9', 'B1', 'L7']) { await click(r); await words('hole ' + r); }
await page.keyboard.press('Escape'); await page.click('#boardbtn'); await words('board settings'); await page.keyboard.press('Escape');
await page.click('#printbtn'); await words('the print box'); await page.keyboard.press('Escape'); await page.click('#projbtn'); await words('my projects'); await page.click('#pop [data-p=new]'); await words('new project'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
await page.click('#howtobtn'); await words('how to use'); await page.keyboard.press('Escape');
await done('reading checks');
