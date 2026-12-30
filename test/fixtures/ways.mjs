// R6-1 to R6-3: which way can current go through a load?  Every pair of end types at its two ends, for each load and each way of fitting
// diodes.  The verdict wanted is worked out here, from the parts and nets alone, by going through every state of the switches, relay
// contacts and transistors: nothing is taken from the engine.
const R = v => ['res-4', v], BTN = ['button-s4', 'push switch'], NPN = ['npn-92', 'BFY51'], PNP = ['pnp-92', 'BC557B'], FET = ['mosfet-3', 'IRL540'], D = ['diode-4', '1N4001'], RLY = ['relay-g5v1', '5 V relay (G5V-1)'],
  OFF = (k, pins = ['1', '2'], v = '') => ['off:' + k, v, pins], CH = OFF('toggle-switch', ['1', '2', '3']), other = r => r === '+' ? '-' : '+';
/* one end of the load: its parts, its nets and the pins on the load.  n: 1 or 2, which end.  x: a net of its own name that has no link to a rail */
const drive = (q, c, low) => [{ ['S' + q]: BTN, ['R' + q]: R('1 kΩ'), ['P' + q]: R('10 kΩ') }, [[low ? '+' : '-', `S${q}.1`], [low ? '-' : '+', `P${q}.2`], [`S${q}.3`, `P${q}.1`, `R${q}.1`], [`R${q}.2`, c]]];
const tr = (q, kind, rail) => { const low = kind !== 'pnp', [ps, ns] = drive(q, `TR${q}.${kind === 'fet' ? 'g' : 'b'}`, low), [hi, lo] = kind === 'fet' ? ['d', 's'] : kind === 'npn' ? ['c', 'e'] : ['e', 'c'], up = rail === '+' || rail === 'x+';
  return [{ ...ps, ['TR' + q]: { npn: NPN, pnp: PNP, fet: FET }[kind] }, [...ns, [rail, `TR${q}.${up ? hi : lo}`]], [`TR${q}.${up ? lo : hi}`]]; };
