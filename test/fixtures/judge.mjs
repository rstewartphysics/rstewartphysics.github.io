// Is a message true of a board, and does what it asks for lead back to the right circuit?  `right` and `wrong` are the models of
// the right circuit and of the faulty one, with the same names.  m.kind: the kind of mistake made, if the test knows it (value,
// supply, chip, cut …), so that advice to change a value, a supply lead or a chip that is right is refused.
// Returns '' or what is the matter with the message.
export function judge(SBD, right, wrong, m, volts) {
  const t = m.text, id = m.part, on = (M, p, plus) => plus ? M.isPos(p) : M.isNeg(p), has = (M, p) => !!M.pins[p], net = (M, p) => M.netOf(p)?.pins || [];
  const resist = /^(resistor|ldr|thermistor|preset)$/, railOf = s => /0 V/.test(s) ? false : true;
  // is there a resistor from this leg's connection to that rail?
  const pull = (M, p, plus) => net(M, p).some(q => { const o = M.parts[M.pins[q].comp]; return resist.test(o.kind) && o.pins.some(x => x !== q && on(M, x, plus)); });
  /* the two legs a part can be turned by: put right by turning only if each leg then sits where the other one does now */
  const place = (M, p) => M.isPos(p) ? ['+'] : M.isNeg(p) ? ['-'] : net(M, p).filter(q => M.pins[q].comp !== id), meets = (p, q) => { const a = place(wrong, p), b = place(right, q); return a.some(x => b.includes(x)); };
  const turns = i => { const a = right.parts[i]; if (!a) return false; const e = ({ npn: ['c', 'e'], pnp: ['c', 'e'], mosfet: ['d', 's'], led: ['a', 'k'], diode: ['a', 'k'] })[a.kind] || a.pins.map(p => right.pins[p].pin); return meets(`${i}.${e[0]}`, `${i}.${e[e.length - 1]}`) && meets(`${i}.${e[e.length - 1]}`, `${i}.${e[0]}`); };
  if (/wrong way round|Turn /.test(t) && !/^C(13|14|29)$/.test(m.code) && !(m.code === 'C2' && m.kind)) { if (m.gone || !turns(id)) return 'turning it does not put it right'; }
  let g;
  // "nothing joins": is there a way there, through parts and closed switches, that a current could take?
  const way = (M, from, plus) => { const seen = {}, go = p => { const n = M.closedOf(p); if (seen[n]) return false; if (on(M, p, plus)) return true; if (on(M, p, !plus)) return false; seen[n] = 1;
    return Object.keys(M.pins).filter(q => M.closedOf(q) === n).some(q => { const o = M.parts[M.pins[q].comp], e = M.pins[q].pin; if (o.kind === 'relay') return /^(2|9)$/.test(e) && go(`${o.id}.${e === '2' ? 9 : 2}`); if (!/^(resistor|ldr|thermistor|preset|lamp|motor|button|switch|led|diode|buzzer)$/.test(o.kind) || (/^(led|diode)$/.test(o.kind) && e !== (plus ? 'k' : 'a')) || (o.kind === 'buzzer' && e !== (plus ? '-' : '+'))) return false; return o.pins.some(x => x !== q && go(x)); }); }; return go(from); };
  if ((g = t.match(/nothing joins (?:it|them) to (\+\S+ V|0 V)/))) for (const p of Object.keys(wrong.pins)) if ((' ' + t).includes(` ${wrong.pins[p].comp}'s ${SBD.project.legWords(wrong, p)} `) && way(wrong, p, railOf(g[1]))) return `${p} can get to that rail`;
  if ((g = t.match(/^Nothing joins (\w+)(?:'s (base|gate)| pin (\d+))(?: \(discharge\))? to (\+\S+ V|0 V)/)) && way(wrong, `${g[1]}.${g[2] ? g[2][0] : g[3]}`, railOf(g[4]))) return 'it can get to that rail';
  if ((g = t.match(/Join a pull-(up|down) resistor from this \w+ to (\S+ V|0 V)/))) { const p = m.pin || `${id}.${/gate is/.test(t) ? 'g' : /pin (\d+)/.exec(t)[1]}`, plus = railOf(g[2]);
    const at = has(right, p) && (pull(right, p, plus) || net(right, p).some(q => { const o = right.parts[right.pins[q].comp]; return o.kind === 'resistor' && o.pins.some(x => x !== q && pull(right, x, plus)); }));
    if (!at) return `the right circuit has no resistor from ${p} to ${plus ? '+V' : '0 V'}`; if (pull(wrong, p, plus)) return 'that resistor is there'; }
  else if ((g = t.match(/Join (?:track|column|this column|pin|that end)?.* to (0 V|\+\S+ V)/)) && m.code !== 'C21' && m.code !== 'C37') { const plus = railOf(g[1]), legs = Object.keys(right.pins).filter(p => right.pins[p].comp === id);
    const said = Object.keys(wrong.pins).filter(p => t.includes(`${wrong.pins[p].comp}'s ${SBD.project.legWords(wrong, p)}`)); for (const p of said.length ? said : legs) if (has(right, p) && !on(right, p, plus)) { if (said.length || !legs.some(x => on(right, x, plus))) return `${p} does not go to ${plus ? '+V' : '0 V'}`; } }
  if ((g = t.match(/(?:Join (?:it|this pin|each of these pins)|It) to 0 V/)) && m.code !== 'C37') for (const n of (/pins? ([\d, ]+)/.exec(t)?.[1] || '').split(', ')) if (n && !right.isNeg(`${id}.${n}`)) return `pin ${n} does not go to 0 V`;
  if (/Join it to your|Join it to \+/.test(t) && m.code === 'C10' && !right.isPos(`${id}.4`)) return 'pin 4 does not go straight to +V';
  if (m.code === 'C5') { const d = Object.keys(wrong.parts).filter(x => wrong.parts[x].kind === 'diode'); if (/Fit a diode/.test(t)) { if (Object.keys(right.parts).filter(x => right.parts[x].kind === 'diode').every(x => d.includes(x))) return 'the diode is on the board'; } }
  if (m.code === 'C4' && Object.keys(right.parts).filter(x => right.parts[x].kind === 'resistor').every(x => wrong.parts[x]) && !/check/i.test(t)) { const k = [id + '.a', id + '.k']; if (k.every(p => net(wrong, p).length === net(right, p).length)) return 'its resistor is there'; }
  if (m.code === 'C39' && /Join a (capacitor|resistor)/.test(t)) { const kind = /capacitor/.test(t) ? /cap/ : /resistor/; if (Object.keys(right.parts).filter(x => kind.test(right.parts[x].kind)).every(x => wrong.parts[x])) return 'the part is on the board'; }
  if (m.code === 'C9') { const leg = `${id}.${m.key.split('|')[3]}`; if (leg && net(wrong, leg).some(q => wrong.pins[q].comp !== id)) return 'that leg is joined'; if (leg && m.level < 3 && net(right, leg).length < 2) return 'that leg is meant to be free'; if (/Check the (cuts and links|legs and jumper)/.test(t) && !m.gone?.pin) return ''; }
  /* "R1 goes to +5 V and S1 goes to 0 V" says which one is wrong, so it has to be so in the right circuit.  "One of them goes to …" does not. */
  if ((g = t.match(/(\w+) goes to (\S+ V) and (\w+) goes to 0 V/)) && m.code === 'C43') { const at = (i, plus) => right.parts[i]?.pins.some(p => on(right, p, plus)); if (!at(g[1], true) || !at(g[3], false)) return 'it says which of the two is wrong, and that is not so'; }
  if (m.code === 'C43') { const i = /^(\w+) and (\w+) both go to (0 V|\+\S+ V)/.exec(t), at = (x) => wrong.parts[x].pins.some(p => on(wrong, p, railOf(i[3]))); if (!i || !at(i[1]) || !at(i[2])) return 'they do not both go to that rail'; }
  if (m.kind) { const k = m.kind;
    if (/Check its value|Its? needs a bigger value|too small/.test(t) && !/value/.test(k) && !/its legs go/.test(t)) return 'the value is right';
    if (/supply leads/.test(t) && !/ Or the supply/.test(t) && !/supply/.test(k)) return 'the supply leads are right';
    if (/supply/.test(k) && !/supply leads/.test(t)) return 'it does not name the supply leads';
    if (m.code === 'C2' && !/chip|supply/.test(k)) return 'the chip is the right way round'; }
  /* the facts: worked out again here from the wiring, with the switches open and with them closed */
  const ohm = v => { const x = /([\d.]+)\s*([kM]?)/.exec(v || ''); return x ? x[1] * ({ k: 1e3, M: 1e6 }[x[2]] || 1) : NaN; };
  const held = (M, from) => { const seen = {}; return (function go(p) { const n = M.closedOf(p); if (seen[n]) return false; if (M.isPos(p) || M.isNeg(p)) return true; seen[n] = 1;
    return Object.keys(M.pins).filter(q => M.closedOf(q) === n).some(q => { const o = M.parts[M.pins[q].comp]; if (o.kind === 'chip') return o.chip !== '555' ? (SBD.GATES[o.chip] ? SBD.GATES[o.chip].some(x => x.out === M.pins[q].pin) : M.pins[q].pin === '6') : M.pins[q].pin === '3'; if (o.kind === 'switch' && o.pins.length === 3 && o.pins.every(x => net(M, x).length > 1)) return true; return /^(resistor|ldr|thermistor|preset|lamp|motor|led|loudspeaker)$/.test(o.kind) && o.pins.some(x => x !== q && go(x)); }); })(from); };
  if (m.code === 'C10' && m.level < 3 && /joined to nothing|when the (button|switch)|When the (button|switch)|when \w+ is (up|off)/.test(t) && !/other end/.test(t)) { const p = `${id}.${/'s gate/.test(t) ? 'g' : /pin (\d+)/.exec(t)[1]}`; if (has(wrong, p) && held(wrong, p)) return `${p} is held`; }
  if (m.code === 'C34' || m.code === 'C36') { const r = m.code === 'C34' ? id : /goes through (\w+)/.exec(t)[1], I = (volts - 2) / ohm(wrong.parts[r].value); if (m.code === 'C34' ? (volts - 0) / ohm(wrong.parts[r].value) < 0.03 : I > 0.0012) return 'the current is not that'; }
  if (m.code === 'C44' && /base always gets current/.test(t)) { if (!way(wrong, id + '.b', true)) return 'its base gets no current'; if (net(wrong, id + '.b').some(q => { const o = wrong.parts[wrong.pins[q].comp]; return q !== id + '.b' && o.id !== id && /^(resistor|ldr|thermistor|preset|button)$/.test(o.kind) && o.pins.some(x => x !== q && on(wrong, x, false)); })) return 'its base has a way to 0 V'; }
  if (m.code === 'C44' && /joined straight to/.test(t)) { const p = `${id}.${/'s (base|gate)/.test(t) ? /'s (b|g)/.exec(t)[1] : /pin (\d+)/.exec(t)[1]}`; if (!on(wrong, p, railOf(/straight to (0 V|\+\S+ V)/.exec(t)[1]))) return 'it is not on that rail'; }
  if (m.code === 'C45') { const legs = /'s (base|gate) and (collector|drain) are joined/.exec(t); if (legs && !wrong.sameNet(`${id}.${legs[1][0]}`, `${id}.${legs[2][0]}`)) return 'they are not joined'; if (/pins 2 and 3 are joined/.test(t) && !wrong.sameNet(id + '.2', id + '.3')) return 'they are not joined'; if ((g = /pin 6 \(output\) is joined to pin (\d)/.exec(t)) && !wrong.sameNet(id + '.6', `${id}.${g[1]}`)) return 'they are not joined'; }
  if (/^C(1|2|24|25|31|32|34|35|41|7)$/.test(m.code) && m.gone) return 'nothing was added, so this cannot be the fault';
  if ((g = t.match(/^Nothing joins (\w+)(?:'s (base|gate)| pin (\d+))(?: \(discharge\))? to (\+\S+ V|0 V)/))) { const p = `${g[1]}.${g[2] ? g[2][0] : g[3]}`; if (on(wrong, p, railOf(g[4]))) return 'it is on that rail'; }
  return '';
}
