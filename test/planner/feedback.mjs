// The feedback round of 22 Dec 2026: folding sidebars, option choosers, the All boards strip and the copper-side shadows.
// (Tile symbols are in tiles.mjs; print sizes are in print.mjs.)
//   node test/planner/feedback.mjs <page url> [chromium|webkit]
// EXTRA=<folder of saved planner files> also runs the All boards checks on every file in it.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ready, checkOn } from './enter.mjs';
const pw = await import(process.env.PLAYWRIGHT || 'playwright');
const url = process.argv[2], which = process.argv[3] || 'chromium';
const browser = await pw[which].launch(which === 'chromium' && process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const here = path.dirname(fileURLToPath(import.meta.url));
const A0 = JSON.parse(fs.readFileSync(path.join(here, 'projects', 'A0.json'), 'utf8'));
let n = 0, bad = 0; const log = [];
const is = (what, got, want) => { n++; const ok = want instanceof RegExp ? want.test(got) : got === want; if (!ok) { bad++; console.log('FAIL ' + what + '\n   got  ' + got + '\n   want ' + want); } };
const open = async (w, h, scheme = 'light', touch = false) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
  await page.goto(url); await ready(page); await page.evaluate(p => PL.setProject(p), A0); await page.waitForTimeout(150);
  return page;
};
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, shown: getComputedStyle(e).display !== 'none' && r.width > 0 }; }, sel);
const folds = page => page.evaluate(() => document.body.dataset.pal + '|' + document.body.dataset.info);
const small = page => page.evaluate(() => { const out = [];
  document.querySelectorAll('.fold, .seg button, .sw, .stp button, .colbtn, #info .btn, #actbar button, #zoom button, .swpop button, .hint button').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push((e.className || e.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
  return out.join(', '); });
const tiny = page => page.evaluate(() => { const out = [];
  document.querySelectorAll('.fold span, .seg button span, .seg small, .ch > b, .ch .now, .stp, .getbox li, #info .body, .hint, .help-t, .lead2 *').forEach(e => { if (!e.getClientRects().length) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 14) out.push((e.className || e.tagName) + ' ' + f); });
  return [...new Set(out)].join(', '); });

// ---------------------------------------------------------------- 1. sidebars fold away
let page = await open(1440, 900);
is('wide: both panels open at first', await folds(page), 'on|on');
const w0 = (await box(page, '#pl-sheet')).w;
for (const k of ['pal', 'info']) { const f = await box(page, `.fold[data-fold=${k}]`); is(k + ' strip is on screen, 44 px or more', f.shown && f.w >= 44 && f.h >= 44, true); }
await page.click('.fold[data-fold=pal]');
is('the Components strip folds its panel', (await folds(page)) + '|' + (await box(page, '.palette')).shown + '|' + await page.getAttribute('.fold[data-fold=pal]', 'aria-expanded'), 'off|on|false|false');
is('its strip stays, with its name', (await box(page, '.fold[data-fold=pal]')).shown + '|' + await page.locator('.fold[data-fold=pal] span').innerText(), 'true|Components');
const w1 = (await box(page, '#pl-sheet')).w; is('the board takes the space', w1 > w0 + 180, true);
is('the strip says what it will do', await page.getAttribute('.fold[data-fold=pal]', 'aria-label'), 'Show Components (key [)');
await page.keyboard.press(']'); is('key ] folds Details', await folds(page), 'off|off');
is('with both folded the board has nearly the whole width', (await box(page, '#pl-sheet')).w > 1440 - 88 - 40, true);
await page.reload(); await ready(page);
is('the choice is remembered', await folds(page), 'off|off');
await page.focus('.fold[data-fold=info]'); await page.keyboard.press('Enter'); is('Enter on the strip opens it', await folds(page), 'off|on');
await page.keyboard.press('/'); is('key / opens Components and goes to the search box', (await folds(page)) + '|' + await page.evaluate(() => document.activeElement.id || document.activeElement.className), /^on\|on\|/);
if (await checkOn(page, 'the check opens the Details panel')) { await page.keyboard.press('Escape'); await page.click('.fold[data-fold=info]'); await page.click('#checkbtn');
is('Check my board opens the panel to show its list', (await folds(page)).split('|')[1] + '|' + await page.locator('#ptabs [role=tab][aria-selected=true]').innerText(), 'on|Checks');
is('that does not change what is remembered', await page.evaluate(() => JSON.parse(localStorage.getItem('el-sbd-ui-v1')).info), false); }
is('no small buttons (wide)', await small(page), ''); is('no small text (wide)', await tiny(page), '');
await page.context().close();

// iPad landscape (fault 3: a panel sat over the board) and portrait (fault 4: the page was too wide)
for (const [w, h] of [[1024, 768], [820, 1180]]) {
  page = await open(w, h, 'light', true);
  is(w + ': both panels start folded', await folds(page), 'off|off');
  const sheet = await box(page, '#pl-sheet'), fp = await box(page, '.fold[data-fold=pal]'), fi = await box(page, '.fold[data-fold=info]');
  is(w + ': the board sits between the two strips, nothing over it', sheet.x >= fp.r - 1 && sheet.r <= fi.x + 1 && sheet.w > w - 88 - 40, true);
  is(w + ': the page is no wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth), true);
  is(w + ': the board tools are inside the screen', await page.evaluate(() => [...document.querySelectorAll('#stagehead button, .tools button, #zoom button')].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth); })), true);
  await page.click('.fold[data-fold=pal]'); is(w + ': Components opens over the board', (await folds(page)) + '|' + ((await box(page, '.palette')).r > (await box(page, '#pl-sheet')).x), 'on|off|true');
  await page.click('.fold[data-fold=info]'); is(w + ': opening Details closes Components', await folds(page), 'off|on');
  await page.click('.fold[data-fold=pal]'); await page.locator('.palette [data-part]').first().click();
  is(w + ': picking a part folds the panel off the board', (await folds(page)) + '|' + await page.evaluate(() => !!PL.state.tool), 'off|off|true');
  await page.keyboard.press('Escape');
  is(w + ': nothing remembered from a narrow screen', await page.evaluate(() => localStorage.getItem('el-sbd-ui-v1')), null);
  is('no small buttons (' + w + ')', await small(page), '');
  await page.context().close();
}

