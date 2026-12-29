// Every question in learn-items.js, worked out from the board.   node test/learn/items.mjs
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine'), c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'learn-items', 'sbd-learn']) vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
const { SBD, QUESTIONS, LEARN_BOARDS: Y } = c, P = SBD.project; let bad = 0, n = 0;
const ok = (t, s) => { n++; if (!t) { bad++; console.log('FAIL ' + s); } };
const make = it => { const y = Y[it.on], q = SBD.learn.question(QUESTIONS.find(x => x.id === it.on), y), p = SBD.learn.project(q, y); if (it.edit) it.edit(p.boards[0]); return { y, q, p, m: P.build(p) }; };
const net = (m, h) => { const x = m.netAt(1, h); return x && x.i; };
for (const t of c.LEARN_TRACE) { const { m, p } = make(t), a = net(m, t.a), b = net(m, t.b); ok(!p.boards[0].cuts.some(k => k === t.a || k === t.b), t.id + ': on a cut');
  const same = a != null && a === b || (a == null || b == null) && t.a[0] === t.b[0] && !p.boards[0].cuts.some(k => k[0] === t.a[0] && +k.slice(1) > Math.min(+t.a.slice(1), +t.b.slice(1)) && +k.slice(1) < Math.max(+t.a.slice(1), +t.b.slice(1)));
  ok(same === t.joined, `${t.id}: the board says ${same}`); }
for (const f of c.LEARN_FAULTS) { const { y, q, p, m } = make(f), t = SBD.learn.match(q, y, m), b = p.boards[0], ms = P.check(m).messages, codes = ms.map(x => x.code), lf = P.linkFaults(m), two = {};
  for (const l of b.links) if (!/red|black/.test(l.colour)) (two[l.colour] = two[l.colour] || new Set()).add(net(m, l.a));
  const has = { uncut: codes.includes('C12') && b.parts.find(x => x.id === 'IC1').rot === 0, along: b.parts.some(x => /^dip/.test(x.footprint) && x.rot % 180), apart: t.apart.length > 0, joined: t.joined.length > 0, self: codes.includes('C14') || b.parts.some(x => /^(res|led)/.test(x.footprint) && net(m, m.pins[x.id + '.' + (m.pins[x.id + '.1'] ? 1 : 'a')].ref) === net(m, m.pins[x.id + '.' + (m.pins[x.id + '.2'] ? 2 : 'k')].ref)),
    alone: Object.keys(m.pins).some(id => { if ((q.dontcare || []).includes(id) || !q.target.flat().includes(id)) return false; const w = m.netOf(id); return !w || w.pins.length < 2; }), left: t.unplaced.length > 0, nopoint: Y[f.on].tps.length > b.testpoints.length,
    angle: b.links.some(l => l.a[0] !== l.b[0] && l.a.slice(1) !== l.b.slice(1)), colour: Object.values(two).some(s => s.size > 1), turned: codes.some(k => /^C(2|3|6|23)$/.test(k)) };
  ok(has[f.is], `${f.id}: the board is not "${f.is}"  ${JSON.stringify(has)}`); for (const k of f.not) ok(!has[k], `${f.id}: "${k}" is true of the board too`);
  ok(f.not.length === 3 && !f.not.includes(f.is) && [f.is, ...f.not].every(k => c.LEARN_KINDS[k]), f.id + ': choices');
  console.log(f.id.padEnd(5), f.is.padEnd(8), 'also true:', Object.keys(has).filter(k => has[k] && k !== f.is).join() || '-', m.errors.length ? ' ERR ' + m.errors.map(e => e.msg).join('; ') : ''); }
