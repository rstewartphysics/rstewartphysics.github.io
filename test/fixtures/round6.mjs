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
const ASK = /^2 C47 Check which way M1 can run\. If it runs both ways, never put one diode straight across it\. If it only runs one way, it needs a diode across it: ask your teacher to check it\.$/,
  ASKD = /^2 C47 Check which way M1 can run\. If it runs both ways, D1 must not go straight across it\. If it only runs one way, ask your teacher to check D1\.$/, SHORTS = /^1 C32 D1 goes straight across M1, and it joins \+6 V straight to 0 V when M1 is on\. This is a short circuit\. Take D1 out\.$/, NOFIT = /Fit a diode|Turn D|the band/;
const DIODE = /Fit a diode|C5 |C6 |C23 |C31 |D\d (stops|joins|is |never)/;
export const ROUND6 = Object.keys(DRIVES).flatMap(name => {
  const [volts, , , top, low] = DRIVES[name], names = pins => pins.map(p => p.split('.')[0]).join('.* and ').replace(/ and (?=\w+$)/, '.*');
  return [...['', 'rail'].map(d => [`R5-1 ${name}, ${d ? 'four diodes' : 'no diodes'}: right`, ...drive(name, '', d), [], [], false, 6]),
    ...['+', '-'].flatMap(lost => ['', 'rail', 'loose', 'one'].map(d => [`R5-1 ${name}, no link to ${lost === '+' ? '+V' : '0 V'}, diodes: ${d || 'none'}`, ...drive(name, lost, d),
      // with nothing else on its track, the supply's own lead is the one named
      [new RegExp(`^2 (C38 ${names(lost === '+' ? top : low)}.*joined together, but nothing joins them to ${lost === '+' ? `\\+${volts} V` : '0 V'}|C9 PSU1's ${lost === '+' ? '\\+' : '−'} lead .*nothing else is joined to it)`)], d === 'one' ? [/^1 /, NOFIT] : [DIODE], false, 6]))];
});
// one way only: still told
const TR = { S1: BTN, R1: R('470 Ω'), R9: R('10 kΩ'), TR1: BIG, M1: M }, low = [['+', 'S1.1', 'M1.+'], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['M1.-', 'TR1.c'], ['TR1.e', 'R9.2', '-']], FIT = /^1 C5 M1 has no diode across it.*Fit a diode across M1/;
const one = (parts, nets, want = FIT) => [6, parts, nets, [want], want === FIT ? [] : [NOFIT], false, 6];
ROUND6.push(['R5-1 one-way motor on a transistor', ...one(TR, low)],
  ['R5-1 one-way motor on a changeover', ...one({ SW1: CH, M1: M }, [['+', 'SW1.1'], ['-', 'SW1.3', 'M1.-'], ['SW1.2', 'M1.+']])],
  ['R5-1 one-way motor, changeover and transistor', ...one({ ...TR, SW1: CH }, [['+', 'S1.1', 'SW1.1'], ['SW1.2', 'M1.+'], ...low.slice(1)], ASK)],
  ['R5-1 one-way motor on two switches side by side', ...one({ S1: BTN, S2: BTN, M1: M }, [['+', 'S1.1', 'S2.1'], ['S1.3', 'S2.3', 'M1.+'], ['M1.-', '-']])]);
