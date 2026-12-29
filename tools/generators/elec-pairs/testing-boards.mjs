// The physical half of the six testing-job pairs on classes/electronics/testing.html (teacher 17 Dec 2026:
// each job shows the circuit diagram beside the real parts). Every board is drawn by the stripboard engine;
// the meter leads are the engine's own flyingLeads (the test bench's leads). Writes _includes/elec-figs/tjb-<id>.svg.
// Run: node tools/generators/elec-pairs/testing-boards.mjs   (--check to test for stale files)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
const ENGINE = join(ROOT, "tools/generators/stripboard/engine");
const ctx = vm.createContext({});
for (const f of ["sbd-engine.js", "sbd-render.js", "sbd-circuit.js"])
  vm.runInContext(readFileSync(join(ENGINE, f), "utf8"), ctx, { filename: f });
const R = ctx.SBD.render;
const BOARD = "34-0410", P = R.P;
const RED = "#c0392b", BLACK = "#1d1d1d", GREY = "#7b8288";
const rc = ref => { const m = /^([A-Z])(\d+)$/.exec(ref); return { r: m[1].charCodeAt(0) - 65, c: +m[2] }; };
const at = ref => { const { r, c } = rc(ref); return R.centreOf(r, c, BOARD); };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// lead: from a test point, out to the right edge of the crop (towards the meter)
function job({ comps = [], placements, cuts = [], links = [], tps, leads, crop, note, bands }) {
  const svg = R.renderBoard({ board: BOARD, question: { components: comps },
    attempt: { placements, cuts, links, testpoints: tps }, art: bands ? { bands } : undefined });
  const [a, b] = crop.split(":").map(at);
  const x0 = a.x - P * 2.3, y0 = a.y - P * 1.2, x1 = b.x + P * 4.2, y1 = b.y + P * (note ? 2.2 : 1.2);
  const fl = R.flyingLeads(leads.map(l => {
    const f = at(l.at);
    const ex = l.side === "l" ? x0 + P * 1.4 : x1 - P * 0.4;
    return { from: { x: ex, y: f.y + (l.dy || 0) }, to: { x: f.x, y: f.y }, colour: l.colour, sag: l.sag ?? P * 0.6 };
  }));
  const labs = leads.map(l => { const f = at(l.at);
    const lx = l.side === "l" ? x0 + P * 1.5 : x1 - P * 0.5;
    return `<text class="sbd-clab" x="${lx.toFixed(1)}" y="${(f.y + (l.dy || 0) + (l.ly ?? -8)).toFixed(1)}" text-anchor="${l.side === "l" ? "start" : "end"}" style="font-size:12px">${esc(l.label)}</text>`; }).join("");
  const foot = note ? `<text class="sbd-clab" x="${((x0 + x1) / 2).toFixed(1)}" y="${(y1 - P * 0.5).toFixed(1)}" text-anchor="middle" style="font-size:13px">${esc(note)}</text>` : "";
  const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<title>[^<]*<\/title>/, "");
  const w = x1 - x0, h = y1 - y0;
  return `<svg class="efig-svg" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true" focusable="false">` +
    inner + fl.replaceAll(`stroke:${BLACK}`, `stroke:var(--tj-black, ${BLACK})`) + labs + foot + `</svg>\n`;
}

const FIGS = {
  "res": job({
    comps: [{ id: "R1", name: "R1 10 kΩ" }],
    placements: [{ id: "R1", footprint: "res-4", at: "C4", rot: 90 }],
    tps: [{ id: "T1", at: "C8" }, { id: "T2", at: "F8" }],
    leads: [{ at: "C8", colour: RED, label: "red lead" }, { at: "F8", colour: BLACK, label: "black lead" }],
    crop: "A1:I9", bands: { R1: [1, 0, 3] }
  }),
  "sw": job({
    comps: [{ id: "S1", name: "S1" }],
    placements: [{ id: "S1", footprint: "spdt-3", at: "C4", rot: 90 }],
    tps: [{ id: "T1", at: "C8" }, { id: "T2", at: "D10" }],
    leads: [{ at: "C8", colour: RED, label: "red: outer pin", dy: -26, sag: -P * 0.2 }, { at: "D10", colour: BLACK, label: "black: middle pin", dy: 52, ly: 20, sag: P * 0.2 }],
    crop: "A1:I9"
  }),
  "track": job({
    placements: [],
    tps: [{ id: "T1", at: "D3" }, { id: "T2", at: "D10" }],
    leads: [{ at: "D3", colour: RED, label: "red lead", dy: 70, ly: 20, side: "l", sag: P * 0.2 }, { at: "D10", colour: BLACK, label: "black lead", dy: 70, ly: 20, sag: P * 0.2 }],
    crop: "A1:I10"
  }),
  "short": job({
    placements: [],
    tps: [{ id: "T1", at: "D6" }, { id: "T2", at: "E9" }],
    leads: [{ at: "D6", colour: RED, label: "red lead", dy: -30, sag: -P * 0.2 }, { at: "E9", colour: BLACK, label: "black lead", dy: 14 }],
    crop: "A1:I10"
  }),
  "supply": job({
    comps: [{ id: "+5V", name: "+5 V", pos: true }, { id: "0V", name: "0 V" }],
    placements: [{ id: "+5V", footprint: "term-1", at: "B2" }, { id: "0V", footprint: "term-1", at: "H2" }],
    tps: [{ id: "T1", at: "B8" }, { id: "T2", at: "H8" }],
    leads: [{ at: "B8", colour: RED, label: "red lead" }, { at: "H8", colour: BLACK, label: "black lead" }],
    crop: "A1:I9"
  }),
  "logic": job({
    comps: [{ id: "+5V", name: "+5 V", pos: true }, { id: "0V", name: "0 V" }, { id: "IC1", name: "IC1 7400", part: "7400" }],
    placements: [{ id: "+5V", footprint: "term-1", at: "A2" }, { id: "0V", footprint: "term-1", at: "I2" },
                 { id: "IC1", footprint: "dip-14", at: "B6" }],
    cuts: ["B7", "C7", "D7", "E7", "F7", "G7", "H7"],
    links: [{ a: "A10", b: "B10", colour: "red" }, { a: "H5", b: "I5", colour: "black" }],
    tps: [{ id: "pin 3", at: "D3" }],
    leads: [{ at: "A12", colour: RED, label: "red clip", dy: -10, ly: 30 }, { at: "I12", colour: BLACK, label: "black clip", dy: 10 },
            { at: "D3", colour: GREY, label: "probe tip", side: "l", dy: 80, ly: 20, sag: P * 0.2 }],
    crop: "A1:I12"
  })
};

const check = process.argv.includes("--check");
let bad = 0;
for (const [id, s] of Object.entries(FIGS)) {
  const file = join(ROOT, `_includes/elec-figs/tjb-${id}.svg`);
  if (check) { if (!existsSync(file) || readFileSync(file, "utf8") !== s) { bad++; console.error("STALE " + file); } }
  else writeFileSync(file, s);
}
if (bad) process.exit(1);
console.log(check ? "testing boards up to date" : `wrote ${Object.keys(FIGS).length} testing boards`);
