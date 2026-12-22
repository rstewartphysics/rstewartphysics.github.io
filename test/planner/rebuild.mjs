// Rebuilds a finished project on an empty planner, one click at a time, as a pupil would,
// then asks the engine whether the nets match the file's.
//   node test/planner/rebuild.mjs <page url> [A0 B0 C0]
// PLAYWRIGHT and CHROME can be set in the environment.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const url = process.argv[2], names = process.argv.slice(3).length ? process.argv.slice(3) : ['A0', 'B0', 'C0'];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let bad = 0;
for (const name of names) {
  const file = JSON.parse(fs.readFileSync(path.join(process.env.PROJECTS || path.join(here, 'projects'), name + '.json'), 'utf8'));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const log = [];
  page.on('console', m => { if (m.type() === 'error') log.push(m.text()); }); page.on('pageerror', e => log.push('pageerror: ' + e.message));
  await page.goto(url); await ready(page);
  const ev = (f, a) => page.evaluate(f, a);
  const click = async r => {
    const q = await ev(r => { const s = document.getElementById('pl-sheet'); let q = PL.xy(r); const b = s.getBoundingClientRect();
      s.scrollBy(q.x - (b.left + b.width / 2), q.y - (b.top + b.height / 2)); q = PL.xy(r);
      const el = document.elementFromPoint(q.x, q.y); return { x: q.x, y: q.y, on: !!(el && document.getElementById('pl-board').contains(el)) }; }, r);
    if (!q.on) throw new Error('hole ' + r + ' is covered by something else on the page');
    await page.mouse.move(q.x, q.y); await page.mouse.click(q.x, q.y); };
  const sel = () => ev(() => PL.state.sel && PL.state.sel.id);
  // a choice is a button (swatch or labelled button); a long set is a list; the rest are text boxes
  const field = async (f, v, extra = '') => { const btn = page.locator(`#info button[data-f="${f}"][data-v="${v}"]${extra}`);
    if (await btn.count()) return btn.click();
    const el = page.locator(`#info select[data-f="${f}"]${extra}, #info input[data-f="${f}"]${extra}`);
    if (await el.evaluate(e => e.tagName) === 'SELECT') await el.selectOption(v); else { await el.fill(String(v)); await el.blur(); } };
  const pickType = async ti => { const b = page.locator(`#hint button[data-f="pl-type"][data-v="${ti}"]`); if (await b.count()) await b.click(); };
  const firstHole = x => ev(x => { const c = SBD.cellsOf(SBD.FOOTPRINTS[x.footprint], SBD.parseRef(x.at), x.rot || 0); return SBD.ref(c.pins[0].hole); }, x);
  const wirePad = {}; file.wires.forEach(w => { wirePad[w.from.split('.')[0]] = 1; wirePad[w.to.split('.')[0]] = 1; });
  const made = [];           // [id now, id wanted]
  let tmp = 0;
  const claim = async want => { const now = await sel(); if (!now) throw new Error('nothing was placed for ' + want + ': ' + await ev(() => document.getElementById('hint').innerText));
    const t = 'Z' + (++tmp); await field('id', t); made.push([t, want]); };

  for (let bi = 0; bi < file.boards.length; bi++) {
    const b = file.boards[bi], size = Array.isArray(b.size) ? { tracks: b.size[0], holes: b.size[1] } : b.size;
    if (bi) await page.click('#pl-addboard');
    await page.click('#boardbtn'); await page.fill('#bs-name', b.name); await page.check('[name=bs-size][value=own]');
    await page.fill('#bs-t', String(size.tracks)); await page.fill('#bs-h', String(size.holes)); await page.click('[data-b=save]');
    for (const x of b.parts) {
      if (wirePad[x.id]) continue;
      const d = await ev(x => { const d = PL.defFor(x); return d && { name: d.name, ti: d.ti, rot: d.type.rot, fp: d.type.fp }; }, x);
      if (!d) throw new Error('no Components row for ' + x.id + ' ' + x.footprint);
      await ev(n => PL.place(n), d.name); await pickType(d.ti);
      for (let k = (((x.rot || 0) - d.rot + 360) % 360) / 90; k > 0; k--) await page.keyboard.press('r');
      await click(await firstHole({ footprint: d.fp, at: x.at, rot: x.rot || 0 }));
      await claim(x.id);
      for (let k = 0; k < 8 && await ev(() => PL.state.proj.boards[PL.state.board - 1].parts.slice(-1)[0].footprint) !== x.footprint; k++) await page.click('#actbar [data-a="legs+"]');
      const got = await ev(() => PL.state.proj.boards[PL.state.board - 1].parts.slice(-1)[0]);
      if (got.footprint !== x.footprint) throw new Error(x.id + ' footprint ' + got.footprint + ' not ' + x.footprint);
      if (got.at !== x.at) { await page.click('#actbar [data-a=move]'); await click(await firstHole(x)); }
      if (await page.locator('#info [data-f=value]').count() && x.value !== undefined) await field('value', x.value);
      
      if (x.footprint === 'term-1' && x.colour) await field('colour', x.colour);
    }
    const offs = (b.offBoard || []).slice().sort((a, c) => (a.leads.some(l => l.to) ? 1 : 0) - (c.leads.some(l => l.to) ? 1 : 0));
    for (const o of offs) {
      const d = await ev(o => { const d = PL.defFor(o); return d && { name: d.name, ti: d.ti, pins: d.type.leads.map(l => l[0]), strip: !!d.def.strip }; }, o);
      if (!d) throw new Error('no Components row for ' + o.id + ' ' + (o.kind || o.part));
      const at = pin => { const l = o.leads.find(l => l.pin === pin); return l && (l.at || l.hole); };
      // a lead that goes to a strip, or nowhere, first takes a spare hole; then it is moved in Details
      const spare = async () => ev(() => { const B = PL.state.model.boards[PL.state.board - 1], used = PL.hits(), t = PL.state.tool;
        for (let c = B.cols; c >= 1; c--) for (let r = B.rows - 1; r >= 0; r--) { const h = SBD.hid({ r, c });
          if (!used[h] && !B.top.cuts.has(h) && !(t.leads || []).some(l => l.at === SBD.ref({ r, c }))) return SBD.ref({ r, c }); } });
      await ev(n => PL.place(n), d.name); await pickType(d.ti);
      for (const pin of d.pins) await click(at(pin) || await spare());
      await claim(o.id);
      const nowId = made[made.length - 1][0];
      for (const pin of d.pins) { const l = o.leads.find(l => l.pin === pin);
        if (l && l.to) { const [tid, way] = l.to.split('.'); const cur = made.find(m => m[1] === tid)[0]; await field('leadto', cur + '.' + way, `[data-pin="${pin}"]`); }
        else if (!at(pin)) await field('leadto', 'none', `[data-pin="${pin}"]`);
        if (l && l.colour) await field('leadcolour', l.colour, `[data-pin="${pin}"]`); }
      void nowId;
    }
    for (const l of b.links) { await page.keyboard.press('Escape'); await page.keyboard.press('l'); await page.click(`#info button[data-f=linkcolour][data-v="${l.colour || 'blue'}"]`); await click(l.a); await click(l.b); }
    await page.keyboard.press('Escape'); await page.keyboard.press('c'); for (const c of b.cuts) await click(c); await page.keyboard.press('Escape');
    for (const t of (b.testpoints || []).slice().sort((x, y) => x.id.replace(/\D/g, '') - y.id.replace(/\D/g, ''))) { await ev(() => PL.place('Test point')); await click(t.at); } await page.keyboard.press('Escape');
  }
  const boardOf = id => file.boards.findIndex(b => b.parts.some(x => x.id === id));
  for (const w of file.wires) {
    const a = w.from.split('.')[0], c = w.to.split('.')[0], pa = file.boards[boardOf(a)].parts.find(x => x.id === a), pc = file.boards[boardOf(c)].parts.find(x => x.id === c);
    await page.click('#pl-tab-' + (boardOf(a) + 1)); await page.keyboard.press('w'); await click(pa.at); await page.click('#pl-tab-' + (boardOf(c) + 1)); await click(pc.at);
    const ends = await ev(() => { const w = PL.state.proj.wires.slice(-1)[0]; return [w.from.split('.')[0], w.to.split('.')[0]]; });
    await field('value', pc.value); await field('colour', w.colour || pc.colour);
    for (const [now, want, brd] of [[ends[1], c, boardOf(c)], [ends[0], a, boardOf(a)]]) {
      if (brd !== await ev(() => PL.state.board - 1)) { await page.click('#pl-tab-' + (brd + 1)); }
      await ev(id => { const f = PL.state.proj.boards[PL.state.board - 1].parts.find(x => x.id === id); PL.pick(f.at); }, now);
      const t = 'Z' + (++tmp); await field('id', t); made.push([t, want]);
    }
  }
  // names last, so no two parts share a name on the way
  for (const [now, want] of made) {
    const brd = await ev(id => PL.state.proj.boards.findIndex(b => b.parts.concat(b.offBoard).some(x => x.id === id)), now);
    await page.click('#pl-tab-' + (brd + 1));
    const off = await ev(id => { const b = PL.state.proj.boards[PL.state.board - 1], x = b.parts.find(x => x.id === id); if (x) { PL.pick(x.at); return false; } return true; }, now);
    if (off) await page.click(`#info [data-sel="${now}"]`);
    await field('id', want);
  }
  const res = await ev(file => {
    // A strip way that has no hole of its own (B0's TB1 way 1) is only a meeting point for two leads.
    // The file leaves it out; the planner lists it.  It is the same net, so it is left out of both.
    const loose = m => { const o = {}; m.proj.boards.forEach(b => (b.offBoard || []).forEach(x => { if (/strip/.test(x.kind)) x.leads.forEach(l => { if (!l.at && !l.to) o[x.id + '.' + l.pin] = 1; }); })); return o; };
    const key = m => { const skip = loose(m); return SBD.project.netList(m).map(n => n.kind + ' ' + n.pins.filter(p => !skip[p]).sort().join(',')).sort(); };
    const want = SBD.project.build(file), got = PL.state.model, a = key(want), b = key(got);
    const chk = m => { const c = SBD.project.check(m); return c.messages.map(x => x.rule + ' ' + (x.msg || x.text || '')).sort(); };
    return { want: a.length, got: b.length, missing: a.filter(x => b.indexOf(x) < 0), extra: b.filter(x => a.indexOf(x) < 0), errors: got.errors.map(e => e.msg),
             parts: [Object.keys(want.parts).length, Object.keys(got.parts).length],
             cols: [JSON.stringify(file.boards.map(b => b.links.map(l => l.a + '-' + l.b + ' ' + (l.colour || 'blue')).sort())), JSON.stringify(PL.state.proj.boards.map(b => b.links.map(l => l.a + '-' + l.b + ' ' + (l.colour || 'blue')).sort()))],
             tps: [JSON.stringify(file.boards.map(b => (b.testpoints || []).map(t => t.id + ' ' + t.at).sort())), JSON.stringify(PL.state.proj.boards.map(b => (b.testpoints || []).map(t => t.id + ' ' + t.at).sort()))], checksWant: chk(want), checksGot: chk(got), undo: PL.state.undo.length };
  }, file);
  const ok = !res.missing.length && !res.extra.length && !res.errors.length && !log.length && res.parts[0] === res.parts[1] && res.tps[0] === res.tps[1] && res.cols[0] === res.cols[1];
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${res.got} nets of ${res.want}, ${res.parts[1]} parts of ${res.parts[0]}, checks ${res.checksGot.length} (file ${res.checksWant.length})`);
  if (!ok) console.log(JSON.stringify({ missing: res.missing.slice(0, 6), extra: res.extra.slice(0, 6), errors: res.errors, log, tps: res.tps[0] === res.tps[1] ? 'same' : res.tps, linkColours: res.cols[0] === res.cols[1] ? 'same' : res.cols }, null, 1));
  if (JSON.stringify(res.checksGot) !== JSON.stringify(res.checksWant)) console.log('  checks differ:', JSON.stringify({ file: res.checksWant.filter(x => !res.checksGot.includes(x)).slice(0, 4), built: res.checksGot.filter(x => !res.checksWant.includes(x)).slice(0, 4) }));
  if (process.env.SAVE) fs.writeFileSync(path.join(process.env.SAVE, name + '.built.json'), await ev(() => JSON.stringify(PL.state.proj, null, 1)));
  await page.close();
}
await browser.close(); process.exit(bad ? 1 : 0);
import { ready } from './enter.mjs';
