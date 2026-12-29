// The usual circuits with each part, and each connection, left out in turn, on a stripboard and on a breadboard: the first thing
// Check my board says must be true and must lead back to the right circuit.  Also the 14 circuits of both Learn apps, link by link.
//   node test/planner/leave-one-out.mjs [--show]
import { board as strip, SBD as S, c as sc } from '../fixtures/wire.mjs';
import { board as bread, SBD as B, c as bc } from '../learn-bb/wire.mjs';
import { CIRCUITS, without, forBread } from '../fixtures/circuits.mjs';
import { judge } from '../fixtures/judge.mjs';
const show = process.argv.includes('--show'), copy = o => JSON.parse(JSON.stringify(o)); let n = 0, bad = 0, quiet = 0;
const split = (p, k) => { const b = p.boards[0]; for (let r = 0; r < b.size.tracks - k; r++) for (const x of [66, 136]) b.cuts.push(S.ref({ r, c: x })); return p; };
// a gap in the drawing of a test board, not in the circuit: links laid at an angle, colours, a link that does nothing now
const say = (SBD, m) => SBD.project.check(m).messages.filter(x => !/^C(18|20|30)$/.test(x.code));
/* left out, the board still does its job or is a different board that is not faulty: a loose output wire, a pull-up beside a switch that
   goes to both rails, and an astable with no timer, where every leg that is left is joined up.  Learn marks these by the circuit itself. */
const FINE = / Learn (ldr-divider: no Voutput|monostable-555: no R1|astable-555: no IC1)$/;
function one(where, SBD, right, p, gone, volts) {
  n++; const wrong = SBD.project.build(copy(p)), first = say(SBD, wrong)[0]; if (first) first.gone = gone;
  const why = first ? judge(SBD, right, wrong, first, volts) : (gone.part || gone.pin) && !FINE.test(where) ? 'nothing is said' : '';
  if (why === 'nothing is said') quiet++; if (why) bad++;
  if (why || show) console.log(`${why ? 'WRONG ' + why : 'ok'} | ${where} | ${first ? `${first.level} ${first.code} ${first.text}` : 'no problems found'}`);
}
for (const [name, [volts, parts, nets]] of Object.entries(CIRCUITS)) for (const [app, SBD] of [['strip', S], ['bread', B]]) {
  if (app === 'bread' && Object.values(parts).some(x => /^relay/.test(x[0]))) continue;            // no relay fits a breadboard
  const make = (a, b) => { if (app === 'strip') return split(strip(a, b, volts), b.length); const [x, y] = forBread(a, b), p = bread(x, y, () => 0); p.supply = volts; return p; };
  const all = make(parts, nets), right = SBD.project.build(copy(all)), said = say(SBD, right).filter(x => x.level < 3); if (said.length) { bad++; console.log(`WRONG blames a right board | ${app} ${name} | ${said[0].text}`); }
  for (const [what, a, b, gone] of without(parts, nets)) one(`${app} ${name}: ${what}`, SBD, right, make(a, app === 'bread' ? b : b), app === 'bread' && gone.pin ? { pin: gone.pin.replace(/^(S\d)\.3$/, '$1.2') } : gone, volts);
}
for (const [app, c, L] of [['strip', sc, 'LEARN_BOARDS'], ['bread', bc, 'LEARN_BOARDS_BB']]) for (const q0 of c.QUESTIONS) { const y = c[L][q0.id], q = c.SBD.learn.question(q0, y), p = c.SBD.learn.project(q, y), b = p.boards[0]; b.testpoints = [];
  const right = c.SBD.project.build(copy(p)); for (const k of ['parts', 'links']) b[k].forEach((x, i) => { const z = copy(p); z.boards[0][k].splice(i, 1); one(`${app} Learn ${q0.id}: no ${k === 'parts' ? x.id : `link ${x.a}-${x.b}`}`, c.SBD, right, z, k === 'parts' ? { part: x.id } : { link: `${x.a}-${x.b}` }, 5); }); }
console.log(`${n} boards with one thing left out, ${bad} wrong first messages (${quiet} with nothing said)`); process.exit(bad ? 1 : 0);
