// The usual circuits with one leg moved to each other connection in turn, and each part turned round: whatever Check my board
// says first must be true, and a cure it gives must be the one that brings back the right circuit.
//   node test/planner/wrong-hole.mjs [--show]
import { board as strip, SBD as S } from '../fixtures/wire.mjs';
import { board as bread, SBD as B } from '../learn-bb/wire.mjs';
import { CIRCUITS, forBread } from '../fixtures/circuits.mjs';
import { judge } from '../fixtures/judge.mjs';
const show = process.argv.includes('--show'), copy = o => JSON.parse(JSON.stringify(o)); let n = 0, bad = 0, quiet = 0, skip = 0;
const TURN = [['a', 'k'], ['+', '-'], ['c', 'e'], ['d', 's']], OK = /^C(18|20|30)$/;
for (const [name, [volts, parts, nets]] of Object.entries(CIRCUITS)) for (const [app, SBD] of [['strip', S], ['bread', B]]) {
  if (app === 'bread' && Object.values(parts).some(x => /^relay/.test(x[0]))) continue;
  const make = k => { if (app === 'strip') { const p = strip(parts, k, volts), b = p.boards[0]; for (let r = 0; r < k.length; r++) for (const c of [66, 136]) b.cuts.push(S.ref({ r, c })); return p; } const [x, y] = forBread(parts, k), p = bread(x, y, () => 0); p.supply = volts; return p; };
  const right = SBD.project.build(copy(make(nets))), cases = [];
  nets.forEach((k, i) => k.filter(x => x.includes('.')).forEach(x => nets.forEach((_, j) => { if (j !== i) cases.push([`${x} moved from ${k.find(y => y !== x)} to ${nets[j][0]}`, nets.map((z, h) => h === i ? z.filter(y => y !== x) : h === j ? z.concat(x) : z)]); })));
  Object.keys(parts).forEach(id => TURN.forEach(([a, z]) => { const at = nets.flat(); if (at.includes(`${id}.${a}`) && at.includes(`${id}.${z}`)) cases.push([`${id} turned round`, nets.map(k => k.map(x => x === `${id}.${a}` ? `${id}.${z}` : x === `${id}.${z}` ? `${id}.${a}` : x))]); }));
  for (const [what, k] of cases) {
    let p; try { p = make(k); } catch (e) { skip++; continue; }
    n++; const wrong = SBD.project.build(copy(p)), first = SBD.project.check(wrong).messages.filter(x => !OK.test(x.code))[0], why = first ? judge(SBD, right, wrong, first, volts) : '';
    if (!first) quiet++; if (why) bad++;
    if (why || show) console.log(`${why ? 'WRONG ' + why : 'ok'} | ${app} ${name}: ${what} | ${first ? `${first.level} ${first.code} ${first.text}` : 'no problems found'}`);
  }
}
console.log(`${n} boards with a leg in the wrong place, ${bad} wrong first messages, ${quiet} with nothing said, ${skip} not built`); process.exit(bad ? 1 : 0);
