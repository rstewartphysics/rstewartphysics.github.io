// Every worked layout in learn-boards-bb.js: the planner's checks find nothing, it is the right circuit, it follows the
// rules a teacher marks, and taking out any one jumper wire or part, or turning any one-way part round, is noticed.
//   node test/learn-bb/boards.mjs
import { SBD, QUESTIONS, Y, P, copy, make, ok, done } from './kit.mjs';
const look = (q, y, p) => { const m = P.build(copy(p)); return { m, msgs: P.check(m).messages, t: SBD.learn.match(q, y, m) }; };
ok(QUESTIONS.every(q => Y[q.id]) && Object.keys(Y).length === 14, 'fourteen layouts');
for (const { id } of QUESTIONS) {
  const { q, y, p } = make(id), r = look(q, y, p), b = p.boards[0], real = P.boardFor('breadboard', 14, 30);
  ok(p.boardType === 'breadboard' && b.size.holes === 30, id + ': a half board'); ok(!r.m.errors.length, id + ': ' + r.m.errors.map(e => e.msg).join(' ')); ok(!r.msgs.length, id + ': ' + r.msgs.map(x => x.code + ' ' + x.text).join(' ')); ok(r.t.ok, id + ': not the circuit ' + JSON.stringify([r.t.unplaced, r.t.apart, r.t.joined]));
  for (const c0 of q.components) ok(q.target.some(n => n.some(i => i.startsWith(c0.id + '.'))), `${id}: ${c0.id} is in no connection`);
  const m = P.build(copy(p)), kind = h => m.netAt(1, h) && m.netAt(1, h).kind;
  for (const l of b.links) { ok(kind(l.a) === kind(l.b), id + ': ' + l.a); if (l.colour === 'red') ok(kind(l.a) === 'pos', `${id}: red jumper ${l.a} is not on +5 V`); else if (l.colour === 'black') ok(kind(l.a) === 'neg', `${id}: black jumper ${l.a} is not on 0 V`); else ok(!/pos|neg/.test(kind(l.a)), `${id}: ${l.colour} jumper ${l.a} is on the supply`); }
  ok(b.offBoard[0].leads.every(l => real.rails.some(x => x.r === SBD.parseRef(l.at).r && x.pol.replace('\u2212', '-') === l.pin)), id + ': the supply is on the rails');
  const ic = b.parts.find(x => /^dip/.test(x.footprint));
  if (ic) { const cols = SBD.cellsOf(SBD.FOOTPRINTS[ic.footprint], SBD.parseRef(ic.at), 0, real).pins.map(x => x.hole.c), lo = Math.min(...cols), hi = Math.max(...cols);
    ok(ic.at[0] === 'G', id + ': the chip is across the channel'); for (const l of b.links) { const u = SBD.parseRef(l.a), v = SBD.parseRef(l.b); ok(!(u.c === v.c && u.c >= lo && u.c <= hi && Math.min(u.r, v.r) < 7 && Math.max(u.r, v.r) > 6), `${id}: ${l.a}-${l.b} goes over the chip`); }
    const spare = Object.keys(m.pins).filter(x => x.startsWith('IC1.') && (q.dontcare || []).includes(x)); if (/^74\d\d/.test(ic.value)) { const outs = ic.value === '7404' ? [2, 4, 6, 8, 10, 12] : [3, 6, 8, 11]; for (const s of spare) if (!outs.includes(+s.slice(4))) ok(m.pins[s].net !== undefined && kind(m.pins[s].ref) === 'neg', `${id}: spare input ${s} is not at 0 V`); } }
  const noticed = (what, x) => { const z = look(q, y, x); ok(!(z.t.ok && !z.msgs.some(k => k.level < 4) && !z.m.errors.length), `${id}: ${what} is not noticed`); };
  b.links.forEach((l, i) => { const x = copy(p); x.boards[0].links.splice(i, 1); noticed(`jumper ${l.a}-${l.b} left out`, x); });
  b.parts.forEach((t, i) => { const x = copy(p); x.boards[0].parts.splice(i, 1); noticed(t.id + ' left out', x);
    const turn = () => { const z = copy(p), n = z.boards[0].parts[i]; n.rot = (n.rot + 180) % 360; return z; };
    if (/^(led|ecap|buzzer|diode)/.test(t.footprint)) noticed(t.id + ' turned round', turn()); if (/^res-/.test(t.footprint)) ok(look(q, y, turn()).t.ok, `${id}: ${t.id} turned round is marked wrong`); });
  ok(!b.parts.some(t => P.breadPart(t.footprint) !== t.footprint), id + ': a part no breadboard takes');
  b.offBoard.slice(1).forEach(o => o.leads.forEach((l, k) => { const x = copy(p); x.boards[0].offBoard.find(z => z.id === o.id).leads.splice(k, 1); noticed(`${o.id} lead ${l.pin} left off`, x); }));
  const words = [...y.ask, ...y.why].join(' '); ok(!/\btracks?\b|\blinks?\b|\bcuts?\b|strip(?!\b)|copper|\u2014/.test(words) && !/strip/.test(words.replace(/terminal strip/g, '')), id + ': a stripboard word in ' + words);
}
done('checks on 14 layouts');