// ---------------------------------------------------------------- 3. option choosers
page = await open(1440, 900);
const mid = async (sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const LB = A0.boards.findIndex(b => b.links.length && b.parts.some(x => x.footprint !== 'term-1')); await page.click('#pl-tab-' + (LB + 1));
const link0 = await page.evaluate(i => { const l = PL.state.proj.boards[i].links[0]; const a = PL.xy(l.a), b = PL.xy(l.b); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, was: l.colour || 'blue' }; }, LB);
await page.mouse.click(link0.x, link0.y);
is('picking a link shows colour swatches, not a list', await page.evaluate(() => document.querySelectorAll('#info select').length + '|' + document.querySelectorAll('#info .sw[role=radio]').length + '|' + document.querySelector('#info .sw[aria-checked=true]').dataset.v), '0|11|' + link0.was);
await page.click('#actbar [data-colpop]');
is('the bar beside the link has a Colour button that opens the swatches', await page.locator('.swpop .sw').count(), 11);
await page.click('.swpop .sw[data-v=purple]');
is('a swatch there changes the link', await page.evaluate(() => PL.state.proj.boards[PL.state.board - 1].links[0].colour + '|' + !!document.querySelector('.swpop')), 'purple|false');
await page.focus('#info .sw[aria-checked=true]'); await page.keyboard.press('ArrowRight');
is('arrow keys move along the swatches', await page.evaluate(() => PL.state.proj.boards[PL.state.board - 1].links[0].colour + '|' + document.activeElement.dataset.v), 'pink|pink');
await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z');
is('undo puts the colour back', await page.evaluate(() => PL.state.proj.boards[PL.state.board - 1].links[0].colour || 'blue'), link0.was);
await page.keyboard.press('Escape');
// the body of a part picks the part (fault 5)
const bodyId = await page.evaluate(() => { const hs = PL.hits(); for (const g of document.querySelectorAll('#pl-board [data-body]')) { const r = g.getBoundingClientRect();
  for (let x = r.left + 3; x < r.right; x += 4) for (let y = r.top + 3; y < r.bottom; y += 4) { const e = document.elementFromPoint(x, y); if (e && e.closest('[data-body]') === g) { window.__pt = { x, y }; return g.getAttribute('data-body'); } } } });
