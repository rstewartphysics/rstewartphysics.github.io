// The Planner says "No unsafe wiring or gaps were found" when it finds nothing.  So: boards that could burn something out must be found,
// and sound circuits of the same kinds must not be.  Each circuit was worked out by hand (audit, December 2026).   node test/planner/unsafe.mjs
import { board, SBD, check } from '../fixtures/wire.mjs';
let n = 0, bad = 0; const R = 'res-4', L = 'led-2', C = 'ecap-2', Q = 'npn-can', PAD = ['term-1', ''], CHIP7 = ['IC1.7', 'IC1.4', 'IC1.5', 'IC1.9', 'IC1.10', 'IC1.12', 'IC1.13'];
const AMP = ['off:motor', 'motor', ['+', '-']], D = ['diode-4', '1N4001'], B12 = s => [R, s];
const codes = (p, nets, v) => check(board(p, nets, v)).filter(x => x.level < 3 && x.code !== 'C18');
const unsafe = (what, code, who, p, nets, v) => { n++; const m = codes(p, nets, v); if (!m.some(x => x.code === code && x.part === who && x.level === (code === 'C35' ? 2 : 1))) { bad++; console.log(`FAIL ${what}: want ${code} on ${who}, got ${m.map(x => x.code + ' ' + x.text).join(' | ') || 'no problems'}`); } else if (process.argv.includes('-v')) console.log(what + ': ' + m.map(x => x.text).join(' | ')); };
const sound = (what, p, nets, v) => { n++; const m = codes(p, nets, v); if (m.length) { bad++; console.log(`FAIL ${what} is sound: ${m.map(x => x.code + ' ' + x.text).join(' | ')}`); } };

