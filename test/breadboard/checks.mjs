// "Check my board" on a breadboard, in Node: what only a breadboard can get wrong, and the breadboard's own words.
//   node test/breadboard/checks.mjs
import { board, SBD } from '../learn-bb/wire.mjs';
import { forBread } from '../fixtures/circuits.mjs';
import { ROUND4 } from '../fixtures/round4.mjs';
import { ROUND5, BRIDGE } from '../fixtures/round5.mjs';
import { ROUND6 } from '../fixtures/round6.mjs';
const P = SBD.project, copy = o => JSON.parse(JSON.stringify(o)), top = () => 0; let n = 0, bad = 0;
const run = (name, p, want, not = [], skip = /^C18$/) => { n++; const m = P.build(copy(p)); P.check(m); P.check(m); const said = P.check(m).messages.filter(m => !skip.test(m.code)).map(m => `${m.level} ${m.code} ${m.text}`);
  if (want.length ? want.some(w => !said.some(s => w.test(s))) || said.some(s => not.some(w => w.test(s))) : said.length) { bad++; console.log(`FAIL ${name}\n     got  ${said.join('\n          ') || 'nothing'}\n     want ${want.join('  ') || 'nothing'}`); } };
const R = v => ['res-4', v], LED = ['led-2', 'red'], swap = p => { const l = p.boards[0].offBoard[0].leads, t = l[0].at; l[0].at = l[1].at; l[1].at = t; return p; };
const led = () => board({ R1: R('330 Ω'), LED1: LED }, [['+', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '-']], top);
run('an LED and its resistor', led(), []);
// A4-17: the lead is the fault, not the LED
run('A4-17 supply leads in the wrong rails', swap(led()), [/^1 C29 The supply leads look swapped\. PSU1's \+ lead is in a − rail/], [/LED1 is the wrong way round/, /C20/]);
const suits = swap(board({ R1: R('330 Ω'), LED1: LED }, [['-', 'R1.1'], ['R1.2', 'LED1.a'], ['LED1.k', '+']], top));
run('A4-17 wrong rails, but the rest is wired to suit', suits, [/^3 C29 The supply leads look swapped/], [/C23/]);
// A4-06
const pot = rot => { const p = led(); p.boards[0].parts.push({ id: 'VR1', footprint: 'pot-3', at: 'H40', rot, value: '10 kΩ' }); return p; };
run('A4-06 all the legs of a preset in one column', pot(90), [/^2 C14 All the legs of VR1 are in column 40 .*so they are joined\. Turn VR1/]);
run('A4-06 a preset the right way', pot(0), [/C9 VR1/], [/C14/]);
// A4-01 in a breadboard's words
const light = [{ LDR1: ['ldr-3', 'GL5528'], R1: R('10 kΩ'), R2: R('1 kΩ'), TR1: ['npn-92', 'BC547B'], R3: R('330 Ω'), LED1: LED, R9: R('330 Ω'), LED9: LED }, zero => [['+', 'LDR1.1', 'R3.1', 'R9.1'], ['LDR1.2', 'R1.1', 'R2.1'], ['R2.2', 'TR1.b'], ['R3.2', 'LED1.a'], ['LED1.k', 'TR1.c'], ...(zero ? [['TR1.e', 'R1.2', 'LED9.k', '-']] : [['TR1.e', 'R1.2'], ['LED9.k', '-']]), ['R9.2', 'LED9.a']]];
run('A4-01 light switch', board(light[0], light[1](true), top), []);
run('A4-01 no way to 0 V', board(light[0], light[1](false), top), [/^2 C38 TR1's emitter and R1's right leg .*nothing joins them to 0 V\. No current can flow\. A part or a jumper wire is missing/]);
// the fourth to sixth audit rounds, in a breadboard's parts (a relay does not fit one)
for (const [name, volts, parts, nets, want, not, swapped] of [...ROUND4, ...ROUND5, ...BRIDGE, ...ROUND6]) { if (Object.values(parts).some(x => /^relay/.test(x[0]))) continue;
  const [ps, k] = forBread(parts, nets), p = board(ps, k, top); p.supply = volts; run(name, swapped ? swap(p) : p, want, not, /^C(18|20)$/); }      // C20: the colours this test gives a load's own leads
console.log(`${n} boards, ${bad} failures`); process.exit(bad ? 1 : 0);