await page.mouse.click(...Object.values(await page.evaluate(() => window.__pt)));
is('a tap on a part body picks the part', await page.evaluate(() => PL.state.sel && PL.state.sel.id), bodyId);
await page.keyboard.press('Escape');
const ring = await page.evaluate(() => { const e = document.querySelector('#pl-board [data-wire]'); return e && { n: e.getAttribute('data-wire'), pad: e.getAttribute('data-wirepad') }; });
await page.locator('#pl-board [data-wire]').first().scrollIntoViewIfNeeded(); await page.locator('#pl-board [data-wire]').first().click({ force: true });
is('a tap on a wire number picks that wire end', await page.evaluate(() => PL.state.sel && PL.state.sel.id), ring.pad);
is('Details names the wire', await page.locator('#info h2').first().innerText(), 'Wire ' + ring.n);
is('the wire has colour swatches and a way to its other end', await page.evaluate(() => document.querySelectorAll('#info .sw').length + '|' + !!document.querySelector('#info [data-goto]')), '11|true');
await page.click('#info [data-goto]');
is('Go to the other end opens the other board with that end picked', await page.evaluate(b => (PL.state.board !== b) + '|' + (PL.state.sel && PL.state.sel.t), LB + 1), 'true|part');
await page.keyboard.press('Escape'); await page.click('#pl-tab-' + (LB + 1));
// placing: the kind of part is a row of buttons
await page.evaluate(() => PL.place('Preset'));
is('the kinds of a part are buttons', await page.evaluate(() => document.querySelectorAll('#hint select').length + '|' + (document.querySelectorAll('#hint [data-f="pl-type"]').length > 1)), '0|true');
await page.locator('#hint [data-f="pl-type"]').nth(1).click();
is('picking a kind marks it', await page.locator('#hint [data-f="pl-type"]').nth(1).getAttribute('aria-checked'), 'true');
await page.keyboard.press('Escape');
await page.click('[data-t=link]');
is('the link tool shows its colour in the hint and in Details', await page.evaluate(() => !!document.querySelector('#hint [data-colpop]') + '|' + document.querySelectorAll('#info .sw').length), 'true|11');
await page.keyboard.press('Escape');
await page.click('#boardbtn');
is('board size is three buttons and two steppers', await page.evaluate(() => document.querySelectorAll('.pop [name=bs-size]').length + '|' + document.querySelectorAll('.pop select').length), '3|0');
await page.click('.pop [name=bs-size][value=own]'); const h0 = +await page.inputValue('#bs-h'); await page.click('.pop .stp [data-step="1"] >> nth=1');
is('the + button adds one hole', +await page.inputValue('#bs-h'), h0 + 1);
is('no small buttons (choosers)', await small(page), ''); is('no small text (choosers)', await tiny(page), '');
await page.keyboard.press('Escape');

// a link keeps the colour picked: it does not turn red on +V or black on 0 V (teacher, 22 Dec 2026)
const rail = await page.evaluate(() => { const B = PL.state.model.boards[PL.state.board - 1], used = PL.hits(), m = PL.state.model;
  for (let c = 1; c <= B.cols; c++) { let p = null, f = null; for (let r = 0; r < B.rows; r++) { const h = SBD.hid({ r, c }), ref = SBD.ref({ r, c }); if (used[h] || B.top.cuts.has(h)) continue; const n = m.netAt(PL.state.board, ref); if (n && n.kind === 'pos' && !p) p = ref; else if (!n && !f) f = ref; } if (p && f) return [p, f]; } return null; });
if (rail) { await page.click('[data-t=link]'); await page.click('#info .sw[data-v=green]'); for (const r of rail) { const q = await page.evaluate(r => PL.xy(r), r); await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); }
  is('a green link put on +V stays green', await page.evaluate(() => PL.state.proj.boards[PL.state.board - 1].links.slice(-1)[0].colour), 'green');
  is('the help line no longer says a link turns red', /turns red/.test(await page.locator('#info').innerText()), false);
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); } else is('a +V track with a free hole for the link colour check', 'none', 'found');
// How to use: the four rules, the assessment notes and the two sheets
await page.click('#howtobtn');
is('How to use has the four stripboard rules', await page.evaluate(() => { const h = [...document.querySelectorAll('#howto h3')].find(x => x.textContent === 'Four rules that hold on every stripboard'); return h ? h.nextElementSibling.querySelectorAll('li').length : 0; }), 4);
is('How to use says what the assessment is looking for', await page.evaluate(() => { const h = [...document.querySelectorAll('#howto h3')].find(x => x.textContent === 'What the assessment is looking for'); return h ? h.nextElementSibling.textContent.slice(0, 40) : ''; }), 'This planner does not give you a mark. Y');
is('the two sheet links', await page.evaluate(() => [...document.querySelectorAll('#howto .sheets a')].map(a => a.getAttribute('href') + ' ' + (a.getBoundingClientRect().height >= 44) + ' ' + a.target).join(' | ')), '/classes/electronics/stripboard-planning-sheet.html true _blank | /assets/electronics/datasheets/n5-practical-electronics-data-sheet-2025.pdf true _blank');
for (const h of ['/classes/electronics/stripboard-planning-sheet.html', '/assets/electronics/datasheets/n5-practical-electronics-data-sheet-2025.pdf']) is(h + ' is there', (await page.request.get(new URL(h, url).href)).status(), 200);
await page.keyboard.press('Escape');

