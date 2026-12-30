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
const press = (n, r) => [{ ['SW' + n]: OFF('toggle-switch') }, [[r, `SW${n}.1`]], [`SW${n}.2`]], byToggle = (n, on, rest) => { const [ps, ns, x] = relay(n, on, rest); delete ps['S' + n]; ps['SW' + n] = OFF('toggle-switch'); return [ps, ns.map(k => k.map(q => q === `S${n}.1` ? `SW${n}.1` : q === `S${n}.3` ? `SW${n}.2` : q)), x]; };
const change = (n, a, b) => [{ ['SW' + n]: CH }, [...(a ? [[a, `SW${n}.1`]] : []), ...(b ? [[b, `SW${n}.3`]] : [])], [`SW${n}.2`]];
const pair = (n, hi, lo, k = 'npn') => { const u = tr(n + '1', k, hi), d = tr(n + '2', 'npn', lo); return [{ ...u[0], ...d[0] }, [...u[1], ...d[1]], [...u[2], ...d[2]]]; };
export const ENDS = { 'nothing joined': () => [{}, [], []] };
for (const r of ['+', '-']) Object.assign(ENDS, {
  [`${r} rail`]: () => [{}, [], [r]], [`on/off switch to ${r}`]: n => [{ ['S' + n]: BTN }, [[r, `S${n}.1`]], [`S${n}.3`]], [`toggle to ${r}`]: n => press(n, r), [`changeover, only ${r} used`]: n => change(n, r), [`relay, closes to ${r}`]: n => relay(n, r), [`relay, rests on ${r}`]: n => relay(n, '', r),
  [`npn to ${r}`]: n => tr(n, 'npn', r), [`pnp to ${r}`]: n => tr(n, 'pnp', r), [`MOSFET to ${r}`]: n => tr(n, 'fet', r),
  [`changeover, no link to ${r}`]: n => change(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-'), [`relay, no link to ${r}`]: n => relay(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-'), [`two npn, no link to ${r}`]: n => pair(n, r === '+' ? 'x+' : '+', r === '-' ? 'x-' : '-') });
Object.assign(ENDS, { 'changeover, both used': n => change(n, '+', '-'), 'relay, both used': n => relay(n, '+', '-'), 'relay on a toggle, both used': n => byToggle(n, '+', '-'), 'two npn': n => pair(n, '+', '-'), 'pnp and npn': n => pair(n, '+', '-', 'pnp') });
export const LOADS = { motor: [OFF('motor', ['+', '-']), '+', '-'], relay: [RLY, '2', '9'], solenoid: [OFF('solenoid'), '1', '2'], buzzer: [['buzzer-2', 'buzzer'], '+', '-'] };
export const DIODES = ['none', 'right', 'backward', 'four'];

