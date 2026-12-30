// Step 5: the rules box, the print planning copy and Save the picture.
//   node test/planner/print.mjs <page url> [folder for the PDFs]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { ready, checkOn } from './enter.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const here = path.dirname(fileURLToPath(import.meta.url)), url = process.argv[2], out = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'pl-print-'));
const MARK = 'Planning copy, not for hand-in', PX = 2.54 * 96 / 25.4, log = [];
let n = 0, bad = 0;
// reading a PDF back takes 10 to 20 s, so the files are measured side by side, three at a time, while the page carries on
const later = [], free = [Promise.resolve(), Promise.resolve(), Promise.resolve()]; let turn = 0;
const python = args => { const i = turn++ % 3, job = free[i].then(() => new Promise((ok, no) => execFile('python3', ['-c', ...args], { maxBuffer: 1e8 }, (e, o) => e ? no(e) : ok(JSON.parse(o))))); free[i] = job.catch(() => {}); return job; };
const pdf = (file, checks) => later.push(checks(file));
const is = (what, got, want) => { n++; const ok = want instanceof RegExp ? want.test(got) : got === want; if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + got + '\n   want ' + want); } };
const near = (what, got, want, tol) => { n++; if (!(Math.abs(got - want) <= tol)) { bad++; console.log('FAIL ' + what + '\n   got  ' + got + '\n   want ' + want + ' +/- ' + tol); } };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
const rulesUp = () => page.locator('.pop[data-kind=rules]').isVisible();

