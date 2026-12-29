/* What every Plan Breadboard suite starts with: a browser, a page that keeps its errors, and is(). */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ready } from '../planner/enter.mjs';
export { ready };
export const here = path.dirname(fileURLToPath(import.meta.url));
export const json = f => JSON.parse(fs.readFileSync(path.join(here, f), 'utf8'));
export const pw = await import(process.env.PLAYWRIGHT || 'playwright');
export const url = process.argv[2], log = [];
export const browser = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, bad = 0;
export const is = (what, got, want) => { n++; const s = v => typeof v === 'string' ? v : JSON.stringify(v), ok = want instanceof RegExp ? want.test(s(got)) : s(got) === s(want); if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + s(got) + '\n   want ' + (want instanceof RegExp ? want : s(want))); } };
export async function open(opt = {}, from = browser) {
  const ctx = await from.newContext({ viewport: { width: 1280, height: 760 }, acceptDownloads: true, ...opt.ctx }), page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
  if (opt.storage) await page.addInitScript(o => { if (!sessionStorage.getItem('put')) { sessionStorage.setItem('put', '1'); for (const k in o) localStorage.setItem(k, o[k]); } }, opt.storage);
  await page.goto(url); if (!opt.raw) await ready(page);
  return page;
}
/* helpers for one page; holes are the engine's own refs (A = top minus rail, C = row j, L = row a, N = bottom plus rail) */
export function tools(page) {
  const ev = (f, a) => page.evaluate(f, a);
  const xy = r => ev(r => { const s = document.getElementById('pl-sheet'), b = s.getBoundingClientRect(); let q = PL.xy(r);
    if (q.x < b.left + 30 || q.x > b.right - 30 || q.y < b.top + 30 || q.y > b.bottom - 30) { s.scrollBy(q.x - (b.left + b.width / 2), q.y - (b.top + b.height / 2)); q = PL.xy(r); } return { x: q.x, y: q.y }; }, r);
  return { ev, xy,
    click: async r => { const q = await xy(r); await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); },
    parts: () => ev(() => PL.state.proj.boards[PL.state.board - 1].parts.map(x => [x.id, x.footprint, x.at, x.rot || 0].join(' ')).join('; ')),
    links: () => ev(() => PL.state.proj.boards[PL.state.board - 1].links.map(l => l.a + '-' + l.b).join('; ')),
    hint: () => ev(() => document.getElementById('hint').innerText.replace(/\s+/g, ' ').trim()),
    info: () => ev(() => document.getElementById('info').innerText.replace(/\s+/g, ' ').trim()) };
}
export async function done(what) { is('no console errors', log, []); console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} ${what}`); await browser.close(); process.exit(bad ? 1 : 0); }
