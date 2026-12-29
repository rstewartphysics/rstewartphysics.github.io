// Every question in learn-items-bb.js, worked out from the board.   node test/learn-bb/items.mjs
import c, { SBD, Y, P, make, ok, done } from './kit.mjs';
const net = (m, h) => { const x = m.netAt(1, h); return x && x.i; }, STRIP = /\btracks?\b|\blinks?\b|\bcuts?\b|copper|stripboard/i;
const column = (a, b) => P.netWords(P.boardFor('breadboard', 14, 30), a) === P.netWords(P.boardFor('breadboard', 14, 30), b);
const lists = { TRACE: 10, FAULTS: 10, REVERSE: 10 }; for (const [k, n] of Object.entries(lists)) { ok(c['LEARN_' + k + '_BB'].length === n, k + ': ' + n + ' items'); }
for (const t of c.LEARN_TRACE_BB) { const { m } = make(t.on, t.edit), a = net(m, t.a), b = net(m, t.b), same = a != null && a === b || column(t.a, t.b);
  ok(same === t.joined, `${t.id}: the board says ${same}`); ok(!STRIP.test(t.title + t.why), t.id + ': words'); ok([t.a, t.b].every(h => SBD.isHole(m.boards[0].board, SBD.parseRef(h))), t.id + ': not a hole'); if (t.id !== 'trace-8') ok(!m.errors.length, t.id + ': ' + m.errors.map(e => e.msg)); }
ok(new Set(c.LEARN_TRACE_BB.map(t => t.joined)).size === 2, 'yes and no answers');
for (const f of c.LEARN_FAULTS_BB) { const { y, q, p, m } = make(f.on, f.edit), t = SBD.learn.match(q, y, m), b = p.boards[0], codes = P.check(m).messages.map(x => x.code), two = {}, ic = b.parts.find(x => /^dip/.test(x.footprint)), at = SBD.parseRef(ic.at), n = +ic.footprint.split('-')[1] / 2, ref = h => SBD.parseRef(h);
  for (const l of b.links) if (!/red|black/.test(l.colour)) (two[l.colour] = two[l.colour] || new Set()).add(net(m, l.a));
  const has = { unfed: codes.includes('C37'), along: codes.includes('C13'), apart: t.apart.length > 0, joined: t.joined.length > 0, left: t.unplaced.length > 0, nopoint: Y[f.on].tps.length > b.testpoints.length,
    over: b.links.some(l => { const u = ref(l.a), v = ref(l.b); return u.c === v.c && u.c >= at.c && u.c < at.c + n && Math.min(u.r, v.r) < 7 && Math.max(u.r, v.r) > 6; }),
    self: b.parts.some(x => /^(res|led|diode|ther)/.test(x.footprint) && (([u, v]) => column(m.pins[x.id + '.' + u].ref, m.pins[x.id + '.' + v].ref))(SBD.FOOTPRINTS[x.footprint].pins.map(z => z.pin))),
    alone: Object.keys(m.pins).some(id => { if ((q.dontcare || []).includes(id) || !q.target.flat().includes(id)) return false; const w = m.netOf(id); return !w || w.pins.length < 2; }),
    angle: b.links.some(l => l.a[0] !== l.b[0] && l.a.slice(1) !== l.b.slice(1)), colour: Object.values(two).some(s => s.size > 1), turned: codes.some(k => /^C(2|3|6|23)$/.test(k)) };
  ok(has[f.is], `${f.id}: the board is not "${f.is}"  ${JSON.stringify(has)}`); for (const k of f.not) ok(!has[k], `${f.id}: "${k}" is true of the board too`);
  ok(f.not.length === 3 && !f.not.includes(f.is) && [f.is, ...f.not].every(k => c.LEARN_KINDS_BB[k]), f.id + ': choices'); ok(!STRIP.test(f.why), f.id + ': words'); ok(f.at.every(h => SBD.isHole(m.boards[0].board, ref(h))), f.id + ': rings'); ok(!m.errors.length, f.id + ': ' + m.errors.map(e => e.msg));
  console.log(f.id.padEnd(5), f.is.padEnd(8), 'also true:', Object.keys(has).filter(k => has[k] && k !== f.is).join() || '-'); }
ok(new Set(c.LEARN_FAULTS_BB.map(f => f.is)).size === 10, 'ten different faults'); for (const k of Object.values(c.LEARN_KINDS_BB)) ok(!STRIP.test(k.join(' ')), 'kinds: ' + k);
for (const r of c.LEARN_REVERSE_BB) { const a = SBD.learn.reverse(r, make(r.on).m); ok(a.right.length > 0 && (r.type !== 'pin' || a.options.length === 4 && a.options.includes(a.right[0])) && (r.type !== 'probe' || a.nets[0] !== a.nets[1]) && !STRIP.test(a.ask + a.why), r.id + ' ' + a.why); console.log(r.id.padEnd(5), a.ask, '->', a.right.join(', '), '|', a.why); }
// SW1 pressed: +5 V reaches R1, TR1 turns on and its collector is pulled to 0 V (worked out by hand; questions.js has no readings for it)
const HAND = { 'transistor-buzzer': { 'SW1.2': 1, 'TR1.c': 0 } };
for (const [id, k] of Object.entries(c.LEARN_POINTS_BB)) { const { q, m, y } = make(id), want = HAND[id] || q.expect.levels; ok(JSON.stringify(want) === JSON.stringify(k.read), id + ': readings');
  const worked = y.tps.map(h => net(m, h)); for (const pin of Object.keys(k.read)) ok(worked.includes(m.netOf(pin).i), `${id}: ${pin} has no worked test point`); ok(!STRIP.test(k.ask + k.why), id + ': words'); }
done('item checks');
