// Every worked layout in learn-boards.js: the planner's checks find nothing, it is the right circuit, and
// taking out any one link, cut or part, or turning any one-way part round, is always noticed.
//   node test/learn/boards.mjs [--svg <folder>]
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine');
const c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'sbd-learn'])
  vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
const { SBD, QUESTIONS, LEARN_BOARDS } = c, svg = process.argv.indexOf('--svg');
let bad = 0, tried = 0; const fail = s => { bad++; console.log('FAIL ' + s); }, copy = o => JSON.parse(JSON.stringify(o));
const look = (q, y, p) => { const m = SBD.project.build(copy(p)), r = SBD.project.check(m); return { m, msgs: r.messages, t: SBD.learn.match(q, y, m) }; };
for (const q0 of QUESTIONS) {
  const y = LEARN_BOARDS[q0.id]; if (!y) { fail(q0.id + ': no layout'); continue; }
  const q = SBD.learn.question(q0, y);
  const p = SBD.learn.project(q, y), r = look(q, y, p);
  for (const e of r.m.errors) fail(`${q.id}: ${e.msg}`);
  for (const x of r.msgs) fail(`${q.id}: ${x.code} ${x.text}`);
  if (!r.t.ok) fail(`${q.id}: not the circuit ${JSON.stringify(r.t)}`);
  // pins the target never mentions, and is not told to ignore, would go unmarked
  for (const c0 of q.components) if (!q.target.some(n => n.some(id => id.startsWith(c0.id + '.')))) fail(`${q.id}: ${c0.id} is in no connection`);
  const b = p.boards[0], noticed = (what, x) => { tried++; const z = look(q, y, x); if (z.t.ok && !z.msgs.some(k => k.level < 4) && !z.m.errors.length) fail(`${q.id}: ${what} is not noticed`); };
  b.links.forEach((l, i) => { const x = copy(p); x.boards[0].links.splice(i, 1); noticed(`link ${l.a}-${l.b} left out`, x); });
  b.cuts.forEach((k, i) => { const x = copy(p); x.boards[0].cuts.splice(i, 1); noticed(`cut ${k} left out`, x); });
  b.parts.forEach((t, i) => { const x = copy(p); x.boards[0].parts.splice(i, 1); noticed(`${t.id} left out`, x);
    if (/^(led|ecap|buzzer|diode)/.test(t.footprint)) {
      const z = copy(p), n = z.boards[0].parts[i]; n.rot = (t.rot + 180) % 360; noticed(`${t.id} turned round`, z); }
    if (/^res-/.test(t.footprint)) {                      // a resistor turned round is the same circuit
      const z = copy(p), n = z.boards[0].parts[i]; n.rot = (t.rot + 180) % 360; if (!look(q, y, z).t.ok) fail(`${q.id}: ${t.id} turned round is marked wrong`); } });
  if (b.parts.some(t => /^term-[23]/.test(t.footprint))) fail(`${q.id}: a screw terminal is on the board`);
  b.offBoard.filter(o => o.kind !== 'bench-supply').forEach(o => o.leads.forEach((l, k) => { const x = copy(p), n = x.boards[0].offBoard.find(z => z.id === o.id); n.leads.splice(k, 1); noticed(`${o.id} lead ${l.pin} left off`, x); }));
  if (svg > 0) { const d = process.argv[svg + 1]; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, q.id + '.json'), JSON.stringify(p, null, 1)); }
}
console.log(`${QUESTIONS.length} layouts, ${tried} single mistakes tried, ${bad} failures`); process.exit(bad ? 1 : 0);
