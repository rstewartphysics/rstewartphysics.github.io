// The sixth audit round (R5-1, R5-2, R5-4), for both apps: rows as in round4.mjs, with the number of blocks of tracks last.
// A motor to run both ways, driven three ways, with the one link missing that takes both sides to 0 V or to +V.
const R = v => ['res-4', v], BTN = ['button-s4', 'push switch'], BIG = ['npn-92', 'BFY51'], PNP = ['pnp-92', 'BC557B'], D = ['diode-4', '1N4001'], RLY = ['relay-g5v1', '5 V relay (G5V-1)'],
  OFF = (k, pins = ['1', '2'], v = '') => ['off:' + k, v, pins], M = OFF('motor', ['+', '-']), CH = OFF('toggle-switch', ['1', '2', '3']);
// each drive: its parts, its nets, the pins that share the link to +V and to 0 V, and the pins on each motor lead
const res = { R9: R('10 kΩ'), R8: R('10 kΩ'), R1: R('470 Ω'), R2: R('470 Ω'), R3: R('470 Ω'), R4: R('470 Ω') };
const DRIVES = {
  'two changeovers': [6, { SW1: CH, SW2: CH }, [], ['SW1.1', 'SW2.1'], ['SW1.3', 'SW2.3'], ['SW1.2'], ['SW2.2']],
  'two relays': [5, { S1: BTN, S2: BTN, RLY1: RLY, RLY2: RLY, D8: D, D9: D }, [['+', 'S1.1', 'S2.1'], ['S1.3', 'RLY1.2', 'D8.k'], ['S2.3', 'RLY2.2', 'D9.k'], ['-', 'RLY1.9', 'RLY2.9', 'D8.a', 'D9.a']], ['RLY1.10', 'RLY2.10'], ['RLY1.1', 'RLY2.1'], ['RLY1.5'], ['RLY2.5']],
  'four npn': [6, { S1: BTN, S2: BTN, ...res, TR1: BIG, TR2: BIG, TR3: BIG, TR4: BIG }, [['+', 'S1.1', 'S2.1'], ['-', 'R9.2', 'R8.2'], ['S1.3', 'R9.1', 'R1.1', 'R4.1'], ['S2.3', 'R8.1', 'R2.1', 'R3.1'], ['R1.2', 'TR1.b'], ['R2.2', 'TR2.b'], ['R3.2', 'TR3.b'], ['R4.2', 'TR4.b']], ['TR1.c', 'TR2.c'], ['TR3.e', 'TR4.e'], ['TR1.e', 'TR3.c'], ['TR2.e', 'TR4.c']],
  'two pnp and two npn': [6, { S1: BTN, S2: BTN, ...res, TR1: PNP, TR2: PNP, TR3: BIG, TR4: BIG }, [['+', 'S1.1', 'S2.1'], ['-', 'R9.2', 'R8.2'], ['S1.3', 'R9.1', 'R4.1'], ['S2.3', 'R8.1', 'R3.1'], ['R1.2', 'TR1.b'], ['R2.2', 'TR2.b'], ['R3.2', 'TR3.b'], ['R4.2', 'TR4.b']], ['TR1.e', 'TR2.e'], ['TR3.e', 'TR4.e'], ['TR1.c', 'TR3.c', 'R2.1'], ['TR2.c', 'TR4.c', 'R1.1']],
};
const put = (nets, key, more) => nets.some(k => k[0] === key) ? nets.map(k => k[0] === key ? [...k, ...more] : k) : [...nets, [key, ...more]];
// lost: the rail with its link missing.  diodes: '' none, 'rail' four to the supply tracks, 'loose' four on the loose side of the gap, 'one' straight across the motor
const drive = (name, lost, diodes) => { const [volts, parts, nets, top, low, m, n] = DRIVES[name], on = diodes === 'rail' || diodes === 'loose', ps = { ...parts, M1: M, ...(on ? { D1: D, D2: D, D3: D, D4: D } : diodes ? { D7: D } : {}) };
  const up = on ? ['D1.k', 'D2.k'] : [], dn = on ? ['D3.a', 'D4.a'] : []; let k = [...nets, [...m, 'M1.+', ...(on ? ['D1.a', 'D3.k'] : diodes ? ['D7.k'] : [])], [...n, 'M1.-', ...(on ? ['D2.a', 'D4.k'] : diodes ? ['D7.a'] : [])]];
  for (const [rail, side, ds] of [['+', top, up], ['-', low, dn]]) if (rail !== lost) k = put(k, rail, [...side, ...ds]); else { k = [...k, [...side, ...(diodes === 'loose' ? ds : [])]]; k = put(k, rail, diodes === 'rail' ? ds : []); }
  return [volts, ps, k.sort((a, z) => '+-'.indexOf(z[0]) - '+-'.indexOf(a[0]))]; };