const relay = (n, on, rest) => [{ ['S' + n]: BTN, ['RLY' + n]: RLY, ['D8' + n]: D }, [['+', `S${n}.1`], [`S${n}.3`, `RLY${n}.2`, `D8${n}.k`], ['-', `RLY${n}.9`, `D8${n}.a`], ...(on ? [[on, `RLY${n}.10`]] : []), ...(rest ? [[rest, `RLY${n}.1`]] : [])], [`RLY${n}.5`]];
const change = (n, a, b) => [{ ['SW' + n]: CH }, [...(a ? [[a, `SW${n}.1`]] : []), ...(b ? [[b, `SW${n}.3`]] : [])], [`SW${n}.2`]];
const pair = (n, hi, lo, k = 'npn') => { const u = tr(n + '1', k, hi), d = tr(n + '2', 'npn', lo); return [{ ...u[0], ...d[0] }, [...u[1], ...d[1]], [...u[2], ...d[2]]]; };
export const ENDS = { 'nothing joined': () => [{}, [], []] };
for (const r of ['+', '-']) Object.assign(ENDS, {
  [`${r} rail`]: () => [{}, [], [r]], [`on/off switch to ${r}`]: n => [{ ['S' + n]: BTN }, [[r, `S${n}.1`]], [`S${n}.3`]], [`changeover, only ${r} used`]: n => change(n, r), [`relay, closes to ${r}`]: n => relay(n, r), [`relay, rests on ${r}`]: n => relay(n, '', r),
  [`npn to ${r}`]: n => tr(n, 'npn', r), [`pnp to ${r}`]: n => tr(n, 'pnp', r), [`MOSFET to ${r}`]: n => tr(n, 'fet', r),
  [`changeover, no link to ${r}`]: n => change(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-'), [`relay, no link to ${r}`]: n => relay(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-'), [`two npn, no link to ${r}`]: n => pair(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-') });
Object.assign(ENDS, { 'changeover, both used': n => change(n, '+', '-'), 'relay, both used': n => relay(n, '+', '-'), 'two npn': n => pair(n, '+', '-'), 'pnp and npn': n => pair(n, '+', '-', 'pnp') });
export const LOADS = { motor: [OFF('motor', ['+', '-']), '+', '-'], relay: [RLY, '2', '9'], solenoid: [OFF('solenoid'), '1', '2'], buzzer: [['buzzer-2', 'buzzer'], '+', '-'] };
export const DIODES = ['none', 'right', 'backward', 'four'];

/* ---- the solver */
const NODE = '+-', join = nets => { const by = {}; for (const [k, ...pins] of nets) { const key = k.includes('.') ? null : k; if (key) (by[key] = by[key] || []).push(...pins); else (by['#' + k] = by['#' + k] || []).push(k, ...pins); } return by; };
function solve(parts, by, A, Z, motor) {
  const at = {}; for (const [n, pins] of Object.entries(by)) for (const p of pins) at[p] = n; const net = p => at[p] || p;
  const devs = [], X = 'LOAD';
  for (const [id, [fp]] of Object.entries(parts)) { if (id === X) continue; const p = q => net(id + '.' + q);
    if (fp === BTN[0]) devs.push([id, [], [[p(1), p(3)], [p(3), p(1)]]]); else if (fp === CH[0]) devs.push([id, [[p(2), p(1)], [p(1), p(2)]], [[p(2), p(3)], [p(3), p(2)]]]);
    else if (fp === RLY[0]) devs.push([id, [[p(5), p(1)], [p(1), p(5)]], [[p(5), p(10)], [p(10), p(5)]]]); else if (fp === NPN[0]) devs.push([id, [], [[p('c'), p('e')]]]); else if (fp === PNP[0]) devs.push([id, [], [[p('e'), p('c')]]]);
    else if (fp === FET[0]) devs.push([id, [[p('s'), p('d')]], [[p('d'), p('s')], [p('s'), p('d')]]]); }
  const spread = (from, edges) => { const got = new Set([from]); for (let grew = true; grew;) { grew = false; for (const [a, b] of edges) if (got.has(a) && !got.has(b)) { got.add(b); grew = true; } } return got; };
  const a = net(A), z = net(Z), run = tied => { let fwd = false, rev = false; const sub = n => tied && n === tied[0] ? tied[1] : n;
    for (let s = 0; s < 1 << devs.length && !(fwd && rev); s++) { const edges = devs.flatMap(([, off, on], i) => s >> i & 1 ? on : off).map(e => e.map(sub)).filter(([x]) => true), up = spread('+', edges.filter(e => e[1] !== '-')), dn = spread('-', edges.filter(e => e[0] !== '+').map(([x, y]) => [y, x]));
      if (up.has(a) && !dn.has(a) && dn.has(z) && !up.has(z)) fwd = true; if (up.has(z) && !dn.has(z) && dn.has(a) && !up.has(a)) rev = true; } return { fwd, rev }; };
  const r = run(); if (r.fwd && r.rev) return { way: 'two' };
  // one floating net that both ends get to, through different devices
  const into = (from, not) => { const seen = new Set([from]), by2 = {}; for (const go = [from]; go.length;) { const n = go.pop(); for (const [id, off, on] of devs) for (const [x, y] of [...off, ...on]) for (const [p, q] of [[x, y], [y, x]]) if (p === n && !NODE.includes(q) && q !== not) { (by2[q] = by2[q] || new Set()).add(id); if (!seen.has(q)) { seen.add(q); go.push(q); } } } return by2; };
  if (!NODE.includes(a) && !NODE.includes(z)) { const P = into(a, z), Q = into(z, a);
    for (const n of Object.keys(P)) if (n !== a && n !== z && Q[n] && [...P[n]].some(d => [...Q[n]].some(e => e !== d))) for (const rail of NODE) { const t = run([n, rail]); if (t.fwd && t.rev) return { way: 'open', rail, pins: by[n] || [n] }; } }
  // a motor only: any one point with nothing on it, or a floating net, on either side.  A net with a way on to a rail is not one
  const all = [...new Set([...Object.keys(into(a, z)), ...Object.keys(into(z, a))])].filter(n => n !== a && n !== z);
  if (motor) for (const n of all) { let tied = false;
    for (let s = 0; s < 1 << devs.length && !tied; s++) { const es = devs.flatMap(([, off, on], i) => s >> i & 1 ? on : off).filter(([x, y]) => ![x, y].some(v => v === a || v === z)); if (['+', '-'].some(k => spread(n, k === '+' ? es.map(([x, y]) => [y, x]) : es).has(k))) tied = true; }
    if (!tied) for (const rail of NODE) { const t = run([n, rail]); if (t.fwd && t.rev) return { way: 'maybe', rail, pins: by[n] || [n], high: r.rev ? Z : A }; } }
  return { way: r.fwd || r.rev ? 'one' : 'never', high: r.rev ? Z : A, ...r };
}
/* ---- one case: parts and nets for the board builder, and what is wanted */
export function make(load, e1, e2, fit) {
  const [kind, value, p, q] = [LOADS[load][0][0], LOADS[load][0][1], LOADS[load][1], LOADS[load][2]], one = ENDS[e1]('1'), two = ENDS[e2]('2'), A = 'LOAD.' + p, Z = 'LOAD.' + q, id = { motor: 'M1', relay: 'RLY9', solenoid: 'SOL1', buzzer: 'BZ1' }[load];
  const parts = { LOAD: [kind, value, LOADS[load][0][2]], ...one[0], ...two[0] }, nets = [...one[1], ...two[1]];
  const side = (list, pin) => list.length === 1 && NODE.includes(list[0]) ? nets.push([list[0], pin]) : nets.push([pin === A ? 'a' : 'z', ...list, pin]); side(one[2], A); side(two[2], Z);
  let by = join(nets); const want = { ...solve(parts, by, A, Z, load === 'motor'), id }, rail = s => Object.keys(by).find(n => by[n].includes(s)), put = (k, pin) => { (by[k] = by[k] || []).push(pin); };
  const top = want.high || A, bot = top === A ? Z : A;
  if (fit === 'right' || fit === 'backward') { parts.D1 = D; put(rail(top), fit === 'right' ? 'D1.k' : 'D1.a'); put(rail(bot), fit === 'right' ? 'D1.a' : 'D1.k'); }
  // on an end that is on a rail already, a diode to that rail would have both legs together: it is left out
  if (fit === 'four') [['D1', A, '+'], ['D2', Z, '+'], ['D3', A, '-'], ['D4', Z, '-']].forEach(([d, end, r]) => { if (rail(end) === r) return; parts[d] = D; put(rail(end), d + (r === '+' ? '.a' : '.k')); put(r, d + (r === '+' ? '.k' : '.a')); });
  const name = s => s.replace(/^LOAD\./, id + '.'), keep = Object.entries(by).map(([k, pins]) => NODE.includes(k) ? [k, ...pins.map(name)] : pins.map(name)).filter(k => k.length > 1); delete parts.LOAD;
  for (const r of ['-', '+']) if (!keep.some(k => k[0] === r)) keep.unshift([r]);
  return { parts: { [id]: [kind, value, LOADS[load][0][2]].slice(0, kind.startsWith('off') ? 3 : 2), ...parts }, nets: keep.sort((x, y) => NODE.indexOf(y[0]) - NODE.indexOf(x[0])), want };
}
/* ---- does what was said fit?  said: ['1 C5 …'].  Returns the fault, or null */
export function judge(want, fit, load, said) {
  const { way, id } = want, coil = load !== 'buzzer', bad = said.filter(m => /^[12]/.test(m)), ask = bad.some(m => /C5 /.test(m)), swap = bad.some(m => /must not go straight across/.test(m)), names = bad.filter(m => /\bD[1-4]\b/.test(m) && !/ C(9|38) /.test(m));
  if (!coil && ask) return 'a buzzer needs no diode';
  if (way === 'two' || way === 'open') {
    if (way === 'open' && !bad.some(m => new RegExp(` (C38|C9) .*(nothing joins (it|them) to ${want.rail === '+' ? '\\+' : '0 V'}|nothing else is joined)`).test(m))) return 'the missing link is not named';
    if (fit === 'none') return ask || swap ? 'diode advice for a load that runs both ways' : null;
    if (fit === 'four') return names.length || ask || said.some(m => /D\d never passes/.test(m)) ? 'blames a bridge diode' : null;
    return !swap ? 'the diode across it is not named' : ask || bad.some(m => /Turn D1 round/.test(m)) ? 'wrong advice about the diode' : null; }
  if (way === 'maybe') { const m = said.find(x => / C47 /.test(x)), pt = want.pins.map(q => q.split('.')[0]), four = fit === 'four';
    if (!m || m[0] > '2' || !pt.some(q => m.includes(q)) || !/nothing( else)?\b.* is meant to run both ways, join (them|\w+'s .+) to /.test(m) || !m.includes(` to ${want.rail === '+' ? '+5 V' : '0 V'}${four ? '.' : ' and put'}`)) return 'the bare point is not named with both possibilities';
    if (!four && !/put no single diode across .*If \w+ only runs one way, it needs/.test(m)) return 'it does not say both possibilities';
    if (ask || swap || bad.some(x => x !== m && (/no load/.test(x) || /\bD[1-4]\b/.test(x) && !/ C(9|38) /.test(x)))) return 'says a fact about the diode'; return null; }
  if (said.some(m => / C47 /.test(m))) return 'says it may run both ways';
  if (swap) return 'says it can run both ways';
  if (way === 'never') return bad.length ? null : 'it can never run, and nothing is said';
  if (fit === 'none') return ask === coil ? null : 'the missing diode is not named';
  if (fit === 'backward') return names.length ? null : 'the backward diode is not named';
  return ask || names.length ? 'blames a right diode' : null;
}