for (const r of c.LEARN_REVERSE) { const a = SBD.learn.reverse(r, make(r).m); ok(a.right.length > 0 && (r.type !== 'pin' || a.options.length === 4 && a.options.includes(a.right[0])) && (r.type !== 'probe' || a.nets[0] !== a.nets[1]), r.id); console.log(r.id.padEnd(5), a.ask, '->', a.right.join(', '), a.options ? '| ' + a.options.join(', ') : '', '|', a.why); }
// SW1 pressed: +5 V reaches R1, TR1 turns on and its collector is pulled to 0 V (worked out by hand; questions.js has no readings for it)
const HAND = { 'transistor-buzzer': { 'SW1.3': 1, 'TR1.c': 0 } };
for (const [id, k] of Object.entries(c.LEARN_POINTS)) { const { q, m, y } = make({ on: id }), want = HAND[id] || q.expect.levels; ok(JSON.stringify(want) === JSON.stringify(k.read), id + ': readings');
  const worked = {}; y.tps.forEach((h, i) => worked['TP' + (i + 1)] = net(m, h)); for (const pin of Object.keys(k.read)) ok(Object.values(worked).includes(m.pins[pin].net) || Object.values(worked).includes(m.netOf(pin).i), `${id}: ${pin} has no worked test point`); }
// Every diagram: wires that cross are straight with no dot, and a wire that ends part way along another has a dot (British Standard).
let cross = 0, joins = 0; for (const id of Object.keys(Y)) { const d = SBD.learn.diagram(SBD.learn.question(QUESTIONS.find(x => x.id === id), Y[id])).body, S = [], E = [], dots = [...d.matchAll(/class="sbd-node" cx="([\d.]+)" cy="([\d.]+)"/g)].map(m => [+m[1], +m[2]]), dot = (x, y) => dots.some(p => Math.hypot(p[0] - x, p[1] - y) < 1.5);
  for (const m of d.matchAll(/<polyline class="sbd-(?:wire|pos)" points="([^"]+)"/g)) { const p = m[1].split(' ').map(t => t.split(',').map(Number)); E.push(p[0], p[p.length - 1]); p.forEach((a, i) => { const b = p[i + 1]; if (!b) return; if (Math.abs(a[0] - b[0]) < .5) b[0] = a[0]; if (Math.abs(a[1] - b[1]) < .5) b[1] = a[1]; ok(a[0] === b[0] || a[1] === b[1], `${id}: a sloping wire at ${a}`); S.push([a, b]); }); }
  const on = (q, [a, b], e) => a[0] === b[0] ? Math.abs(q[0] - a[0]) < .5 && q[1] > Math.min(a[1], b[1]) + e && q[1] < Math.max(a[1], b[1]) - e : Math.abs(q[1] - a[1]) < .5 && q[0] > Math.min(a[0], b[0]) + e && q[0] < Math.max(a[0], b[0]) - e, turn = s => s[0][0] === s[1][0];
  for (const q of E) for (const s of S) if (on(q, s, 2) && E.some(e => e === q)) { const mine = S.find(t => (t[0] === q || t[1] === q)); if (turn(mine) !== turn(s)) { joins++; ok(dot(...q), `${id}: a join with no dot at ${q}`); } }
  for (const v of S.filter(turn)) for (const h of S.filter(s => !turn(s))) { const q = [v[0][0], h[0][1]]; if (on(q, v, 2) && on(q, h, 2)) { if (!dot(...q)) cross++; } } }
ok(cross === 18, 'straight crossings: ' + cross); ok(joins > 40, 'joins found: ' + joins);
// The 555 as the papers draw it: box 59.4 x 87.8 pt, pins in three rows, "555" reading upwards, 4 and 8 joined at a dot.
for (const id of ['timer-555', 'astable-555', 'monostable-555']) { const d = SBD.learn.diagram(SBD.learn.question(QUESTIONS.find(x => x.id === id), Y[id])).body, t = SBD.timer555(0, 0), a = t.at;
  ok(/rotate\(-90\)"[^>]*>555</.test(d) && !/sbd-cnet/.test(d), id + ': 555 label and pin numbers'); ok(a[7][0] === a[6][0] && a[6][0] === a[2][0] && a[4][1] === a[8][1] && a[1][1] === a[5][1] && a[7][1] < a[6][1] && a[6][1] < a[2][1], id + ': pin rows');
  ok(Math.abs((a[3][0] - a[7][0]) / SBD.circuit.K - 59.4) < .1 && Math.abs((a[1][1] - a[4][1]) / SBD.circuit.K - 87.78) < .1, id + ': box size'); }
console.log(`${n} checks, ${bad} failures`); process.exit(bad ? 1 : 0);