/* ---- the solver.  by: { net: [pins] }, '+' and '-' the rails */
const NODE = '+-';
export const join = nets => { const by = {}; for (const [k, ...pins] of nets) { const key = k.includes('.') ? '#' + k : k; (by[key] = by[key] || []).push(...(k.includes('.') ? [k] : []), ...pins); } return by; };
const ohms = v => { const m = /^([\d.]+)\s*(k|M)?/.exec(v || ''); return m ? m[1] * ({ k: 1e3, M: 1e6 }[m[2]] || 1) : 1e3; };
/* everything that joins two nets and can change: [id, ways through in one position, ways through in the other].  Fixed: a small resistor and a fuse */
export function wiring(parts, by) {
  const at = {}; for (const [n, pins] of Object.entries(by)) for (const p of pins) at[p] = n; const net = p => at[p] || p, both = (a, b) => [[a, b], [b, a]], devs = {}, fixed = [];
  for (const [id, [fp, v, leads]] of Object.entries(parts)) { const p = q => net(id + '.' + q);
    if (/^button/.test(fp) || /^off:push-to/.test(fp) || (/^off:toggle/.test(fp) && leads.length === 2)) devs[id] = [[], fp === 'button-4' ? both(p(1), p(2)) : /^off/.test(fp) ? both(p(leads[0]), p(leads[1])) : both(p(1), p(3))];
    else if (/^off:toggle/.test(fp)) devs[id] = [both(p(2), p(1)), both(p(2), p(3))]; else if (/^spdt/.test(fp)) devs[id] = [both(p('c'), p(1)), both(p('c'), p(2))];
    else if (/^relay/.test(fp)) { const key = 'coil ' + [p(2), p(9)].sort(), d = devs[key] = devs[key] || [[], []]; d[0].push(...both(p(5), p(1))); d[1].push(...both(p(5), p(10))); }
    else if (/^npn/.test(fp)) devs[id] = [[], [[p('c'), p('e')]]]; else if (/^pnp/.test(fp)) devs[id] = [[], [[p('e'), p('c')]]]; else if (/^mosfet/.test(fp)) devs[id] = [[[p('s'), p('d')]], both(p('d'), p('s'))];
    else if (/^res/.test(fp) && ohms(v) <= 100) fixed.push(...both(p(1), p(2))); else if (/fuse/.test(fp)) { const f = (by && Object.values(by).flat().filter(q => q.startsWith(id + '.'))) || []; f.forEach(q => fixed.push(...both(net(f[0]), net(q)))); }
    else if (/^dip/.test(fp)) for (const o of { 555: [3], 741: [6], 7404: [2, 4, 6, 8, 10, 12], 7408: [3, 6, 8, 11], 7432: [3, 6, 8, 11] }[v] || []) if (at[id + '.' + o]) devs[id + '.' + o] = [[['-', p(o)], [p(o), '-']], [['+', p(o)], [p(o), '+']]]; }
  return { net, devs: Object.values(devs), fixed, names: Object.keys(devs) };
}
const reach = (from, edges) => { const got = new Set([from]); for (let grew = true; grew;) { grew = false; for (const [a, b] of edges) if (got.has(a) && !got.has(b)) { got.add(b); grew = true; } } return got; };
// every state: is `from` on the + side only, while `to` is on the 0 V side only?
export function flows(w, from, to, tied) {
  const sub = n => (tied || {})[n] || n, a = sub(from), z = sub(to);
  for (let s = 0; s < 1 << w.devs.length; s++) { const edges = [...w.fixed, ...w.devs.flatMap(([off, on], i) => s >> i & 1 ? on : off)].map(e => e.map(sub)), up = reach('+', edges.filter(e => e[1] !== '-')), dn = reach('-', edges.filter(e => e[0] !== '+').map(([x, y]) => [y, x]));
    if (up.has(a) && !dn.has(a) && dn.has(z) && !up.has(z)) return true; }
  return false;
}
export function solve(parts, by, A, Z) {
  const w = wiring(parts, by), a = w.net(A), z = w.net(Z), run = tied => ({ fwd: flows(w, a, z, tied), rev: flows(w, z, a, tied) }), r = run();
  if (r.fwd && r.rev) return { way: 'two' };
  const into = (from, not) => { const seen = new Set([from]), by2 = {}; for (const go = [from]; go.length;) { const n = go.pop(); w.devs.forEach(([off, on], id) => { for (const [x, y] of [...off, ...on]) for (const [p, q] of [[x, y], [y, x]]) if (p === n && !NODE.includes(q) && q !== not) { (by2[q] = by2[q] || new Set()).add(id); if (!seen.has(q)) { seen.add(q); go.push(q); } } }); } return by2; };
  const P = into(a, z), Q = into(z, a), main = (n, only = NODE) => only.includes(n) || only.split('').some(r => by[r] && by[r].length === 1 && parts[by[r][0].split('.')[0]]?.[2]?.length === 2 && parts[by[r][0].split('.')[0]][0] === 'off:toggle-switch' && by[n]?.includes(by[r][0].replace(/\d$/, k => 3 - k))), straight = [a, z].some(n => main(n));      // the only thing on a rail is a switch: all the current goes through it
  // one floating net that both ends get to, through different devices
  if (!straight) for (const n of Object.keys(P)) if (n !== a && n !== z && Q[n] && [...P[n]].some(d => [...Q[n]].some(e => e !== d))) for (const rail of NODE) { const t = run({ [n]: rail }); if (t.fwd && t.rev) return { way: 'open', rail, pins: by[n] || [n], straight }; }
  // points of the drive that get to neither rail in any state: could it run both ways with each of them joined to one?
  const loose = [...new Set([...Object.keys(P), ...Object.keys(Q)])].filter(n => n !== a && n !== z && !(by[n] || []).some(q => /^(R\d|LED|IC|LP)/.test(q)) && !NODE.split('').some(k => { for (let s = 0; s < 1 << w.devs.length; s++) { const es = w.devs.flatMap(([off, on], i) => s >> i & 1 ? on : off).filter(e => !e.some(v => v === a || v === z)); if (reach(n, k === '+' ? es.map(([x, y]) => [y, x]) : es).has(k)) return true; } return false; }));
  let bare = false; for (let s = 0; s < 1 << loose.length && !bare; s++) { const t = Object.fromEntries(loose.map((n, i) => [n, NODE[s >> i & 1]])); bare = flows(w, a, z, t) && flows(w, z, a, t); }
  return { way: r.fwd || r.rev ? 'one' : 'never', high: r.fwd ? A : r.rev || main(a, '-') || main(z, '+') ? Z : A, straight, bare, ...r };
}
/* ---- one case: parts and nets for the board builder, and what is wanted */
export function make(load, e1, e2, fit) {
  const [kind, value, p, q] = [LOADS[load][0][0], LOADS[load][0][1], LOADS[load][1], LOADS[load][2]], one = ENDS[e1]('1'), two = ENDS[e2]('2'), A = 'LOAD.' + p, Z = 'LOAD.' + q, id = { motor: 'M1', relay: 'RLY9', solenoid: 'SOL1', buzzer: 'BZ1' }[load];
  const parts = { LOAD: [kind, value, LOADS[load][0][2]], ...one[0], ...two[0] }, nets = [...one[1], ...two[1]];
  const side = (list, pin) => list.length === 1 && NODE.includes(list[0]) ? nets.push([list[0], pin]) : nets.push([pin === A ? 'a' : 'z', ...list, pin]); side(one[2], A); side(two[2], Z);
  let by = join(nets); const want = { ...solve(parts, by, A, Z), id }, rail = s => Object.keys(by).find(n => by[n].includes(s)), put = (k, pin) => { (by[k] = by[k] || []).push(pin); };
  const top = want.high || A, bot = top === A ? Z : A;
  if (fit === 'right' || fit === 'backward') { parts.D1 = D; put(rail(top), fit === 'right' ? 'D1.k' : 'D1.a'); put(rail(bot), fit === 'right' ? 'D1.a' : 'D1.k'); }
  // on an end that is on a rail already, a diode to that rail would have both legs together: it is left out
  if (fit === 'four') [['D1', A, '+'], ['D2', Z, '+'], ['D3', A, '-'], ['D4', Z, '-']].forEach(([d, end, r]) => { if (rail(end) === r) return; parts[d] = D; put(rail(end), d + (r === '+' ? '.a' : '.k')); put(r, d + (r === '+' ? '.k' : '.a')); });
  if (fit === 'four') want.straight = solve(parts, by, A, Z).straight;
  const ties = ['+', '-'].map(r => [r, by['x' + r]]).filter(t => t[1]).map(([r, pins]) => [r, pins.map(x => x.replace(/^LOAD\./, id + '.'))]);
  const name = s => s.replace(/^LOAD\./, id + '.'), keep = Object.entries(by).map(([k, pins]) => NODE.includes(k) ? [k, ...pins.map(name)] : pins.map(name)).filter(k => k.length > 1); delete parts.LOAD;
  for (const r of ['-', '+']) if (!keep.some(k => k[0] === r)) keep.unshift([r]);
  return { parts: { [id]: [kind, value, LOADS[load][0][2]].slice(0, kind.startsWith('off') ? 3 : 2), ...parts }, nets: keep.sort((x, y) => NODE.indexOf(y[0]) - NODE.indexOf(x[0])), want, ties };
}
/* ---- does what was said fit?  said: ['1 C5 …'].  Returns the fault, or null */
const LEAD = { motor: { '+': '+ lead', '-': '\u2212 lead' }, relay: { 2: 'pin 2', 9: 'pin 9' }, solenoid: { 1: 'green lead', 2: 'green lead' }, buzzer: { '+': '+ leg', '-': '\u2212 leg' } };
export function judge(want, fit, load, said) {
  const { way, id } = want, bad = said.filter(m => /^[12]/.test(m)), fits = bad.filter(m => /Fit a diode|Turn D\d round/.test(m)), names = bad.filter(m => /\bD[1-4]\b/.test(m) && !/ C(9|38|47) /.test(m)), out = bad.some(m => / C32 D1 .*Take D1 out\./.test(m)), unsure = bad.filter(m => / C47 /.test(m)), across = fit === 'right' || fit === 'backward';
  if (load === 'buzzer' && bad.some(m => / C(5|47) /.test(m))) return 'a buzzer needs no diode';
  const wire = said.findIndex(m => / C(8|9|38) /.test(m) && m[0] < 3), dio = said.findIndex(m => / C(5|6|32|47) /.test(m) && m[0] < 3); if (load === 'motor' && wire >= 0 && dio >= 0 && dio < wire) return 'the diode comes before the missing wire';
  if (!want.straight && load === 'motor' && fits.length) return 'tells a pupil to fit or turn a diode where neither end is on a rail';
  const lead = want.high && LEAD[load][want.high.slice(5)]; if (way !== 'two' && fits.some(m => !m.includes(`${id}'s ${lead}`))) return 'the wrong lead';
  if (way === 'two') return fit === 'none' ? fits.length || unsure.length ? 'diode advice for a load that runs both ways' : null : fit === 'four' ? names.length || unsure.length || said.some(m => /D\d never passes/.test(m)) ? 'blames a bridge diode' : null : !bad.some(m => /D1 must not go straight across .*Take D1 out/.test(m)) || fits.length ? 'the diode across it is not to come out' : null;
  if (way === 'open') return !bad.some(m => new RegExp(` (C38|C9) .*(nothing joins (it|them) to ${want.rail === '+' ? '\\+' : '0 V'}|nothing else is joined)`).test(m)) ? 'the missing link is not named' : fits.length || names.length ? 'a fact about the diode' : load === 'motor' && fit !== 'four' && !unsure.length ? 'no caution' : null;
  if (bad.some(m => /both ways, so /.test(m))) return 'says it can run both ways';
  if (fit === 'four' && names.length) return 'blames a bridge diode';
  if (load === 'motor' && !want.straight) {
    if (way === 'one' && fit === 'backward') return out ? null : 'the diode that shorts the supply is not to come out';
    if (out) return 'takes out a diode that shorts nothing';
    if (way === 'one' && fit === 'right' && !want.bare) return bad.some(m => !/ C(9|38) /.test(m)) ? 'blames a right board' : null;
    return unsure.length || (way === 'never' && bad.length) ? null : 'no caution'; }
  if (!want.straight && want.bare && load !== 'motor') return fits.length ? 'tells a pupil to fit or turn a diode where a loose contact could change the way it runs' : load === 'buzzer' || fit === 'four' || (fit === 'right' && !names.length && !unsure.length) || (fit === 'backward' && out) || unsure.length || (wire >= 0) ? null : 'no caution';
  if (!want.straight && wire >= 0 && !fits.length) return null;      // a coil: the missing wire is enough
  if (way === 'never') return bad.length ? null : 'it can never run, and nothing is said';
  if (unsure.length || out) return 'not sure of a load that runs one way';
  if (fit === 'none') return fits.length === (load === 'buzzer' ? 0 : 1) ? null : 'the missing diode is not named';
  if (fit === 'backward') return names.length ? null : 'the backward diode is not named';
  return fits.length || names.length ? 'blames a right diode' : null;
}
