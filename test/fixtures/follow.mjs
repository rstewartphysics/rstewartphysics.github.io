/* Does what Check my board says, as a pupil would: each thing in the order it is written, then checks again, until there is nothing left to do.
   A diode that the page had the pupil fit or turn must never join +V to 0 V, in any state of the switches, contacts, transistors and chip
   outputs, at any step.  What conducts is worked out by the solver in ways.mjs, not by the engine. */
import { board as strip, SBD as S } from './wire.mjs'; import { board as bread, SBD as B } from '../learn-bb/wire.mjs'; import { forBread } from './circuits.mjs'; import { join, wiring, flows, solve } from './ways.mjs';
const D = ['diode-4', '1N4001'], copy = o => JSON.parse(JSON.stringify(o)), ENDS = { motor: null, solenoid: null, relay: ['2', '9'] };
export function project(app, parts, nets, volts) {
  const X = app === 'strip' ? S : B; let p; nets = nets.filter(n => n.length > 1 || /^[+-]$/.test(n[0]));
  if (app === 'strip') { try { p = strip(parts, nets, volts, 6); } catch (e) { if (e.message !== 'board full') throw e; p = strip(parts, nets, volts, 14); } const z = p.boards[0].size; for (let r = 0; r < z.tracks - nets.length; r++) for (let k = 66; k < z.holes; k += 70) p.boards[0].cuts.push(X.ref({ r, c: k })); }
  else { p = bread(...forBread(parts, nets), () => 0); p.supply = volts; }
  return X.project.build(p);
}
const lead = (app, m, id, words) => { const X = app === 'strip' ? S : B, P = X.project, f = m.parts[id].pins.filter(q => words.startsWith(P.legWords(m, q))); if (f.length < 2) return f[0];
  return f.find(q => words.endsWith(' ' + (app === 'strip' ? 'track ' + X.rowLetter(m.pins[q].hole.r) : P.netWords(m.boards[0].board, X.ref(m.pins[q].hole))))); };
const loads = parts => Object.keys(parts).filter(id => /^(relay|off:(motor|solenoid)$)/.test(parts[id][0])).map(id => [id, /^relay/.test(parts[id][0]) ? ENDS.relay : parts[id][2]]);
const onNet = (nets, pin) => nets.findIndex(n => n.includes(pin)), put = (nets, pin, by) => { const i = onNet(nets, by); if (i < 0) nets.push([by, pin]); else nets[i].push(pin); };
const drop = (nets, pin) => nets.map(n => n.filter(x => x !== pin)).filter(n => n.length);
/* c: { parts, nets, volts }.  mend(parts, nets) gives the nets with the missing wire joined, or the part back, and leaves the diodes as they are.
   Returns { faults: [words], steps, fits, turns, outs, mends } */