/* R5-4: back to front.  On the + side the load is below the transistor, so "the emitter goes to 0 V" would be wrong */
const high = (c, e) => [{ ...TR, D1: D }, [['+', 'S1.1', 'TR1.' + c], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['TR1.' + e, 'M1.+', 'D1.k'], ['M1.-', 'D1.a', 'R9.2', '-']]];
ROUND6.push(['R5-4 transistor on the + side', 6, ...high('c', 'e'), []], ['R5-4 back to front on the + side', 6, ...high('e', 'c'), [/^2 C23 TR1's emitter is on \+6 V\. Check your circuit diagram\.$/], [/goes to 0 V/]],
  ['R5-4 load on the + side: both sentences', 6, { ...TR, D1: D }, [['+', 'S1.1', 'M1.+', 'D1.k', 'TR1.e'], ['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b'], ['M1.-', 'D1.a', 'TR1.c'], ['R9.2', '-']], [/^2 C23 TR1's emitter is on \+6 V\. The collector goes to the load and the emitter goes to 0 V\. Check/]]);
/* ---- the seventh round, R6-1 to R6-3: which way a load runs is worked from the states of its circuit.  The table is in ways.mjs; these are the
   circuits the test found, and what the table leaves out */
const LED = ['led-2', 'red'], RL = ['relay-g5v1', '5 V relay (G5V-1)'], SOL = OFF('solenoid'), NPN = ['npn-92', 'BC547B'], T555 = ['dip-8', '555'], FITS = id => new RegExp(`^1 C5 ${id} has no diode across .*Fit a diode across .*with the band to ${id}'s `), BOTH = /both ways/, w = (name, volts, parts, nets, want, not, blocks = 6) => ROUND6.push([name, volts, parts, nets, want, not, false, blocks]);
const base = [['S1.3', 'R1.1', 'R9.1'], ['R1.2', 'TR1.b']], drv = { S1: BTN, R1: R('470 Ω'), R9: R('10 kΩ'), TR1: BIG };
for (const [name, M, id] of [['motor', { M1: OFF('motor', ['1', '2']) }, 'M1'], ['solenoid', { SOL1: SOL }, 'SOL1']]) {
  const motor = name === 'motor', ASKS = [/^2 C47 Check which way current can go through SOL1\. If it can go both ways, never put one diode straight across it\. If it only goes one way, it needs a diode across it: ask your teacher to check it\.$/], TELL = motor ? [[ASK], [NOFIT]] : [[FITS(id)], [BOTH]];
  const side = (d, on = '+') => [{ SW1: CH, SW2: CH, ...M, ...(d ? { D1: D } : {}) }, [['+', 'SW1.1'], ['-', 'SW2.1'], ['SW1.2', id + '.1', ...(d ? ['D1.' + (d === 'k' ? 'k' : 'a')] : [])], ['SW2.2', id + '.2', ...(d ? ['D1.' + (d === 'k' ? 'a' : 'k')] : [])]]];
  w(`R6-1 ${name}, a switch on each side, diode right`, 6, ...side('k'), motor ? [ASKD] : []); w(`R6-1 ${name}, a switch on each side, no diode`, 6, ...side(''), ...(motor ? TELL : [ASKS, [NOFIT]])); w(`R6-1 ${name}, a switch on each side, diode backward`, 6, ...side('a'), [motor ? SHORTS : /^1 C32 D1 goes straight across SOL1, .*Take D1 out\.$/], [BOTH]);
  const top = (more, nets) => [{ ...drv, SW1: CH, ...M, ...more }, [['+', 'S1.1', ...(nets['+'] || ['SW1.1'])], ['-', 'R9.2', 'TR1.e', ...(nets['-'] || [])], ...base, [id + '.1', ...(nets.top || ['SW1.2'])], [id + '.2', 'TR1.c'], ...(nets.more || [])]];
  w(`R6-2 ${name}, LED on the other contact`, 6, ...top({ R5: R('330 Ω'), LED1: LED }, { '-': ['LED1.k'], more: [['SW1.3', 'R5.1'], ['R5.2', 'LED1.a']] }), ...TELL);
  w(`R6-2 ${name}, LED on the other contact, diode right`, 6, ...top({ R5: R('330 Ω'), LED1: LED, D1: D }, { '-': ['LED1.k'], top: ['SW1.2', 'D1.k'], more: [['SW1.3', 'R5.1'], ['R5.2', 'LED1.a'], ['D1.a', 'TR1.c']] }), []);
  w(`R6-2 ${name}, two speeds`, 6, ...top({ R5: R('10 Ω') }, { '+': ['SW1.1', 'R5.2'], more: [['SW1.3', 'R5.1']] }), ...TELL);
  w(`R6-2 ${name}, two switches as on a stair`, 6, ...top({ SW2: CH }, { '+': ['SW2.2'], more: [['SW1.1', 'SW2.1'], ['SW1.3', 'SW2.3']] }), ...TELL); }
const coil = (more, d) => [{ S1: BTN, R1: R('1 kΩ'), R9: R('10 kΩ'), TR1: NPN, SW1: CH, RLY1: RL, R5: R('330 Ω'), LED1: LED, ...(d ? { D1: D } : {}) }, [['+', 'S1.1', 'SW1.1', ...(d ? ['D1.k'] : [])], ['-', 'R9.2', 'TR1.e', 'LED1.k'], ...base, ['RLY1.2', 'SW1.2'], ['RLY1.9', 'TR1.c', ...(d ? ['D1.a'] : [])], ['SW1.3', 'R5.1'], ['R5.2', 'LED1.a']]];
w('R6-3 relay coil on a changeover and a transistor', 5, ...coil(), [FITS('RLY1')], [BOTH]); w('R6-3 its diode band on the supply instead', 5, ...coil({}, true), [/^1 C5 D1 is not across RLY1/], [BOTH]);
// two 555 outputs drive a motor both ways; one output and a rail do not
const m = { M1: M }, ics = n => Object.fromEntries([...Array(n).keys()].map(i => ['IC' + (i + 1), T555])), run = n => [...Array(n).keys()].map(i => 'IC' + (i + 1));
w('a motor between a 555 output and 0 V', 6, { ...ics(1), ...m }, [['+', 'IC1.8'], ['-', 'IC1.1', 'M1.-'], ['IC1.3', 'M1.+']], [FITS('M1')], [BOTH]);
w('a motor between two 555 outputs, a diode across it', 6, { ...ics(2), ...m, D1: D }, [['+', ...run(2).map(i => i + '.8')], ['-', ...run(2).map(i => i + '.1')], ['IC1.3', 'M1.+', 'D1.k'], ['IC2.3', 'M1.-', 'D1.a']], [/^1 C32 M1 can run both ways/], [/Fit a diode/]);
/* one contact of a pair left bare: nobody but the pupil knows whether it is to run both ways, so no diode is asked for.  One that shorts the
   supply on the board as it stands is to come out.  A transistor of a bridge back to front is said first */
for (const [d, pins, say] of [['no diode', [], ASK], ['a diode', ['D1.a', 'D1.k'], ASKD], ['the diode the other way', ['D1.k', 'D1.a'], SHORTS]])
  w(`a motor on two changeovers, one contact bare, ${d}`, 6, { SW1: CH, SW2: CH, ...m, ...(pins.length ? { D1: D } : {}) }, [['+', 'SW1.1', 'SW2.1'], ['-', 'SW1.3'], ['SW1.2', 'M1.+', ...pins.slice(0, 1)], ['SW2.2', 'M1.-', ...pins.slice(1)]], [say], [say === SHORTS ? /^2 / : /^[12] (?!C47)/]);
w('a solenoid on two changeovers, one contact bare: no diode asked for', 6, { SW1: CH, SW2: CH, SOL1: SOL }, [['+', 'SW1.1', 'SW2.1'], ['-', 'SW1.3'], ['SW1.2', 'SOL1.1'], ['SW2.2', 'SOL1.2']], [/^2 C47 Check which way current can go through SOL1/], [NOFIT]);
w('a motor on a transistor and a changeover, spare contact bare: one way', 6, { ...drv, SW1: CH, ...m }, [['+', 'S1.1', 'SW1.1'], ['-', 'R9.2', 'TR1.e'], ...base, ['SW1.2', 'M1.+'], ['M1.-', 'TR1.c']], [ASK], [NOFIT]);
{ const [v, ps, ns] = drive('four npn', '', ''); w('a bridge with TR1 back to front', v, ps, ns.map(k => k.map(x => x === 'TR1.c' ? 'TR1.e' : x === 'TR1.e' ? 'TR1.c' : x)), [/^2 C23 TR1's emitter is on \+6 V/, ASK], [NOFIT]);
  // R7-4: the wire off where a transistor meets the motor
  for (const t of ['TR1.e', 'TR2.e', 'TR3.c', 'TR4.c']) w(`R7-4 a bridge with the wire to ${t} off`, v, ps, ns.map(k => k.filter(x => x !== t)), [new RegExp(`^2 C9 ${t[0] + t.slice(1, 3)}'s (emitter|collector) .*nothing else is joined to it`), ASK], [NOFIT]); }
// R7-1 and R7-3: a toggle switch with two leads can be on or off, like any other switch.  One the whole supply goes through is a master switch
const TOG = OFF('toggle-switch'), RD = ['D8', 'D9'], two = (low, d) => [{ SW1: TOG, SW2: TOG, RLY1: RL, RLY2: RL, D8: D, D9: D, ...m, ...(d ? { D1: D } : {}) }, [['+', 'RLY1.10', 'RLY2.10', ...(low ? ['RLY1.2', 'RLY2.2', 'D8.k', 'D9.k'] : ['SW1.1', 'SW2.1'])], ['-', 'RLY1.1', 'RLY2.1', ...(low ? ['SW1.1', 'SW2.1'] : ['RLY1.9', 'RLY2.9', 'D8.a', 'D9.a'])],
  ...[1, 2].map(n => low ? [`SW${n}.2`, `RLY${n}.9`, RD[n - 1] + '.a'] : [`SW${n}.2`, `RLY${n}.2`, RD[n - 1] + '.k']), ['RLY1.5', 'M1.+', ...(d ? ['D1.k'] : [])], ['RLY2.5', 'M1.-', ...(d ? ['D1.a'] : [])]]];
for (const low of [false, true]) { w(`R7-1 two relays on toggle switches${low ? ' in the 0 V side' : ''}`, 5, ...two(low), []); w(`R7-1 the same with a diode${low ? ', 0 V side' : ''}`, 5, ...two(low, true), [/^1 C32 M1 can run both ways, so D1 .*Take D1 out/], [NOFIT]); }
for (const v of [5, 6]) for (const pd of [true, false]) w(`R7-3 toggle, base resistor, npn, LED, ${pd ? 'with' : 'no'} pull-down, ${v} V`, v, { SW1: TOG, R1: R('1 kΩ'), ...(pd ? { R9: R('10 kΩ') } : {}), TR1: NPN, R5: R('330 Ω'), LED1: LED }, [['+', 'SW1.1', 'R5.1'], ['-', 'TR1.e', ...(pd ? ['R9.2'] : [])], ['SW1.2', 'R1.1', ...(pd ? ['R9.1'] : [])], ['R1.2', 'TR1.b'], ['R5.2', 'LED1.a'], ['LED1.k', 'TR1.c']], []);
w('a master switch, and a motor on a transistor', 6, { SW1: TOG, ...drv, ...m }, [['+', 'SW1.1'], ['SW1.2', 'S1.1', 'M1.+'], ['-', 'R9.2', 'TR1.e'], ...base, ['M1.-', 'TR1.c']], [/^1 C5 M1 has no diode across it.*with the band to M1's \+ lead\.$/], [BOTH]);
w('a toggle switch in one lead of a motor only: not straight on the supply', 6, { SW1: TOG, ...drv, ...m }, [['+', 'SW1.1', 'S1.1'], ['SW1.2', 'M1.+'], ['-', 'R9.2', 'TR1.e'], ...base, ['M1.-', 'TR1.c']], [ASK], [NOFIT]);
/* seven groups of three switches side by side: too many ways to go through.  With one lead on 0 V the diode is certain all the same */
const maze = (d, low) => { const parts = { M1: M, ...(low ? { S1: BTN } : {}), ...(d ? { D1: D } : {}) }, nets = [['+'], ['-', ...(low ? ['S1.1'] : ['M1.-', ...(d ? ['D1.a'] : [])])]]; for (let g = 0; g < 8; g++) nets.push([]); nets[9].push('M1.+', ...(d ? ['D1.k'] : [])); if (low) nets.push(['M1.-', 'S1.3', ...(d ? ['D1.a'] : [])]);
  for (let g = 0; g < 8; g++) for (let i = 0; i < 3; i++) { const s = 'SW' + (g * 3 + i + 1); parts[s] = CH; nets[g ? g + 1 : 0].push(s + '.1'); nets[g + 2].push(s + '.2'); } return [parts, nets]; };
export const MAZE = [['no diode', maze(), [/^1 C5 M1 has no diode .*with the band to M1's \+ lead\.$/]], ['a diode', maze(true), []], ['a switch on the other lead', maze(false, true), [ASK], [NOFIT]], ['a switch on the other lead, a diode', maze(true, true), [ASKD], [NOFIT]]].map(([n, b, want, not = []]) => ['too many switches to work through, ' + n, 6, ...b, want, not, false, 14]);
