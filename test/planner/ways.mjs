// The truth table in test/fixtures/ways.mjs against "Check my board", on both apps.   node test/planner/ways.mjs [url, not used] [--only <words>] [--part i/n]
import { board as strip, SBD as S } from '../fixtures/wire.mjs'; import { board as bread, SBD as B } from '../learn-bb/wire.mjs'; import { forBread } from '../fixtures/circuits.mjs';
import { ENDS, LOADS, DIODES, make, judge } from '../fixtures/ways.mjs'; import { execFile } from 'node:child_process';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, only = arg('--only'), part = arg('--part'), E = Object.keys(ENDS), CORES = 2;
if (!part && !only) {
  const out = await Promise.all([...Array(CORES).keys()].map(i => new Promise(ok => execFile(process.execPath, [process.argv[1], '--part', `${i}/${CORES}`], { maxBuffer: 1e8 }, (e, o, r) => ok(o + (e && e.code !== 1 ? r : ''))))));
  const sum = out.map(o => (/^END (.*)$/m.exec(o) || [, '0 0 1 0 0'])[1].split(' ').map(Number)).reduce((a, b) => a.map((x, i) => x + b[i])); console.log(out.join('\n').split('\n').filter(l => l && !l.startsWith('END')).slice(0, +(arg("--show") || 60)).join('\n'));
  console.log(`${sum[0]} loads on a stripboard, ${sum[1]} on a breadboard, ${sum[2]} wrong, ${sum[3]} not built, ${sum[4]} too big for a breadboard (all on the stripboard)`); process.exit(sum[2] || sum[3] ? 1 : 0); }
const [i0, of] = (part || '0/1').split('/').map(Number); const big1 = c => { try { return strip(c.parts, c.nets, 5, 5); } catch (e) { if (e.message !== 'board full') throw e; return strip(c.parts, c.nets, 5, 14); } };
let n = 0, done = [0, 0], wrong = 0, unbuilt = 0, big = 0;
for (const load of Object.keys(LOADS)) for (const e1 of E) for (const e2 of E) for (const fit of DIODES) { const name = `${load}: ${e1} | ${e2}, diodes: ${fit}`; if (n++ % of !== i0 || (only && !new RegExp(only).test(name))) continue;
  const c = make(load, e1, e2, fit);
  for (const app of ['strip', 'bread']) { if (app === 'bread' && Object.values(c.parts).some(x => /^relay/.test(x[0]))) continue; let ms;      // a relay does not fit a breadboard
    try { const X = app === 'strip' ? S : B, p = app === 'strip' ? big1(c) : bread(...forBread(c.parts, c.nets), () => 0); if (app === 'strip') for (let r = 0; r < p.boards[0].size.tracks - c.nets.length; r++) for (const k of [...Array(13).keys()].map(q => 66 + 70 * q).filter(k => k < p.boards[0].size.holes)) p.boards[0].cuts.push(X.ref({ r, c: k }));
      ms = X.project.check(X.project.build(p)).messages.filter(m => !/^C(18|20|30)$/.test(m.code)).map(m => `${m.level} ${m.code} ${m.text}`); } catch (e) { if (app === 'bread' && e.message === 'board full') { big++; continue; } unbuilt++; console.log('NOT BUILT', app, name, e.message.slice(0, 120)); continue; }
    done[app === 'strip' ? 0 : 1]++; const f = judge(c.want, fit, load, ms); if (f) wrong++; if (f || only) console.log(`${f ? 'WRONG' : 'ok'} ${app} ${name} (${c.want.way}${c.want.way === 'one' ? ', in at ' + c.want.high.slice(5) : ''}): ${f || ''}\n      ${ms.filter(m => m[0] < 3 || only).join('\n      ') || 'nothing said'}`); } }
console.log(`END ${done.join(' ')} ${wrong} ${unbuilt} ${big}`); process.exit(wrong ? 1 : 0);
