/* The engine and the Learn Breadboard files, run in Node, and a counter for the checks. */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ENG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/generators/stripboard/engine');
const c = vm.createContext({ console });
for (const f of ['sbd-engine', 'sbd-render', 'sbd-circuit', 'sbd-project', 'sbd-project-solve', 'sbd-project-checks', 'sbd-project-render', 'questions', 'learn-boards', 'learn-boards-bb', 'learn-items-bb', 'sbd-learn'])
  if (fs.existsSync(path.join(ENG, f + '.js'))) vm.runInContext(fs.readFileSync(path.join(ENG, f + '.js'), 'utf8'), c, { filename: f });
export default c; export const { SBD, QUESTIONS, LEARN_BOARDS_BB: Y } = c, P = SBD.project, copy = o => JSON.parse(JSON.stringify(o));
export const make = (id, edit) => { const y = Y[id], q = SBD.learn.question(QUESTIONS.find(x => x.id === id), y), p = SBD.learn.project(q, y); if (edit) edit(p.boards[0]); return { y, q, p, m: P.build(copy(p)) }; };
let n = 0, bad = 0; export const ok = (t, s) => { n++; if (!t) { bad++; console.log('FAIL ' + s); } return t; };
export const done = what => { console.log(`${n} ${what}, ${bad} failures`); process.exit(bad ? 1 : 0); };
