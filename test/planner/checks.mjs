// "Check my board" on circuits worked out by hand, in Node: right circuits get no message, and each fault gets the right one.
// The connections are given as lists, so this tests the electronics and not where the parts sit.  A fault from the
// December 2026 audit has its number beside it.
//   node test/planner/checks.mjs [--show]
import { board, SBD } from '../fixtures/wire.mjs';
const R = v => ['res-4', v], LED = (v = 'red') => ['led-2', v], BTN = ['button-s4', 'push switch'], NPN = ['npn-can', 'BC547B'], FET = v => ['mosfet-3', v], CAP = ['ecap-2', '100 µF'], VR = ['pot-3', '10 kΩ'],
  OFF = (kind, pins = ['1', '2'], v = '') => ['off:' + kind, v, pins], T555 = ['dip-8', '555'], PAD = ['term-1', ''], D = ['diode-4', '1N4001'], SPDT = ['spdt-3', 'slide switch'], LDR = ['ldr-3', 'GL5528'], TH = ['ther-3', '22 kΩ'];
// wire.mjs parts its blocks of tracks with one cut; a second beside it keeps the "one stray cut" check (C33) out of the way
const split = (p, k) => { const b = p.boards[0]; for (let r = 0; r < b.size.tracks - k; r++) for (const c of [66, 136]) b.cuts.push(SBD.ref({ r, c })); return p; };
let n = 0, bad = 0; const show = process.argv.includes('--show');
export function run(name, volts, parts, nets, want, not) {
  n++; let ms; try { ms = SBD.project.check(SBD.project.build(split(board(parts, nets, volts), nets.length))).messages.filter(m => m.code !== 'C18' && m.code !== 'C20'); } catch (e) { bad++; console.log(`FAIL ${name}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); return; }
  const said = ms.map(m => `${m.level} ${m.code} ${m.text}`), miss = want.filter(w => !said.some(s => w.test(s))), extra = want.length ? said.filter(s => (not || []).some(w => w.test(s))) : said;
  if (show) console.log(`${name}\n     ${said.join('\n     ')}`);
  if (miss.length || extra.length) { bad++; console.log(`FAIL ${name}\n     got  ${said.join('\n          ') || 'nothing'}\n     want ${want.join('  ') || 'nothing'}${not ? '   not ' + not.join(' ') : ''}`); }
}
const good = (name, volts, parts, nets) => run('right: ' + name, volts, parts, nets, []);
const ic = (id, chip) => ({ [id]: ['dip-14', chip] });
// one gate of a 7408 in use, the other three tied to 0 V
const and = (nets, zero = []) => [['+', 'IC1.14'], ['-', 'IC1.7', ...['4', '5', '9', '10', '12', '13'].map(p => 'IC1.' + p), ...zero], ...nets];
const astable = (o = {}) => { const p = { IC1: T555, R1: R('1 kΩ'), R2: R('10 kΩ'), C1: CAP, R3: R('270 Ω'), LED1: LED(), ...o.parts }; (o.drop || []).forEach(k => delete p[k]);
  return [p, o.nets || [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]]; };

/* ---- right circuits: not one message */
good('LED first, then its resistor', 5, { LED1: LED(), R1: R('270 Ω') }, [['+', 'LED1.a'], ['LED1.k', 'R1.1'], ['R1.2', '-']]);
good('555 astable', 9, ...astable());
good('555 astable, R1 a pot with a fixed resistor', 9, ...astable({ parts: { VR1: VR }, nets: [['+', 'IC1.8', 'IC1.4', 'VR1.1'], ['VR1.w', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']].map(x => x) }).map((x, i) => i ? x.map(k => k[0] === 'VR1.w' ? ['VR1.w', 'VR1.2', 'R1.1'] : k) : x));
good('555 astable that charges through an LDR', 9, ...astable({ parts: { R2: LDR } }));
good('555 astable with a reset button and pull-up', 9, ...astable({ parts: { S1: BTN, R4: R('10 kΩ') }, nets: [['+', 'IC1.8', 'R4.1', 'R1.1'], ['R4.2', 'IC1.4', 'S1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'S1.3'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }));
good('555 astable, on-board slide switch in the + lead (A4-07)', 9, ...astable({ parts: { SW1: SPDT }, nets: [['+', 'SW1.c'], ['SW1.1', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }));
good('555 as an inverter: pins 2 and 6 from an LDR, pin 7 free, no capacitor', 9, { IC1: T555, LDR1: LDR, R1: R('10 kΩ'), R3: R('270 Ω'), LED1: LED() }, [['+', 'IC1.8', 'IC1.4', 'LDR1.1'], ['-', 'IC1.1', 'R1.2', 'LED1.k'], ['LDR1.2', 'R1.1', 'IC1.2', 'IC1.6'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]);
good('555 astable that charges from its output', 9, { IC1: T555, R2: R('10 kΩ'), C1: CAP, R3: R('270 Ω'), LED1: LED() }, [['+', 'IC1.8', 'IC1.4'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1', 'R2.1'], ['R3.2', 'LED1.a']]);
good('555 monostable, push switch', 9, { IC1: T555, R1: R('100 kΩ'), R4: R('10 kΩ'), S1: BTN, C1: CAP, R3: R('270 Ω'), LED1: LED() }, [['+', 'IC1.8', 'IC1.4', 'R1.1', 'R4.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'S1.3'], ['R1.2', 'IC1.7', 'IC1.6', 'C1.+'], ['R4.2', 'IC1.2', 'S1.1'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]);
good('LDR light switch: npn and LED', 9, { LDR1: LDR, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: NPN, R3: R('330 Ω'), LED1: LED() }, [['+', 'LDR1.1', 'R3.1'], ['LDR1.2', 'R1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c'], ['TR1.e', 'R1.2', '-']]);
good('LDR and preset divider, base resistor', 9, { LDR1: LDR, VR1: VR, R2: R('1 kΩ'), TR1: NPN, R3: R('330 Ω'), LED1: LED() }, [['+', 'VR1.1', 'R3.1'], ['LDR1.2', '-', 'TR1.e'], ['VR1.w', 'LDR1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c']].map(k => k[0] === 'VR1.w' ? ['VR1.2', ...k] : k));
good('Darlington pair and a lamp', 6, { TR1: NPN, TR2: NPN, R1: R('10 kΩ'), S1: BTN, LP1: OFF('lamp') }, [['+', 'S1.1', 'LP1.1'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.e', 'TR2.b'], ['TR1.c', 'TR2.c', 'LP1.2'], ['TR2.e', '-']]);
good('MOSFET, push switch and pull-down', 5, { S1: BTN, R1: R('1 kΩ'), R2: R('100 kΩ'), TR1: FET('IRL540'), LP1: OFF('lamp') }, [['+', 'S1.1', 'LP1.1'], ['S1.3', 'R1.1', 'R2.1'], ['R1.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'R2.2', '-']]);
good('MOSFET, pull-down on the gate itself', 5, { S1: BTN, R1: R('1 kΩ'), R2: R('100 kΩ'), TR1: FET('IRL540'), LP1: OFF('lamp') }, [['+', 'S1.1', 'LP1.1'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.g', 'R2.1'], ['TR1.d', 'LP1.2'], ['TR1.s', 'R2.2', '-']]);
good('MOSFET held up by a resistor, button pulls it down', 5, { S1: BTN, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET('2N7000'), LP1: OFF('lamp') }, [['+', 'R1.1', 'LP1.1'], ['S1.1', 'R1.2', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'S1.3', '-']]);
good('MOSFET, changeover switch to each rail', 5, { SW1: SPDT, R2: R('1 kΩ'), TR1: FET('2N7000'), LP1: OFF('lamp') }, [['+', 'SW1.1', 'LP1.1'], ['SW1.c', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'SW1.2', '-']]);
good('MOSFET, toggle switch and pull-down', 5, { SW1: OFF('toggle-switch'), R1: R('1 kΩ'), R2: R('100 kΩ'), TR1: FET('IRL540'), LP1: OFF('lamp') }, [['+', 'SW1.1', 'LP1.1'], ['SW1.2', 'R1.1', 'R2.1'], ['R1.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'R2.2', '-']]);
good('MOSFET circuit with a toggle switch in the supply lead', 5, { SW1: OFF('toggle-switch'), S1: BTN, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: FET('2N7000'), LP1: OFF('lamp') }, [['+', 'SW1.1'], ['SW1.2', 'R1.1', 'LP1.1'], ['S1.1', 'R1.2', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'S1.3', '-']]);
good('MOSFET, touch input from a wire', 5, { P1: PAD, R2: R('1 kΩ'), TR1: FET('2N7000'), LP1: OFF('lamp') }, [['+', 'LP1.1'], ['P1.1', 'R2.1'], ['R2.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', '-']]);
good('IRF520 on 9 V (A4-14)', 9, { S1: BTN, R1: R('1 kΩ'), R2: R('100 kΩ'), TR1: FET('IRF520'), LP1: OFF('lamp') }, [['+', 'S1.1', 'LP1.1'], ['S1.3', 'R1.1', 'R2.1'], ['R1.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'R2.2', '-']]);
good('relay, diode, and a motor on its contacts', 5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: ['relay-g5v1', '5 V relay'], D1: D, D2: D, M1: OFF('motor', ['+', '-']) }, [['+', 'S1.1', 'RLY1.2', 'D1.k', 'RLY1.5'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a'], ['TR1.e', '-', 'M1.-', 'D2.a'], ['RLY1.10', 'M1.+', 'D2.k']]);
good('two red LEDs in series on 5 V', 5, { LED1: LED(), LED2: LED(), R1: R('100 Ω') }, [['+', 'LED1.a'], ['LED1.k', 'LED2.a'], ['LED2.k', 'R1.1'], ['R1.2', '-']]);
good('LED behind a diode', 9, { D1: D, R1: R('330 Ω'), LED1: LED() }, [['+', 'D1.a'], ['D1.k', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']]);
good('two LEDs back to back on a motor', 5, { SW1: OFF('toggle-switch'), M1: OFF('motor', ['+', '-']), D1: D, R1: R('270 Ω'), LED1: LED() }, [['+', 'SW1.1'], ['SW1.2', 'M1.+', 'D1.k', 'R1.1'], ['R1.2', 'LED1.a'], ['M1.-', 'D1.a', 'LED1.k', '-']]);
good('LED from a gate, and one that lights when it is low', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), R2: R('270 Ω'), LED1: LED(), LED2: LED('green'), S1: BTN, R3: R('10 kΩ') }, and([['+', 'S1.1', 'IC1.2', 'R2.1'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1', 'LED2.k'], ['R1.2', 'LED1.a'], ['R2.2', 'LED2.a']], ['R3.2', 'LED1.k']));
good('RGB LED, common −', 5, { LED1: ['led-rgb-rd', 'RGB'], R1: R('270 Ω'), R2: R('270 Ω'), R3: R('270 Ω') }, [['+', 'R1.1', 'R2.1', 'R3.1'], ['R1.2', 'LED1.1'], ['R2.2', 'LED1.3'], ['R3.2', 'LED1.4'], ['LED1.2', '-']]);
good('RGB LED, common −, one resistor on each leg and a transistor below it', 5, { LED1: ['led-rgb-rd', 'RGB'], R1: R('270 Ω'), R2: R('270 Ω'), R3: R('270 Ω'), TR1: NPN, R4: R('1 kΩ'), S1: BTN }, [['+', 'R1.1', 'R2.1', 'R3.1', 'S1.1'], ['R1.2', 'LED1.1'], ['R2.2', 'LED1.3'], ['R3.2', 'LED1.4'], ['LED1.2', 'TR1.c'], ['TR1.e', '-'], ['S1.3', 'R4.1'], ['R4.2', 'TR1.b']]);
good('RGB square LED, common +', 5, { LED1: ['led-rgb-sq', 'RGB'], R1: R('270 Ω'), R2: R('270 Ω'), R3: R('270 Ω') }, [['+', 'LED1.1'], ['R1.1', 'LED1.4'], ['R2.1', 'LED1.3'], ['R3.1', 'LED1.2'], ['R1.2', 'R2.2', 'R3.2', '-']]);
good('741 comparator', 9, { IC1: ['dip-8', '741'], R1: R('10 kΩ'), R2: R('10 kΩ'), LDR1: LDR, R3: R('10 kΩ'), R4: R('470 Ω'), LED1: LED() }, [['+', 'IC1.7', 'R1.1', 'LDR1.1'], ['-', 'IC1.4', 'R2.2', 'R3.2', 'LED1.k'], ['R1.2', 'R2.1', 'IC1.2'], ['LDR1.2', 'R3.1', 'IC1.3'], ['IC1.6', 'R4.1'], ['R4.2', 'LED1.a']]);
good('741 with a preset as the reference divider', 9, { IC1: ['dip-8', '741'], VR1: VR, TH1: TH, R3: R('10 kΩ'), R4: R('470 Ω'), LED1: LED() }, [['+', 'IC1.7', 'VR1.1', 'TH1.1'], ['-', 'IC1.4', 'VR1.2', 'R3.2', 'LED1.k'], ['VR1.w', 'IC1.2'], ['TH1.2', 'R3.1', 'IC1.3'], ['IC1.6', 'R4.1'], ['R4.2', 'LED1.a']]);
good('spare gate inputs chained to one pull-down', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), R9: R('10 kΩ'), S1: BTN, R3: R('10 kΩ') }, [['+', 'IC1.14', 'S1.1', 'IC1.2'], ['-', 'IC1.7', 'R9.2', 'LED1.k', 'R3.2'], ['R9.1', 'IC1.4', 'IC1.5', 'IC1.9', 'IC1.10', 'IC1.12', 'IC1.13'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']]);
good('push-to-break with a pull-down (A2-01)', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), SW1: OFF('push-to-break'), R3: R('10 kΩ') }, and([['+', 'SW1.1', 'IC1.2'], ['SW1.2', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']], ['R3.2', 'LED1.k']));
good('buzzer through a push switch', 5, { S1: BTN, BZ1: ['buzzer-2', 'buzzer'] }, [['+', 'S1.1'], ['S1.3', 'BZ1.+'], ['BZ1.-', '-']]);
good('two push switches in series and a lamp', 5, { S1: BTN, S2: BTN, LP1: OFF('lamp') }, [['+', 'S1.1'], ['S1.3', 'S2.1'], ['S2.3', 'LP1.1'], ['LP1.2', '-']]);
good('capacitor that charges through an LED', 9, { S1: BTN, R1: R('470 Ω'), LED1: LED(), C1: CAP, R2: R('1 kΩ') }, [['+', 'S1.1'], ['S1.3', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', 'C1.+', 'R2.1'], ['C1.-', 'R2.2', '-']]);
good('H-bridge of changeover switches', 5, { SW1: SPDT, SW2: SPDT, LP1: OFF('lamp') }, [['+', 'SW1.1', 'SW2.1'], ['-', 'SW1.2', 'SW2.2'], ['SW1.c', 'LP1.1'], ['SW2.c', 'LP1.2']]);
good('output leads to a screw terminal', 9, { R1: R('330 Ω'), J1: ['term-2', '2-way'] }, [['+', 'R1.1'], ['R1.2', 'J1.1'], ['J1.2', '-']]);
good('speaker through a capacitor from a 555', 9, ...astable({ parts: { C2: CAP, LS1: OFF('loudspeaker') }, drop: ['R3', 'LED1'], nets: [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LS1.2'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'C2.+'], ['C2.-', 'LS1.1']] }));
good('4k7 and 2.2k and 47R values', 5, { R1: R('4k7'), R2: R('2.2k'), R3: R('47R 0.25 W'), R4: R('330E'), R5: R('2,2k'), R6: R('10 kΩ 5%') }, [['+', 'R1.1'], ['R1.2', 'R2.1'], ['R2.2', 'R3.1'], ['R3.2', 'R4.1'], ['R4.2', 'R5.1'], ['R5.2', 'R6.1'], ['R6.2', '-']]);
good('555 astable with a diode across R2', 9, ...astable({ parts: { D1: D }, nets: [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1', 'D1.a'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+', 'D1.k'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }));
good('555 astable, pitch set by a pot on pin 5', 9, ...astable({ parts: { VR1: VR }, nets: [['+', 'IC1.8', 'IC1.4', 'R1.1', 'VR1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'VR1.2'], ['VR1.w', 'IC1.5'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }));
good('555 astable in a sound circuit, two capacitors chosen by a switch', 9, ...astable({ parts: { C2: CAP, SW1: SPDT }, nets: [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'C2.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'SW1.c'], ['SW1.1', 'C1.+'], ['SW1.2', 'C2.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }));
good('555 latch: set and reset buttons, no capacitor', 9, { IC1: T555, S1: BTN, S2: BTN, R1: R('10 kΩ'), R2: R('10 kΩ'), R3: R('330 Ω'), LED1: LED() }, [['+', 'IC1.8', 'R1.1', 'R2.1'], ['-', 'IC1.1', 'IC1.6', 'S1.3', 'S2.3', 'LED1.k'], ['R1.2', 'IC1.2', 'S1.1'], ['R2.2', 'IC1.4', 'S2.1'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']]);
good('relay that latches through its own contact', 5, { S1: BTN, S2: OFF('push-to-break'), RLY1: ['relay-g5v1', '5 V relay'], D1: D }, [['+', 'S2.1'], ['S2.2', 'S1.1', 'RLY1.5'], ['S1.3', 'RLY1.10', 'RLY1.2', 'D1.k'], ['RLY1.9', 'D1.a', '-']]);
good('LED across a relay coil', 5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, RLY1: ['relay-g5v1', '5 V relay'], D1: D, R2: R('330 Ω'), LED1: LED() }, [['+', 'S1.1', 'RLY1.2', 'D1.k', 'R2.1'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'RLY1.9', 'D1.a', 'LED1.k'], ['R2.2', 'LED1.a'], ['TR1.e', '-']]);
good('two transistors: a dark switch', 5, { LDR1: LDR, R1: R('100 kΩ'), TR1: NPN, R2: R('10 kΩ'), R3: R('1 kΩ'), TR2: NPN, BZ1: ['buzzer-2', 'buzzer'] }, [['+', 'R1.1', 'R2.1', 'BZ1.+'], ['R1.2', 'LDR1.1', 'TR1.b'], ['LDR1.2', 'TR1.e', 'TR2.e', '-'], ['R2.2', 'TR1.c', 'R3.1'], ['R3.2', 'TR2.b'], ['BZ1.-', 'TR2.c']]);
good('time delay: a capacitor holds a MOSFET on', 5, { S1: BTN, C1: CAP, R1: R('100 kΩ'), TR1: FET('IRL540'), R2: R('100 Ω'), LP1: OFF('lamp') }, [['+', 'S1.1', 'LP1.1'], ['S1.3', 'R2.1'], ['R2.2', 'C1.+', 'R1.1', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', 'C1.-', 'R1.2', '-']]);
good('7404: pull-up and a button to 0 V, LED lit when low', 5, { ...ic('IC1', '7404'), S1: BTN, R1: R('10 kΩ'), R2: R('270 Ω'), LED1: LED() }, [['+', 'IC1.14', 'R1.1', 'R2.1'], ['-', 'IC1.7', 'S1.3', 'IC1.3', 'IC1.5', 'IC1.9', 'IC1.11', 'IC1.13'], ['R1.2', 'S1.1', 'IC1.1'], ['R2.2', 'LED1.a'], ['LED1.k', 'IC1.2']]);
good('smoothing capacitor, a fuse and a panel switch in the lead', 9, { C1: CAP, F1: OFF('fuse-inline'), SW1: OFF('toggle-switch'), R1: R('330 Ω'), LED1: LED() }, [['+', 'F1.1'], ['F1.2', 'SW1.1'], ['SW1.2', 'C1.+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', 'C1.-', '-']]);

/* ---- A4-01: a way to 0 V, or to +V, left out */
const lamp = { R9: R('330 Ω'), LED9: LED() }, lit = ['R9.2', 'LED9.a'];
const light = [{ ...lamp, LDR1: LDR, R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: NPN, R3: R('330 Ω'), LED1: LED() }, [['+', 'LDR1.1', 'R3.1', 'R9.1'], ['LDR1.2', 'R1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c'], ['TR1.e', 'R1.2'], lit, ['LED9.k', '-']]];
run('A4-01 emitter and R1 not joined to 0 V', 9, ...light, [/^2 C38 .*TR1's emitter.*nothing joins.*to 0 V/]);
run('A4-01 the + side left out', 9, light[0], [['LDR1.1', 'R3.1'], ...light[1].slice(1, 5), ['TR1.e', 'R1.2', 'LED9.k', '-'], lit, ['+', 'R9.1']], [/^2 C38 LDR1's top leg and R3's top leg .*nothing joins.*to \+9 V/]);
run('A4-01 lamp and buzzer with no 0 V', 5, { ...lamp, LP1: OFF('lamp'), LP2: OFF('lamp') }, [['+', 'LP1.1', 'LP2.1', 'R9.1'], ['LP1.2', 'LP2.2'], lit, ['LED9.k', '-']], [/^2 C38 .*to 0 V/]);
/* ---- push-to-break */
run('A2-01 push-to-break across the supply', 9, { SW1: OFF('push-to-break') }, [['+', 'SW1.1'], ['SW1.2', '-']], [/C25 SW1 is closed until you press it, so it joins \+9 V straight to 0 V/], [/Pressing SW1/]);
run('A2-01 push-to-make across the supply', 9, { SW1: OFF('push-to-make') }, [['+', 'SW1.1'], ['SW1.2', '-']], [/C25 Pressing SW1 joins/]);
run('A2-01 push-to-break and a push button in series', 9, { SW1: OFF('push-to-break'), S1: BTN }, [['+', 'SW1.1'], ['SW1.2', 'S1.1'], ['S1.3', '-']], [/C25 Pressing S1 joins/]);
run('A2-01 push-to-break, no pull-down', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), SW1: OFF('push-to-break') }, and([['+', 'SW1.1', 'IC1.2'], ['SW1.2', 'IC1.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']], ['LED1.k']), [/C10 .*While SW1 is pressed, the input can switch on its own/], [/button is up/]);
run('A2-01 push-to-break on a 555 trigger', 9, { IC1: T555, R1: R('100 kΩ'), SW1: OFF('push-to-break'), C1: CAP, R3: R('270 Ω'), LED1: LED() }, [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k', 'SW1.2'], ['R1.2', 'IC1.7', 'IC1.6', 'C1.+'], ['IC1.2', 'SW1.1'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']], [/C10 .*while SW1 is pressed/i], [/is up/]);
/* ---- MOSFET gate */
const gate = (sw, pins, top = '+') => [{ SW1: sw, R1: R('1 kΩ'), TR1: FET('2N7000'), LP1: OFF('lamp') }, [['+', 'SW1.' + pins[0], 'LP1.1'], ['SW1.' + pins[1], 'R1.1'], ['R1.2', 'TR1.g'], ['TR1.d', 'LP1.2'], ['TR1.s', '-']]];
run('A2-03 gate from a push switch, no pull-down', 5, ...gate(BTN, ['1', '3']), [/^2 C10 TR1's gate .*push button \(SW1\).*pulls it down.*When the button is up.*pull-down/]);
run('A2-03 gate from a push-to-break switch', 5, ...gate(OFF('push-to-break'), ['1', '2']), [/^2 C10 TR1's gate .*While SW1 is pressed/]);
run('A2-03 gate from a toggle switch', 5, ...gate(OFF('toggle-switch'), ['1', '2']), [/^2 C10 TR1's gate .*When the switch is off/]);
run('A4-14 IRF520 on 5 V', 5, { ...gate(BTN, ['1', '3'])[0], TR1: FET('IRF520') }, gate(BTN, ['1', '3'])[1], [/C22/]);
/* ---- 555 */
run('A2-04 pin 4 on 0 V', 9, ...astable({ nets: [['+', 'IC1.8', 'R1.1'], ['-', 'IC1.1', 'IC1.4', 'C1.-', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }), [/^2 C39 IC1 pin 4 \(reset\) is on 0 V/]);
run('A2-04 no timing capacitor', 9, ...astable({ drop: ['C1'], nets: [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'LED1.k'], ['R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }), [/^2 C39 IC1 has no timing capacitor/]);
run('A4-09 R1 missing', 9, ...astable({ drop: ['R1'], nets: [['+', 'IC1.8', 'IC1.4'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }), [/^2 C39 IC1 pin 7 \(discharge\) has no resistor to \+9 V/]);
run('A4-09 R1 is 0 ohms', 9, ...astable({ parts: { R1: R('0') } }), [/^1 C24 .*pin 7.*R1 is 0 Ω/]);
run('A4-05 R1 is a pot alone', 9, ...astable({ parts: { R1: VR }, nets: [['+', 'IC1.8', 'IC1.4', 'R1.1'], ['-', 'IC1.1', 'C1.-', 'LED1.k'], ['R1.w', 'R1.2', 'IC1.7', 'R2.1'], ['R2.2', 'IC1.6', 'IC1.2', 'C1.+'], ['IC1.3', 'R3.1'], ['R3.2', 'LED1.a']] }), [/^1 C24 .*R1 can be turned down to 0 Ω.*pin 7/]);
run('A4-08 555 on 24 V', 24, ...astable({ parts: { R3: R('1.2 kΩ') } }), [/^1 C16 IC1 is a 555 timer on 24 V/]);
/* ---- LEDs that cannot light */
run('A2-05 a reversed diode in series', 9, { D1: D, R1: R('330 Ω'), LED1: LED() }, [['+', 'D1.k'], ['D1.a', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], [/^2 C23 D1 is the wrong way round.*LED1/], [/C38/]);
run('A2-05 three red LEDs on 5 V', 5, { LED1: LED(), LED2: LED(), LED3: LED(), R1: R('100 Ω') }, [['+', 'LED1.a'], ['LED1.k', 'LED2.a'], ['LED2.k', 'LED3.a'], ['LED3.k', 'R1.1'], ['R1.2', '-']], [/^2 C40 LED1, LED2 and LED3 .*about 6 V.*5 V/]);
run('A4-10 two blue LEDs on 5 V', 5, { LED1: LED('blue 5 mm'), LED2: LED('blue'), R1: R('100 Ω') }, [['+', 'LED1.a'], ['LED1.k', 'LED2.a'], ['LED2.k', 'R1.1'], ['R1.2', '-']], [/^2 C40 LED1 and LED2 .*about 6 V/]);
run('A2-05 a blue LED on 3 V', 3, { LED1: LED('blue'), R1: R('100 Ω') }, [['+', 'LED1.a'], ['LED1.k', 'R1.1'], ['R1.2', '-']], [/^2 C40 LED1 /]);
run('A4-10 RGB LED, common − on +V', 5, { LED1: ['led-rgb-rd', 'RGB'], R1: R('270 Ω'), R2: R('270 Ω'), R3: R('270 Ω') }, [['-', 'R1.1', 'R2.1', 'R3.1'], ['R1.2', 'LED1.1'], ['R2.2', 'LED1.3'], ['R3.2', 'LED1.4'], ['LED1.2', '+']], [/^2 C23 LED1 cannot light.*common leg.*to 0 V/]);
run('A4-10 RGB square LED, common + on 0 V', 5, { LED1: ['led-rgb-sq', 'RGB'], R1: R('270 Ω'), R2: R('270 Ω'), R3: R('270 Ω') }, [['-', 'LED1.1'], ['R1.1', 'LED1.4'], ['R2.1', 'LED1.3'], ['R3.1', 'LED1.2'], ['R1.2', 'R2.2', 'R3.2', '+']], [/^2 C23 LED1 cannot light.*common leg.*to \+5 V/]);
run('A2-14 LED with both ends low', 5, { LED1: LED(), TR1: NPN, R1: R('1 kΩ'), S1: BTN }, [['-', 'LED1.a', 'TR1.e'], ['LED1.k', 'TR1.c'], ['+', 'S1.1'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b']], [/^2 C23 LED1 cannot light.*anode \(\+\) is on 0 V/], [/C4 /]);
/* ---- pots at 0 ohms, and power */
run('A4-05 pot straight to a base', 9, { VR1: VR, TR1: NPN, LP1: OFF('lamp') }, [['+', 'VR1.1', 'LP1.1'], ['VR1.w', 'VR1.2', 'TR1.b'], ['TR1.c', 'LP1.2'], ['TR1.e', '-']], [/^1 C7 .*VR1 can be turned down to 0 Ω/]);
run('A4-05 pot across the supply', 9, { VR1: VR }, [['+', 'VR1.w'], ['VR1.1', 'VR1.2', '-']], [/^1 C32 VR1 can be turned down to 0 Ω/]);
run('A2-06 10 ohms across 9 V', 9, { R1: R('10') }, [['+', 'R1.1'], ['R1.2', '-']], [/^1 C41 R1 .*too hot/]);
run('A4-11 0 ohms across 9 V', 9, { R1: R('0 Ω') }, [['+', 'R1.1'], ['R1.2', '-']], [/^1 C41 R1 is 0 Ω/]);
/* ---- values */
run('A4-12 a value that cannot be read', 9, { R1: R('lots'), LED1: LED() }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], [/^3 C42 .*R1.*"lots"/]);
run('A4-12 no value', 9, { R1: R(''), LED1: LED() }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], [/^3 C42 R1 has no value/]);
run('A4-12 47E on 9 V', 9, { R1: R('47E'), LED1: LED() }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], [/^1 C34 R1 is too small/]);
/* ---- inputs */
run('A4-16 pull-down goes to +V', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), S1: BTN, R3: R('10 kΩ') }, and([['+', 'S1.1', 'IC1.2', 'R3.2'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']], ['LED1.k']), [/^2 C43 Pressing S1 changes nothing.*R3 also goes to \+5 V.*Join R3 to 0 V/]);
run('A3-07 pull-down with its far end loose', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), S1: BTN, R3: R('10 kΩ') }, and([['+', 'S1.1', 'IC1.2'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']], ['LED1.k']), [/^2 C10 R3 is on IC1 pin 1, but its other end is not joined to 0 V/], [/nothing pulls it down/]);
run('A1-05 spare inputs joined to each other only', 5, { ...ic('IC1', '7408'), R1: R('270 Ω'), LED1: LED(), S1: BTN, R3: R('10 kΩ') }, [['+', 'IC1.14', 'S1.1', 'IC1.2'], ['-', 'IC1.7', 'LED1.k', 'R3.2'], ['IC1.4', 'IC1.5', 'IC1.9', 'IC1.10', 'IC1.12', 'IC1.13'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'R1.1'], ['R1.2', 'LED1.a']], [/^2 C21 IC1 has spare gates with loose inputs/], [/pull-down/]);
/* ---- a MOSFET gate straight from a logic output is advice, not danger; a transistor's base is still danger */
run('A4-15 logic output straight to a MOSFET gate', 5, { ...ic('IC1', '7408'), S1: BTN, R3: R('10 kΩ'), TR1: FET('IRL540'), LP1: OFF('lamp') }, and([['+', 'S1.1', 'IC1.2', 'LP1.1'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'TR1.g'], ['TR1.d', 'LP1.2']], ['R3.2', 'TR1.s']), [/^3 C7 TR1's gate has no resistor\. It is good practice/], [/^[12] /]);
run('A4-15 logic output straight to a base', 5, { ...ic('IC1', '7408'), S1: BTN, R3: R('10 kΩ'), TR1: NPN, LP1: OFF('lamp') }, and([['+', 'S1.1', 'IC1.2', 'LP1.1'], ['S1.3', 'IC1.1', 'R3.1'], ['IC1.3', 'TR1.b'], ['TR1.c', 'LP1.2']], ['R3.2', 'TR1.e']), [/^1 C7 TR1's base has no resistor/]);
/* ---- words */
run('A2-11 motor and toggle switch, no diode', 5, { SW1: OFF('toggle-switch'), M1: OFF('motor', ['+', '-']) }, [['+', 'SW1.1'], ['SW1.2', 'M1.+'], ['M1.-', '-']], [/C5 .*can damage other parts/], [/transistor/]);
run('A2-11 motor and transistor, no diode', 5, { S1: BTN, R1: R('1 kΩ'), TR1: NPN, M1: OFF('motor', ['+', '-']) }, [['+', 'S1.1', 'M1.+'], ['S1.3', 'R1.1'], ['R1.2', 'TR1.b'], ['TR1.c', 'M1.-'], ['TR1.e', '-']], [/C5 .*can damage the transistor/]);
console.log(`${n} circuits, ${bad} failures`); process.exit(bad ? 1 : 0);