export function follow(app, c, mend) {
  let parts = copy(c.parts), nets = copy(c.nets), mended = !mend, r = { faults: [], steps: 0, fits: 0, turns: 0, outs: 0, mends: 0, said: [] }; const given = {};
  const safe = (where, ps = parts, ns = nets, motorOnly) => { const w = wiring(ps, join(ns)); for (const d of Object.keys(given)) if (ps[d] && (!motorOnly || given[d] === 'motor') && flows(w, w.net(d + '.a'), w.net(d + '.k'))) { r.faults.push(`${d} joins +V to 0 V ${where}`); return false; } return true; };
  for (let round = 0; round < 6; round++) {
    const m = project(app, parts, nets, c.volts), ms = (app === 'strip' ? S : B).project.check(m).messages.filter(x => x.level < 3 && x.code !== 'C20'); r.said.push(ms.map(x => `${x.level} ${x.code} ${x.text}`)); let did = false;
    for (const x of ms) { let g;
      if (g = /Fit a diode across (?:the coil|[A-Z]+\d+), with the band to ([A-Z]+\d+)'s (.*)\.$/.exec(x.text)) { const k = lead(app, m, g[1], g[2]), a = m.parts[g[1]].pins.filter(q => (loads(parts).find(l => l[0] === g[1])[1]).includes(q.slice(g[1].length + 1)) && q !== k)[0], d = 'D9' + r.fits;
        if (!k || !a) { r.faults.push('no such lead: ' + x.text); continue; } parts[d] = D; put(nets, d + '.k', k); put(nets, d + '.a', a); given[d] = m.parts[g[1]].kind; r.fits++; did = true; safe('as soon as it is fitted'); }
      else if (/Fit a diode|with the band to/.test(x.text)) r.faults.push('no lead named: ' + x.text);
      else if ((g = /Turn (D\d+) round/.exec(x.text)) && parts[g[1]]) { const d = g[1]; nets = nets.map(n => n.map(q => q === d + '.a' ? d + '.k' : q === d + '.k' ? d + '.a' : q)); given[d] = x.part && /motor/.test(x.text) ? 'motor' : 'other'; r.turns++; did = true; safe('as soon as it is turned'); }
      else if ((g = /Take (D\d+) out/.exec(x.text)) && parts[g[1]]) { const d = g[1]; delete parts[d]; nets = drop(drop(nets, d + '.a'), d + '.k'); if (given[d]) r.faults.push(d + ' has to come out again'); delete given[d]; r.outs++; did = true; }
      else if (!mended && !/ C(5|6|32|47) /.test(` ${x.code} `)) { [parts, nets] = mend(parts, nets); mended = did = true; r.mends++; safe('when the circuit is put right'); break; } }      // the rest was about the board as it was
    r.steps++; if (!did) { if (mended) break; [parts, nets] = mend(parts, nets); mended = true; r.mends++; safe('when the circuit is put right'); }
  }
  const last = r.said[r.said.length - 1], by = join(nets);
  for (const [id, ends] of loads(parts)) { const [x, y] = ends.map(q => id + '.' + q), w = wiring(parts, by), a = w.net(x), z = w.net(y), across = Object.keys(parts).filter(d => /^diode/.test(parts[d][0]) && [[a, z], [z, a]].some(([p, q]) => w.net(d + '.a') === p && w.net(d + '.k') === q)), way = solve(parts, by, x, y).way;
    const clamps = [a, z].every(n => ['+', '-'].every(k => n === k || Object.keys(parts).some(d => /^diode/.test(parts[d][0]) && w.net(d + (k === '+' ? '.a' : '.k')) === n && w.net(d + (k === '+' ? '.k' : '.a')) === k)));
    r.ways = (r.ways || []).concat(way + (across.length ? ' with' : clamps ? ' four' : ' without')); if (way === 'one' && !across.length && !clamps && !last.length) r.faults.push(`${id} runs one way with no diode, and nothing is said`);
    if (way === 'two' && across.length && !last.length) r.faults.push(`${id} runs both ways with a diode across it, and nothing is said`); }
  // more than the page asks: every loose contact or leg joined to each rail in turn.  A diode given to a motor has to stand that too
  const used = new Set(nets.filter(n => n.length > 1).flat()), all = Object.keys(parts).flatMap(id => (/^relay/.test(parts[id][0]) ? ['1', '10'] : /^off:toggle/.test(parts[id][0]) ? parts[id][2] : /^spdt/.test(parts[id][0]) ? ['c', '1', '2'] : /^(npn|pnp)/.test(parts[id][0]) ? ['c', 'e'] : /^mosfet/.test(parts[id][0]) ? ['d', 's'] : []).map(q => id + '.' + q)).filter(q => !used.has(q));
  r.joins = 0; if (Object.values(given).includes('motor')) for (const q of all) for (const k of ['+', '-']) { r.joins++; if (!safe(`when ${q} is joined to ${k}`, parts, [...drop(nets, q), [k, q]].reduce((o, n) => { const i = /^[+-]$/.test(n[0]) ? o.findIndex(y => y[0] === n[0]) : -1; if (i < 0) o.push([...n]); else o[i].push(...n.slice(1)); return o; }, []), true)) break; }
  return r;
}
/* every single mistake on a right circuit: [what, circuit, mend] */
export function mistakes({ parts, nets, volts }) {
  const out = [], POLAR = { diode: ['a', 'k'], npn: ['c', 'e'], pnp: ['c', 'e'], mosfet: ['d', 's'], led: ['a', 'k'] }, late = ps => Object.keys(ps).filter(id => !parts[id]);
  const more = (ns, mineNets) => { const o = copy(ns); for (const n of mineNets) for (const q of n) if (/^D9\d+\./.test(q)) { const f = n.find(z => !/^D9\d+\./.test(z)); f && put(o, q, f); } return o; };
  const back = (ps, ns) => { const p2 = copy(parts); late(ps).forEach(d => { p2[d] = ps[d]; }); return [p2, more(nets, ns)]; };
  for (const n of nets) for (const pin of n) if (pin.includes('.')) out.push([`the wire to ${pin} off`, { parts, nets: drop(nets, pin), volts }, back]);
  for (const id of Object.keys(parts)) { const k = Object.keys(POLAR).find(x => parts[id][0].startsWith(x)); if (!k) continue; const [a, b] = POLAR[k].map(x => id + '.' + x);
    out.push([`${id} the wrong way round`, { parts, nets: nets.map(n => n.map(q => q === a ? b : q === b ? a : q)), volts }, k === 'diode' ? null : back]);
    if (k === 'diode') { const p2 = copy(parts); delete p2[id]; out.push([`no ${id}`, { parts: p2, nets: drop(drop(nets, a), b), volts }, null]); } }
  for (const r of ['+', '-']) out.push([`no wire to ${r === '+' ? '+V' : '0 V'}`, { parts, nets: [[r], ...nets.map(n => n[0] === r ? n.slice(1) : n)], volts }, back]);
  return out;
}
