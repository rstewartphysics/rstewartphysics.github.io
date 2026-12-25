// Learn Stripboard: a correct board laid out a different way must pass.  The connections below were read off the 14 diagrams by hand
// (audit, December 2026), not taken from questions.js, so this also checks the answers themselves against the 2026 data sheet's pins.
// Each circuit is built 12 times: other gates of the chip, inputs swapped, resistors and switches turned, tracks in another order.
//   node test/learn/layouts.mjs
import { c, SBD, board } from '../fixtures/wire.mjs';
const { QUESTIONS, LEARN_BOARDS: Y } = c;
const R='res-4',L='led-2',pad=['term-1','',0];let seed=7;const rnd=n=>(seed=(seed*16807)%2147483647)%n,mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const G2=[[1,2,3],[4,5,6],[9,10,8],[12,13,11]],G1=[[1,2],[3,4],[5,6],[9,8],[11,10],[13,12]];
const two=(chip,ins,rs)=>()=>{const g=mix(G2),[x,y]=[mix(g[0].slice(0,2)),mix(g[1].slice(0,2))],p=n=>'IC1.'+n;
 return[{IC1:['dip-14',chip],R1:[R,'270 Ω'],LED1:[L,'red'],...Object.fromEntries(ins.map(i=>[i,pad])),...Object.fromEntries(rs.map(r=>[r,[R,'10 kΩ']]))},
 [['+',p(14)],['-',p(7),...rs.map(r=>r+'.2'),'LED1.k',...g.slice(2).flatMap(q=>q.slice(0,2)).map(p)],[ins[0]+'.1',p(x[0]),rs[0]+'.1'],[ins[1]+'.1',p(x[1]),rs[1]+'.1'],[p(g[0][2]),p(y[0])],[ins[2]+'.1',p(y[1]),rs[2]+'.1'],[p(g[1][2]),'R1.1'],['R1.2','LED1.a']]]};