// ---------------------------------------------------------------- 5. copper side shows the parts
const tops = await page.evaluate(() => { const o = {}; PL.state.proj.boards[PL.state.board - 1].parts.forEach(x => { if (x.footprint !== 'term-1') o[x.id] = PL.xy(x.at).x; }); return o; });
await page.click('#flipbtn');
const cu = await page.evaluate(() => { const svg = document.querySelector('#pl-board svg'), g = svg.querySelector('[data-shadows]'), kids = [...svg.children];
  const ids = {}; svg.querySelectorAll('[data-shadowid]').forEach(t => { const r = t.getBoundingClientRect(); ids[t.getAttribute('data-shadowid')] = { x: r.left + r.width / 2, text: t.textContent }; });
  const b = svg.getBoundingClientRect(), s = g.getBoundingClientRect();
  return { n: +g.dataset.shadows, bodies: g.querySelectorAll('[data-body]').length, links: g.querySelectorAll('[data-shadowlink]').length, want: PL.state.proj.boards[PL.state.board - 1].links.length, ids, faint: +g.getAttribute('opacity'),
    after: kids.indexOf(g) < kids.findIndex(k => k.hasAttribute('data-joint')) && kids.indexOf(g) < kids.findIndex(k => k.hasAttribute('data-ccut') || k.tagName === 'circle'),
    inside: s.left >= b.left - 1 && s.right <= b.right + 1, mid: b.left + b.width / 2, label: document.getElementById('pl-board').getAttribute('aria-label') }; });
is('each part has a shadow and an ID', cu.n > 0 && cu.bodies >= cu.n && Object.keys(cu.ids).length === cu.n, true);
is('each link shows as a faint line', cu.links, cu.want);
is('the shadows are faint and under the copper marks', (cu.faint < 0.5) + '|' + cu.after + '|' + cu.inside, 'true|true|true');
is('the IDs read the right way round', Object.keys(cu.ids).every(k => cu.ids[k].text === k), true);
const ids = Object.keys(tops).sort((a, b) => tops[a] - tops[b]);
is('the parts are mirrored left to right', ids.length < 2 || cu.ids[ids[0]].x > cu.ids[ids[ids.length - 1]].x, true);
is('the label says so', cu.label, /copper side, seen from below\. \d+ solder joints, \d+ track cuts\. Each component shows through as a faint shadow with its ID\.$/);
const before = await page.evaluate(() => JSON.stringify(PL.state.proj)); const j = await mid('#pl-board [data-joint]'); await page.mouse.click(j.x, j.y);
is('nothing can be picked or changed on the copper side', await page.evaluate(b => (JSON.stringify(PL.state.proj) === b) + '|' + PL.state.sel, before), 'true|null');
await page.click('#flipbtn');

