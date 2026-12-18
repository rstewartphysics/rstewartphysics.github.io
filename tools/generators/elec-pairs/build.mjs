// Writes assets/boards/elec-<id>.json from pairs.js: one circuit pair per file.
// Each board is checked against its own netlist with the stripboard engine
// before it is written; a pair that fails is not written.
//
//   node tools/generators/elec-pairs/build.mjs           write the files
//   node tools/generators/elec-pairs/build.mjs --check   fail if a file is out of date

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
const ENGINE = join(ROOT, "tools/generators/stripboard/engine");
const OUT = join(ROOT, "assets/boards");

const ctx = vm.createContext({});
for (const f of ["sbd-engine.js", "sbd-render.js", "sbd-circuit.js", "questions.js"])
  vm.runInContext(readFileSync(join(ENGINE, f), "utf8"), ctx, { filename: f });
vm.runInContext(readFileSync(join(HERE, "pairs.js"), "utf8"), ctx, { filename: "pairs.js" });
const { SBD, QUESTIONS, ELEC_PAIRS } = ctx;

const check = process.argv.includes("--check");
let bad = 0;
for (const p of ELEC_PAIRS(QUESTIONS)) {
  const q = {
    id: "elec-" + p.id, title: p.title, board: p.board, scaffold: "blank",
    components: p.components, target: p.nets.map(n => n.pins), dontcare: p.dontcare,
    reference: p.reference
  };
  const res = SBD.check(q, q.reference);
  if (!res.ok) {
    bad++;
    console.error(`FAIL ${p.id}`);
    for (const f of res.faults) console.error("   fault: " + f.msg);
    continue;
  }
  for (const w of res.warnings || []) console.log(`   ${p.id} warning: ${w.msg}`);

  // every part and net the page names must be drawn in the diagram, and the other way round
  const c = p.circuit(SBD.circuit);
  const drawn = new Set([...c.body.matchAll(/data-(?:part|net)="([^"]+)"/g)].map(m => m[1]));
  const named = new Set(p.keys);
  const missing = [...named].filter(k => !drawn.has(k)).concat([...drawn].filter(k => !named.has(k)));
  if (missing.length) { bad++; console.error(`FAIL ${p.id}: drawn and named differ: ${missing.join(", ")}`); continue; }

  const rec = Object.assign(q, {
    crop: p.crop,
    nets: p.nets, termNet: p.termNet, names: p.names, keys: p.keys, short: p.short,
    circuit: { w: c.w, h: c.h, svg: c.body }
  });
  const file = join(OUT, `elec-${p.id}.json`);
  const text = JSON.stringify(rec, null, 1) + "\n";
  if (check) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== text) { bad++; console.error(`STALE ${file}`); }
    else console.log(`ok   ${p.id}`);
  } else {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(file, text);
    console.log(`ok   ${p.id}  -> assets/boards/elec-${p.id}.json`);
  }
}
if (bad) { console.error(`${bad} pair(s) failed`); process.exit(1); }
