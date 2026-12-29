// Builds a breadboard from a list of parts and a list of connections, so a test can start from a circuit worked out by hand.
// The twin of test/fixtures/wire.mjs: every pin has a half column of its own, and each connection is a chain of jumper wires.
// The jumper wires here go at any angle: the test is of the circuit, not of neat wiring.
import c, { SBD, P } from './kit.mjs';
export { c, SBD };
const T = 4, B = 9, psu = x => x === '+' ? 'PSU1.+' : x === '-' ? 'PSU1.-' : x, ref = (r, k) => SBD.ref({ r, c: k });
export function board(parts, nets, rnd) {
  const F = SBD.FOOTPRINTS, real = P.boardFor('breadboard', 14, 63), next = { [T]: 3, [B]: 3 }, holes = {}, low = rnd(2);
  const b = { name: 'Board 1', size: { tracks: 14, holes: 63 }, parts: [], links: [], cuts: [], testpoints: [], offBoard: [{ id: 'PSU1', kind: 'bench-supply', value: 'Bench supply', leads: [{ pin: '+', colour: 'red', at: 'B3' }, { pin: '-', colour: 'black', at: 'A3' }] }] };
  const free = (r, k) => (r < 7 ? [2, 6] : [11, 7]).map(x => ref(x, k)), take = (half, w) => { const k = next[half]; next[half] += w + 2; if (next[half] > 65) throw new Error('board full'); return k; };
  const half = () => next[T] <= next[B] ? T : B, order = Object.entries(parts).sort((x, y) => /^(dip|button)/.test(y[1][0]) - /^(dip|button)/.test(x[1][0]));
  for (const [id, [fp, value, leads]] of order) {
    if (fp.startsWith('off:')) { b.offBoard.push({ id, kind: fp.slice(4), value, leads: leads.map(pin => { const h = half(), k = take(h, 1); holes[id + '.' + pin] = free(h, k); return { pin, colour: 'green', at: ref(h, k) }; }) }); continue; }
    if (/^(dip|button)/.test(fp)) { const k = Math.max(next[T], next[B]); next[T] = next[B] = k + (/^dip/.test(fp) ? +fp.split('-')[1] / 2 : 3) + 2; b.parts.push({ id, footprint: fp, at: ref(6, k), rot: 0, value });
      for (const x of SBD.cellsOf(F[fp], { r: 6, c: k }, 0, real).pins) holes[id + '.' + x.pin] = x.hole.r < 7 ? [ref(2, x.hole.c), ref(3, x.hole.c)] : [ref(11, x.hole.c), ref(10, x.hole.c)]; continue; }
    const h = half(), rot = /can/.test(fp) ? 90 : 0, w = Math.max(...SBD.cellsOf(F[fp], { r: 0, c: 0 }, rot).pins.map(x => x.hole.c)) + 1, k = take(h, w);
    b.parts.push({ id, footprint: fp, at: ref(h, k), rot, value, ...(fp === 'term-1' ? { colour: 'blue' } : {}) }); for (const x of SBD.cellsOf(F[fp], { r: h, c: k }, rot, real).pins) holes[id + '.' + x.pin] = free(x.hole.r, x.hole.c);
  }
  const rail = (r, used = []) => { for (let k = 4; k < 64; k++) if (SBD.isHole(real, { r, c: k })) used.push(ref(r, k)); return used; }, R = { '+': rail(low ? 13 : 1), '-': rail(low ? 12 : 0) };
  if (low) b.links.push({ a: ref(0, 61), b: ref(12, 61), colour: 'black' }, { a: ref(1, 60), b: ref(13, 60), colour: 'red' });
  nets.forEach((net, i) => { const sup = net.includes('+') ? '+' : net.includes('-') ? '-' : '', pins = net.filter(x => x !== '+' && x !== '-'), colour = sup === '+' ? 'red' : sup ? 'black' : ['blue', 'green', 'yellow', 'white', 'orange', 'brown', 'grey'][i % 7];
    if (sup) pins.forEach(p => b.links.push({ a: holes[p].shift(), b: R[sup].shift(), colour })); else pins.slice(1).forEach((p, k) => b.links.push({ a: holes[pins[k]].shift(), b: holes[p].shift(), colour })); });
  const p = { app: 'board-planner', v: 1, title: 'Test', boardType: 'breadboard', supply: 5, boards: [b], strips: [], wires: [], netNames: {} }, m = P.build(JSON.parse(JSON.stringify(p)));
  if (m.errors.length) throw new Error('the test board is wrong: ' + m.errors[0].msg);
  for (const net of nets) for (const x of net) if (!m.sameNet(psu(net[0]), psu(x))) throw new Error('the test board is wrong at ' + x);
  return p;
}
