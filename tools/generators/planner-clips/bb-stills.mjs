// The still pictures in How to use Plan Breadboard: assets/electronics/planner-clips/bb-*.jpg, 960 x 540.
//   node test/planner/run.mjs --serve      then, in another window
//   node tools/generators/planner-clips/bb-stills.mjs
// Each is the real page, so take them again when the page changes.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), out = path.join(root, 'assets/electronics/planner-clips');
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright'), { open } = await import(path.join(root, 'test/planner/enter.mjs'));
const EX = JSON.parse(fs.readFileSync(path.join(root, 'assets/boards/planner/breadboard-light-alarm.json'), 'utf8')), copy = f => { const p = JSON.parse(JSON.stringify(EX)); p.title = 'Light alarm'; f(p.boards[0]); return p; };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), page = await browser.newPage({ viewport: { width: 1120, height: 630 }, deviceScaleFactor: 1.5 });
await open(page, 'http://127.0.0.1:8123/classes/electronics/breadboard-planner-beta.html');
const on = await page.locator('#checkbtn').count(); await page.addStyleTag({ content: '.tools .nocheck' + (on ? '' : ',#checkbtn') + '{ visibility:hidden }' });      // bb-check needs run.mjs --serve --check-on
const click = async r => { const q = await page.evaluate(r => PL.xy(r), r); await page.mouse.click(q.x, q.y); await page.mouse.move(600, 118); }, load = async p => { await page.evaluate(p => PL.setProject(p), p); await page.click('#zoom [data-z=fit]'); }, bare = b => { b.offBoard = []; b.testpoints = []; };
const shot = async name => { const png = path.join(out, 'bb-' + name + '.png'); await page.mouse.move(600, 118); await page.evaluate(() => { PL.state.cur = null; PL.render(true); }); await page.waitForTimeout(150); await page.screenshot({ path: png });
  execFileSync('python3', ['-c', "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').resize((960, 540), Image.LANCZOS).save(sys.argv[2], quality=62, optimize=True, progressive=True)", png, png.replace('.png', '.jpg')]); fs.rmSync(png); console.log(name, Math.round(fs.statSync(png.replace('.png', '.jpg')).size / 1024) + ' KB'); };
await load(copy(b => { bare(b); b.parts = [{ id: 'R1', footprint: 'res-4', at: 'E8', rot: 0, value: '330 \u03a9' }, { id: 'LED1', footprint: 'led-2', at: 'F11', rot: 0, value: 'red 5 mm', type: '5 mm' }]; b.links = []; })); await shot('place');
await page.keyboard.press('['); await page.click('#zoom [data-z=fit]');      // the other four show the board and Details, so the parts are bigger
await click('E8'); await shot('change');
await load(copy(bare)); await shot('jumpers');
await load(copy(() => {})); await click('F4'); await shot('column');
if (on) { await load(copy(b => { const r = b.parts.find(x => x.id === 'R1'); r.at = 'H15'; r.rot = 90; })); await page.click('#checkbtn'); await page.click('#info [data-prob="0"]'); await page.mouse.move(600, 118); await shot('check'); }
await browser.close();
