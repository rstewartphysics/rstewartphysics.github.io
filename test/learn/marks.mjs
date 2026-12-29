// The marks for a planned board (SBD.learn.mark): full for every worked layout, 0 for a blank board, and one mistake costs a mark or two.
//   node test/learn/marks.mjs [-v]
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine'), c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'sbd-learn']) vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
const { SBD, QUESTIONS, LEARN_BOARDS } = c, copy = o => JSON.parse(JSON.stringify(o)), v = process.argv.includes('-v'); let n = 0, bad = 0; const costs = {}; let agreed = 0;
const ok = (t, s) => { n++; if (!t) { bad++; console.log('FAIL ' + s); } }, show = r => r.rows.map(x => `${x.key} ${x.got}/${x.of} ${x.why}`).join('  ');
for (const q0 of QUESTIONS) { const y = LEARN_BOARDS[q0.id], q = SBD.learn.question(q0, y), p = SBD.learn.project(q, y), chip = y.parts.some(s => / dip-/.test(s)), full = chip ? 10 : 6; p.boards[0].testpoints = [];
  const mark = x => SBD.learn.mark(q, y, x), r = mark(p); ok(r.got === full && r.of === full, `${q.id}: worked layout ${show(r)}`);
  const e = copy(p); Object.assign(e.boards[0], { parts: [], links: [], cuts: [], offBoard: [] }); ok(mark(e).got === 0 && mark(e).of === full, `${q.id}: blank ${show(mark(e))}`);
  const try1 = (what, f, most) => { const x = copy(p); if (f(x.boards[0]) === false) return; const s = mark(x), cost = full - s.got; costs[cost] = (costs[cost] || 0) + 1; if (v) console.log(String(cost).padStart(2), q.id.padEnd(20), what.padEnd(24), show(s)); ok(!(s.rows.find(z => z.key === 'safe').why === 'right' && s.rows.some(z => /swapped|turned|along|uncut/.test(z.why))), `${q.id}: ${what} is called safe`); ok(cost >= 1 && cost <= most, `${q.id}: ${what} costs ${cost}: ${show(s)}`); return s; }, b = p.boards[0];
  b.links.forEach((l, i) => try1('no link ' + l.a + '-' + l.b, B => { B.links.splice(i, 1); }, 2));
  b.cuts.forEach((k, i) => try1('no cut ' + k, B => { B.cuts.splice(i, 1); }, 2));
  b.parts.forEach((t, i) => { const ic = t.id === 'IC1'; try1('no ' + t.id, B => { B.parts.splice(i, 1); }, ic ? 9 : 4);
    if (/^(led|ecap|buzzer|diode)/.test(t.footprint)) try1(t.id + ' turned', B => {  B.parts[i].rot = (t.rot + 180) % 360; }, 2);
    if (ic) try1('chip turned', B => {  B.parts[i].rot = 180; }, 1); });
  const s = try1('supply swapped', B => { const l = B.offBoard[0].leads, t = l[0].at; l[0].at = l[1].at; l[1].at = t; }, 1);
  if (chip) try1('no cuts at all', B => { B.cuts = B.cuts.filter(k => !y.parts.length); }, 3);
  try1('no supply', B => { B.offBoard = B.offBoard.filter(o => o.id !== 'PSU1'); }, 2);
  for (let k = 0; k < 5; k++) { const x = copy(p), B = x.boards[0]; let last = full, seen = [];      // taking more and more away never earns marks back in a big way, and never goes below 0
    while (B.links.length + B.parts.length + B.cuts.length) { const L = [B.links, B.parts, B.cuts].filter(a => a.length), a = L[(k * 7 + seen.length * 3) % L.length]; a.splice((k * 5 + seen.length) % a.length, 1); const s = mark(x); seen.push(s.got); ok(s.got >= 0 && s.of === full && s.rows.every(r => r.got >= 0 && r.got <= r.of) && s.got <= last + 2, `${q.id}: run ${k} ${seen}`); last = Math.min(last, s.got); } }
  // the marks and Check my board agree: every mark means the right circuit, and the right circuit with nothing to fix gets every mark
  for (let k = 0; k < 60; k++) { const x = copy(p), B = x.boards[0], t = B.parts[k % B.parts.length], R = B.size.tracks, L = i => String.fromCharCode(65 + (i % R + R) % R); if (k % 4 === 0) t.at = L(k * 5) + t.at.slice(1); else if (k % 4 === 1) t.rot = (t.rot + 180) % 360; else if (k % 4 === 2) B.links.push({ a: L(k) + '3', b: L(k * 3 + 1) + '3', colour: 'blue' }); else { const l = B.offBoard[0].leads[k % 8 > 3 ? 1 : 0]; l.at = L(k * 5) + l.at.slice(1); }
    const m = SBD.project.build(copy(x)); if (m.errors.length) continue; const r = SBD.learn.match(q, y, m), ms = SBD.project.check(m).messages.filter(z => z.level < 4), s = mark(x); agreed++; if (s.got === full) ok(r.ok, `${q.id}: ${k} full marks, not the circuit ${JSON.stringify(ms.map(z => z.code))}`); if (r.ok && !ms.length) ok(s.got === full, `${q.id}: ${k} the right circuit, marked ${show(s)}`); }
  // the inputs mark is never given while Check my board says an input is loose or not pulled down
  if (chip) for (const what of ['links', 'parts']) p.boards[0][what].forEach((_, i) => { const x = copy(p); x.boards[0][what].splice(i, 1); const m = SBD.project.build(copy(x)), told = SBD.project.check(m).messages.some(z => z.code === 'C21' || (z.code === 'C10' && /pull-down/.test(z.text) && !/pin \d+ \(/.test(z.text))), row = mark(x).rows.find(z => z.key === 'inputs'); if (told && row) ok(!row.got, `${q.id}: ${what} ${i} left out still gets the inputs mark`); });
  const loose = copy(p); loose.boards[0].links = []; loose.boards[0].cuts = []; const w = mark(loose); if (v) console.log('--', q.id, 'no links or cuts', show(w));
}
console.log(agreed + ' other boards marked and checked'); console.log('cost of one mistake:', JSON.stringify(costs)); console.log(`${n} checks, ${bad} failures`); process.exit(bad ? 1 : 0);
