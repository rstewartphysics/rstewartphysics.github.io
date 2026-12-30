// Records the nine "How to use" clips from the planner itself, so they can be made again when it changes.
// On a Mac it encodes with encode.swift and sips; anywhere else with ffmpeg (set CHROME to the browser).
//   node test/planner/run.mjs --serve        (in another tab)
//   node tools/generators/planner-clips/record.mjs [names...]
// The check clip needs the page with the switch on: run.mjs --serve --check-on, then record.mjs check.  The others leave the button out,
// so they are true with it on or off.
// Writes assets/electronics/planner-clips/<name>.mp4 and <name>.jpg (the still shown before it plays).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '../../..'), OUT = path.join(ROOT, 'assets/electronics/planner-clips');
const url = 'http://127.0.0.1:8123/classes/electronics/board-planner-beta.html', VW = 1180, VH = 700, FPS = 15, W = 960, H = 540;
const A0 = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/boards/planner/light-alarm.json'), 'utf8'));
const proj = (...bs) => ({ app: 'board-planner', v: 1, title: 'My plan', name: '', boardType: 'stripboard', supply: null, strips: [], wires: [], netNames: {},
  boards: bs.map((b, i) => ({ name: ['Input', 'Output'][i], size: { tracks: 9, holes: 25 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [], ...b })) });
const res = (id, at) => ({ id, footprint: 'res-4', at, rot: 90, value: '330 Ω' }), led = (id, at, rot = 90) => ({ id, footprint: 'led-2', at, rot, value: 'red 5 mm', type: '5 mm' });
const cam = (x, y, w) => ({ x, y, w }), LEFT = cam(0, 0, 800), MID = cam(236, 44, 800), RIGHT = cam(380, 0, 800), ALL = cam(0, 0, VW);

const CLIPS = {
  place: { start: proj({}), cam: LEFT, async run(c) { await c.click('[data-part=Resistor]'); await c.hole('B8'); await c.wait(700); await c.click('[data-part=LED]'); await c.hole('F13'); await c.wait(900); } },
  change: { start: proj({ parts: [res('R1', 'B8')] }), cam: MID, async run(c) { await c.hole('B8'); await c.wait(400); await c.click('#actbar [data-a="legs+"]'); await c.wait(500); await c.click('#actbar [data-a=rotate]'); await c.wait(700); await c.click('#actbar [data-a=move]'); await c.hole('E12'); await c.wait(900); } },
  links: { start: proj({ parts: [{ id: 'IC1', footprint: 'dip-14', at: 'B12', rot: 0, value: '7408' }] }), cam: MID, async run(c) { await c.click('[data-t=link]'); await c.hole('A6'); await c.hole('D6'); await c.wait(500); await c.click('[data-t=cut]'); for (const h of ['B13', 'C13', 'D13']) await c.hole(h, 380); await c.wait(900); } },
  wire: { start: proj({ parts: [res('R1', 'C8')] }, { parts: [led('LED1', 'D14')] }), cam: cam(236, 0, 800), async run(c) { await c.click('[data-t=wire]'); await c.hole('C16'); await c.wait(500); await c.click('#pl-tab-2'); await c.wait(500); await c.hole('D8'); await c.wait(1300); } },
  track: { start: A0, board: 2, cam: MID, async run(c) { await c.hole('E12'); await c.wait(600); await c.pan(RIGHT, 900); await c.wait(1000); await c.click('#info [data-goto]'); await c.wait(1500); } },
  check: { start: { ...proj({ parts: [res('R1', 'A10'), led('LED1', 'D14', 0)], offBoard: [{ id: 'B1', kind: 'battery', value: '9 V', leads: [{ pin: '+', colour: 'red', at: 'A3' }, { pin: '-', colour: 'black', at: 'E3' }] }] }), supply: 9 }, cam: RIGHT,
    async run(c) { await c.click('#checkbtn'); await c.wait(1100); await c.click('#info .prob'); await c.wait(900); await c.click('#actbar [data-a=rotate]'); await c.wait(1900); } },
  'all-boards': { start: A0, cam: ALL, async run(c) { await c.click('#pl-tab-all'); await c.wait(800); await c.drag([900, 330], [300, 330], 1500); await c.wait(500); await c.click('#zoom [data-z=fit]'); await c.wait(1300); await c.click('#pl-strip [data-board="3"]'); await c.wait(1000); } },
  room: { start: A0, board: 4, cam: ALL, async run(c) { await c.click('.fold[data-fold=pal]'); await c.wait(900); await c.click('.fold[data-fold=info]'); await c.wait(1200); await c.click('.fold[data-fold=pal]'); await c.wait(1000); } },
  print: { start: A0, board: 4, cam: cam(190, 0, 800), async run(c) { await c.click('#printbtn'); await c.wait(900); await c.click('.pop [data-f=pr-size][data-v=big]'); await c.wait(800); await c.click('.pop [data-f=pr-side][data-v=both]'); await c.wait(800); await c.click('.pop [data-f=pr-boards][data-v=this]'); await c.wait(1400); } },
};
const want = process.argv.slice(2), names = Object.keys(CLIPS).filter(n => want.length ? want.includes(n) : n !== 'check'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-')), enc = path.join(tmp, 'encode');
fs.mkdirSync(OUT, { recursive: true }); const MAC = process.platform === 'darwin'; if (MAC) execFileSync('swiftc', ['-O', path.join(here, 'encode.swift'), '-o', enc]);
const browser = await chromium.launch(process.env.CHROME || MAC ? { executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' } : {});

async function record(name) {
  const clip = CLIPS[name], dir = path.join(tmp, name); fs.mkdirSync(dir);
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1.5, colorScheme: 'light' }); page.setDefaultTimeout(8000);
  await page.goto(url); await page.waitForSelector('body[data-ready]'); await page.addStyleTag({ content: '.tools .nocheck' + (name === 'check' ? '' : ',#checkbtn') + '{ visibility:hidden }' }); await page.click('#news-go'); await page.check('#agree'); await page.click('#rules-go'); await page.click('#how-go');
  await page.evaluate(([p, b]) => { PL.setProject(p); PL.openBoard(b); PL.fold('info', true); if (document.activeElement) document.activeElement.blur(); }, [clip.start, clip.board || 1]);
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'clip-pointer'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none';
    d.innerHTML = '<i style="position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:rgba(255,140,0,.45);border:2px solid #b45309;box-sizing:border-box;opacity:0"></i><svg width="30" height="36" viewBox="0 0 20 24" style="position:absolute;left:0;top:0"><path d="M1 1v18l4.7-4.4L8.7 22l3.4-1.4-3-7.2H16z" fill="#10223a" stroke="#fff" stroke-width="1.6"/></svg>'; document.body.appendChild(d); });
  let n = 0, x = 560, y = 520, view = { ...clip.cam }, ring = 0;
  const frame = async () => {
    await page.evaluate(([x, y, o]) => { const d = document.getElementById('clip-pointer'); d.style.transform = `translate(${x}px,${y}px)`; d.firstElementChild.style.opacity = o; }, [x, y, ring]);
    const h = view.w * 9 / 16, top = Math.min(view.y, VH - h);
    await page.screenshot({ path: path.join(dir, String(n++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92, clip: { x: view.x, y: top, width: view.w, height: h } });
  };
  const ease = t => t * t * (3 - 2 * t), frames = ms => Math.max(1, Math.round(ms / 1000 * FPS));
  const glide = async (tx, ty, ms) => { const x0 = x, y0 = y, k = frames(ms); for (let i = 1; i <= k; i++) { x = x0 + (tx - x0) * ease(i / k); y = y0 + (ty - y0) * ease(i / k); await page.mouse.move(x, y); await frame(); } };
  const press = async () => { ring = 1; await frame(); await page.mouse.down(); await page.mouse.up(); await frame(); ring = .5; await frame(); ring = 0; };
  const c = {
    wait: async ms => { for (let i = frames(ms); i > 0; i--) await frame(); },
    to: async (tx, ty, ms) => { await glide(tx, ty, ms || Math.min(1100, 350 + Math.hypot(tx - x, ty - y) * 1.1)); await c.wait(150); await press(); },
    click: async q => { const b = await page.locator(q).first().boundingBox(); await c.to(b.x + Math.min(b.width / 2, 200), b.y + Math.min(b.height / 2, 60)); await c.wait(250); },
    hole: async (r, ms) => { const q = await page.evaluate(r => PL.xy(r), r); await c.to(q.x, q.y, ms); await c.wait(200); },
    pan: async (to, ms) => { const f = { ...view }, k = frames(ms); for (let i = 1; i <= k; i++) { const t = ease(i / k); view = { x: f.x + (to.x - f.x) * t, y: f.y + (to.y - f.y) * t, w: f.w + (to.w - f.w) * t }; await frame(); } },
    drag: async (a, b, ms) => { await glide(...a, 700); ring = .8; await page.mouse.down(); await glide(...b, ms); await page.mouse.up(); ring = 0; await frame(); },
  };
  await c.wait(500); await clip.run(c);
  // encoded in the temporary folder: the encoder leaves scratch files beside its output
  const made = path.join(tmp, name + '.mp4'), mp4 = path.join(OUT, name + '.mp4'); if (MAC) execFileSync(enc, [dir, made, W, H, FPS].map(String));
  else execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-vf', `scale=${W}:${H}:flags=lanczos:out_range=tv,setsar=1,format=yuv420p`, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-b:v', '310k', '-maxrate', '900k', '-bufsize', '1800k', '-movflags', '+faststart', made]);
  fs.copyFileSync(made, mp4);
  // the still is the frame three quarters of the way through: something has happened by then
  const still = path.join(dir, String(Math.floor(n * .75)).padStart(5, '0') + '.jpg'), jpg = path.join(OUT, name + '.jpg');
  if (MAC) execFileSync('sips', ['-Z', String(W), '-s', 'formatOptions', '70', still, '--out', jpg], { stdio: 'ignore' });
  else execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', still, '-vf', `scale=${W}:${H}:flags=lanczos`, '-q:v', '4', jpg]);
  console.log(`${name}: ${(n / FPS).toFixed(1)} s, ${(fs.statSync(mp4).size / 1024).toFixed(0)} KB, ends "${await page.evaluate(() => document.getElementById('hint').innerText.replace(/\s+/g, ' ').slice(0, 90))}"`);
  await page.close();
}
for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map(n => record(n).catch(e => { console.log('FAILED ' + n + ': ' + e.message.split('\n')[0]); process.exitCode = 1; })));
await browser.close();
if (process.env.KEEP) console.log('frames in ' + tmp); else fs.rmSync(tmp, { recursive: true });
