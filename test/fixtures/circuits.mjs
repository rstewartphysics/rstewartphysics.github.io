// The usual N5 Practical Electronics circuits as lists of parts and connections, all of them right.  leave-one-out.mjs takes
// each part and each connection out in turn.  '+' and '-' are the supply.
const R = v => ['res-4', v], LED = ['led-2', 'red'], BTN = ['button-s4', 'push switch'], NPN = ['npn-92', 'BC547B'], FET = ['mosfet-3', 'IRL540'], CAP = ['ecap-2', '100 µF'], VR = ['pot-3', '10 kΩ'], D = ['diode-4', '1N4001'],
  LDR = ['ldr-3', 'GL5528'], TH = ['ther-3', '22 kΩ'], T555 = ['dip-8', '555'], OP = ['dip-8', '741'], RLY = ['relay-g5v1', '5 V relay'], OFF = (kind, pins = ['1', '2']) => ['off:' + kind, '', pins], M = OFF('motor', ['+', '-']), LP = OFF('lamp');
const spare = pins => pins.map(p => 'IC1.' + p), AND = ['4', '5', '9', '10', '12', '13'], NOT = ['3', '5', '9', '11', '13'];
const npnLed = [['TR1.c', 'LED1.k'], ['LED1.a', 'R3.2']], out = { R3: R('330 Ω'), LED1: LED };
export const CIRCUITS = {
  'LDR on top, npn, LED': [9, { LDR1: LDR, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: NPN, ...out }, [['+', 'LDR1.1', 'R3.1'], ['LDR1.2', 'R1.1', 'R2.1'], ['R2.2', 'TR1.b'], ...npnLed, ['TR1.e', 'R1.2', '-']]],
  'thermistor below, npn, lamp': [5, { R1: R('10 kΩ'), TH1: TH, R2: R('1 kΩ'), TR1: NPN, LP1: LP }, [['+', 'R1.1', 'LP1.1'], ['R1.2', 'TH1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['TR1.c', 'LP1.2'], ['TR1.e', 'TH1.2', '-']]],
  'LDR and preset, npn, buzzer': [9, { VR1: VR, LDR1: LDR, R2: R('1 kΩ'), TR1: NPN, BZ1: ['buzzer-2', 'buzzer'] }, [['+', 'VR1.1', 'BZ1.+'], ['VR1.w', 'VR1.2', 'LDR1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['TR1.c', 'BZ1.-'], ['TR1.e', 'LDR1.2', '-']]],
  'LDR on top, MOSFET, lamp': [5, { LDR1: LDR, R1: R('10 kΩ'), TR1: FET, LP1: LP }, [['+', 'LDR1.1', 'LP1.1'], ['LDR1.2', 'R1.1', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'R1.2', '-']]],
  'thermistor below, MOSFET with a gate resistor, motor': [5, { VR1: VR, TH1: TH, R2: R('1 kΩ'), TR1: FET, M1: M, D1: D }, [['+', 'VR1.1', 'M1.+', 'D1.k'], ['VR1.w', 'VR1.2', 'TH1.1', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'M1.-', 'D1.a'], ['TR1.s', 'TH1.2', '-']]],
  '741, thermistor and a fixed reference': [9, { IC1: OP, TH1: TH, R1: R('10 kΩ'), R2: R('10 kΩ'), R3: R('10 kΩ'), R4: R('470 Ω'), LED1: LED }, [['+', 'IC1.7', 'R2.1', 'R1.1'], ['-', 'IC1.4', 'R3.2', 'TH1.2', 'LED1.k'], ['R2.2', 'R3.1', 'IC1.2'], ['R1.2', 'TH1.1', 'IC1.3'], ['IC1.6', 'R4.1'], ['R4.2', 'LED1.a']]],
  '741, LDR and a preset, npn, relay': [9, { IC1: OP, LDR1: LDR, R1: R('10 kΩ'), VR1: VR, R2: R('1 kΩ'), TR1: NPN, RLY1: ['relay-g5v1', '9 V relay'], D1: D }, [['+', 'IC1.7', 'LDR1.1', 'VR1.1', 'RLY1.2', 'D1.k'], ['-', 'IC1.4', 'R1.2', 'VR1.2', 'TR1.e'], ['VR1.w', 'IC1.2'], ['LDR1.2', 'R1.1', 'IC1.3'], ['IC1.6', 'R2.1'], ['R2.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a']]],
  'AND gate, LDR and a push switch': [5, { IC1: ['dip-14', '7408'], LDR1: LDR, R1: R('10 kΩ'), S1: BTN, R2: R('10 kΩ'), ...out }, [['+', 'IC1.14', 'LDR1.1', 'S1.1'], ['-', 'IC1.7', 'R1.2', 'R2.2', 'LED1.k', ...spare(AND)], ['LDR1.2', 'R1.1', 'IC1.1'], ['S1.3', 'R2.1', 'IC1.2'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]],
  'NOT gate, thermistor below': [5, { IC1: ['dip-14', '7404'], R1: R('10 kΩ'), TH1: TH, ...out }, [['+', 'IC1.14', 'R1.1'], ['-', 'IC1.7', 'TH1.2', 'LED1.k', ...spare(NOT)], ['R1.2', 'TH1.1', 'IC1.1'], ['IC1.2', 'R3.1'], ['R3.2', 'LED1.a']]],
  'NOT gate, push switch with a pull-up': [5, { IC1: ['dip-14', '7404'], R1: R('10 kΩ'), S1: BTN, ...out }, [['+', 'IC1.14', 'R1.1'], ['-', 'IC1.7', 'S1.3', 'LED1.k', ...spare(NOT)], ['R1.2', 'S1.1', 'IC1.1'], ['IC1.2', 'R3.1'], ['R3.2', 'LED1.a']]],
  'OR gate, two switches, npn, motor': [5, { IC1: ['dip-14', '7432'], S1: BTN, R1: R('10 kΩ'), SW2: OFF('toggle-switch'), R2: R('10 kΩ'), R4: R('1 kΩ'), TR1: NPN, M1: M, D1: D }, [['+', 'IC1.14', 'S1.1', 'SW2.1', 'M1.+', 'D1.k'], ['-', 'IC1.7', 'R1.2', 'R2.2', 'TR1.e', ...spare(AND)], ['S1.3', 'R1.1', 'IC1.1'], ['SW2.2', 'R2.1', 'IC1.2'], ['IC1.3', 'R4.1'], ['R4.2', 'TR1.b'], ['TR1.c', 'M1.-', 'D1.a']]],
  '555 astable': [9, { IC1: T555, R1: R('1 kΩ'), R2: R('10 kΩ'), C1: CAP, ...out }, [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]],
  '555 monostable': [9, { IC1: T555, R1: R('100 kΩ'), R4: R('10 kΩ'), S1: BTN, C1: CAP, ...out }, [['+', 'IC1.8', 'IC1.4', 'R1.1', 'R4.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'S1.3'], ['R1.2', 'IC1.7', 'IC1.6', 'C1.+'], ['R4.2', 'IC1.2', 'S1.1'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]],
  '555 monostable with a reset switch': [9, { IC1: T555, R1: R('100 kΩ'), R4: R('10 kΩ'), S1: BTN, R5: R('10 kΩ'), S2: BTN, C1: CAP, ...out }, [['+', 'IC1.8', 'R1.1', 'R4.1', 'R5.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'S1.3', 'S2.3'], ['R5.2', 'S2.1', 'IC1.4'], ['R1.2', 'IC1.7', 'IC1.6', 'C1.+'], ['R4.2', 'IC1.2', 'S1.1'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]],
  'push switch, npn, relay, motor on its contacts': [5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: RLY, D1: D, M1: M, D2: D }, [['+', 'S1.1', 'RLY1.2', 'D1.k', 'RLY1.5'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a'], ['RLY1.10', 'M1.+', 'D2.k'], ['TR1.e', 'M1.-', 'D2.a', '-']]],
  'relay that holds itself on': [5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: RLY, D1: D }, [['+', 'S1.1', 'RLY1.2', 'D1.k', 'RLY1.5'], ['S1.3', 'R1.1', 'RLY1.10'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a'], ['TR1.e', '-']]],
  'LDR, MOSFET, relay': [5, { LDR1: LDR, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET, RLY1: RLY, D1: D }, [['+', 'LDR1.1', 'RLY1.2', 'D1.k'], ['LDR1.2', 'R1.1', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'RLY1.9', 'D1.a'], ['TR1.s', 'R1.2', '-']]],
  'push switch, npn, motor': [5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, M1: M, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'M1.-', 'D1.a'], ['TR1.e', '-']]],
  'push switch with a pull-down, MOSFET, motor': [5, { S1: BTN, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET, M1: M, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k'], ['S1.3', 'R1.1', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'M1.-', 'D1.a'], ['TR1.s', 'R1.2', '-']]],
  'push switch with a pull-up, MOSFET, lamp': [5, { S1: BTN, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET, LP1: LP }, [['+', 'R1.1', 'LP1.1'], ['S1.1', 'R1.2', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'S1.3', '-']]],
  'toggle switch and motor': [5, { SW1: OFF('toggle-switch'), M1: M, D1: D }, [['+', 'SW1.1'], ['SW1.2', 'M1.+', 'D1.k'], ['M1.-', 'D1.a', '-']]],
  'preset by two legs, npn, LED': [9, { VR1: VR, LDR1: LDR, R2: R('1 kΩ'), TR1: NPN, ...out }, [['+', 'VR1.1', 'R3.1'], ['VR1.w', 'LDR1.1', 'R2.1'], ['R2.2', 'TR1.b'], ...npnLed, ['TR1.e', 'LDR1.2', '-']]],
};
/* the same circuit with one part, or one leg's connection, left out: [name, parts, nets, gone] */
export function without(parts, nets) {
  const out = [], tidy = n => n.filter(k => k.length > 1);
  for (const id of Object.keys(parts)) out.push([`no ${id}`, Object.fromEntries(Object.entries(parts).filter(([k]) => k !== id)), tidy(nets.map(k => k.filter(x => x.split('.')[0] !== id))), { part: id }]);
  nets.forEach((k, i) => k.forEach(x => { if (x !== '+' && x !== '-') out.push([`${x} not joined`, parts, tidy(nets.map((z, j) => j === i ? z.filter(y => y !== x) : z)), { pin: x }]); }));
  return out;
}
/* the same circuit in a breadboard's parts */
export const forBread = (parts, nets) => [Object.fromEntries(Object.entries(parts).map(([id, [fp, ...v]]) => [id, [/^dip-\d+$/.test(fp) ? fp + '-bb' : fp === 'button-s4' ? 'button-4' : fp, ...v]])),
  nets.map(k => k.map(x => x.endsWith('.3') && (parts[x.slice(0, -2)] || [])[0] === 'button-s4' ? x.replace('.3', '.2') : x))];