// ---------------------------------------------------------------- 4. All boards: one strip
const strip = async (name, proj) => {
  if (proj) { await page.evaluate(p => PL.setProject(p), proj); await page.waitForTimeout(150); }
  const was = await folds(page);
  await page.click('#pl-tab-all'); await page.waitForTimeout(100);
  const f = await page.evaluate(() => { const svg = document.querySelector('#under svg[data-strip-view]'), sh = document.getElementById('pl-sheet').getBoundingClientRect(), m = PL.state.model;
    const bs = [...svg.querySelectorAll('svg[data-board]')].map(b => { const r = b.getBoundingClientRect(); return { i: +b.getAttribute('data-board'), x: r.left, r: r.right, y: r.top, h: r.height }; });
    const s = svg.getBoundingClientRect();
    return { boards: bs, n: m.boards.length, wires: new Set([...svg.querySelectorAll('[data-stripwire]')].map(e => e.getAttribute('data-stripwire'))).size, want: PL.state.proj.wires.length, strips: svg.querySelectorAll('[data-strip]').length, w: s.width, h: s.height, sheetW: sh.width, sheetH: sh.height,
      zoom: document.getElementById('zout').textContent, scrolls: document.getElementById('pl-sheet').scrollWidth > sh.width + 2, titles: [...svg.querySelectorAll('.sbd-striptitle')].map(t => parseFloat(getComputedStyle(t).fontSize) * PL.state.zoomAll) }; });
  is(name + ': every board is on the strip', f.boards.length, f.n);
  is(name + ': left to right, no overlap', f.boards.every((b, i) => !i || b.x >= f.boards[i - 1].r), true);
  is(name + ': the first board is the supply board', await page.evaluate(i => (PL.state.proj.boards[i - 1].offBoard || []).some(o => /supply|batt|psu/i.test((o.kind || '') + (o.part || '') + o.id)) || PL.state.model.boards.length === 1, f.boards[0].i), true);
  is(name + ': every wire is drawn', f.wires, f.want);
  is(name + ': it opens big enough to read and scrolls sideways', (parseInt(f.zoom) >= 40) + '|' + (f.h <= f.sheetH) + '|' + (f.n < 3 || f.scrolls), 'true|true|true');
  is(name + ': both panels fold for the strip, strips still shown', (await folds(page)) + '|' + (await box(page, '.fold[data-fold=pal]')).shown, 'off|off|true');
  await page.click('#zoom [data-z=fit]');
  const fit = await page.evaluate(() => { const s = document.querySelector('#under svg[data-strip-view]').getBoundingClientRect(), sh = document.getElementById('pl-sheet'); return { ok: s.width <= sh.clientWidth && s.height <= sh.clientHeight, z: PL.state.zoomAll, t: Math.min(...[...document.querySelectorAll('#under .sbd-striptitle')].map(t => t.getBoundingClientRect().height)) }; });
  is(name + ': Fit shows every board', fit.ok, true);
  is(name + ': board names stay readable at Fit', fit.t >= 12, true);
  await page.keyboard.press('+'); const z1 = await page.evaluate(() => PL.state.zoomAll); is(name + ': key + zooms in', z1 > fit.z, true);
  await page.keyboard.press('-'); is(name + ': key - zooms out', await page.evaluate(() => PL.state.zoomAll) < z1, true);
  const c = await box(page, '#pl-sheet'); await page.mouse.move(c.x + c.w / 2, c.y + c.h / 2);
  if (which === 'chromium') { await page.keyboard.down('Control'); await page.mouse.wheel(0, -200); await page.keyboard.up('Control'); await page.waitForTimeout(50);
    is(name + ': Ctrl and the wheel zooms', await page.evaluate(() => PL.state.zoomAll) > fit.z, true); }
  await page.keyboard.press('0'); is(name + ': key 0 fits again', Math.abs(await page.evaluate(() => PL.state.zoomAll) - fit.z) < 0.001, true);
  const last = f.boards[f.boards.length - 1].i, p = await page.evaluate(i => { const r = document.querySelector('#under svg[data-board="' + i + '"]').getBoundingClientRect(); return { x: r.left + r.width / 4, y: r.top + r.height / 4 }; }, last);      // clear of the zoom buttons
  await page.mouse.click(p.x, p.y);
  is(name + ': picking a board opens it', await page.evaluate(() => PL.state.view + '|' + PL.state.board), 'board|' + last);
  is(name + ': the panels come back as they were', await folds(page), was);
};
await strip('A0', A0);
if (process.env.EXTRA) for (const f of fs.readdirSync(process.env.EXTRA).filter(f => f.endsWith('.json') && JSON.parse(fs.readFileSync(path.join(process.env.EXTRA, f), 'utf8')).boards.length > 1)) await strip(f.replace(/ - Board Planner\.json$/, ''), JSON.parse(fs.readFileSync(path.join(process.env.EXTRA, f), 'utf8')));
is('no small buttons (all boards)', await small(page), '');
// dark appearance: the same checks that depend on colour being set
await page.context().close();
page = await open(1180, 820, 'dark', true);
await page.click('#flipbtn'); is('dark: copper side draws with shadows', await page.locator('#pl-board [data-shadows] [data-body]').count() > 0, true); await page.click('#flipbtn');
await page.click('#pl-tab-all'); is('dark: the strip draws', await page.locator('#under svg[data-board]').count(), A0.boards.length);
is('dark: strip text is light on dark or on its own white card', await page.evaluate(() => { const f = document.querySelector('.fold span'); const c = getComputedStyle(f).color.match(/\d+/g).map(Number); return c[0] + c[1] + c[2] > 380; }), true);
await page.context().close();

is('no page errors', log.join(' | '), '');
console.log((bad ? 'FAILED ' + bad + ' of ' : 'ok  ') + n + ' feedback checks (' + which + ')');
await browser.close(); process.exit(bad ? 1 : 0);
