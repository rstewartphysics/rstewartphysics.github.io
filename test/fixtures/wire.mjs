// Builds a board from a list of parts and a list of connections, so a test can start from a circuit worked out by hand.
//   board({ R1: ['res-4', '270 Ω'], M1: ['off:motor', 'motor', ['+', '-']] }, [['+', 'R1.1'], …], volts)      '+' and '-' = the bench supply
// Every pin has a track of its own, and each connection is a spare track that link wires go to.  Three blocks of tracks, cut apart, or more when asked.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine');
export const c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'learn-items', 'sbd-learn']) vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
export const { SBD } = c;
const T = 25, W = 70, psu = x => x === '+' ? 'PSU1.+' : x === '-' ? 'PSU1.-' : x, ref = (r, k) => SBD.ref({ r, c: k });
export function board(parts, nets, volts = 5, blocks = 3) {
  const B = [...Array(blocks).keys()], F = SBD.FOOTPRINTS, N = nets.length, at = { 'PSU1.+': [0, 0, 0], 'PSU1.-': [0, 1, 0] }; let blk = 0, row = 2;
  const b = { name: 'Board 1', size: { tracks: T, holes: blocks * W }, parts: [], links: [], cuts: [], testpoints: [], offBoard: [{ id: 'PSU1', kind: 'bench-supply', value: 'Bench supply', leads: [{ pin: '+', colour: 'red', at: 'A12' }, { pin: '-', colour: 'black', at: 'B12' }] }] };
  const room = n => { if (row + n > T - N) { blk++; row = 0; if (blk >= blocks) throw new Error('board full'); } };
  for (const [id, [fp, value, leads]] of Object.entries(parts)) {
    if (fp.startsWith('off:')) { room(leads.length); b.offBoard.push({ id, kind: fp.slice(4), value, leads: leads.map((pin, i) => { at[id + '.' + pin] = [blk, row + i, 0]; return { pin, colour: 'green', at: ref(row + i, blk * W + 12) }; }) }); row += leads.length; continue; }
    const chip = /^dip/.test(fp), two = chip || /^relay/.test(fp), rot = two || /can|button|tri/.test(fp) ? 0 : 90, cells = SBD.cellsOf(F[fp], { r: 0, c: 0 }, rot).pins, h = Math.max(...cells.map(x => x.hole.r)) + 1; room(h);
    b.parts.push({ id, footprint: fp, at: ref(row, blk * W + 14), rot, value, socket: chip });
    for (const x of cells) at[id + '.' + x.pin] = [blk, row + x.hole.r, two && x.hole.c === 0 ? -1 : 0];
    if (chip) for (let i = 0; i < h; i++) b.cuts.push(ref(row + i, blk * W + 15)); row += h;
  }
  for (let r = 0; r < T; r++) b.cuts.push(...B.slice(1).map(k => ref(r, k * W)));
  const right = B.map(k => k * W + 22), left = B.map(k => k * W + (k ? 2 : 1));
  nets.forEach((net, i) => { const bus = T - N + i, pins = net.map(psu), colour = pins.includes('PSU1.+') ? 'red' : pins.includes('PSU1.-') ? 'black' : ['blue', 'green', 'yellow', 'white', 'orange', 'brown', 'grey'][i % 7];
    for (const k of B.slice(1)) b.links.push({ a: ref(bus, k * W - 1), b: ref(bus, k * W + 1), colour });
    for (const p of pins) { if (!at[p]) throw new Error('no pin ' + p); const [k, r, side] = at[p], col = side < 0 ? left[k]++ : right[k]++; b.links.push({ a: ref(r, col), b: ref(bus, col), colour }); } });
  const p = { app: 'board-planner', v: 1, title: 'Test', supply: volts, boards: [b], strips: [], wires: [], netNames: {} }, m = SBD.project.build(p);
  if (m.errors.length) throw new Error('the test board is wrong: ' + m.errors[0].msg);
  for (const net of nets) for (const x of net) if (!m.sameNet(psu(net[0]), psu(x))) throw new Error('the test board is wrong at ' + x);
  return p;
}
export const check = p => SBD.project.check(SBD.project.build(p)).messages;
