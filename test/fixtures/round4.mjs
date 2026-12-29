// The fourth audit round (R3-1 to R3-10), for both apps: [name, volts, parts, nets, wanted, unwanted, supply leads changed over].
// An empty list of wanted messages means a right circuit, which must get none.
const R = v => ['res-4', v], LED = ['led-2', 'red'], RGB = ['led-rgb-rd', ''], BTN = ['button-s4', 'push switch'], NPN = ['npn-92', 'BC547B'], FET = ['mosfet-3', 'IRL540'], CAP = ['ecap-2', '100 µF'], VR = ['pot-3', '10 kΩ'], D = ['diode-4', '1N4001'],
  LDR = ['ldr-3', 'GL5528'], T555 = ['dip-8', '555'], RLY = ['relay-g5v1', '5 V relay'], OFF = (k, pins = ['1', '2']) => ['off:' + k, '', pins], M = OFF('motor', ['+', '-']), LP = OFF('lamp');
const motor = v => [{ S1: BTN, R1: R(v), TR1: NPN, M1: M, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'M1.-', 'D1.a'], ['TR1.e', '-']]];
const rgb = (...v) => [{ R1: R(v[0]), R2: R(v[1]), R3: R(v[2]), LED1: RGB }, [['+', 'R1.1', 'R2.1', 'R3.1'], ['R1.2', 'LED1.1'], ['R2.2', 'LED1.4'], ['R3.2', 'LED1.3'], ['LED1.2', '-']]];
const series = [{ R1: R('330 Ω'), LED1: LED, LED2: LED }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', 'LED2.a'], ['LED2.k', '-']]];
const MONO = { IC1: T555, R1: R('100 kΩ'), R4: R('10 kΩ'), S1: BTN, C1: CAP, R3: R('330 Ω'), LED1: LED };
const mono = (low, trig) => [['+', 'IC1.8', 'IC1.4', 'R1.1', 'R4.1'], ['-', 'IC1.1', 'LED1.k', 'S1.3', ...low], ['R1.2', 'IC1.7', 'IC1.6', 'C1.+'], ['R4.2', 'IC1.2', 'S1.1', ...trig], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']];
const enable = (seven, four) => [{ IC1: T555, S1: BTN, R5: R('10 kΩ'), R1: R('4.7 kΩ'), R2: R('47 kΩ'), C1: CAP, R3: R('330 Ω'), LED1: LED }, [['+', 'IC1.8', 'S1.1', 'R1.1'], ['-', 'IC1.1', 'R5.2', 'C1.-', 'LED1.k'], ['S1.3', 'IC1.4', 'R5.1', ...four], ['R1.2', 'R2.1', ...seven], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]];
const gate = (low, top) => [{ IC1: ['dip-14', '7408'], S1: BTN, S2: BTN, R1: R('10 kΩ'), R2: R('10 kΩ'), R9: R('330 Ω'), LED1: LED, R3: R('1 kΩ'), TR1: NPN, LP1: LP }, [['+', 'IC1.14', 'S1.1', 'S2.1', 'LP1.1', ...top], ['-', ...['7', '4', '5', '9', '10', '12', '13'].map(p => 'IC1.' + p), 'R1.2', 'R2.2', 'TR1.e', ...low],
  ['S1.3', 'R1.1', 'IC1.1'], ['S2.3', 'R2.1', 'IC1.2'], ['IC1.3', 'R9.1', 'R3.1'], ['R9.2', 'LED1.a'], ['R3.2', 'TR1.b'], ['TR1.c', 'LP1.2']]];
const latch = [{ S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: RLY, D1: D }, [['+', 'S1.1', 'RLY1.2', 'D1.k', 'RLY1.5'], ['S1.3', 'R1.1', 'RLY1.10'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a'], ['TR1.e', '-']]];
const orLED = (one, top = []) => [{ IC1: ['dip-14', '7432'], S1: BTN, R1: R('10 kΩ'), R2: R('10 kΩ'), S2: BTN, R3: R('330 Ω'), LED1: LED }, [['+', 'IC1.14', 'S1.1', 'S2.1', ...top], ['-', ...['7', '4', '5', '9', '10', '12', '13'].map(p => 'IC1.' + p), 'R1.2', 'R2.2', 'LED1.k'], ['S1.3', 'R1.1', 'IC1.1'], ['S2.3', 'R2.1', ...one], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]];
const TURN = /(Turn it round|wrong way round)/;
export const ROUND4 = [
  ...['10 Ω', '47 Ω', '68 Ω'].map(v => ['R3-1 base resistor of ' + v, 5, ...motor(v), [/^1 C34 R1 is too small\. Too much current can flow into TR1's base/]]),
  ...['220 Ω', '330 Ω', '470 Ω', '1 kΩ', '2.2 kΩ', '4.7 kΩ', '10 kΩ'].map(v => ['R3-1 a class value of ' + v, 5, ...motor(v), []]),
  ['R3-2 RGB LED, 33 Ω on red', 5, ...rgb('33 Ω', '330 Ω', '330 Ω'), [/^1 C34 R1 is too small for LED1's red/], [/R2|R3/]],
  ['R3-2 RGB LED, 3.3 Ω on every colour', 5, ...rgb('3.3 Ω', '3.3 Ω', '3.3 Ω'), [/^1 C34 R1 /, /^1 C34 R2 /, /^1 C34 R3 /]],
  ['R3-2 RGB LED, 330 Ω', 5, ...rgb('330 Ω', '330 Ω', '330 Ω'), []],
  ['R3-3 the stripe of the timing capacitor on pin 2', 6, MONO, mono([], ['C1.-']), [/^1 C3 C1's stripe/], [TURN]],
  ['R3-3 monostable', 6, MONO, mono(['C1.-'], []), []],
  ['R3-4 two LEDs in series, supply leads changed over', 9, ...series, [/^1 C29 The supply leads look swapped/], [/C23|C4 /], true],
  ['R3-4 RGB LED, supply leads changed over', 5, ...rgb('330 Ω', '330 Ω', '330 Ω'), [/^1 C29 The supply leads look swapped/], [/C23|C4 /], true],
  ['R3-4 two LEDs in series', 9, ...series, []],
  ['R3-5 cathode on +V, output with a second load', 5, ...gate([], ['LED1.k']), [/^2 C23 LED1 cannot light\. Its cathode \(−\) is on \+5 V\. Either take the cathode to 0 V, or turn/], [TURN]],
  ['R3-5 gate with an LED and a transistor', 5, ...gate(['LED1.k'], []), []],
  ['R3-6 555 pin 7 on the enable button', 6, ...enable([], ['IC1.7']), [/^1 C45 .*IC1 pin 7/]],
  ['R3-6 555 with an enable button', 6, ...enable(['IC1.7'], []), []],
  ['R3-6 gate output on a collector', 5, gate(['LED1.k'], [])[0], gate(['LED1.k'], [])[1].map(k => k[0] === 'IC1.3' ? [...k, 'TR1.c', 'LP1.2'] : k).filter(k => k[0] !== 'TR1.c'), [/^[12] C45 /]],
  ['R3-7 relay that holds itself on', 5, ...latch, []],
  ['R3-8 motor and diode both on 0 V', 5, { ...motor('1 kΩ')[0] }, [['+', 'S1.1'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'M1.-', 'D1.a'], ['TR1.e', 'M1.+', 'D1.k', '-']], [/C6 M1 cannot run\. M1 and D1 are both on 0 V/], [/Turn D1/]],
  ['R3-9 OR gate with one input on 0 V', 5, ...orLED([]).map((x, i) => i ? x.map(k => k[0] === '-' ? [...k, 'IC1.2'] : k) : x), []],
  ['R3-9 OR gate', 5, ...orLED(['IC1.2']), []],
];
