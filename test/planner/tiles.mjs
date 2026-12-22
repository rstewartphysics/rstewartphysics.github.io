// Every tile in Components: the symbol's ink stays inside its tile and clear of its label.
//   node test/planner/tiles.mjs <page url> [chromium|webkit]
import { ready } from './enter.mjs';
const pw = await import(process.env.PLAYWRIGHT || 'playwright');
const which = process.argv[3] || 'chromium';
const browser = await pw[which].launch(which === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let n = 0, bad = 0;
for (const vp of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(process.argv[2]); await ready(page);
  await page.evaluate(() => { var s = document.querySelector('[data-fold="pal"][aria-expanded="false"]'); if (s) s.click(); });
  await page.evaluate(() => document.querySelectorAll('#palpanel .grp').forEach(g => g.setAttribute('data-open', '')));
  const rows = await page.evaluate(() => [].map.call(document.querySelectorAll('#palpanel [data-part]'), b => {
    const svg = b.querySelector('.sym svg'), lab = b.querySelector(':scope > span:not(.sym)'), R = e => e.getBoundingClientRect();
    if (!svg) return { name: b.dataset.part, none: true };
    // the ink: every drawn shape, in screen px
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    svg.querySelectorAll('path,polyline,polygon,circle,rect,line,text,ellipse').forEach(e => { const r = R(e); if (!r.width && !r.height) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
    const t = R(b), l = R(lab), recent = !!b.closest('.recent');
    return { name: b.dataset.part, recent, ink: [x0, y0, x1, y1].map(Math.round), inTile: x0 >= t.left - 0.5 && x1 <= t.right + 0.5 && y0 >= t.top - 0.5 && y1 <= t.bottom + 0.5,
      overLabel: !(x1 <= l.left + 0.5 || x0 >= l.right - 0.5 || y1 <= l.top + 0.5 || y0 >= l.bottom - 0.5), font: parseFloat(getComputedStyle(lab).fontSize) };
  }));
  for (const r of rows) {
    n++;
    if (r.none) continue;
    if (!r.inTile || r.overLabel || r.font < 14) { bad++; console.log(`FAIL ${which} ${vp.width}: ${r.recent ? 'recent ' : ''}${r.name} ${!r.inTile ? 'symbol leaves its tile ' : ''}${r.overLabel ? 'symbol over its label ' : ''}${r.font < 14 ? 'label under 14 px' : ''} ink ${r.ink}`); }
  }
  await page.close();
}
console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} tile checks (${which})`);
await browser.close(); process.exit(bad ? 1 : 0);
