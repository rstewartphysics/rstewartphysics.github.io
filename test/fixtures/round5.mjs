// The fifth audit round (R4-1 to R4-8), for both apps: rows as in round4.mjs.
const R = v => ['res-4', v], LED = ['led-2', 'red'], BTN = ['button-s4', 'push switch'], NPN = ['npn-92', 'BC547B'], BIG = ['npn-92', 'BFY51'], FET = ['mosfet-3', 'IRL540'], CAP = ['ecap-2', '47 µF'], D = ['diode-4', '1N4001'],
  RLY = ['relay-g5v1', '5 V relay (G5V-1)'], OFF = (k, pins = ['1', '2'], v = '') => ['off:' + k, v, pins], M = OFF('motor', ['+', '-']), CH = OFF('toggle-switch', ['1', '2', '3']), LP = OFF('lamp', ['1', '2'], '6 V lamp');
const DD = { D1: D, D2: D, D3: D, D4: D }, swap = (nets, a, z) => nets.map(k => k.map(x => x === a ? z : x === z ? a : x));
// a motor between two changeover switches
const two = (more = {}, top = [], low = [], m = [], n = []) => [{ SW1: CH, SW2: CH, M1: M, ...more }, [['+', 'SW1.1', 'SW2.1', ...top], ['-', 'SW1.3', 'SW2.3', ...low], ['SW1.2', 'M1.+', ...m], ['SW2.2', 'M1.-', ...n]]];
const four = two(DD, ['D1.k', 'D2.k'], ['D3.a', 'D4.a'], ['D1.a', 'D3.k'], ['D2.a', 'D4.k']);
// four transistors, on a breadboard only: it is too big for the test's stripboard
const bridge = (more, top = [], low = [], m = [], n = [], hi = ['f', 'r']) => { const at = { f: ['S1.3', 'R9.1', 'R4.1'], r: ['S2.3', 'R8.1', 'R3.1'] }; at[hi[0]].push('R1.1'); at[hi[1]].push('R2.1');
  return [{ S1: BTN, S2: BTN, R9: R('10 kΩ'), R8: R('10 kΩ'), R1: R('470 Ω'), R2: R('470 Ω'), R3: R('470 Ω'), R4: R('470 Ω'), TR1: BIG, TR2: BIG, TR3: BIG, TR4: BIG, M1: M, ...more },
    [['+', 'S1.1', 'S2.1', 'TR1.c', 'TR2.c', ...top], ['-', 'R9.2', 'R8.2', 'TR3.e', 'TR4.e', ...low], at.f, at.r, ['R1.2', 'TR1.b'], ['R2.2', 'TR2.b'], ['R3.2', 'TR3.b'], ['R4.2', 'TR4.b'], ['TR1.e', 'TR3.c', 'M1.+', ...m], ['TR2.e', 'TR4.c', 'M1.-', ...n]]]; };
