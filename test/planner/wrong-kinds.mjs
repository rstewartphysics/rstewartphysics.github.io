// The usual circuits with the mistakes that wrong-hole.mjs leaves out: a wrong value, two values changed over, two connections joined, a chip
// turned round, a track left uncut under a chip, the supply leads changed over (with and without a part turned to suit), a lone
// diode, LED or transistor turned with the supply right, and two mistakes at once.  What Check my board says first must be true.
//   node test/planner/wrong-kinds.mjs [--show]
import { board as strip, SBD as S } from '../fixtures/wire.mjs';
import { board as bread, SBD as B } from '../learn-bb/wire.mjs';
import { CIRCUITS, forBread } from '../fixtures/circuits.mjs';
import { judge } from '../fixtures/judge.mjs';
const show = process.argv.includes('--show'), copy = o => JSON.parse(JSON.stringify(o)), count = {}; let bad = 0, skip = 0;
const TURN = [['a', 'k'], ['+', '-'], ['c', 'e'], ['d', 's']], OK = /^C(18|20|30)$/, PAIRS = 40; let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % 65521 % k;
const first = (k, i) => k.find(y => y !== i) || k[0], swapLeads = p => { const l = p.boards[0].offBoard.find(o => o.id === 'PSU1').leads; [l[0].at, l[1].at] = [l[1].at, l[0].at]; return p; };
const change = (nets, a, z) => nets.map(k => k.map(x => x === a ? z : x === z ? a : x));
for (const [name, [volts, parts, nets]] of Object.entries(CIRCUITS)) for (const [app, SBD] of [['strip', S], ['bread', B]]) {
  if (app === 'bread' && Object.values(parts).some(x => /^relay/.test(x[0]))) continue;
  const make = ([ps, k]) => { if (app === 'strip') { const p = strip(ps, k, volts), b = p.boards[0]; for (let r = 0; r < k.length; r++) for (const c of [66, 136]) b.cuts.push(S.ref({ r, c })); return p; } const [x, y] = forBread(ps, k), p = bread(x, y, () => 0); p.supply = volts; return p; };
  const right = SBD.project.build(copy(make([parts, nets]))), cases = [], at = nets.flat(), ids = Object.keys(parts), wr = r => r >= 1e3 ? r / 1e3 + ' kΩ' : r + ' Ω', val = v => parseFloat(v) * (/k/.test(v) ? 1e3 : 1);
  const turns = ids.filter(i => !/motor/.test(parts[i][0])).flatMap(id => TURN.filter(([a, z]) => at.includes(`${id}.${a}`) && at.includes(`${id}.${z}`) && !(SBD.FOOTPRINTS[parts[id][0]]?.kind === 'npn' && a !== 'c')).map(([a, z]) => [id, `${id}.${a}`, `${id}.${z}`]));
  const res = ids.filter(i => /^res/.test(parts[i][0]));
  for (const id of res) for (const k of [0.01, 100]) cases.push(['value', `${id} is ${wr(val(parts[id][1]) * k)}`, [{ ...parts, [id]: ['res-4', wr(val(parts[id][1]) * k)] }, nets]]);
  res.forEach((a, i) => res.slice(i + 1).forEach(z => { if (parts[a][1] !== parts[z][1]) cases.push(['value', `${a} and ${z} changed over`, [{ ...parts, [a]: parts[z], [z]: parts[a] }, nets]]); }));
  nets.forEach((k, i) => nets.slice(i + 1).forEach((z, j) => { if (!((k.includes('+') && z.includes('-')) || (k.includes('-') && z.includes('+')))) cases.push(['bridge', `${k[0]} and ${z[0]} joined`, [parts, nets.map((q, h) => h === i ? k.concat(z) : q).filter((_, h) => h !== i + 1 + j)]]); }));
  for (const id of ids.filter(i => /^dip/.test(parts[i][0]))) { const n = +parts[id][0].slice(4); cases.push(['chip', `${id} turned round`, [parts, nets.map(k => k.map(x => x.startsWith(id + '.') ? `${id}.${(+x.split('.')[1] - 1 + n / 2) % n + 1}` : x))]]); }
  if (app === 'strip') for (const id of ids.filter(i => /^dip/.test(parts[i][0]))) for (let i = 0; i < +parts[id][0].slice(4) / 2; i++) cases.push(['cut', `${id}: track ${i + 1} not cut`, [parts, nets], p => { const b = p.boards[0], q = S.parseRef(b.parts.find(x => x.id === id).at), c = S.ref({ r: q.r + i, c: q.c + 1 }); if (!b.cuts.includes(c)) throw Error('no cut'); b.cuts = b.cuts.filter(x => x !== c); return p; }]);
  if (turns.length || ids.some(i => /^dip/.test(parts[i][0]))) for (const plain of app === 'strip' ? [0, 1] : [0]) { const mono = p => { if (plain) p.boards[0].links.forEach(l => l.colour = 'blue'); return swapLeads(p); };      // plain: the links are all one colour
    cases.push(['supply', `supply leads changed over${plain ? ', links all blue' : ''}`, [parts, nets], mono]);
    // a pupil who turned a part first.  With every part on the rails turned, nothing on the board says the leads are wrong.
    for (const [id, a, z] of turns) if (!plain && turns.length > 1) cases.push(['supply', `supply leads changed over, and ${id} turned round`, [parts, change(nets, a, z)], mono]); }
  const more = []; for (let i = 0; i < PAIRS; i++) { let c = nets, w = []; for (let k = 0; k < 2; k++) { const f = c.map(q => q.filter(x => x.includes('.'))), a = rnd(c.length), x = f[a][rnd(f[a].length)], b = (a + 1 + rnd(c.length - 1)) % c.length; if (!x) continue; w.push(`${x} moved from ${first(c[a], x)} to ${c[b][0]}`); c = c.map((q, h) => h === a ? q.filter(y => y !== x) : h === b ? q.concat(x) : q); } if (w.length === 2) more.push(['two', w.join(' and '), [parts, c.filter(q => q.length)]]); }
  for (const [kind, what, c, then] of [...cases, ...more]) {
    const t = count[kind] ||= { boards: 0, wrong: 0, silent: 0 }; let p; try { p = make(c); if (then) p = then(p); } catch (e) { skip++; continue; }
    t.boards++; const wrong = SBD.project.build(copy(p)), m = SBD.project.check(wrong).messages.filter(x => !OK.test(x.code))[0]; let why = '';
    if (!m) { t.silent++; if (kind === 'supply') why = 'nothing is said'; } else { m.kind = kind; why = kind === 'two' ? facts(judge(SBD, right, wrong, m, volts)) : judge(SBD, right, wrong, m, volts); }
    if (why) { bad++; t.wrong++; }
    if (why || show) console.log(`${why ? 'WRONG ' + why : 'ok'} | ${app} ${name}: ${what} | ${m ? `${m.level} ${m.code} ${m.text}` : 'no problems found'}`);
  }
}
// with two mistakes one cure cannot bring the right circuit back, so only what is said to be so counts
function facts(why) { return /is held|can get to that rail|that leg is joined|current is not that|gets no current|has a way|not on that rail|not joined|do not both/.test(why) ? why : ''; }
console.table(count);
console.log(`${Object.values(count).reduce((a, x) => a + x.boards, 0)} boards, ${bad} wrong first messages, ${Object.values(count).reduce((a, x) => a + x.silent, 0)} with nothing said, ${skip} not built`); process.exit(bad ? 1 : 0);