const DIODE = /Fit a diode|C5 |C6 |C23 |C31 |D\d (stops|joins|is |never)/;
export const ROUND6 = Object.keys(DRIVES).flatMap(name => {
  const [volts, , , top, low] = DRIVES[name], names = pins => pins.map(p => p.split('.')[0]).join('.* and ').replace(/ and (?=\w+$)/, '.*');
  return [...['', 'rail'].map(d => [`R5-1 ${name}, ${d ? 'four diodes' : 'no diodes'}: right`, ...drive(name, '', d), [], [], false, 6]),
    ...['+', '-'].flatMap(lost => ['', 'rail', 'loose', 'one'].map(d => [`R5-1 ${name}, no link to ${lost === '+' ? '+V' : '0 V'}, diodes: ${d || 'none'}`, ...drive(name, lost, d),
      // with nothing else on its track, the supply's own lead is the one named
      [d === 'one' ? /^1 C32 M1 can run both ways, so D7 must not go straight across it\..* Take D7 out\./ : new RegExp(`^2 (C38 ${names(lost === '+' ? top : low)}.*joined together, but nothing joins them to ${lost === '+' ? `\\+${volts} V` : '0 V'}|C9 PSU1's ${lost === '+' ? '\\+' : '−'} lead .*nothing else is joined to it)`)], d === 'one' ? [/Fit a diode/] : [DIODE], false, 6]))];
});
// one way only: still told
const TR = { S1: BTN, R1: R('470 Ω'), R9: R('10 kΩ'), TR1: BIG, M1: M }, low = [['+', 'S1.1', 'M1.+'], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['M1.-', 'TR1.c'], ['TR1.e', 'R9.2', '-']], FIT = /^1 C5 M1 has no diode across it.*Fit a diode across M1/;
const one = (parts, nets) => [6, parts, nets, [FIT], [], false, 6];
ROUND6.push(['R5-1 one-way motor on a transistor', ...one(TR, low)],
  ['R5-1 one-way motor on a changeover', ...one({ SW1: CH, M1: M }, [['+', 'SW1.1'], ['-', 'SW1.3', 'M1.-'], ['SW1.2', 'M1.+']])],
  ['R5-1 one-way motor, changeover and transistor', ...one({ ...TR, SW1: CH }, [['+', 'S1.1', 'SW1.1'], ['SW1.2', 'M1.+'], ...low.slice(1)])],
  ['R5-1 one-way motor on two switches side by side', ...one({ S1: BTN, S2: BTN, M1: M }, [['+', 'S1.1', 'S2.1'], ['S1.3', 'S2.3', 'M1.+'], ['M1.-', '-']])]);
/* R5-4: back to front.  On the + side the load is below the transistor, so "the emitter goes to 0 V" would be wrong */
const high = (c, e) => [{ ...TR, D1: D }, [['+', 'S1.1', 'TR1.' + c], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['TR1.' + e, 'M1.+', 'D1.k'], ['M1.-', 'D1.a', 'R9.2', '-']]];
ROUND6.push(['R5-4 transistor on the + side', 6, ...high('c', 'e'), []], ['R5-4 back to front on the + side', 6, ...high('e', 'c'), [/^2 C23 TR1's emitter is on \+6 V\. Check your circuit diagram\.$/], [/goes to 0 V/]],
  ['R5-4 load on the + side: both sentences', 6, { ...TR, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k', 'TR1.e'], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['M1.-', 'D1.a', 'TR1.c'], ['R9.2', '-']], [/^2 C23 TR1's emitter is on \+6 V\. The collector goes to the load and the emitter goes to 0 V\. Check/]]);
