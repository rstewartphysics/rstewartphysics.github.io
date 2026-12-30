// The rules box, the planning copy (measured in the PDF) and Save the picture.
//   node test/planner/run.mjs --page breadboard-planner-beta.html print
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { open, tools, is, done, json, ready } from './kit.mjs'; import { checkOn } from '../planner/enter.mjs';
const page = await open({ raw: true }), { ev } = tools(page), out = process.env.OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'bb-print-')); await page.waitForSelector('body[data-ready]');
is('the opening note is about breadboard', await page.locator('.pop[data-kind=news]').innerText(), /^(?![\s\S]*(stripboard|copper|track|\bcut))[\s\S]*What's new in Plan Breadboard/i); is('the note fits with no scrolling', await page.evaluate(() => { const e = document.getElementById('pop'); return e.scrollHeight <= e.clientHeight; }), true); await page.click('#news-go');
const box = page.locator('.pop[data-kind=rules]'); is('the rules box shows on open', await box.isVisible(), true); is('three rules: no hand-in rule for a practical activity', await box.locator('ol li').count(), 3);
is('it does not talk about the practical activity or stripboard', await box.innerText(), /^(?![\s\S]*(practical activity|stripboard))/i); is('it says Beta', await box.locator('.betatag').innerText(), 'Beta'); is('Start planning waits for the tick', await page.locator('#rules-go').isDisabled(), true);
await ready(page); await ev(p => PL.setProject(p), json('projects/two-switches.json'));
await page.click('#printbtn'); const pop = page.locator('.pop[data-kind=print]'); is('no side to choose', await pop.locator('[data-f=pr-side]').count(), 0); is('it says the size', await pop.innerText(), /84 mm by \d+ mm|\d+ mm by \d+ mm/); is('it says the mark', await pop.innerText(), /Every page says "Planning copy, not for hand-in"/);
await page.fill('#pr-name', 'Test Pupil'); await page.evaluate(() => { window.print = () => {}; }); await page.click('[data-p=pr-print]');
await page.emulateMedia({ media: 'print' });
const heads = await ev(() => [...document.querySelectorAll('#printout .pp-head')].map(h => h.textContent)); is('a page for each board, named by size', heads.join(' | '), /Half board, 30 columns.*\|.*Full board, 63 columns/); is('no side in the heading', heads.join(' '), /^(?!.*side\.)/i);
is('made with this tool', await ev(() => document.querySelector('#printout .pp-foot').textContent), /Test Pupil .* Made with Plan Breadboard, mrstewartphysics\.co\.uk$/);
is('the lists', await ev(() => [...document.querySelectorAll('#printout .pp-lists h2')].map(h => h.textContent).join('|')), 'Components|Jumper wires|Connections|Wires between boards|Testing|' + (await checkOn(page, 'the printed list of problems') ? 'Checks' : 'Before you use the board'));
is('no stripboard words in print', await ev(() => (document.getElementById('printout').textContent.match(/\b(tracks?|copper|links?|cuts?|stripboard|solder|component side)\b/gi) || []).join()), '');
const pdf = path.join(out, 'two.pdf'); await page.pdf({ path: pdf, preferCSSPageSize: true });
const m = JSON.parse(execFileSync('python3', ['-c', `
import fitz, json, sys, collections
o = []
for pg in fitz.open(sys.argv[1]):
    # the gaps between number labels one row of holes apart: 5 columns on is 12.70 mm
    w = [x for x in pg.get_text('words') if x[4] in ('10', '15')]; a = sorted((round((x[0] + x[2]) / 2, 2), round((x[1] + x[3]) / 2, 2), x[4]) for x in w)
    t = [p for p in a if p[2] == '10']; f = [p for p in a if p[2] == '15']; best = None
    for p in t:
        for q in f:
            d = ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** .5 * 25.4 / 72
            if (abs(p[1] - q[1]) < .5 or abs(p[0] - q[0]) < .5) and (best is None or abs(d - 12.7) < abs(best - 12.7)): best = d
    o.append({'five': best, 'w': round(pg.rect.width * 25.4 / 72), 'h': round(pg.rect.height * 25.4 / 72), 'marks': pg.get_text().count('Planning copy, not for hand-in')})
print(json.dumps(o))`, pdf]).toString());
is('A4 upright', m.every(p => p.w === 210 && p.h === 297), true); is('every page has the mark', m.every(p => p.marks > 0), true); is('two board pages, then the lists', m.length >= 3, true);
for (const i of [0, 1]) is('board ' + (i + 1) + ' prints at real size: five columns are 12.7 mm', Math.abs(m[i].five - 12.7) < 0.12, true);
await page.emulateMedia({ media: 'screen' }); await page.click('#printbtn'); await page.click('.pop[data-kind=print] [data-f=pr-size][data-v=big], .pop[data-kind=print] [data-f=pr-size]:not([data-v=scale])'); is('Enlarged says so', await pop.innerText(), /enlarged/i);
const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.pop[data-kind=print] button', { hasText: 'Save the picture' }).click()]); const svg = path.join(out, 'p.svg'); await dl.saveAs(svg);
is('the picture is named for the tool', dl.suggestedFilename(), / - Breadboard Planner\.svg$/); is('it is a drawing of the board', fs.readFileSync(svg, 'utf8'), /^<svg[\s\S]*<\/svg>\s*$/);
if (!process.env.OUT) fs.rmSync(out, { recursive: true }); await done('print and rules checks');