// ---- the rules box, on every open
await page.goto(url); await page.waitForSelector('body[data-ready]');
await page.click('#news-go'); is('the rules box shows on open', await rulesUp(), true);
is('it has the four rules', await page.locator('.pop[data-kind=rules] ol li').count(), 4);
is('the hand-in rule is the boxed one', await page.locator('.pop[data-kind=rules] li.keyrule').innerText(), /^Your Qualifications Scotland practical activity: you must draw your final stripboard layout by hand\. A print from this planner can't be handed in\.$/);
is('Start planning is off until the tick', await page.locator('#rules-go').isDisabled(), true);
await page.keyboard.press('Escape'); is('Esc does not close it', await rulesUp(), true);
await page.mouse.click(8, 400); is('a click outside does not close it', await rulesUp(), true);
await page.click('[data-p=rules-how]'); is('How to use opens over it', await page.locator('#howto').isVisible(), true);
is('How to use is on top', await page.evaluate(() => { const r = document.querySelector('#howto h2').getBoundingClientRect(); return !!document.elementFromPoint(r.x + 5, r.y + 5).closest('#howto'); }), true);
await page.keyboard.press('Escape'); is('Esc closes How to use only', (await page.locator('#howto').isVisible()) + '|' + (await rulesUp()), 'false|true');
await page.check('#agree'); is('the tick turns Start planning on', await page.locator('#rules-go').isDisabled(), false);
await page.uncheck('#agree'); is('unticking turns it off again', await page.locator('#rules-go').isDisabled(), true);
await page.check('#agree'); await page.click('#rules-go'); is('Start planning closes it', await rulesUp(), false);
await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('#news-go'); is('it shows again after a reload', await rulesUp(), true);
is('the tick is not remembered', await page.locator('#agree').isChecked(), false);
await ready(page);

// ---- the print box
await page.evaluate(() => PL.example()); await page.waitForFunction(() => PL.state.proj.boards.length === 4);
is('Print is on', await page.locator('#printbtn').isDisabled(), false);
await page.click('#printbtn');
const CHECK = await checkOn(page, 'the printed list of problems');
is('the print box lists what prints', (await page.locator('.pop[data-kind=print] .plist').innerText()).replace(/\s+/g, ' '), /^4 boards to scale, component side \(4 pages\) .*real size, \d+ mm by \d+ mm.* A 50 mm check line prints on each board page\. Components list Links, cuts, connections and wires (Testing table )?Checks: no problems found$|^(?!.*Checks:)4 boards to scale.*connections and wires (Testing table)?$/);
is('the print box opens on To scale, component side, all boards', await page.evaluate(() => ['pr-size', 'pr-side', 'pr-boards'].map(n => document.querySelector('.pop [data-f=' + n + '][aria-checked=true]').dataset.v).join('|')), 'scale|top|all');
is('it says the mark', await page.locator('.pop[data-kind=print]').innerText(), new RegExp('Every page says "' + MARK + '"'));
await page.fill('#pr-name', 'Test Pupil');
await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
await page.click('[data-p=pr-print]');
is('Print calls the browser print once', await page.evaluate(() => window.__printed), 1);
is('the name is kept in the project', await page.evaluate(() => PL.state.proj.name), 'Test Pupil');
is('the print box closes', await page.locator('#veil').isVisible(), false);

// ---- what is printed
await page.emulateMedia({ media: 'print' });
const facts = () => page.evaluate(MARK => {
  const P = SBD.projectRender.P || 24;
  const boards = [...document.querySelectorAll('#printout .pp-board')].map(s => { const svg = s.querySelector('.pp-draw svg'), m = svg.getScreenCTM(), box = s.querySelector('.pp-draw').getBoundingClientRect();
    return { pitch: Math.hypot(m.a, m.b) * P, marks: [...s.querySelectorAll('.pp-wm text')].filter(t => t.textContent === MARK).length, head: s.querySelector('.pp-head').textContent, foot: s.querySelector('.pp-foot').textContent,
      turn: s.hasAttribute('data-turn'), k: +s.dataset.k, w: box.width * 25.4 / 96, h: box.height * 25.4 / 96, wmCovers: (() => { const a = s.querySelector('.pp-wm').getBoundingClientRect(); return a.width >= box.width && a.height >= box.height; })(), breaks: getComputedStyle(s).breakAfter }; });
  const L = document.querySelector('#printout .pp-lists'), tables = [...L.querySelectorAll('h2')].map(h => [h.textContent, h.nextElementSibling.tagName === 'TABLE' ? h.nextElementSibling.querySelectorAll(':scope > tbody > tr').length : h.nextElementSibling.textContent]);
  return { boards, tables, lfoot: L.querySelector('.pp-foot').textContent, shown: [...document.body.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id || e.tagName).join(',') };
}, MARK);
let f = await facts();
is('only the print-out shows in print', f.shown, 'printout');
is('one page for each board', f.boards.length, 4);
is('Testing has an empty column to write in, wide enough', await page.evaluate(() => { const t = [...document.querySelectorAll('#printout .pp-lists h2')].find(h => h.textContent === 'Testing').nextElementSibling, th = [...t.querySelectorAll('th')]; return [th.map(x => x.textContent).join(), [...t.tBodies[0].rows].every(r => r.cells.length === 4 && r.cells[3].textContent === ''), th[3].getBoundingClientRect().width > 130].join(' '); }), 'Point,Where,Should read,I measured true true');
is('each board of the example has a test point', await page.evaluate(() => PL.state.proj.boards.map(b => b.testpoints.length).join()), '1,1,1,1');
const want = await page.evaluate(() => ({ parts: PL.state.proj.boards.reduce((a, b) => a + b.parts.concat(b.offBoard || []).filter(x => x.footprint !== 'term-1').length, 0) + PL.state.proj.strips.length, nets: SBD.project.netList(PL.state.model).length, wires: PL.state.proj.wires.length, tps: PL.state.proj.boards.reduce((a, b) => a + (b.testpoints || []).length, 0), links: PL.state.proj.boards.reduce((a, b) => a + b.links.length, 0), cuts: PL.state.model.boards.filter(b => b.top.cuts.size).length, names: PL.state.model.boards.map(b => b.name) }));
const two = v => String(v).padStart(2, '0'), day = [new Date().getFullYear(), two(new Date().getMonth() + 1), two(new Date().getDate())].join('-');
const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
f.boards.forEach((b, i) => {
  near('board ' + (i + 1) + ' prints at 2.54 mm a hole', b.pitch, PX, 0.01);
  is('board ' + (i + 1) + ' carries the mark, many times', b.marks > 10, true);
  is('board ' + (i + 1) + ': the mark covers the drawing', b.wmCovers, true);
  is('board ' + (i + 1) + ' heading', b.head, new RegExp('^Light alarm \\(example\\) Board ' + (i + 1) + ' of 4: ' + want.names[i] + '\\. \\d+ tracks by \\d+ holes\\. Component side\\. To scale: 2\\.54 mm from hole to hole\\.$'));
  is('board ' + (i + 1) + ' foot', b.foot, 'Light alarm (example) · Test Pupil · Printed ' + today + ' · Made with Plan Stripboard, mrstewartphysics.co.uk');
  is('board ' + (i + 1) + ' is not turned or shrunk', b.turn + '|' + b.k, 'false|1');
  is('board ' + (i + 1) + ' ends its page', b.breaks, 'page');
});
is('the lists', JSON.stringify(f.tables), JSON.stringify([['Components', want.parts], ['Link wires', want.links], ['Track cuts', want.cuts], ['Connections', want.nets], ['Wires between boards', want.wires], ['Testing', want.tps], CHECK ? ['Checks', 'No problems found. No unsafe wiring or gaps were found on any of the 4 boards. This does not mean it is the right circuit. The check cannot see every mistake, so compare the board with your circuit diagram before you switch on.'] : ['Before you use the board', 'This planner does not check your circuit yet. Do the short check and the voltage check on your board before you use it.']]));
is('the lists foot', f.lfoot, f.boards[0].foot);

// ---- the PDF itself, measured
const measure = file => python([`
import fitz, json, sys, collections
d = fitz.open(sys.argv[1]); out = []
for pg in d:
    xs = collections.Counter()
    for g in pg.get_drawings():
        r = g['rect']
        if 1.0 < r.width < 4.0 and abs(r.width - r.height) < 0.2: xs[(round((r.x0 + r.x1) / 2, 2), round((r.y0 + r.y1) / 2, 2))] += 1
    rows = collections.defaultdict(list)
    for (x, y) in xs: rows[y].append(x)
    gaps = collections.Counter()
    for y, v in rows.items():
        v.sort()
        for a, b in zip(v, v[1:]): gaps[round((b - a) * 25.4 / 72, 2)] += 1
    out.append({'marks': pg.get_text().count(sys.argv[2]), 'pitch': gaps.most_common(1)[0][0] if gaps else 0, 'w': round(pg.rect.width * 25.4 / 72), 'h': round(pg.rect.height * 25.4 / 72), 'text': pg.get_text()[:60]})
print(json.dumps(out))`, file, MARK]);
const pdfA = path.join(out, 'A0-planning-copy.pdf'); await page.pdf({ path: pdfA, preferCSSPageSize: true, printBackground: false });
pdf(pdfA, async file => { const pg = await measure(file);
console.log('     A0 pages: ' + pg.map(p => p.marks + ' marks, ' + JSON.stringify(p.text.replace(/\s+/g, ' ').slice(0, 40))).join(' | '));
is('A0 prints four board pages, then the lists', pg.length >= 5 && pg.slice(0, 4).every((p, i) => p.text.includes('Board ' + (i + 1) + ' of 4')) && /^\s*Planning copy/.test(pg[4].text), true);
is('every page is A4 upright', pg.every(p => p.w === 210 && p.h === 297), true);
pg.slice(0, 4).forEach((p, i) => { is('PDF board page ' + (i + 1) + ': 2.54 mm from hole to hole', p.pitch, 2.54); is('PDF board page ' + (i + 1) + ' carries the mark', p.marks > 5, true); });
is('every lists page has the mark once, at the top', pg.slice(4).every(p => p.marks === 1), true);
});

// ---- a project with problems: the checks print by level
await page.emulateMedia({ media: 'screen' });
await page.evaluate(() => { PL.setProject({ title: 'Faulty', boards: [{ name: 'Board 1', size: { tracks: 9, holes: 25 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }], strips: [], wires: [], netNames: {} }); });
await page.evaluate(() => PL.place('LED')); { const q = await page.evaluate(() => PL.xy('C5')); await page.mouse.click(q.x, q.y); }
const msgs = await page.evaluate(() => SBD.project.check(PL.state.model).messages.map(x => x.level + '|' + x.label + '|' + x.text));
is('the faulty board has problems', msgs.length > 0, true);
await page.click('#printbtn'); if (CHECK) is('the print box counts the problems', await page.locator('.pop[data-kind=print] .plist li').last().innerText(), 'Checks: ' + msgs.length + (msgs.length === 1 ? ' problem' : ' problems') + ' found');
await page.click('#pop [data-b=cancel]');
await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
is('the browser print key builds the print-out too', await page.locator('#printout .pp-board').count(), 1);
const probs = await page.evaluate(() => [...document.querySelectorAll('#printout .pp-probs li')].map(li => li.textContent));
if (CHECK) is('every problem prints', probs.length, msgs.length);
if (CHECK) is('worst first', JSON.stringify(probs.map(t => t.split('.')[0])), JSON.stringify(msgs.map(m => m.split('|')).sort((a, b) => a[0] - b[0]).map(m => m[1])));
is('with no name, the foot has none', await page.locator('#printout .pp-board .pp-foot').textContent(), 'Faulty · Printed ' + today + ' · Made with Plan Stripboard, mrstewartphysics.co.uk');

// ---- the biggest board fits upright.  A wider drawing is turned on its side; one too big even then is made smaller and says so.
await page.evaluate(() => PL.example()); await page.waitForFunction(() => PL.state.proj.boards.length === 4);
await page.evaluate(() => { const p = JSON.parse(PL.fileText()); p.title = 'Big'; p.boards[0].size = { tracks: 40, holes: 64 }; PL.setProject(p); });
await page.emulateMedia({ media: 'print' }); await page.evaluate(() => PL.buildPrint()); f = await facts();
const big = f.boards[0];
near('the biggest board is still 2.54 mm a hole', big.pitch, PX, 0.01);
is('it fits the page', (big.w <= 186.01) + '|' + (big.h <= 236.01), 'true|true');
const pdfB = path.join(out, 'big-board.pdf'); await page.pdf({ path: pdfB, preferCSSPageSize: true });
is('the biggest board prints upright at true size', big.turn + '|' + big.k, 'false|1');
pdf(pdfB, async file => { const pg = await measure(file);
is('big board PDF: 2.54 mm from hole to hole', pg[0].pitch, 2.54);
is('big board PDF carries the mark', pg[0].marks > 5, true);
is('big board: still one page for each board', pg.slice(0, 4).every(p => p.marks > 5) && pg[4].marks === 1, true);
});
await page.evaluate(() => { PL.pageRoom(150, 236); PL.buildPrint(); }); f = await facts();
is('with less room across, it is turned, not shrunk', f.boards[0].turn + '|' + f.boards[0].k, 'true|1');
near('turned: still 2.54 mm a hole', f.boards[0].pitch, PX, 0.01);
is('turned: it fits', (f.boards[0].w <= 150.01) + '|' + (f.boards[0].h <= 236.01) + '|' + /Turned on its side to fit the page\.$/.test(f.boards[0].head), 'true|true|true');
is('turned: the drawing stays inside its box', await page.evaluate(() => { const s = document.querySelector('#printout .pp-board'), a = s.querySelector('.pp-draw').getBoundingClientRect(), b = s.querySelector('.pp-draw svg').getBoundingClientRect(); return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1; }), true);
const pdfT = path.join(out, 'turned-board.pdf'); await page.pdf({ path: pdfT, preferCSSPageSize: true });
pdf(pdfT, async file => { const pg = await measure(file);
is('turned PDF: one page for each board, each with the mark', pg.slice(0, 4).every((p, i) => p.marks > 5 && p.text.includes('Board ' + (i + 1) + ' of 4')), true);
});
await page.evaluate(() => { PL.pageRoom(100, 150); PL.buildPrint(); }); f = await facts();
is('with too little room it is made smaller, and says so', (f.boards[0].k < 1) + '|' + /Printed at \d+% of real size, to fit the page\./.test(f.boards[0].head) + '|' + (f.boards[0].w <= 100.01) + '|' + (f.boards[0].h <= 150.01), 'true|true|true|true');
await page.evaluate(() => PL.pageRoom(186, 236));

// ---- to scale and enlarged, either side, one board or all (teacher, 22 Dec 2026)
const rule = file => python([`
import fitz, json, sys
out = []
for pg in fitz.open(sys.argv[1]):
    best = 0
    hit = pg.search_for('Check line: 50 mm')
    if hit:
        t = hit[0]
        for g in pg.get_drawings():
            for it in g['items']:
                if it[0] == 'l' and abs(it[1].y - it[2].y) < 0.05 and t.y0 - 6 < it[1].y < t.y1 + 6 and max(it[1].x, it[2].x) < t.x0: best = max(best, abs(it[1].x - it[2].x))
    out.append(round(best * 25.4 / 72, 2))
print(json.dumps(out))`, file]);
await page.emulateMedia({ media: 'screen' });
await page.click('#printbtn');
await page.click('.pop [data-f=pr-size][data-v=big]');
is('picking Enlarged keeps the box open and says so', (await page.locator('#pr-get').innerText()).replace(/\s+/g, ' '), /^What you will get 4 boards enlarged, component side \(4 pages\) .*\d(\.\d)? times real size, \d+ mm by \d+ mm/);
is('enlarged has no check line note', /check line/i.test(await page.locator('#pr-get').innerText()), false);
await page.click('.pop [data-f=pr-side][data-v=both]'); await page.click('.pop [data-f=pr-boards][data-v=this]');
is('both sides of this board is 2 pages', (await page.locator('#pr-get li').first().innerText()), '1 board enlarged, both sides (2 pages)');
is('the choosers are 44 px tall', await page.evaluate(() => Math.min(...[...document.querySelectorAll('.pop .seg button')].map(b => b.getBoundingClientRect().height)) >= 44), true);
await page.click('[data-p=pr-print]'); await page.emulateMedia({ media: 'print' }); f = await facts();
is('enlarged, both sides, this board: two board pages', f.boards.length, 2);
const sides = await page.evaluate(() => [...document.querySelectorAll('#printout .pp-board')].map(s => s.dataset.side + '|' + s.dataset.size).join(' '));
is('component side then copper side', sides, 'top|big copper|big');
console.log('     enlarged: ' + f.boards.map(b => b.k + ' x, ' + b.w.toFixed(0) + ' by ' + b.h.toFixed(0) + ' mm' + (b.turn ? ', turned' : '')).join(' | '));
is('enlarged fills the page: bigger than real size, inside the page', f.boards.every(b => b.k > 1.2 && b.w <= 186.01 && b.h <= 236.01) && f.boards.some(b => b.w > 180 || b.h > 230), true);
is('both sides are the same size, so one can be laid on the other', f.boards[0].k, f.boards[1].k);
is('enlarged heading says the size', f.boards[0].head, /Component side\. Enlarged: \d(\.\d)? times real size, \d+\.\d mm from hole to hole\./);
is('copper heading', f.boards[1].head, /Copper side, seen from below\. The faint shapes are the components on the other side\. Enlarged: /);
is('enlarged pages keep the mark', f.boards.every(b => b.marks > 5 && b.wmCovers), true);
const pdfE = path.join(out, 'enlarged-both.pdf'); await page.pdf({ path: pdfE, preferCSSPageSize: true });
const enlargedBy = f.boards[0].k;
pdf(pdfE, async file => { const [pg, rl] = await Promise.all([measure(file), rule(file)]);
near('enlarged PDF: hole pitch is 2.54 mm times the scale', pg[0].pitch, 2.54 * enlargedBy, 0.03);
is('enlarged PDF: no 50 mm line', rl.slice(0, 2).join('|'), '0|0');
});
const shadow = await page.evaluate(() => { const s = document.querySelectorAll('#printout .pp-board')[1]; return { n: +s.querySelector('[data-shadows]').dataset.shadows, ids: s.querySelectorAll('[data-shadowid]').length, links: s.querySelectorAll('[data-shadowlink]').length, joints: s.querySelectorAll('[data-joint]').length }; });
is('the printed copper side has a shadow and an ID for each part', shadow.n > 0 && shadow.ids === shadow.n && shadow.joints > 0, true);
// to scale, copper side, all boards: real size and the 50 mm line
await page.emulateMedia({ media: 'screen' }); await page.click('#printbtn');
is('the box remembers the last choice', await page.evaluate(() => ['pr-size', 'pr-side', 'pr-boards'].map(n => document.querySelector('.pop [data-f=' + n + '][aria-checked=true]').dataset.v).join('|')), 'big|both|this');
await page.click('.pop [data-f=pr-size][data-v=scale]'); await page.click('.pop [data-f=pr-side][data-v=copper]'); await page.click('.pop [data-f=pr-boards][data-v=all]');
await page.click('[data-p=pr-print]'); await page.emulateMedia({ media: 'print' }); f = await facts();
is('to scale, copper, all: four copper pages at scale 1', f.boards.length + '|' + f.boards.every(b => b.k === 1), '4|true');
const pdfC = path.join(out, 'scale-copper.pdf'); await page.pdf({ path: pdfC, preferCSSPageSize: true });
pdf(pdfC, async file => { const [pg, rl] = await Promise.all([measure(file), rule(file)]);
pg.slice(0, 4).forEach((p, i) => is('copper PDF page ' + (i + 1) + ': 2.54 mm from hole to hole', p.pitch, 2.54));
rl.slice(0, 4).forEach((v, i) => near('copper PDF page ' + (i + 1) + ': the check line is 50 mm', v, 50, 0.05));
is('each board is one page, with the line on it', pg.slice(0, 4).every((p, i) => p.marks > 5 && p.text.includes('Board ' + (i + 1) + ' of 4')), true);
});
await page.evaluate(() => { PL.printOpt.size = 'scale'; PL.printOpt.side = 'top'; PL.printOpt.boards = 'all'; });
console.log('     biggest board: ' + (big.turn ? 'turned' : 'upright') + ', ' + big.w.toFixed(0) + ' x ' + big.h.toFixed(0) + ' mm, scale ' + big.k);

// ---- Save the picture
await page.emulateMedia({ media: 'screen' });
// wait for the example itself: the project open before it can have four boards too
await page.evaluate(() => PL.example()); await page.waitForFunction(() => /^Light alarm/.test(PL.state.proj.title) && PL.state.proj.boards.length === 4); await page.evaluate(() => PL.openBoard(2));
await page.click('#printbtn');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-p=pr-pic]')]);
is('the picture file name', dl.suggestedFilename(), 'Light alarm (example) - Test Pupil - ' + day + ' - Sensor - Plan Stripboard.svg');
const pic = path.join(out, 'picture.svg'); await dl.saveAs(pic); const svg = fs.readFileSync(pic, 'utf8');
is('the picture is of the open board', /data-board="2"/.test(svg), true);
is('the picture carries the mark', svg.split(MARK).length - 1 > 3, true);
is('the picture is sound SVG with its own styles', await page.evaluate(t => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'); return !d.querySelector('parsererror') && d.documentElement.tagName === 'svg' && !!d.querySelector('style'); }, svg), true);
is('the hint says so', await page.evaluate(() => document.getElementById('hint').innerText), /Picture saved: Light alarm \(example\) - Test Pupil - \S+ - Sensor - Plan Stripboard\.svg/);

await Promise.all(later);
is('no console errors', log.join(' ; '), '');
console.log((bad ? 'FAILED ' + bad + ' of ' : 'ok  ') + n + ' print and rules checks' + '   (files in ' + out + ')');
await browser.close(); process.exit(bad ? 1 : 0);
