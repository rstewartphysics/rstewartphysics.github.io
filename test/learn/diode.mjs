// The diode advice in the Learn tasks (Convert, and Test yourself, use the planner's own checks).
//   node test/learn/diode.mjs
// 1. The advice faults left in the planner need a relay, or two transistors in series.  No Learn circuit has either, and a pupil can only
//    place the components of the circuit.  2. On the one circuit with a diode, D1 and TR1 are put in every place: "turn D1 round" is never
//    said when turning it would short the supply, and no board where D1 shorts the supply is ever right.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import * as BB from '../learn-bb/kit.mjs';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine'), c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'sbd-learn']) vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
const copy = o => JSON.parse(JSON.stringify(o)); let bad = 0, n = 0; const ok = (t, s) => { n++; if (!t) { bad++; if (bad < 20) console.log('FAIL ' + s); } };
for (const [name, SBD, QS, YS] of [['stripboard', c.SBD, c.QUESTIONS, c.LEARN_BOARDS], ['breadboard', BB.SBD, BB.QUESTIONS, BB.Y]]) {
  let tried = 0, told = 0, shorts = 0, swaps = 0; const withD = [];
  for (const q0 of QS) {
    const y = YS[q0.id], q = SBD.learn.question(q0, y), p = SBD.learn.project(q, y), b = p.boards[0], ids = b.parts.map(x => x.id + ' ' + x.footprint);
    ok(!ids.some(x => /relay/i.test(x)) && !(b.offBoard || []).some(o => /relay/.test(o.kind)), `${name} ${q0.id}: a relay`);
    ok(ids.filter(x => /npn|mosfet|to92|to-92/i.test(x)).length < 2, `${name} ${q0.id}: two transistors`);
    const D = b.parts.findIndex(x => /^diode/.test(x.footprint)), T = b.parts.findIndex(x => /npn/.test(x.footprint)); if (D < 0) continue; withD.push(q0.id);
    const size = SBD.project.build(copy(p)).boards[0], rows = name === 'stripboard' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, b.size.tracks).split('') : 'ABCDEFGHIJ'.split(''), cols = b.size && b.size.holes || size.cols || 30;
    const look = x => {
      const m = SBD.project.build(copy(x)); if (m.errors.length) return; tried++;
      const net = id => m.pins[id] && m.pins[id].net, P = net('PSU1.+'), N = net('PSU1.-'), ends = { a: net('D1.a'), k: net('D1.k') }, j = v => v !== undefined && v === net('TR1.c') ? net('TR1.e') : v === net('TR1.e') ? net('TR1.c') : v;
      const at = (v, r) => v === r || j(v) === r, short = (a, k) => at(a, P) && at(k, N) && a !== k;      // with TR1 on, its c and e are one
      const turn = SBD.project.check(m).messages.filter(z => /turn D1|D1 is the wrong way|D1.*wrong way round/i.test(z.text));
      if (turn.length) { told++; if (!short(ends.k, ends.a)) n++;
        else if (SBD.learn.swapped(q, y, x)) swaps++;      // the page then says "swap the supply leads" and nothing else
        else ok(false, `${name} D1 ${JSON.stringify(x.boards[0].parts[D])} TR1 ${JSON.stringify(x.boards[0].parts[T])}: turning it shorts, but: ${turn[0].text}`); }
      if (short(ends.a, ends.k)) { shorts++; ok(!SBD.learn.match(q, y, m).ok, `${name}: a short passes as right`); }
    };
    const every = (i, x0, step) => { for (const r of rows) for (let h = 1; h <= cols; h += step) for (const rot of [0, 90, 180, 270]) { const x = copy(x0); x.boards[0].parts[i].at = r + h; x.boards[0].parts[i].rot = rot; look(x); } };
    every(D, p, 1); every(T, p, 1);
    const turned = copy(p); turned.boards[0].parts[D].rot = (b.parts[D].rot + 180) % 360; every(T, turned, 1);
    for (const base of [p, turned]) for (const what of ['links', 'cuts']) (base.boards[0][what] || []).forEach((_, i) => { const x = copy(base); x.boards[0][what].splice(i, 1); look(x); });
    for (const base of [p, turned]) for (const rot of [0, 90, 180, 270]) for (const o of [0, 1]) { const x = copy(base); x.boards[0].parts[T].rot = rot; if (o) x.boards[0].offBoard.forEach(z => { if (z.id === 'PSU1') { const t = z.leads[0].at; z.leads[0].at = z.leads[1].at; z.leads[1].at = t; } }); every(D, x, 2); }
  }
  console.log(`${name}: a diode in ${withD.join(', ') || 'no circuit'}; ${tried} boards, "turn D1" said on ${told}, D1 shorts on ${shorts}, supply leads swapped (said first) on ${swaps}`);
  ok(tried > 1000 && told > 0 && shorts > 0, name + ': the search found something to test');
}
console.log(`${n} checks, ${bad} failures`); process.exit(bad ? 1 : 0);