// An LED on far too little current is a tidy-up note: it is safe, and it does light.
const dim = (what, who, r, p, nets, v) => { n++; const m = check(board(p, nets, v)).filter(x => x.code === 'C36'); if (r ? !(m.length === 1 && m[0].part === who && m[0].level === 3 && m[0].text.includes('About ' + r + ' ')) : m.length) { bad++; console.log(`FAIL ${what}: want ${r ? 'one note, ' + r : 'no note'}, got ${m.map(x => x.part + ' ' + x.level + ' ' + x.text).join(' | ')}`); } };
const ONE = r => [{ R1: B12(r), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]];
dim('10 kΩ on 5 V, 0.3 mA', 'R1', '270', ...ONE('10 kΩ')); dim('10 kΩ on 9 V, 0.7 mA', 'R1', '680', ...ONE('10 kΩ'), 9);
dim('10 kΩ on the 0 V side', 'R1', '270', { R1: B12('10 kΩ'), LED1: [L, 'red'] }, [['+', 'LED1.a'], ['LED1.k', 'R1.1'], ['R1.2', '-']]);
dim('2.2 kΩ, 1.4 mA', '', '', ...ONE('2.2 kΩ')); dim('270 Ω', '', '', ...ONE('270 Ω'));
dim('a pull-up in front of a 270 Ω', '', '', { R1: B12('10 kΩ'), R2: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'R2.1'], ['R2.2', 'LED1.a'], ['LED1.k', '-']]);
dim('10 kΩ beside 270 Ω', '', '', { R1: B12('10 kΩ'), R2: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1', 'R2.1'], ['R1.2', 'R2.2', 'LED1.a'], ['LED1.k', '-']]);

unsafe('two LEDs, no resistor', 'C4', 'LED1', { LED1: [L, 'red'], LED2: [L, 'red'] }, [['+', 'LED1.a'], ['LED1.k', 'LED2.a'], ['LED2.k', '-']]);
unsafe('LED through a diode, no resistor', 'C4', 'LED1', { D1: D, LED1: [L, 'red'] }, [['+', 'D1.a'], ['D1.k', 'LED1.a'], ['LED1.k', '-']]);
unsafe('LED into a base, no resistor', 'C4', 'LED1', { Q1: [Q, 'BC108'], LED1: [L, 'red'], R2: B12('270 Ω') }, [['+', 'LED1.a', 'R2.1'], ['LED1.k', 'Q1.b'], ['R2.2', 'Q1.c'], ['Q1.e', '-']]);
unsafe('LED with only a preset', 'C4', 'LED1', { VR1: ['pot-3', '10 kΩ'], LED1: [L, 'red'] }, [['+', 'VR1.1'], ['VR1.w', 'VR1.2', 'LED1.a'], ['LED1.k', '-']]);
unsafe('LED with 2.7 Ω', 'C34', 'R1', { R1: B12('2.7 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]);
unsafe('LED with 150 Ω on 9 V', 'C34', 'R1', { R1: B12('150 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], 9);
unsafe('npn with no load', 'C31', 'Q1', { Q1: [Q, 'BC108'], R1: B12('1 kΩ') }, [['+', 'R1.1', 'Q1.c'], ['R1.2', 'Q1.b'], ['Q1.e', '-']]);
unsafe('MOSFET with no load', 'C31', 'Q1', { Q1: ['mosfet-3', 'IRL540'], R1: B12('1 kΩ') }, [['+', 'R1.1', 'Q1.d'], ['R1.2', 'Q1.g'], ['Q1.s', '-']]);
unsafe('two npn in series with no load', 'C31', 'Q1', { Q1: [Q, 'BC108'], Q2: [Q, 'BC108'], R1: B12('1 kΩ'), R2: B12('1 kΩ') }, [['+', 'R1.1', 'R2.1', 'Q1.c'], ['R1.2', 'Q1.b'], ['R2.2', 'Q2.b'], ['Q1.e', 'Q2.c'], ['Q2.e', '-']]);
unsafe('diode straight across the supply', 'C32', 'D1', { D1: D, R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1', 'D1.a'], ['R1.2', 'LED1.a'], ['LED1.k', '-', 'D1.k']]);
unsafe('loudspeaker straight across the supply', 'C32', 'LS1', { LS1: ['off:loudspeaker', '8 Ω', ['1', '2']] }, [['+', 'LS1.1'], ['-', 'LS1.2']]);
unsafe('555 pin 7 on +5 V', 'C24', 'IC1', { IC1: ['dip-8', '555'], R2: B12('10 kΩ'), C1: [C, '10 µF'], R3: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'IC1.8', 'IC1.4', 'IC1.7', 'R2.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['IC1.2', 'IC1.6', 'R2.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]);
unsafe('capacitor backwards between resistors', 'C3', 'C1', { C1: [C, '10 µF'], R1: B12('1 kΩ'), R2: B12('10 kΩ') }, [['+', 'R1.1'], ['R1.2', 'C1.-'], ['C1.+', 'R2.1'], ['R2.2', '-']]);
unsafe('relay contacts across the supply', 'C25', 'RLY1', { RLY1: ['relay-g5v1', '5 V relay'], D1: D, Q1: [Q, 'BC108'], R1: B12('1 kΩ'), P1: PAD }, [['+', 'RLY1.2', 'D1.k', 'RLY1.5'], ['-', 'Q1.e', 'RLY1.10'], ['Q1.c', 'RLY1.9', 'D1.a'], ['R1.2', 'Q1.b'], ['P1.1', 'R1.1']]);
const gate = (id, part, a, k) => [{ IC1: ['dip-14', '7408'], RA: B12('10 kΩ'), P1: PAD, D1: D, [id]: part }, [['+', 'IC1.14', 'IC1.2'], ['-', ...CHIP7, 'RA.2', k, 'D1.a'], ['IC1.1', 'RA.1', 'P1.1'], ['IC1.3', a, 'D1.k']]];
unsafe('motor on a gate', 'C35', 'M1', ...gate('M1', AMP, 'M1.+', 'M1.-')); unsafe('relay on a gate', 'C35', 'RLY1', ...gate('RLY1', ['relay-g5v1', '5 V relay'], 'RLY1.2', 'RLY1.9'));

{ const p = board({ IC1: ['dip-14', '7408'], RA: B12('10 kΩ'), RB: B12('10 kΩ'), P1: PAD, P2: PAD, R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'IC1.14'], ['-', 'IC1.7', 'IC1.4', 'IC1.5', 'IC1.9', 'IC1.10', 'RA.2', 'RB.2', 'LED1.k'], ['IC1.1', 'P1.1', 'RA.1'], ['IC1.2', 'P2.1', 'RB.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a'], ['IC1.11', 'IC1.12', 'IC1.13']]);
  n++; if (!check(p).some(x => x.code === 'C21')) { bad++; console.log('FAIL a spare gate joined only to itself: want C21'); } }
// Every input of every logic chip is held, the spare ones too (teacher, 25 Dec 2026): any one left loose is a problem, not a thing to tidy up.
const GATES = SBD.GATES; for (const chip of ['7400', '7402', '7404', '7408', '7432', '7486']) {
  const g = GATES[chip], used = [...g[0].in], spare = g.slice(1).flatMap(x => [...x.in]);
  const make = (loose, bare, tie) => { const parts = { IC1: ['dip-14', chip], R1: B12('270 Ω'), LED1: [L, 'red'] }, zero = ['-', 'IC1.7', 'LED1.k'], nets = [['+', 'IC1.14'], zero, ['IC1.' + g[0].out, 'R1.1'], ['R1.2', 'LED1.a']];
    used.forEach((u, i) => { parts['P' + (i + 1)] = PAD; const net = ['IC1.' + u, 'P' + (i + 1) + '.1']; if (u !== bare) { parts['R' + (i + 2)] = B12('10 kΩ'); net.push('R' + (i + 2) + '.1'); zero.push('R' + (i + 2) + '.2'); } nets.push(net); });
    spare.filter(x => !loose.includes(x)).forEach((x, i) => { if (x === tie) { parts.R9 = B12('10 kΩ'); nets.push(['IC1.' + x, 'R9.1']); zero.push('R9.2'); } else zero.push('IC1.' + x); }); return [parts, nets]; };
  const told = (what, pins, a) => { n++; const m = codes(...a); if (!pins.every(x => m.some(y => /^C(10|21)$/.test(y.code) && y.level === 2 && new RegExp('\\b' + x + '\\b').test(y.text)))) { bad++; console.log(`FAIL ${chip} ${what}: got ${m.map(x => x.level + ' ' + x.text).join(' | ') || 'no problems'}`); } };
  sound(chip + ' with every input held', ...make([])); sound(chip + ' with a spare input held through 10 kΩ', ...make([], null, spare[0]));
  told('every spare input loose', spare, make(spare)); for (const x of spare) told('spare pin ' + x + ' loose', [x], make([x])); for (const u of used) told('pin ' + u + ' with no pull-down', [u], make([], u)); }
sound('LED and 270 Ω', { R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]);
sound('LED and 270 Ω on 9 V', { R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], 9);
sound('resistor after the LED', { R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'LED1.a'], ['R1.1', 'LED1.k'], ['R1.2', '-']]);
sound('LED, preset and a fixed resistor', { VR1: ['pot-3', '10 kΩ'], R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'VR1.1'], ['VR1.w', 'VR1.2', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]);
sound('diode in series with the supply', { D1: D, R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'D1.a'], ['D1.k', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]);
sound('relay driver, LED on the contacts', { RLY1: ['relay-g5v1', '5 V relay'], D1: D, Q1: [Q, 'BC108'], R1: B12('1 kΩ'), P1: PAD, R2: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'RLY1.2', 'D1.k', 'RLY1.5'], ['-', 'Q1.e', 'LED1.k'], ['Q1.c', 'RLY1.9', 'D1.a'], ['R1.2', 'Q1.b'], ['P1.1', 'R1.1'], ['RLY1.10', 'R2.1'], ['R2.2', 'LED1.a']]);
sound('555 astable, loudspeaker through a capacitor', { IC1: ['dip-8', '555'], R1: B12('1 kΩ'), R2: B12('10 kΩ'), C1: [C, '10 µF'], C2: [C, '100 µF'], LS1: ['off:loudspeaker', '8 Ω', ['1', '2']] }, [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LS1.2'], ['R1.2', 'IC1.7', 'R2.1'], ['IC1.2', 'IC1.6', 'R2.2', 'C1.+'], ['IC1.3', 'C2.+'], ['C2.-', 'LS1.1']]);
sound('555 drives a relay', { IC1: ['dip-8', '555'], R1: B12('100 kΩ'), R2: B12('10 kΩ'), C1: [C, '10 µF'], D1: D, RLY1: ['relay-g5v1', '5 V relay'], S1: ['button-s4', 'push switch'] }, [['+', 'IC1.8', 'IC1.4', 'R1.1', 'R2.1'], ['-', 'IC1.1', 'C1.-', 'RLY1.9', 'D1.a', 'S1.3'], ['R1.2', 'IC1.6', 'IC1.7', 'C1.+'], ['R2.2', 'IC1.2', 'S1.1'], ['IC1.3', 'RLY1.2', 'D1.k']]);
sound('two-transistor flasher', { R1: B12('270 Ω'), LED1: [L, 'red'], R2: B12('10 kΩ'), R3: B12('10 kΩ'), R4: B12('270 Ω'), LED2: [L, 'red'], C1: [C, '100 µF'], C2: [C, '100 µF'], Q1: [Q, 'BC108'], Q2: [Q, 'BC108'] }, [['+', 'R1.1', 'R2.1', 'R3.1', 'R4.1'], ['-', 'Q1.e', 'Q2.e'], ['R1.2', 'LED1.a'], ['R4.2', 'LED2.a'], ['LED1.k', 'Q1.c', 'C1.+'], ['LED2.k', 'Q2.c', 'C2.+'], ['C1.-', 'R2.2', 'Q2.b'], ['C2.-', 'R3.2', 'Q1.b']]);
sound('light sensor and transistor', { LDR1: ['ldr-3', 'GL5528'], VR1: ['pot-3', '10 kΩ'], R1: B12('1 kΩ'), Q1: [Q, 'BC108'], R2: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'VR1.1', 'R2.1'], ['-', 'Q1.e', 'LDR1.2'], ['VR1.w', 'VR1.2', 'LDR1.1', 'R1.1'], ['R1.2', 'Q1.b'], ['R2.2', 'LED1.a'], ['LED1.k', 'Q1.c']]);
sound('741 comparator on 9 V', { IC1: ['dip-8', '741'], VR1: ['pot-3', '10 kΩ'], TH1: ['ther-3', '22 kΩ'], R1: B12('22 kΩ'), R2: B12('470 Ω'), LED1: [L, 'red'] }, [['+', 'IC1.7', 'VR1.1', 'R1.1'], ['-', 'IC1.4', 'VR1.2', 'TH1.2', 'LED1.k'], ['VR1.w', 'IC1.2'], ['R1.2', 'TH1.1', 'IC1.3'], ['IC1.6', 'R2.1'], ['R2.2', 'LED1.a']], 9);
sound('MOSFET and motor', { Q1: ['mosfet-3', 'IRL540'], M1: AMP, D1: D, R1: B12('1 kΩ'), R2: B12('10 kΩ'), S1: ['button-s4', 'push switch'] }, [['+', 'M1.+', 'D1.k', 'S1.1'], ['-', 'Q1.s', 'R2.2'], ['M1.-', 'D1.a', 'Q1.d'], ['S1.3', 'R1.1', 'R2.1'], ['R1.2', 'Q1.g']]);
sound('gate that sinks the LED current', { IC1: ['dip-14', '7408'], RA: B12('10 kΩ'), RB: B12('10 kΩ'), S1: ['button-s4', 'push switch'], S2: ['button-s4', 'push switch'], R1: B12('270 Ω'), LED1: [L, 'red'] }, [['+', 'IC1.14', 'S1.1', 'S2.1', 'R1.1'], ['-', ...CHIP7, 'RA.2', 'RB.2'], ['S1.3', 'IC1.1', 'RA.1'], ['S2.3', 'IC1.2', 'RB.1'], ['R1.2', 'LED1.a'], ['LED1.k', 'IC1.3']]);
sound('monostable with smoothing capacitors', { IC1: ['dip-8', '555'], C1: ['cap-2', '100 nF'], C2: [C, '100 µF'], C4: [C, '100 µF'], R1: B12('100 kΩ'), R2: B12('270 Ω'), R3: B12('10 kΩ'), LED1: [L, 'red'], C3: ['cap-2', '10 nF'], S1: ['button-s4', 'push switch'] }, [['+', 'IC1.8', 'IC1.4', 'C1.1', 'R1.1', 'R3.1', 'C4.+'], ['-', 'IC1.1', 'C1.2', 'C2.-', 'LED1.k', 'C3.2', 'S1.3', 'C4.-'], ['R1.2', 'IC1.6', 'IC1.7', 'C2.+'], ['IC1.5', 'C3.1'], ['R3.2', 'IC1.2', 'S1.1'], ['IC1.3', 'R2.1'], ['R2.2', 'LED1.a']]);
sound('Darlington pair and lamp', { Q1: [Q, 'BC108'], Q2: [Q, 'BFY51'], R1: B12('10 kΩ'), P1: PAD, LP1: ['off:lamp', '6 V lamp', ['1', '2']] }, [['+', 'LP1.1'], ['-', 'Q2.e'], ['LP1.2', 'Q1.c', 'Q2.c'], ['Q1.e', 'Q2.b'], ['R1.2', 'Q1.b'], ['P1.1', 'R1.1']]);
sound('lamp in the emitter', { Q1: [Q, 'BC108'], R1: B12('1 kΩ'), P1: PAD, LP1: ['off:lamp', '6 V lamp', ['1', '2']] }, [['+', 'Q1.c'], ['-', 'LP1.2'], ['Q1.e', 'LP1.1'], ['R1.2', 'Q1.b'], ['P1.1', 'R1.1']]);
console.log(bad ? `${bad} of ${n} FAILED` : `ok  ${n} unsafe and sound circuits`); process.exit(bad ? 1 : 0);
