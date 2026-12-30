// Follows the page's own advice to the end on every board of the truth table, on the right circuits that have a load, and on each of those with
// one mistake, on both apps.   node test/planner/follow.mjs [url, not used] [--only <words>] [--part i/n]
import { ENDS, LOADS, DIODES, make } from '../fixtures/ways.mjs'; import { CIRCUITS } from '../fixtures/circuits.mjs'; import { ROUND6 } from '../fixtures/round6.mjs'; import { follow, mistakes } from '../fixtures/follow.mjs'; import { execFile } from 'node:child_process';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, only = arg('--only'), part = arg('--part'), E = Object.keys(ENDS), CORES = 2, copy = o => JSON.parse(JSON.stringify(o)), add = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; };
const print = t => { for (const k of ['table', 'right circuit', 'one mistake']) { const x = t[k] || {}; console.log(`${k}: ${x.boards || 0} boards, ${x.steps || 0} checks, ${x.fits || 0} diodes fitted, ${x.turns || 0} turned, ${x.outs || 0} taken out, ${x.mends || 0} circuits put right, ${x.joins || 0} loose points joined to a rail, ${x.faults || 0} faults`); } return Object.values(t).reduce((n, x) => n + x.faults, 0); };
if (!part && !only) {
  const out = await Promise.all([...Array(CORES).keys()].map(i => new Promise(ok => execFile(process.execPath, [process.argv[1], '--part', `${i}/${CORES}`], { maxBuffer: 1e8 }, (e, o, r) => ok(o + (e && e.code !== 1 ? r : ''))))));
  const t = {}; for (const o of out) { const z = /^END (.*)$/m.exec(o); if (!z) { console.log(o.slice(-800)); process.exit(1); } for (const [k, v] of Object.entries(JSON.parse(z[1]))) add(t[k] = t[k] || {}, v); console.log(o.split('\n').filter(l => l && !l.startsWith('END')).slice(0, 400).join('\n')); }
  process.exit(print(t) ? 1 : 0); }
const [i0, of] = (part || '0/1').split('/').map(Number), sum = {}; let n = 0;
function go(kind, name, c, mend) { if (n++ % of !== i0 || (only && !new RegExp(only).test(name))) return;
  for (const app of ['strip', 'bread']) { if (app === 'bread' && Object.values(c.parts).some(x => /^relay/.test(x[0]))) continue; let r;
    try { r = follow(app, c, mend); } catch (e) { if (app === 'bread' && e.message === 'board full') continue; r = { faults: ['not built: ' + e.message.slice(0, 160)], steps: 0, fits: 0, turns: 0, outs: 0, mends: 0, joins: 0, said: [] }; }
    add(sum[kind] = sum[kind] || {}, { boards: 1, steps: r.steps, fits: r.fits, turns: r.turns, outs: r.outs, mends: r.mends, joins: r.joins, faults: r.faults.length ? 1 : 0 });
    if (r.faults.length || only) console.log(`${r.faults.length ? 'WRONG' : 'ok'} ${app} ${name}: ${r.faults.join('; ')}${r.said.map((s, i) => `\n   ${i + 1}. ${s.join('\n      ') || 'nothing said'}`).join('')}`); } }
for (const load of Object.keys(LOADS)) for (const e1 of E) for (const e2 of E) for (const fit of DIODES) { const c = make(load, e1, e2, fit);
  go('table', `${load}: ${e1} | ${e2}, diodes: ${fit}`, { ...c, volts: 5 }, c.ties.length ? (ps, ns) => { ns = copy(ns); for (const [r, pins] of c.ties) { const i = ns.findIndex(k => pins.some(q => k.includes(q))), k = i < 0 ? [pins[0]] : ns.splice(i, 1)[0]; const j = ns.findIndex(z => z[0] === r); if (j < 0) ns.unshift([r, ...k]); else ns[j].push(...k); } return [ps, ns]; } : null); }
const has = p => Object.values(p).some(x => /^(relay|off:(motor|solenoid)$)/.test(x[0])), right = [...Object.entries(CIRCUITS).map(([k, [volts, parts, nets]]) => [k, { parts, nets, volts }]), ...ROUND6.filter(r => !r[4].length).map(([k, volts, parts, nets]) => [k, { parts, nets, volts }])].filter(([, c]) => has(c.parts));
for (const [name, c] of right) { go('right circuit', name, c, null); for (const [what, z, mend] of mistakes(c)) go('one mistake', `${name}: ${what}`, z, mend); }
if (only) print(sum); else console.log('END ' + JSON.stringify(sum)); process.exit(Object.values(sum).some(x => x.faults) ? 1 : 0);