const N={
'led-resistor':()=>[{R1:[R,'270 Ω'],LED1:[L,'red']},[['+','R1.1'],['R1.2','LED1.a'],['LED1.k','-']]],
'ldr-divider':()=>[{LDR1:['ldr-3','GL'],R1:[R,'10 kΩ'],Voutput:pad},[['+','LDR1.1'],['LDR1.2','R1.1','Voutput.1'],['R1.2','-']]],
'and-gate-led':()=>{const g=mix(G2),x=mix(g[0].slice(0,2)),p=n=>'IC1.'+n;return[{IC1:['dip-14','7408'],R2:[R,'10 kΩ'],R3:[R,'10 kΩ'],R1:[R,'270 Ω'],LED1:[L,'red'],A:pad,B:pad},[['+',p(14)],['-',p(7),'R2.2','R3.2','LED1.k',...g.slice(1).flatMap(q=>q.slice(0,2)).map(p)],['A.1','R2.1',p(x[0])],['B.1','R3.1',p(x[1])],[p(g[0][2]),'R1.1'],['R1.2','LED1.a']]]},
'not-gate-led':()=>{const g=mix(G1),p=n=>'IC1.'+n;return[{IC1:['dip-14','7404'],R2:[R,'10 kΩ'],R1:[R,'270 Ω'],LED1:[L,'red'],IN:pad},[['+',p(14)],['-',p(7),'R2.2','LED1.k',...g.slice(1).map(q=>p(q[0]))],['IN.1','R2.1',p(g[0][0])],[p(g[0][1]),'R1.1'],['R1.2','LED1.a']]]},
'lift-interlock':two('7408',['A','B','C'],['R2','R3','R4']),'kiln-interlock':two('7408',['D','T','H'],['R2','R3','R4']),'carpark-full':two('7432',['S1','S2','S3'],['R4','R5','R6']),
'transistor-buzzer':()=>[{SW1:['button-s4','push switch'],R1:[R,'1 kΩ'],TR1:['npn-can','BC108'],BUZ1:['buzzer-2','buzzer']},[['+','SW1.1','BUZ1.+'],['SW1.3','R1.1'],['R1.2','TR1.b'],['BUZ1.-','TR1.c'],['TR1.e','-']]],
'greenhouse-irrigation':()=>{const[a,b]=two('7408',['SD','TK','EN'],['R2','R3','R4'])();delete a.LED1;a.R1=[R,'1 kΩ'];a.TR1=['npn-can','BC108'];a.D1=['diode-4','1N4001'];a.TB1=['off:terminal-strip','2-way',['1','2']];b[0].push('TB1.1','D1.k');b[1]=b[1].filter(x=>x!=='LED1.k').concat('TR1.e');b[7]=['R1.2','TR1.b'];b.push(['TR1.c','D1.a','TB1.2']);return[a,b]},
'two-inverters':()=>{const g=mix(G1),p=n=>'IC1.'+n;return[{IC1:['dip-14','7404'],R3:[R,'10 kΩ'],R4:[R,'10 kΩ'],R1:[R,'270 Ω'],R2:[R,'270 Ω'],LED1:[L,'red'],LED2:[L,'red'],S1:pad,S2:pad},[['+',p(14)],['-',p(7),'R3.2','R4.2','LED1.k','LED2.k',...g.slice(2).map(q=>p(q[0]))],['S1.1','R3.1',p(g[0][0])],['S2.1','R4.1',p(g[1][0])],[p(g[0][1]),'R1.1'],['R1.2','LED1.a'],[p(g[1][1]),'R2.1'],['R2.2','LED2.a']]]},
'timer-555':()=>[{IC1:['dip-8','555'],R1:[R,'100 kΩ'],R2:[R,'270 Ω'],LED1:[L,'red'],C1:['ecap-2','10 µF'],TRIG:pad},[['+','R1.1','IC1.4','IC1.8'],['-','IC1.1','C1.-','LED1.k'],['R1.2','IC1.7','IC1.6','C1.+'],['TRIG.1','IC1.2'],['IC1.3','R2.1'],['R2.2','LED1.a']]],
'frost-comparator':()=>[{IC1:['dip-8','741'],R1:[R,'10 kΩ'],R2:[R,'10 kΩ'],R3:[R,'10 kΩ'],TH1:['ther-3','10 kΩ'],R4:[R,'270 Ω'],LED1:[L,'red']},[['+','R1.1','R2.1','IC1.7'],['-','R3.2','TH1.2','IC1.4','LED1.k'],['R2.2','R3.1','IC1.2'],['R1.2','TH1.1','IC1.3'],['IC1.6','R4.1'],['R4.2','LED1.a']]],
'astable-555':()=>[{IC1:['dip-8','555'],R1:[R,'1 kΩ'],R2:[R,'10 kΩ'],R3:[R,'270 Ω'],R4:[R,'270 Ω'],LED1:[L,'red'],LED2:[L,'green'],C1:['ecap-2','100 µF']},[['+','R1.1','IC1.4','IC1.8','R4.1'],['-','C1.-','IC1.1','LED1.k'],['R1.2','R2.1','IC1.7'],['R2.2','IC1.6','IC1.2','C1.+'],['R4.2','LED2.a'],['LED2.k','IC1.3','R3.1'],['R3.2','LED1.a']]],
'monostable-555':()=>{const s=mix(['1','2']);return[{IC1:['dip-8','555'],R1:[R,'10 kΩ'],SW1:['spdt-3','slide switch'],R2:[R,'100 kΩ'],C1:['ecap-2','100 µF'],R3:[R,'270 Ω'],LED1:[L,'red']},[['+','R1.1','SW1.'+s[0],'R2.1','IC1.4','IC1.8'],['-','SW1.'+s[1],'C1.-','IC1.1','LED1.k'],['R1.2','SW1.c','IC1.2'],['R2.2','IC1.7','IC1.6','C1.+'],['IC1.3','R3.1'],['R3.2','LED1.a']]]}};
let bad = 0, n = 0; const turn = /^(R\d|LDR|TH)/;
for (const q0 of QUESTIONS) { const y = Y[q0.id], q = SBD.learn.question(q0, y);
  for (let t = 0; t < 12; t++) { let [parts, nets] = N[q0.id](); const f = {}; Object.keys(parts).forEach(id => { if (turn.test(id) && rnd(2)) f[id] = 1; });
    nets = mix(nets.map(k => mix(k.map(p => { const [i, x] = p.split('.'); return f[i] ? i + '.' + (x === '1' ? 2 : 1) : p; })))); parts = Object.fromEntries(mix(Object.entries(parts)));
    const p = board(parts, nets); if (y.off) p.boards[0].offBoard.push(JSON.parse(JSON.stringify(y.off[1])));
    const m = SBD.project.build(p), r = SBD.learn.match(q, y, m), k = SBD.learn.mark(q, y, p), ms = SBD.project.check(m).messages.filter(x => x.level < 4 && x.code !== 'C18' && !(x.code === 'C20' && /^TB/.test(x.part))); n++;
    if (!r.ok || ms.length || k.got !== k.of) { bad++; console.log(`FAIL ${q0.id} ${t}: ${r.ok ? '' : 'not the right circuit ' + JSON.stringify([r.apart[0], r.joined[0]])} ${ms.map(x => x.code + ' ' + x.text).join(' | ')} ${k.got}/${k.of}`); } } }
console.log(`${n} other layouts, ${bad} failures`); process.exit(bad ? 1 : 0);