const four4 = bridge(DD, ['D1.k', 'D2.k'], ['D3.a', 'D4.a'], ['D1.a', 'D3.k'], ['D2.a', 'D4.k']);
// two transistors that switch each other
const PAIR = { R1: R('470 Ω'), LED1: LED, R2: R('47 kΩ'), R3: R('47 kΩ'), R4: R('470 Ω'), LED2: LED, C1: CAP, C2: CAP, TR1: NPN, TR2: NPN };
const pair = [['+', 'R1.1', 'R2.1', 'R3.1', 'R4.1'], ['R1.2', 'LED1.a'], ['LED1.k', 'C1.+', 'TR1.c'], ['R2.2', 'C1.-', 'TR2.b'], ['R3.2', 'C2.-', 'TR1.b'], ['R4.2', 'LED2.a'], ['LED2.k', 'C2.+', 'TR2.c'], ['-', 'TR1.e', 'TR2.e']];
const relay = [{ S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: RLY, D1: D }, [['+', 'S1.1', 'RLY1.2', 'D1.k'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a'], ['TR1.e', '-']]], lamp = [{ S1: BTN, LP1: LP }, [['+', 'S1.1'], ['S1.3', 'LP1.1'], ['LP1.2', '-']]];
const op = (seven, four, r = '4.7 kΩ') => [{ IC1: ['dip-8', '741'], LDR1: ['ldr-3', 'GL5528'], R1: R('10 kΩ'), R2: R('10 kΩ'), R3: R('10 kΩ'), R4: R(r), TR1: NPN, R5: R('470 Ω'), LED1: LED }, [['+', 'LDR1.1', 'R2.1', 'R5.1', seven], ['-', 'R1.2', 'R3.2', 'TR1.e', four], ['LDR1.2', 'R1.1', 'IC1.3'], ['R2.2', 'R3.1', 'IC1.2'], ['IC1.6', 'R4.1'], ['R4.2', 'TR1.b'], ['R5.2', 'LED1.a'], ['LED1.k', 'TR1.c']]];
const fet = [{ S1: BTN, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET, M1: M, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k'], ['S1.3', 'R1.1', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'M1.-', 'D1.a'], ['TR1.s', 'R1.2', '-']]];
const with2 = ([p, k], a, z) => [p, swap(k, a, z)], OUT = /^1 C32 M1 can run both ways, so D1 must not go straight across it\..* Take D1 out\./;
export const ROUND5 = [
  ['R4-1 motor to run both ways', 6, ...two(), []],
  ['R4-1 with its four diodes', 6, ...four, []],
  ['R4-1 one diode across it', 6, ...two({ D1: D }, [], [], ['D1.k'], ['D1.a']), [OUT], [/Fit a diode|C6/]],
  ['R4-1 one of the four back to front', 6, ...with2(four, 'D3.a', 'D3.k'), [/^1 C32 D3 joins/], [/C5|C31/]],
  ['R4-3 astable with two transistors', 6, PAIR, pair, []],
  ['R4-3 its LED back to front', 6, PAIR, swap(pair, 'LED1.a', 'LED1.k'), [/^2 C23 LED1 is the wrong way round/], [/C3 /]],
  ['R4-3 its transistor back to front', 6, PAIR, swap(pair, 'TR1.c', 'TR1.e'), [/^2 C23 TR1 is the wrong way round/], [/C3 /]],
  ['R4-3 its resistor on 0 V', 6, PAIR, pair.map(k => k[0] === '+' ? k.filter(x => x !== 'R1.1') : k[0] === '-' ? [...k, 'R1.1'] : k), [/^2 C38 .*R1's .*nothing joins them to \+6 V/], [/C3 /]],
  ['R4-3 a capacitor back to front', 6, PAIR, swap(pair, 'C1.+', 'C1.-'), [/^1 C3 C1's stripe/]],
  ['R4-3 a capacitor and an LED back to front: the LED first', 6, PAIR, swap(swap(pair, 'C1.+', 'C1.-'), 'LED1.a', 'LED1.k'), [/^2 C23 LED1 is the wrong way round.*Turn it round/], [/C3 /]],
  ['R4-4 5 V relay on 5 V', 5, ...relay, []], ['R4-4 5 V relay on 6 V', 6, ...relay, []],
  ['R4-4 5 V relay on 9 V', 9, ...relay, [/^1 C46 RLY1 is a 5 V relay, but its coil gets about 9 V\. The coil can overheat and burn out/]],
  ['R4-4 5 V relay on 12 V', 12, ...relay, [/^1 C46 RLY1 is a 5 V relay, but its coil gets about 12 V/]],
  ['R4-4 6 V lamp on 6 V', 6, ...lamp, []], ['R4-4 6 V lamp on 9 V', 9, ...lamp, [/^1 C46 LP1 is a 6 V lamp, but it gets about 9 V/]],
  ['R4-4 two 6 V lamps in series on 12 V', 12, { S1: BTN, LP1: LP, LP2: LP }, [['+', 'S1.1'], ['S1.3', 'LP1.1'], ['LP1.2', 'LP2.1'], ['LP2.2', '-']], []],
  ['R4-4 lamp with no rating', 12, { S1: BTN, LP1: OFF('lamp') }, lamp[1], []],
  ['R4-5 MOSFET turned round: gate and source change places', 5, ...with2(fet, 'TR1.g', 'TR1.s'), [/^2 C23 TR1 is the wrong way round\. Its gate is on 0 V\. Turn it round/]],
  ['R4-5 MOSFET drain and source changed over: a turn cannot do that', 5, ...with2(fet, 'TR1.d', 'TR1.s'), [/^2 C23 TR1's drain is on 0 V/], [/Turn it round/]],
  ['R4-7 741 supply back to front', 9, ...op('IC1.4', 'IC1.7'), [/^1 C2 IC1's supply is the wrong way round/], [/C8/]],
  ['R4-8 741 with 10 Ω to a base', 9, ...op('IC1.7', 'IC1.4', '10 Ω'), [/^3 C34 R4 is very small/], [/C41/]],
  ['R4-8 741 and a transistor', 9, ...op('IC1.7', 'IC1.4'), []],
];
export const BRIDGE = [
  ['R4-2 four transistors, four diodes', 6, ...four4, []], ['R4-2 no diodes', 6, ...bridge({}), []],
  ['R4-2 one diode across the motor', 6, ...bridge({ D1: D }, [], [], ['D1.k'], ['D1.a']), [OUT]],
  ['R4-2 two bases changed over', 6, ...bridge({}, [], [], [], [], ['r', 'f']), [/^1 C41 Too much current can flow through TR/]],
];
