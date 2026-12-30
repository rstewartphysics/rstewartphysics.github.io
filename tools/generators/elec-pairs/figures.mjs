// Writes the N5 Electronics learn-page figures (PLAN-ELEC E21, E22; teacher 15 Dec 2026):
//   _includes/elec-figs/<id>.svg        circuit diagrams for examples, practice and check questions
//   _includes/elec-figs/sym-<id>.svg    one part's circuit symbol
//   _includes/elec-figs/fp-<id>.svg     the same part's stripboard footprint
//   assets/css/sbd-figs.css             the engine's own drawing styles, so figures draw before the engine loads
// Everything is drawn by the stripboard engine (tools/generators/stripboard/engine), so a new engine
// redraws them all: run   node tools/generators/elec-pairs/figures.mjs   (add --check to test for stale files).

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
const ENGINE = join(ROOT, "tools/generators/stripboard/engine");
const OUT = join(ROOT, "_includes/elec-figs");
const ctx = vm.createContext({});
for (const f of ["sbd-engine.js", "sbd-render.js", "sbd-circuit.js"])
  vm.runInContext(readFileSync(join(ENGINE, f), "utf8"), ctx, { filename: f });
const { SBD } = ctx;
const C = SBD.circuit, R = SBD.render;

/* ---------------------------------------------------------------- helpers */
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// text with quantity symbols: "V_2" -> italic V, subscript 2; "R_1 = 3.0 kΩ"
function q(x, y, s, o = {}) {
  const parts = String(s).split(/([A-Z])_([A-Za-z0-9]+)/);
  let body = "";
  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 0) body += esc(parts[i]);
    else if (i % 3 === 1) body += `<tspan font-style="italic" font-family="Times New Roman, Times, serif">${parts[i]}</tspan>`;
    else body += `<tspan font-size="75%" dy="0.3em">${parts[i]}</tspan><tspan dy="-0.3em">​</tspan>`;
  }
  return `<text class="${o.cls || "sbd-clab"}" x="${x}" y="${y}" text-anchor="${o.anchor || "start"}">${body}</text>`;
}
// the course's variable resistor: the engine's, copied from 2026 Q7
const vres = (x, y, o) => C.vres(x, y, o || {});
// a meter: the papers' voltmeter circle (2025 Q1) with its letter; A and the ohmmeter's Ω drawn to match
const MR = 9.6;
function meter(x, y, letter) {
  return C.put("vm", { x, y, omitThru: true }, {}).svg.replace(">V</text>", `>${letter}</text>`);
}
// a voltmeter across a vertical part (part at px, from y1 to y2), meter at xm, label beside it (teacher 15 Dec:
// a voltage written on a diagram has a voltmeter across the component)
function across(xm, y1, y2, label, px) {
  const ym = (y1 + y2) / 2;
  return C.wire([[px, y1], [xm, y1], [xm, ym - MR]]) + C.wire([[xm, ym + MR], [xm, y2], [px, y2]]) +
    C.node(px, y1) + C.node(px, y2) + meter(xm, ym, "V") + q(xm + MR + 6, ym + 5, label);
}
// an ammeter in a vertical wire at (x, y), label to the left
function ammV(x, y, label) { return meter(x, y, "A") + (label ? q(x - MR - 6, y + 5, label, { anchor: "end" }) : ""); }
// an empty box in a divider arm, for "which box?" questions
function box(x, y, letter) {
  return C.wire([[x, y - 30], [x, y - 18]]) + C.wire([[x, y + 18], [x, y + 30]]) +
    `<rect class="sbd-part" x="${x - 16}" y="${y - 18}" width="32" height="36" rx="2"/>` +
    `<text class="sbd-clab" x="${x}" y="${y + 6}" text-anchor="middle" font-size="17">${letter}</text>`;
}

/* --------------------------------------------------------- circuit figures */
// A two-part divider between a supply rail and 0 V. top/bot: draw functions (x, y) -> svg.
function divider({ supply, top, bot, mark }) {
  const X = 120, TOP = 30, BOT = 236;
  let s = C.rail(30, 230, TOP, { pos: true, label: supply }) + C.node(X, TOP) +
    C.wire([[X, TOP], [X, 58]], "sbd-pos") + top(X, 88) +
    C.wire([[X, 118], [X, 146]]) + bot(X, 176) +
    C.wire([[X, 206], [X, BOT]]) + C.rail(30, 230, BOT) + C.node(X, BOT);
  if (mark) s += mark(X);
  return { w: 300, h: 260, body: s };
}
const resv = (label, value) => (x, y) => C.res(x, y, { dir: "v", span: 60, label: null }) +
  (label ? q(x - 14, y - 3, label, { anchor: "end" }) : "") + (value ? q(x - 14, y + 13, value, { anchor: "end" }) : "");
const ldrv = (label, value) => (x, y) => C.ldr(x, y, { dir: "v", span: 60 }) +
  q(x + 14, y - 3, label) + (value ? q(x + 14, y + 13, value) : "");

// The sensor switch (as pairs.js sensorSwitch), with options for the check questions.
function sw({ fet, boxes, legs = true, vb, labels }) {
  const TOP = 26, BOT = 300, XD = 90, XQ = 250, YS = 180;
  let qsvg, qb, qc, qe;
  if (fet) {
    const x = XQ - 12;
    qsvg = C.mosfet(x, YS, { label: "Q1" });
    qb = [x - 36, YS]; qc = [XQ, YS - 27]; qe = [XQ, YS + 27];
  } else {
    const t = C.npn(XQ - 10, YS, { label: "Q1" });
    qsvg = t.svg; qb = t.b; qc = t.c; qe = t.e;
  }
  let s = C.rail(26, XQ + 20, TOP, { pos: true }) + C.node(XD, TOP) +
    C.wire([[XD, TOP], [XD, 60]], "sbd-pos") + C.wire([[XQ, TOP], [XQ, 38]], "sbd-pos");
  s += boxes ? box(XD, 90, "A") : vres(XD, 90, { span: 60, label: "VR1", value: "20 kΩ" });
  s += C.wire([[XD, 120], [XD, 212]]) + C.node(XD, YS) + C.wire([[XD, YS], [118, YS]]);
  s += boxes ? box(XD, 242, "B") : C.ldr(XD, 242, { dir: "v", span: 60 }) + q(XD + 14, 239, "LDR");
  s += C.res(150, YS, { span: 64, label: "R1", value: "680 Ω" }) + C.wire([[182, YS], qb]);
  s += C.res(XQ, 62, { dir: "v", span: 48, label: "R2", value: "270 Ω" }) + C.wire([[XQ, 86], [XQ, 96]]);
  s += C.led(XQ, 120, { dir: "d", span: 48, label: "LED1", labelSide: "r" }) + C.wire([[XQ, 144], qc]);
  s += qsvg + C.wire([qe, [XQ, BOT]]) + C.wire([[XD, 272], [XD, BOT]]) + C.rail(26, XQ + 20, BOT) + C.node(XD, BOT) + C.node(XQ, TOP) + C.node(XQ, BOT);
  if (legs) s += fet
    ? q(qb[0] - 4, YS - 8, "gate", { anchor: "end" }) + q(XQ + 8, YS - 30, "drain") + q(XQ + 8, YS + 40, "source")
    : "";
  if (vb) s += C.wire([[204, YS], [204, 248 - MR]]) + C.wire([[204, 248 + MR], [204, BOT]]) +
    C.node(204, YS) + C.node(204, BOT) + meter(204, 248, "V") + q(204 - MR - 4, 252, vb, { anchor: "end" });
  if (labels) s += labels;
  return { w: 330, h: 326, body: s };
}

// Unit 1: one part between a supply rail and 0 V, with the current marked on the wire and the voltage across it.
// part: "res" | "lamp"; lab/val: the part's label and value (left of it); cur: "I = 2.0 mA"; acr: "V = ?"
function one({ supply, part = "res", lab, val, cur, acr, note }) {
  const X = 130, TOP = 30, BOT = 236, Y = 140;
  let s = C.rail(30, 240, TOP, { pos: true, label: supply }) + C.node(X, TOP) +
    (cur ? C.wire([[X, TOP], [X, 70 - MR]], "sbd-pos") + C.wire([[X, 70 + MR], [X, Y - 30]], "sbd-pos")
         : C.wire([[X, TOP], [X, Y - 30]], "sbd-pos"));
  s += part === "lamp" ? C.lamp(X, Y, { dir: "v", span: 60 }) : C.res(X, Y, { dir: "v", span: 60 });
  if (lab) s += q(X - 16, Y - 3, lab, { anchor: "end" });
  if (val) s += q(X - 16, Y + 13, val, { anchor: "end" });
  s += C.wire([[X, Y + 30], [X, BOT]]) + C.rail(30, 240, BOT) + C.node(X, BOT);
  if (cur) s += ammV(X, 70, cur);
  if (acr) s += across(X + 56, Y - 30, Y + 30, acr, X);
  if (note) s += q(X + 30, 74, note);
  return { w: 270, h: 260, body: s };
}
// Unit 1 networks, drawn left to right between two terminals A and B.
// A parallel group: vals stacked at x, branches dy apart; returns svg and its left/right x at mid y.
function parGroup(xl, xr, ymid, vals, dy = 52) {
  const n = vals.length, y0 = ymid - dy * (n - 1) / 2, xm = (xl + xr) / 2;
  let s = C.wire([[xl, y0], [xl, y0 + dy * (n - 1)]]) + C.wire([[xr, y0], [xr, y0 + dy * (n - 1)]]);
  vals.forEach((v, i) => {
    const y = y0 + dy * i;
    s += C.res(xm, y, { span: xr - xl }) + q(xm, y - 14, v, { anchor: "middle" });
  });
  s += C.node(xl, ymid) + C.node(xr, ymid);
  return s;
}
function net({ series = [], par = [], ends = ["A", "B"], ask = "R_T = ?", ohm = true, amm }) {
  const Y = par.length > 2 ? 110 : par.length ? 90 : 56, SEG = 62, PW = 96, X0 = ends[0].length > 2 ? 70 : 40;
  let x = X0, s = C.term(x, Y, { label: ends[0] });
  x += 7;
  if (amm) { s += C.wire([[x, Y], [x + 10, Y]]) + meter(x + 10 + MR, Y, "A") + q(x + 10 + MR, Y - MR - 6, amm, { anchor: "middle" }); x += 10 + 2 * MR; }
  const items = [...series.map(v => ["s", v]), ...(par.length ? [["p"]] : [])];
  for (const [k, v] of items) {
    if (k === "s") { s += C.wire([[x, Y], [x + 14, Y]]) + C.res(x + 14 + SEG / 2, Y, { span: SEG }) + q(x + 14 + SEG / 2, Y - 14, v, { anchor: "middle" }); x += 14 + SEG; }
    else { s += C.wire([[x, Y], [x + 20, Y]]) + parGroup(x + 20, x + 20 + PW, Y, par); x += 20 + PW; }
  }
  s += C.wire([[x, Y], [x + 18, Y]]) + C.term(x + 25, Y, { label: ends[1], side: "r" });
  const W = x + 25 + (ends[1].length > 2 ? 55 : 30);
  let H = par.length > 2 ? 200 : par.length ? 156 : 100;
  if (ask && ohm) {
    const yb = H, xm = (X0 + x + 25) / 2;
    s += C.wire([[X0, Y + 7], [X0, yb], [xm - MR, yb]]) + C.wire([[xm + MR, yb], [x + 25, yb], [x + 25, Y + 7]]) +
      meter(xm, yb, "Ω") + q(xm, yb + MR + 18, ask, { anchor: "middle" });
    H = yb + MR + 30;
  } else if (ask) { s += q(W / 2, H - 14, ask, { anchor: "middle" }); }
  return { w: W, h: H, body: s };
}

// Unit 3: a transistor switching a relay; the relay contacts switch a separate circuit.
// input: "switch" (S1 + 1 kΩ to the base) | "ldr" (variable resistor over an LDR, dark = on)
// load: "lamp" | "motor"; diode: draw the diode in reverse bias across the coil; boxA: the relay coil drawn as box A
function relayDrv({ input = "switch", load = "lamp", diode = true, supply = "+6 V", loadV = "9 V", coilBox = false }) {
  const TOP = 30, BOT = 282, XQ = 236, YS = 206, YC = 110, XS = XQ + 44, CH = 20;
  const t = C.npn(XQ - 10, YS, { label: "Q1" });
  t.svg = t.svg.replace('x="252"', 'x="257"');
  let s = C.rail(24, XQ + 12, TOP, { pos: true, label: supply }) + C.rail(24, XQ + 12, BOT) + C.node(XQ, TOP) + C.node(XQ, BOT);
  if (input === "switch") {
    const XI = 70;
    s += C.node(XI, TOP) + C.wire([[XI, TOP], [XI, YS - 50]], "sbd-pos") + C.sw(XI, YS - 28, { dir: "v", span: 44 }) +
      q(XI - 14, YS - 24, "S1", { anchor: "end" }) + C.wire([[XI, YS - 6], [XI, YS], [128, YS]]);
  } else {
    const XD = 70;
    s += C.node(XD, TOP) + C.wire([[XD, TOP], [XD, 62]], "sbd-pos") + vres(XD, 92, { span: 60, label: "VR" }) +
      C.wire([[XD, 122], [XD, YS]]) + C.node(XD, YS) + C.ldr(XD, YS + 30, { dir: "v", span: 60 }) + q(XD + 14, YS + 46, "LDR") +
      C.wire([[XD, YS + 60], [XD, BOT]]) + C.node(XD, BOT) + C.wire([[XD, YS], [128, YS]]);
  }
  s += C.res(160, YS, { span: 64 }) + q(160, YS - 14, "1 kΩ", { anchor: "middle" }) + C.wire([[192, YS], t.b]);
  if (coilBox) return { w: 300, h: 306, body: s + C.wire([[XQ, TOP], [XQ, YC - 30]], "sbd-pos") + box(XQ, YC, "A") + C.wire([[XQ, YC + 30], t.c]) + t.svg + C.wire([t.e, [XQ, BOT]]) };
  // the coil in the collector lead (BS-IEC: a rectangle), the diode across it, a dashed link to the contacts
  // coil box and dashed link as the papers' relay (2024 Q1): 16.3 x 20.9 pt, dashes 3.45 / 2.76 pt
  const CW = 16.3 * C.K / 2, CHB = 20.92 * C.K / 2;
  s += C.wire([[XQ, TOP], [XQ, YC - CHB]], "sbd-pos") + `<rect class="sbd-part" x="${(XQ - CW).toFixed(2)}" y="${(YC - CHB).toFixed(2)}" width="${(2 * CW).toFixed(2)}" height="${(2 * CHB).toFixed(2)}"/>` +
    C.wire([[XQ, YC + CHB], t.c]) + `<line class="sbd-wire" x1="${(XQ + CW).toFixed(2)}" y1="${YC}" x2="${XS + 4}" y2="${YC}" stroke-dasharray="${(3.45 * C.K).toFixed(2)} ${(2.76 * C.K).toFixed(2)}"/>` +
    q(XQ + 14, YC - 26, "coil");
  if (diode) s += C.node(XQ, YC - 34) + C.node(XQ, YC + 34) + C.wire([[XQ, YC - 34], [XQ - 54, YC - 34]]) + C.wire([[XQ, YC + 34], [XQ - 54, YC + 34]]) +
    C.diode(XQ - 54, YC, { dir: "u", span: 68 }) + q(XQ - 72, YC + 5, "D1", { anchor: "end" });
  // the separate circuit: relay switch, supply terminals, load
  const XL = 430, YT = 50, YB = 182;
  s += C.sw(XS, YC, { dir: "v", span: 48 }) + C.wire([[XS, YC - 24], [XS, YT], [326, YT]]) + C.term(333, YT, {}) + C.term(379, YT, {}) +
    q(356, YT - 14, loadV, { anchor: "middle" }) + C.wire([[386, YT], [XL, YT], [XL, 93]]) +
    (load === "motor" ? C.motor(XL, 116, { dir: "v", span: 46 }) : C.lamp(XL, 116, { dir: "v", span: 46 })) + q(XL - 22, 120, load, { anchor: "end" }) +
    C.wire([[XL, 139], [XL, YB], [XS, YB], [XS, YC + 24]]) + q(XS + 22, YC + 6, "relay") + q(XS + 22, YC + 20, "switch");
  s += t.svg + C.wire([t.e, [XQ, BOT]]);
  return { w: 470, h: 306, body: s };
}
// a part in box A, worked by a switch (unit 3 "name the device" questions)
function devBox({ supply = "+12 V" }) {
  const X = 130, TOP = 30, BOT = 236;
  let s = C.rail(30, 240, TOP, { pos: true, label: supply }) + C.node(X, TOP) + C.wire([[X, TOP], [X, 58]], "sbd-pos") +
    C.sw(X, 80, { dir: "v", span: 44 }) + q(X + 20, 84, "S1") + C.wire([[X, 102], [X, 116]]) + box(X, 146, "A") +
    C.wire([[X, 176], [X, BOT]]) + C.rail(30, 240, BOT) + C.node(X, BOT);
  return { w: 270, h: 260, body: s };
}
// the magnetic field round a wire (end-on rings) and through a coil (more lines, stronger)
function field() {
  const L = 'class="sbd-wire" fill="none" stroke-width="1.6"';
  let s = "";
  // wire, end on: a dot (current out of the page) and three rings
  for (const r of [22, 38, 54]) s += `<circle ${L} cx="90" cy="110" r="${r}"/>`;
  s += `<circle class="sbd-part" cx="90" cy="110" r="9"/><circle class="sbd-node" cx="90" cy="110" r="3"/>`;
  for (const r of [22, 38, 54]) s += C.arrow(90 + 3, 110 - r, 90 - 3, 110 - r, { size: 4 });
  s += q(90, 196, "a wire, seen end on", { anchor: "middle" }) + q(90, 214, "(current out of the page)", { anchor: "middle" });
  // coil with an iron core
  const x0 = 230, x1 = 350, y = 110;
  s += `<rect class="sbd-node" x="${x0 - 14}" y="${y - 9}" width="${x1 - x0 + 28}" height="18" rx="2" opacity=".35"/>`;
  for (let i = 0; i < 7; i++) { const x = x0 + i * 20; s += `<ellipse class="sbd-part" fill="none" cx="${x}" cy="${y}" rx="7" ry="26"/>`; }
  for (const [dy, h] of [[-4, 52], [4, 52], [-12, 78], [12, 78]]) {
    const yy = y + dy, up = dy < 0 ? -1 : 1;
    s += `<path ${L} d="M ${x1 + 14} ${yy} C ${x1 + 60} ${yy + up * h}, ${x0 - 60} ${yy + up * h}, ${x0 - 14} ${yy}"/>`;
  }
  s += C.wire([[x0 - 14, y], [x1 + 14, y]], "sbd-wire") + C.arrow(x1 - 10, y, x1 + 6, y, { size: 5 });
  for (const [dy, h] of [[-12, 78], [12, 78]]) { const ym = y + dy + (dy < 0 ? -1 : 1) * 0.75 * h, xm = (x0 + x1) / 2; s += C.arrow(xm + 6, ym, xm - 6, ym, { size: 4 }); }
  s += q((x0 + x1) / 2, 196, "a coil with an iron core", { anchor: "middle" });
  return { w: 440, h: 226, body: s };
}

// Inside a relay: coil on an iron core, armature on a pivot, spring, contacts. on = current flowing.
function relayMech(on) {
  const PX = 50, PY = 130, TX = 280, TY = on ? 137 : 98, CY = 162;
  const at = x => PY + (TY - PY) * (x - PX) / (TX - PX);
  let s = "";
  // coil wound on an iron core, its two leads to terminals
  s += `<rect class="sbd-node" x="92" y="${CY - 10}" width="80" height="20" rx="2" opacity=".35"/>`;
  for (let i = 0; i < 7; i++) s += `<ellipse class="sbd-part" fill="none" cx="${100 + i * 11}" cy="${CY}" rx="4.5" ry="15"/>`;
  s += C.wire([[100, CY + 15], [100, 214]]) + C.wire([[166, CY + 15], [166, 214]]) + C.term(100, 221, {}) + C.term(166, 221, {}) +
    q(133, 206, "coil", { anchor: "middle" }) + q(180, CY + 5, "iron core");
  // pivot stand, then the armature: a thick iron bar from the pivot to the moving contact
  s += `<polygon class="sbd-part" points="${PX - 9},152 ${PX + 9},152 ${PX},${PY + 4}"/>` + C.wire([[PX, 152], [PX, 214]]) + C.term(PX, 221, {});
  const dx = TX - PX, dy = TY - PY, L = Math.hypot(dx, dy), nx = -dy / L * 3.5, ny = dx / L * 3.5;
  s += `<polygon class="sbd-node" points="${PX + nx},${PY + ny} ${TX + nx},${TY + ny} ${TX - nx},${TY - ny} ${PX - nx},${PY - ny}"/>` + C.node(PX, PY);
  // spring: from a fixed bar down to the armature; it pulls the armature up
  const SX = 128, ST = 34, SB = at(SX) - 4, n = 8, st = (SB - ST - 8) / n;
  const pts = [[SX, ST]];
  for (let i = 1; i <= n; i++) pts.push([SX + (i % 2 ? 7 : -7), ST + 4 + i * st]);
  pts.push([SX, SB]);
  s += `<polyline class="sbd-wire" fill="none" points="${pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}"/>` + C.wire([[SX - 20, ST], [SX + 20, ST]]);
  // contacts: one on the armature tip, one fixed on a post to a terminal
  s += `<circle class="sbd-node" cx="${TX}" cy="${TY + 7}" r="4"/>` + `<circle class="sbd-node" cx="${TX}" cy="148" r="4"/>` +
    C.wire([[TX, 152], [TX, 214]]) + C.term(TX, 221, {});
  s += q(SX + 14, 62, "spring") + q(PX, PY - 14, "pivot", { anchor: "middle" }) + q(214, at(214) - 10, "armature", { anchor: "middle" }) +
    q(TX + 10, 152, "contacts");
  s += q(180, 252, on ? "Current ON: contacts closed" : "Current OFF: contacts open", { anchor: "middle" });
  return { w: 360, h: 262, body: s };
}

// Unit 4: an oscilloscope screen, 10 x 8 divisions of 20 px. cyc = divisions for one wave, peak = divisions to the peak.
function scope({ cyc = 4, peak = 2, square = false, mark = cyc / 2, label = "", w0 = 0 }) {
  const X0 = 14 + w0, Y0 = 10, D = 20, W = 10 * D, H = 8 * D, mid = Y0 + H / 2;
  let s = `<rect class="sbd-part" fill="none" x="${X0}" y="${Y0}" width="${W}" height="${H}"/>`;
  for (let i = 1; i < 10; i++) s += `<line class="sbd-wire" stroke-width=".7" opacity=".35" x1="${X0 + i * D}" y1="${Y0}" x2="${X0 + i * D}" y2="${Y0 + H}"/>`;
  for (let j = 1; j < 8; j++) s += `<line class="sbd-wire" stroke-width="${j === 4 ? 1.2 : .7}" opacity="${j === 4 ? .6 : .35}" x1="${X0}" y1="${Y0 + j * D}" x2="${X0 + W}" y2="${Y0 + j * D}"/>`;
  let d = "";
  if (square) {
    let x = X0, hi = true;
    d = `M ${X0} ${mid - peak * D}`;
    while (x < X0 + W - 0.01) { const nx = Math.min(x + (hi ? mark : cyc - mark) * D, X0 + W); const y = hi ? mid - peak * D : mid + peak * D;
      d += ` L ${nx} ${y}`; if (nx < X0 + W) d += ` L ${nx} ${hi ? mid + peak * D : mid - peak * D}`; hi = !hi; x = nx; }
  } else {
    for (let x = 0; x <= W; x += 2) { const y = mid - peak * D * Math.sin(2 * Math.PI * x / (cyc * D)); d += (d ? " L " : "M ") + (X0 + x) + " " + y.toFixed(1); }
  }
  s += `<path class="sbd-wire" fill="none" stroke-width="2.6" d="${d}"/>`;
  if (label) s += q(X0 + W / 2, Y0 + H + 20, label, { anchor: "middle" });
  return s;
}
const scopeFig = o => ({ w: 228, h: o.label ? 196 : 180, body: scope(o) });
// the two oscilloscope dials, worded as the papers word them (2024 Q8): pick = the index each pointer is on
function dials() {
  const dial = (cx, name, unit, vals, pick) => {
    const cy = 100, r = 30;
    let t = `<circle class="sbd-part" fill="none" cx="${cx}" cy="${cy}" r="${r}"/>` + q(cx, 24, name, { anchor: "middle" }) + q(cx, 176, unit, { anchor: "middle" });
    vals.forEach((v, i) => {
      const a = (-120 + 240 * i / (vals.length - 1)) * Math.PI / 180, sx = Math.sin(a), cs = -Math.cos(a);
      t += C.wire([[cx + sx * (r + 3), cy + cs * (r + 3)], [cx + sx * (r + 9), cy + cs * (r + 9)]]) +
        q(cx + sx * (r + 23), cy + cs * (r + 21) + 5, v, { anchor: "middle" });
      if (i === pick) t += `<line class="sbd-wire" stroke-width="4" x1="${cx}" y1="${cy}" x2="${cx + sx * (r - 3)}" y2="${cy + cs * (r - 3)}"/>`;
    });
    return t;
  };
  return { w: 320, h: 188, body: dial(84, "Y-gain", "V/div", ["10", "5", "2", "1", "0.5"], 1) + dial(236, "timebase", "ms/div", ["100", "10", "1", "0.1"], 1) };
}
// two screens side by side
const scope2 = (a, b) => ({ w: 456, h: 196, body: scope(a) + scope(Object.assign({}, b, { w0: 228 })) });
// a resistor charging a capacitor: the timing part of a timer
function rcFig() {
  const X = 130, TOP = 30, BOT = 236;
  let s = C.rail(30, 240, TOP, { pos: true, label: "+V" }) + C.node(X, TOP) + C.wire([[X, TOP], [X, 58]], "sbd-pos") +
    C.res(X, 88, { dir: "v", span: 60 }) + q(X - 16, 85, "R", { anchor: "end" }) + C.wire([[X, 118], [X, 146]]) + C.node(X, 132) +
    C.wire([[X, 132], [200, 132]]) + q(206, 136, "to the timer") + C.ecap(X, 176, { span: 60 }) + q(X + 17, 180, "C") +
    C.wire([[X, 206], [X, BOT]]) + C.rail(30, 240, BOT) + C.node(X, BOT);
  return { w: 290, h: 260, body: s };
}
// 2018 Q10 worked through: the finished system diagram, its three sections split by dashed lines as in the marking
function greenhouse() {
  const bx = (x, y, w, h, lines) => `<rect class="sbd-part" fill="none" x="${x}" y="${y}" width="${w}" height="${h}"/>` +
    lines.map((l, i) => q(x + w / 2, y + h / 2 + 5 + (i - (lines.length - 1) / 2) * 16, l, { anchor: "middle" })).join("");
  const dash = x => `<line class="sbd-wire" stroke-dasharray="7 5" x1="${x}" y1="8" x2="${x}" y2="196"/>`;
  const s = bx(6, 24, 92, 48, ["Temperature", "sensor"]) + bx(6, 112, 92, 48, ["Manual", "switch"]) +
    bx(142, 68, 52, 48, ["AND", "gate"]) + bx(232, 112, 52, 48, ["NOT", "gate"]) +
    bx(326, 24, 70, 48, ["LED", "circuit"]) + bx(326, 112, 70, 48, ["Window", "motor"]) +
    C.wire([[98, 48], [122, 48], [122, 82], [142, 82]]) + C.wire([[98, 136], [122, 136], [122, 102], [142, 102]]) +
    C.wire([[194, 92], [212, 92]]) + C.node(212, 92) + C.wire([[212, 92], [212, 48], [326, 48]]) +
    C.wire([[212, 92], [212, 136], [232, 136]]) + C.wire([[284, 136], [326, 136]]) + dash(110) + dash(305) +
    q(52, 192, "INPUT", { anchor: "middle" }) + q(208, 192, "PROCESS", { anchor: "middle" }) + q(361, 192, "OUTPUT", { anchor: "middle" });
  return { w: 402, h: 202, body: s };
}
// a gate with labelled leads: ins = [[x,y,label],...] drawn from the engine's lead ends
function gate(kind, x, y) {
  if (kind === "not") { const g = C.notGate(x, y, {}); return { svg: g.svg, a: g.a, out: g.out }; }
  const f = { and: C.andGate, or: C.orGate, xor: C.xorGate, nand: C.nandGate, nor: C.norGate }[kind];
  const g = f(x, y, {}); return { svg: g.svg, a: g.a, b: g.b, out: g.out };
}
// F = (A AND B) OR C, with the in-between level G marked
function comb1() {
  const g1 = gate("and", 110, 60), g2 = gate("or", 230, 90);
  let s = g1.svg + g2.svg;
  s += C.wire([[30, g1.a[1]], g1.a]) + C.wire([[30, g1.b[1]], g1.b]) + q(24, g1.a[1] + 4, "A", { anchor: "end" }) + q(24, g1.b[1] + 4, "B", { anchor: "end" });
  s += C.wire([g1.out, [g1.out[0] + 20, g1.out[1]], [g1.out[0] + 20, g2.a[1]], g2.a]) + q(g1.out[0] + 6, g1.out[1] - 8, "G");
  s += C.wire([[30, g2.b[1]], g2.b]) + q(24, g2.b[1] + 4, "C", { anchor: "end" }) + C.wire([g2.out, [g2.out[0] + 20, g2.out[1]]]) + q(g2.out[0] + 26, g2.out[1] + 4, "F");
  return { w: 330, h: 140, body: s };
}
// two gates sharing A and B: X = A AND B, Y = A NOR B (or the half-adder: S = A XOR B, C = A AND B)
function twoOut(top, bot, outs) {
  const g1 = gate(top, 170, 50), g2 = gate(bot, 170, 140);
  let s = g1.svg + g2.svg;
  const xa = 60, xb = 90;
  s += C.wire([[24, g1.a[1]], g1.a]) + C.wire([[xa, g1.a[1]], [xa, g2.a[1]], g2.a]) + C.node(xa, g1.a[1]);
  s += C.wire([[24, g1.b[1]], g1.b]) + C.wire([[xb, g1.b[1]], [xb, g2.b[1]], g2.b]) + C.node(xb, g1.b[1]);
  s += q(18, g1.a[1] + 4, "A", { anchor: "end" }) + q(18, g1.b[1] + 4, "B", { anchor: "end" });
  s += C.wire([g1.out, [g1.out[0] + 20, g1.out[1]]]) + q(g1.out[0] + 26, g1.out[1] + 4, outs[0]);
  s += C.wire([g2.out, [g2.out[0] + 20, g2.out[1]]]) + q(g2.out[0] + 26, g2.out[1] + 4, outs[1]);
  return { w: 330, h: 180, body: s };
}
// a gate drawn as a box with a question mark (check questions that name the gate)
function unknownGate() {
  let s = `<rect class="sbd-part" x="70" y="18" width="60" height="64" rx="2"/><text class="sbd-clab" x="100" y="58" text-anchor="middle" font-size="22">?</text>` +
    C.wire([[24, 36], [70, 36]]) + C.wire([[24, 64], [70, 64]]) + C.wire([[130, 50], [176, 50]]) +
    q(18, 40, "A", { anchor: "end" }) + q(18, 68, "B", { anchor: "end" }) + q(182, 54, "Q");
  return { w: 210, h: 100, body: s };
}

/* ------------------------------------------------------------------ unit 5 */
// a push-to-make switch: the engine's, copied from 2026 Q10
const pushSw = (x, y, o = {}) => C.push(x, y, o);
// the 555 as the booklet draws it: pins 7, 6, 2 left; 4, 8 top; 3 right; 1, 5 below
const ic555 = (x, y, h = 110) => C.icBlock(x, y, { w: 70, h, name: "555",
  left: [{ num: "7", at: 0.12 }, { num: "6", at: 0.62 }, { num: "2", at: 0.86 }],
  top: [{ num: "4", at: 0.35 }, { num: "8", at: 0.78 }],
  right: [{ num: "3", at: 0.5 }],
  bottom: [{ num: "1", at: 0.35 }, { num: "5", at: 0.78 }] });
// pins 4 and 8 to the top rail, pin 1 to the bottom rail
function icPower(P, TOP, BOT) {
  return C.wire([P["8"], [P["8"][0], TOP]], "sbd-pos") + C.node(P["8"][0], TOP) +
    C.wire([P["4"], [P["4"][0], TOP]], "sbd-pos") + C.node(P["4"][0], TOP) +
    C.wire([P["1"], [P["1"][0], BOT]]) + C.node(P["1"][0], BOT);
}
// a resistor and LED from (x, y0) down to the bottom rail: the output stage
function outStage(x, y0, BOT, r, led, rv = "270 Ω") {
  return C.wire([[x, y0], [x, 190]]) + C.res(x, 214, { dir: "v", span: 48, label: r, value: rv, labelLeft: true }) +
    C.wire([[x, 238], [x, 250]]) + C.led(x, 266, { dir: "d", span: 32, label: led }) +
    C.wire([[x, 282], [x, BOT]]) + C.node(x, BOT);
}

// the 555 astable (Lesson 4). leds: 2 = the booklet's red/green pair; 1 = the exam papers' one LED.
// r1, r2, c: value labels ("" leaves a value off; "?" marks the unknown); note: a line of text under the output.
function astable({ r1 = "1 kΩ", r2 = "10 kΩ", c = "100 µF", leds = 2, note, supply = "+5 V" }) {
  const TOP = 24, BOT = 300, XT = 110, XO = 330;
  const ic = ic555(220, 160), P = ic.at;
  let s = C.rail(26, 360, TOP, { pos: true, label: supply }) + C.rail(26, 360, BOT) + ic.svg + icPower(P, TOP, BOT) +
    C.node(XT, TOP) + C.wire([[XT, TOP], [XT, 40]], "sbd-pos") +
    C.res(XT, 68, { dir: "v", span: 56 }) + q(XT - 14, 65, "R_1", { anchor: "end" }) + q(XT - 14, 80, r1, { anchor: "end" }) +
    C.wire([[XT, 96], [XT, P["7"][1]]]) + C.node(XT, P["7"][1]) + C.wire([[XT, P["7"][1]], P["7"]]) +
    C.res(XT, 146, { dir: "v", span: 54 }) + q(XT - 14, 143, "R_2", { anchor: "end" }) + q(XT - 14, 158, r2, { anchor: "end" }) +
    C.wire([P["6"], [P["6"][0] - 27, P["6"][1]], [P["6"][0] - 27, P["2"][1]]]) + C.node(P["6"][0] - 27, P["2"][1]) +
    C.wire([[XT, 173], [XT, 212]]) + C.node(XT, P["2"][1]) + C.wire([[XT, P["2"][1]], P["2"]]) +
    C.ecap(XT, 240, { span: 56 }) + q(XT - 22, 245, "C_1", { anchor: "end" }) + q(XT - 22, 260, c, { anchor: "end" }) +
    C.wire([[XT, 268], [XT, BOT]]) + C.node(XT, BOT);
  if (leds === 2) {
    s += C.wire([P["3"], [XO, P["3"][1]]]) + C.node(XO, P["3"][1]) +
      C.node(XO, TOP) + C.wire([[XO, TOP], [XO, 36]], "sbd-pos") +
      C.res(XO, 60, { dir: "v", span: 48, label: "R4", value: "270 Ω", labelLeft: true }) +
      C.wire([[XO, 84], [XO, 96]]) + C.led(XO, 112, { dir: "d", span: 32, label: "LED2" }) +
      C.wire([[XO, 128], [XO, 176]]) +
      C.res(XO, 200, { dir: "v", span: 48, label: "R3", value: "270 Ω", labelLeft: true }) +
      C.wire([[XO, 224], [XO, 236]]) + C.led(XO, 252, { dir: "d", span: 32, label: "LED1" }) +
      C.wire([[XO, 268], [XO, BOT]]) + C.node(XO, BOT);
  } else {
    s += C.wire([P["3"], [XO, P["3"][1]]]) + outStage(XO, P["3"][1], BOT, "R3", "LED1");
  }
  if (note) s += q(XO, 320, note, { anchor: "middle" });
  return { w: 380, h: note ? 330 : 324, body: s };
}

// the 555 monostable (Lesson 3): R1 pull-up and a slide switch (or a push switch) on pin 2,
// R2 and C1 on pins 7 and 6, R3 and LED1 on pin 3. boxes: R2 and C1 drawn as empty boxes A and B.
function monostable({ trigger = "slide", r2 = "100 kΩ", c = "100 µF", boxes = false }) {
  const TOP = 24, BOT = 300, XS = 76, XT = 160, XO = 360;
  const ic = ic555(260, 160), P = ic.at;
  let s = C.rail(26, 400, TOP, { pos: true }) + C.rail(26, 400, BOT) + ic.svg + icPower(P, TOP, BOT) +
    C.node(XT, TOP) + C.wire([[XT, TOP], [XT, 38]], "sbd-pos");
  s += boxes ? box(XT, 68, "A") : C.res(XT, 68, { dir: "v", span: 56, label: "R2", value: r2 });
  s += C.wire([[XT, 98], [XT, 220]]) +
    C.node(XT, P["7"][1]) + C.wire([[XT, P["7"][1]], P["7"]]) +
    C.node(XT, P["6"][1]) + C.wire([[XT, P["6"][1]], P["6"]]);
  s += boxes ? box(XT, 250, "B") : C.ecap(XT, 250, { span: 56, label: "C1", value: c });
  s += C.wire([[XT, 280], [XT, BOT]]) + C.node(XT, BOT) +
    C.node(XS, TOP) + C.wire([[XS, TOP], [XS, 40]], "sbd-pos") +
    C.res(XS, 68, { dir: "v", span: 56, label: "R1", value: "10 kΩ", labelLeft: true });
  if (trigger === "push") {
    s += C.wire([[XS, 96], [XS, 222]]) + C.node(XS, P["2"][1]) + C.wire([[XS, P["2"][1]], P["2"]]) +
      pushSw(XS, 250, { dir: "v", span: 56 }) + q(XS - 10, 254, "SW1", { anchor: "end" }) +
      C.wire([[XS, 278], [XS, BOT]]) + C.node(XS, BOT);
  } else {
    s += C.wire([[XS, 96], [XS, 250], [XS + 15, 250]]) + C.node(XS, P["2"][1]) + C.wire([[XS, P["2"][1]], P["2"]]) +
      C.spdt(XS + 26, 250, {}) + q(XS + 20, 284, "SW1", { anchor: "middle" }) +
      C.wire([[XS + 52, 237], [XS + 52, TOP]], "sbd-pos") + C.node(XS + 52, TOP) +
      C.wire([[XS + 52, 263], [XS + 52, BOT]]) + C.node(XS + 52, BOT);
  }
  s += C.wire([P["3"], [XO, P["3"][1]]]) + outStage(XO, P["3"][1], BOT, "R3", "LED1");
  return { w: 420, h: 324, body: s };
}

// 2025 Q11, layout to circuit, one picture for each step: 1 = rails and supply pins, 2 = the parts added, 3 = finished
function l2c(step) {
  const TOP = 24, BOT = 300, XS = 76, XT = 160, XO = 350;
  const ic = ic555(260, 160), P = ic.at, m = P["7"][1];
  let s = C.rail(26, 390, TOP, { pos: true, label: "+6 V" }) + C.rail(26, 390, BOT) + ic.svg + icPower(P, TOP, BOT);
  if (step > 1) {
    s += C.node(XS, TOP) + C.wire([[XS, TOP], [XS, 40]], "sbd-pos") +
      C.res(XS, 68, { dir: "v", span: 56 }) + q(XS - 14, 65, "R_1", { anchor: "end" }) + q(XS - 14, 80, "10 kΩ", { anchor: "end" }) +
      C.wire([[XS, 96], [XS, 222]]) + pushSw(XS, 250, { dir: "v", span: 56 }) + q(XS - 14, 254, "SW1", { anchor: "end" }) +
      C.wire([[XS, 278], [XS, BOT]]) + C.node(XS, BOT) +
      C.node(XT, TOP) + C.wire([[XT, TOP], [XT, 40]], "sbd-pos") +
      C.res(XT, 68, { dir: "v", span: 56 }) + q(XT + 14, 65, "R_2") + q(XT + 14, 80, "10 kΩ") +
      C.wire([[XT, 96], [XT, 222]]) + C.ecap(XT, 250, { span: 56 }) + q(XT + 22, 262, "C_1") + q(XT + 22, 278, "1000 µF") +
      C.wire([[XT, 278], [XT, BOT]]) + C.node(XT, BOT);
  }
  if (step > 2) {
    s += C.node(XT, m) + C.wire([[XT, m], P["7"]]) + C.node(XT, P["6"][1]) + C.wire([[XT, P["6"][1]], P["6"]]) +
      C.node(XS, P["2"][1]) + C.wire([[XS, P["2"][1]], P["2"]]) +
      C.wire([P["3"], [XO, P["3"][1]]]) + C.term(XO + 7, P["3"][1], {}) + q(XO + 6, P["3"][1] - 14, "V_output", { anchor: "middle" });
  }
  return { w: 410, h: 324, body: s };
}

// the 555 bi-stable: SW1 (set) pulls pin 2 low, SW2 (reset) pulls pin 4 low, each held high by a
// 10 kΩ resistor; pins 6 and 7 go to 0 V, so C1 never times anything; pin 3 drives R3 and LED1.
function bistable() {
  const TOP = 24, BOT = 300, XS = 70, XR = 150, XO = 390;
  const ic = ic555(290, 180), P = ic.at;
  let s = C.rail(26, 420, TOP, { pos: true }) + C.rail(26, 420, BOT) + ic.svg +
    C.wire([P["8"], [P["8"][0], TOP]], "sbd-pos") + C.node(P["8"][0], TOP) +
    C.wire([P["1"], [P["1"][0], BOT]]) + C.node(P["1"][0], BOT);
  // set: R1 pull-up and SW1 on pin 2
  s += C.node(XS, TOP) + C.wire([[XS, TOP], [XS, 40]], "sbd-pos") +
    C.res(XS, 68, { dir: "v", span: 56, label: "R1", value: "10 kΩ", labelLeft: true }) +
    C.wire([[XS, 96], [XS, 222]]) + C.node(XS, P["2"][1]) + C.wire([[XS, P["2"][1]], P["2"]]) +
    pushSw(XS, 250, { dir: "v", span: 56 }) + q(XS - 10, 248, "SW1", { anchor: "end" }) + q(XS - 10, 263, "set", { anchor: "end" }) +
    C.wire([[XS, 278], [XS, BOT]]) + C.node(XS, BOT);
  // reset: R2 pull-up and SW2 on pin 4 (the wire to pin 4 runs above the chip)
  const y4 = 108;
  s += C.node(XR, TOP) + C.wire([[XR, TOP], [XR, 40]], "sbd-pos") +
    C.res(XR, 68, { dir: "v", span: 56, label: "R2", value: "10 kΩ", labelLeft: true }) +
    C.wire([[XR, 96], [XR, 222]]) + C.node(XR, y4) + C.wire([[XR, y4], [P["4"][0], y4], P["4"]]) +
    pushSw(XR, 250, { dir: "v", span: 56 }) + q(XR - 10, 248, "SW2", { anchor: "end" }) + q(XR - 10, 263, "reset", { anchor: "end" }) +
    C.wire([[XR, 278], [XR, BOT]]) + C.node(XR, BOT);
  // pins 6 and 7 to 0 V
  const xj = 210;
  s += C.wire([P["7"], [xj, P["7"][1]], [xj, BOT]]) + C.node(xj, P["6"][1]) + C.wire([[xj, P["6"][1]], P["6"]]) + C.node(xj, BOT);
  s += C.wire([P["3"], [XO, P["3"][1]]]) + outStage(XO, P["3"][1], BOT, "R3", "LED1");
  return { w: 440, h: 324, body: s };
}

// the comparator (Lesson 2), as the booklet: 9 V; TH1 over VR1 gives V_in on the + input;
// R2 (10 kΩ) over R3 (2.2 kΩ) gives V_ref on the − input; R4 (680 Ω) and LED1 on the output.
// sensor: "ther" | "ldr" (R1 over an LDR) | "boxes" (A over B); meters: voltmeter readings [V_in, V_ref].
function comparator({ sensor = "ther", meters, vals = true }) {
  const TOP = 24, BOT = 300, XREF = 70, XSEN = 160, XO = 340;
  const A = C.opamp(250, 176, {});
  const M = A.minus[1], Pp = A.plus[1];
  let s = C.rail(26, 370, TOP, { pos: true, label: "+9 V" }) + C.rail(26, 370, BOT) +
    C.node(XREF, TOP) + C.wire([[XREF, TOP], [XREF, 70]], "sbd-pos") +
    C.res(XREF, 98, { dir: "v", span: 56, label: "R2", value: vals ? "10 kΩ" : "", labelLeft: true }) +
    C.wire([[XREF, 126], [XREF, 192]]) + C.node(XREF, M) +
    C.res(XREF, 220, { dir: "v", span: 56, label: "R3", value: vals ? "2.2 kΩ" : "", labelLeft: true }) +
    C.wire([[XREF, 248], [XREF, BOT]]) + C.node(XREF, BOT) +
    C.node(XSEN, TOP) + C.wire([[XSEN, TOP], [XSEN, 70]], "sbd-pos");
  if (sensor === "ther") s += C.thermistor(XSEN, 98, { dir: "v", span: 56 }) + q(XSEN - 30, 102, "TH1", { anchor: "end" });
  else if (sensor === "ldr") s += C.res(XSEN, 98, { dir: "v", span: 56, label: "R1", value: "10 kΩ", labelLeft: true });
  else s += box(XSEN, 98, "A");
  s += C.wire([[XSEN, 126], [XSEN, 192]]) + C.node(XSEN, Pp);
  if (sensor === "ther") s += vres(XSEN, 220, { span: 56, label: "VR1", value: vals ? "10 kΩ" : "" });
  else if (sensor === "ldr") s += C.ldr(XSEN, 220, { dir: "v", span: 56 }) + q(XSEN - 14, 262, "LDR", { anchor: "end" });
  else s += box(XSEN, 220, "B");
  s += C.wire([[XSEN, 248], [XSEN, BOT]]) + C.node(XSEN, BOT) +
    C.wire([[XREF, M], [A.minus[0], M]]) + C.wire([[XSEN, Pp], [A.plus[0], Pp]]) +
    A.svg + q(A.minus[0] + 16, 246, "IC1 741", { anchor: "middle" }) +
    C.wire([A.vplus, [A.vplus[0], TOP]], "sbd-pos") + C.node(A.vplus[0], TOP) +
    C.wire([A.vminus, [A.vminus[0], BOT]]) + C.node(A.vminus[0], BOT) +
    C.wire([A.out, [XO, A.out[1]]]) + outStage(XO, A.out[1], BOT, "R4", "LED1", "680 Ω");
  s += q(XSEN + 8, Pp - 8, meters ? "V_in = " + meters[0] : "V_in") + q(XREF + 8, M - 8, meters ? "V_ref = " + meters[1] : "V_ref");
  return { w: 390, h: 324, body: s };
}
// an op-amp on its own with its input voltages written on the leads (and the output, or "?")
function opIn(minus, plus, out = "?") {
  const A = C.opamp(150, 60, {});
  return { w: 290, h: 120, body: A.svg + C.wire([[40, A.minus[1]], A.minus]) + C.wire([[40, A.plus[1]], A.plus]) +
    C.wire([A.out, [A.out[0] + 24, A.out[1]]]) +
    q(34, A.minus[1] + 5, minus, { anchor: "end" }) + q(34, A.plus[1] + 5, plus, { anchor: "end" }) +
    q(A.out[0] + 30, A.out[1] + 5, out) };
}
// the same job done by a transistor switch on 9 V: TH1 over VR1, R1 to the base, R4 and LED1 to the collector
function tsTher() {
  const TOP = 26, BOT = 300, XD = 100, XQ = 260, YS = 190;
  const t = C.npn(XQ - 10, YS, { label: "Q1" });
  let s = C.rail(26, XQ + 30, TOP, { pos: true, label: "+9 V" }) + C.node(XD, TOP) +
    C.wire([[XD, TOP], [XD, 66]], "sbd-pos") + C.wire([[XQ, TOP], [XQ, 38]], "sbd-pos") +
    C.thermistor(XD, 96, { dir: "v", span: 60 }) + q(XD - 30, 100, "TH1", { anchor: "end" }) +
    C.wire([[XD, 126], [XD, 222]]) + C.node(XD, YS) + C.wire([[XD, YS], [128, YS]]) +
    vres(XD, 252, { span: 60, label: "VR1", value: "10 kΩ" }) +
    C.res(160, YS, { span: 64, label: "R1", value: "1 kΩ" }) + C.wire([[192, YS], t.b]) +
    C.res(XQ, 62, { dir: "v", span: 48, label: "R4", value: "680 Ω" }) + C.wire([[XQ, 86], [XQ, 106]]) +
    C.led(XQ, 130, { dir: "d", span: 48, label: "LED1", labelSide: "r" }) + C.wire([[XQ, 154], t.c]) +
    t.svg + C.wire([t.e, [XQ, BOT]]) + C.wire([[XD, 282], [XD, BOT]]) + C.rail(26, XQ + 30, BOT) + C.node(XD, BOT) + C.node(XQ, TOP) + C.node(XQ, BOT);
  return { w: 330, h: 326, body: s };
}


// Unit 5 Testing: the six testing jobs, drawn as circuits with the meter symbol (teacher 17 Dec 2026: no cartoon meters)
function loopUnder(xl, xr, yTop, yb, letter, label) {
  const xm = (xl + xr) / 2;
  return C.wire([[xl, yTop], [xl, yb], [xm - MR, yb]]) + C.wire([[xm + MR, yb], [xr, yb], [xr, yTop]]) +
    meter(xm, yb, letter) + q(xm, yb + MR + 18, label, { anchor: "middle" });
}
// Testing page, Meters and Testing jobs: a battery loop with R (teacher 18 Dec 2026: approved symbols only)
function batt(x, y, xl, xr) {
  return C.put("battery", { x, y, at: [0, -2.38] }, { a: [xl, y], b: [xr, y] }).svg;
}
function tstMeters() {
  const T = 40, B = 170, XL = 40, XR = 320, XA = 100, XRES = 220;
  let s = C.wire([[XL, B], [XL, T], [XA - MR, T]]) + meter(XA, T, "A") + C.wire([[XA + MR, T], [XRES - 37, T]]) +
    C.res(XRES, T, { span: 74 }) + C.wire([[XRES + 37, T], [XR, T], [XR, B], [215, B]]) + batt(180, B, 145, 215) +
    C.wire([[145, B], [XL, B]]) + q(XRES, T - 14, "R", { anchor: "middle" });
  s += loopUnder(175, 265, T, 100, "V", "voltmeter across R") + C.node(175, T) + C.node(265, T) +
    q(XA, 68, "ammeter", { anchor: "middle" }) + q(XA, 83, "in series", { anchor: "middle" });
  return { w: 360, h: 196, body: s };
}
function tstOhm() {
  const T = 40, B = 170, XL = 40, XR = 340, XS = 110, XRES = 240;
  let s = C.wire([[XL, B], [XL, T], [XS - 28, T]]) + C.sw(XS, T, { span: 56 }) + C.wire([[XS + 28, T], [XRES - 37, T]]) +
    C.res(XRES, T, { span: 74 }) + C.wire([[XRES + 37, T], [XR, T], [XR, B], [215, B]]) + batt(180, B, 145, 215) +
    C.wire([[145, B], [XL, B]]) + q(XRES, T - 14, "R", { anchor: "middle" });
  s += loopUnder(195, 285, T, 100, "Ω", "ohmmeter across R") + C.node(195, T) + C.node(285, T) +
    q(XS, 70, "switch open:", { anchor: "middle" }) + q(XS, 86, "power OFF", { anchor: "middle" });
  return { w: 380, h: 196, body: s };
}
function tjSwitch() {
  const X = 130, Y = 46, XT = 203, XR = 236, YB = 124, xm = (70 + XR) / 2;
  let s = C.term(70, Y, { label: "middle pin" }) + C.wire([[77, Y], [X - 26, Y]]) + C.spdt(X, Y) +
    C.wire([[X + 26, Y - 13], [XT - 7, Y - 13]]) + C.term(XT, Y - 13) + C.wire([[X + 26, Y + 13], [XT - 7, Y + 13]]) + C.term(XT, Y + 13);
  s += C.wire([[70, Y + 7], [70, YB], [xm - MR, YB]]) + C.wire([[xm + MR, YB], [XR, YB], [XR, Y - 13], [XT + 7, Y - 13]]) +
    meter(xm, YB, "Ω") + q(xm, YB + MR + 18, "continuity, power off", { anchor: "middle" });
  return { w: 270, h: 166, body: s };
}
function tjTrack() {
  const Y = 46;
  let s = C.term(50, Y, { label: "T1" }) + C.wire([[57, Y], [203, Y]]) + C.term(210, Y, { label: "T2", side: "r" }) +
    q(130, Y - 10, "track or link", { anchor: "middle" });
  s += loopUnder(50, 210, Y + 7, 112, "Ω", "continuity: a beep");
  return { w: 260, h: 150, body: s };
}
function tjShort() {
  const Y1 = 40, Y2 = 84, XR = 200, XM = 236;
  let s = C.wire([[40, Y1], [XR, Y1]]) + C.wire([[40, Y2], [XR, Y2]]) +
    q(44, Y1 - 9, "track 1") + q(44, Y2 - 9, "track 2") +
    C.wire([[XR, Y1], [XM, Y1], [XM, (Y1 + Y2) / 2 - MR]]) + C.wire([[XM, (Y1 + Y2) / 2 + MR], [XM, Y2], [XR, Y2]]) +
    C.node(XR, Y1) + C.node(XR, Y2) + meter(XM, (Y1 + Y2) / 2, "Ω") +
    q(130, 124, "continuity: no beep", { anchor: "middle" });
  return { w: 270, h: 140, body: s };
}
function tjSupply() {
  const TOP = 30, BOT = 124, X = 150;
  let s = C.rail(30, 220, TOP, { pos: true, label: "+5 V" }) + C.rail(30, 220, BOT) +
    C.node(X, TOP) + C.node(X, BOT) + C.wire([[X, TOP], [X, 77 - MR]], "sbd-pos") + C.wire([[X, 77 + MR], [X, BOT]]) +
    meter(X, 77, "V") + q(X + MR + 8, 82, "DCV 20, power on");
  return { w: 280, h: 150, body: s };
}
function tjLogic() {
  const TOP = 26, BOT = 196, XI = 90;
  const ic = C.icBlock(XI, 111, { w: 90, h: 100, name: "74HC00", top: [{ num: "14", at: .5 }], bottom: [{ num: "7", at: .5 }], right: [{ num: "3", at: .5 }] });
  let s = C.rail(30, 320, TOP, { pos: true }) + C.rail(30, 320, BOT) + ic.svg +
    C.wire([[XI, TOP], ic.at["14"]], "sbd-pos") + C.node(XI, TOP) + C.wire([ic.at["7"], [XI, BOT]]) + C.node(XI, BOT);
  const [px, py] = ic.at["3"];
  // the probe: a plain body, tip on pin 3, two LEDs (Hi lit red: logic 1), clips to the two rails
  const bx = px + 34, bw = 120, bh = 30;
  s += C.wire([[px, py], [px + 12, py]]) +
    `<path class="sbd-wire" d="M${px + 12} ${py} H${bx}"/>` +
    `<rect class="sbd-part" x="${bx}" y="${py - bh / 2}" width="${bw}" height="${bh}" rx="6"/>` +
    `<circle cx="${bx + 26}" cy="${py}" r="7" style="fill:#e53935;stroke:currentColor"/>` +
    `<circle class="sbd-part" cx="${bx + 52}" cy="${py}" r="7"/>` +
    q(bx + 26, py + bh / 2 + 16, "Hi", { anchor: "middle" }) + q(bx + 52, py + bh / 2 + 16, "Lo", { anchor: "middle" }) +
    q(bx + 60, py - bh / 2 - 8, "logic probe", { anchor: "middle" });
  const ex = bx + bw;
  s += C.wire([[ex, py - 6], [ex + 22, py - 6], [ex + 22, TOP]], "sbd-pos") + C.node(ex + 22, TOP) +
    C.wire([[ex, py + 6], [ex + 10, py + 6], [ex + 10, BOT]]) + C.node(ex + 10, BOT) +
    q(ex + 28, 70, "red clip") + q(ex + 16, 170, "black clip");
  return { w: 380, h: 224, body: s };
}

// simulation.html: an LED drawn reversed between the rails, the fault in the warm colour
function simFault() {
  const TOP = 26, BOT = 150, X = 150;
  const warm = svg => svg.replace(/class="(sbd-wire|sbd-part|sbd-parth|sbd-hair|sbd-thick)"/g, 'class="$1" style="stroke:#c2410c"')
    .replace(/class="sbd-node"/g, 'class="sbd-node" style="fill:#c2410c"');
  const s = C.rail(24, 276, TOP, { pos: true, label: "+V" }) + C.rail(24, 276, BOT) +
    C.node(X, TOP) + C.node(X, BOT) + C.wire([[X, TOP], [X, 40]], "sbd-pos") +
    C.res(X, 64, { dir: "v", span: 48 }) + q(X + 14, 68, "R 470 Ω") +
    warm(C.led(X, 112, { dir: "u", span: 48 })) + q(X - 16, 116, "LED", { anchor: "end" }) +
    C.wire([[X, 136], [X, BOT]]);
  return { w: 300, h: 172, body: s };
}
const FIGS = {
  // unit 1: quantities.html
  "q-ex1":   one({ supply: "+V", lab: "R", val: "4.7 kΩ", cur: "I = 2.0 mA", acr: "V = ?" }),
  "q-ex2":   one({ supply: "+5.0 V", lab: "R = ?", acr: "5.0 V", note: "P = 0.50 W" }),
  "q-wedo":  one({ supply: "+V", lab: "R", val: "2.0 kΩ", cur: "I = 3.0 mA", acr: "V = ?" }),
  "q-p2":    one({ supply: "+12 V", part: "lamp", lab: "lamp", cur: "I = 0.25 A", acr: "12 V" }),
  "q-q2":    one({ supply: "+V", val: "3.3 kΩ", cur: "I = 4.0 mA", acr: "V = ?" }),
  "q-q3":    one({ supply: "+5.0 V", lab: "heater", cur: "I = 0.20 A", acr: "5.0 V" }),
  "m-volt":  one({ supply: "+V", lab: "R", acr: "voltmeter" }),
  "m-amm":   one({ supply: "+V", lab: "R", cur: "ammeter" }),
  "m-ohm":   net({ series: ["R"], ask: "ohmmeter" }),
  // unit 1: resistor-networks.html
  "rn-series": net({ series: ["R_1", "R_2"], ask: "" }),
  "rn-par":    net({ par: ["R_1", "R_2"], ask: "" }),
  "rn-ex1":  net({ par: ["12 Ω", "4.0 Ω"] }),
  "rn-ex2":  net({ series: ["6.0 Ω"], par: ["12 Ω", "4.0 Ω"] }),
  "rn-ex3":  net({ series: ["6.0 Ω"], par: ["12 Ω", "4.0 Ω"], ends: ["+18 V", "0 V"], ask: "", amm: "I = ?" }),
  "rn-wedo": net({ par: ["20 Ω", "30 Ω"] }),
  "rn-p1":   net({ par: ["6.0 Ω", "6.0 Ω", "6.0 Ω"] }),
  "rn-q1":   net({ series: ["100 Ω", "100 Ω"] }),
  "rn-q2":   net({ par: ["12 Ω", "6.0 Ω"] }),
  // unit 2
  "vd-ex":   divider({ supply: "+12 V", top: resv("R_1", "3.0 kΩ"), bot: resv("R_2", "7.0 kΩ"),
                       mark: X => across(X + 56, 146, 206, "V_2 = ?", X) }),
  "vd-wedo": divider({ supply: "+10 V", top: resv("R_1", "6.0 kΩ"), bot: resv("R_2", "4.0 kΩ"),
                       mark: X => across(X + 56, 146, 206, "V_2 = ?", X) }),
  "vd-p2":   divider({ supply: "+5.0 V", top: resv("R_1", "4.0 kΩ"), bot: ldrv("LDR", "16 kΩ"),
                       mark: X => across(X + 92, 146, 206, "V_2 = ?", X) }),
  "vd-q1":   divider({ supply: "+9.0 V", top: resv("", "4.0 kΩ"), bot: resv("", "8.0 kΩ"),
                       mark: X => across(X + 56, 146, 206, "V = ?", X) }),
  "vd-q2":   divider({ supply: "+9.0 V", top: resv("", "2.0 kΩ"), bot: resv("R = ?", ""),
                       mark: X => across(X + 56, 146, 206, "6.0 V", X) }),
  "ts-p1":   sw({ boxes: true }),
  "ts-q1":   sw({}),
  "sim-fault": simFault(),
  "ts-q2":   sw({ vb: "V_b" }),
  // unit 3: magnetism-and-relays.html
  "mr-field":  field(),
  "mr-relay":  relayDrv({}),
  "mr-off":    relayMech(false),
  "mr-on":     relayMech(true),
  "mr-ex":     relayDrv({ input: "ldr", load: "motor", loadV: "12 V" }),
  "mr-nod":    relayDrv({ diode: false }),
  "mr-dev":    devBox({}),
  // unit 5: testing.html, the six testing jobs
  "tj-res":    net({ series: ["10 kΩ"], ask: "OHM 20k, power off" }),
  "tj-sw":     tjSwitch(),
  "tst-meters": tstMeters(),
  "tst-ohm":    tstOhm(),
  "tj-track":  tjTrack(),
  "tj-short":  tjShort(),
  "tj-supply": tjSupply(),
  "tj-logic":  tjLogic(),
  // unit 4: signals-and-capacitors.html, logic-gates.html
  "sc-ad":     scope2({ cyc: 4, peak: 2.5, label: "analogue" }, { cyc: 4, peak: 2.5, square: true, label: "digital" }),
  "sc-ex":     scopeFig({ cyc: 4, peak: 3 }),
  "sc-dials":  dials(),
  "sc-wedo":   scopeFig({ cyc: 2, peak: 2 }),
  "sc-p1":     scopeFig({ cyc: 5, peak: 3 }),
  "sc-q1":     scopeFig({ cyc: 5, peak: 2, square: true }),
  "sc-q2":     scopeFig({ cyc: 5, peak: 3 }),
  "sc-cap":    scope2({ cyc: 2, peak: 2.5, square: true, label: "small C: short timing" }, { cyc: 5, peak: 2.5, square: true, label: "big C: long timing" }),
  "sc-rc":     rcFig(),
  "lg-comb":   comb1(),
  "lg-blocks": greenhouse(),
  "lg-p1":     twoOut("and", "nor", ["X", "Y"]),
  "lg-half":   twoOut("xor", "and", ["S (sum)", "C (carry)"]),
  "lg-q":      unknownGate(),
  "ts-q3":   sw({}),
  "ts-q4":   sw({ fet: true }),
  // unit 5: op-amp-comparator.html
  "cmp-circ":  comparator({}),
  "cmp-ldr":   comparator({ sensor: "ldr" }),
  "cmp-box":   comparator({ sensor: "boxes", vals: false }),
  "cmp-yenka": comparator({ meters: ["1.2 V", "1.6 V"] }),
  "cmp-ts":    tsTher(),
  "cmp-p1":    opIn("5.0 V", "4.5 V"),
  "cmp-q1":    opIn("−", "+"),
  "cmp-q6":    opIn("1.6 V", "2.4 V"),
  "cmp-ex":    divider({ supply: "+12 V", top: resv("R_1", "10 kΩ"), bot: resv("R_2", "5.0 kΩ"),
                         mark: X => across(X + 56, 146, 206, "V_ref = ?", X) }),
  "cmp-p2":    divider({ supply: "+9.0 V", top: (x, y) => C.thermistor(x, y, { dir: "v", span: 60 }) + q(x - 44, y - 3, "TH1", { anchor: "end" }) + q(x - 44, y + 12, "6.0 kΩ", { anchor: "end" }),
                         bot: (x, y) => vres(x, y, { span: 60, label: "VR1", value: "3.0 kΩ" }),
                         mark: X => across(X + 56, 146, 206, "V_in = ?", X) }),
  "cmp-q4":    divider({ supply: "+6.0 V", top: resv("", "8.0 kΩ"), bot: resv("", "4.0 kΩ"),
                         mark: X => across(X + 56, 146, 206, "V = ?", X) }),
  // unit 5: 555-monostable.html
  "mono-circ": monostable({}),
  "mono-push": monostable({ trigger: "push" }),
  "mono-box":  monostable({ trigger: "push", boxes: true }),
  // unit 5: 555-astable.html
  "l2c-1":     l2c(1),
  "l2c-2":     l2c(2),
  "l2c-3":     l2c(3),
  "ast-circ":  astable({}),
  "ast-one":   astable({ leds: 1 }),
  "as-ex1":    astable({ leds: 1, note: "f = ?" }),
  "as-ex2":    astable({ leds: 1, r1: "1 kΩ", r2: "?", c: "47 µF", note: "T_s = 0.33 s" }),
  "as-wedo":   astable({ leds: 1, r1: "4.7 kΩ", r2: "47 kΩ", c: "10 µF", note: "f = ?" }),
  "as-pf":     astable({ leds: 1, r1: "", r2: "", c: "" }),
  "ast-sq":    scopeFig({ cyc: 5, mark: 3, peak: 2.5, square: true, label: "0.1 s for each square across" }),
  // unit 5: 555-bistable.html
  "bs-circ":   bistable()
};

/* ---------------------------------------------------- symbols and footprints */
/* The symbol tables: each approved symbol as it stands (copied from the papers, teacher approved
   17 Dec 2026), at the one circuit scale, in a box of its own size. */
const sbox = nm => C.symbolBox(nm);
// The zig-zag has no box to hide the wire behind it, so the lead stops at each end: a line through it is a short.
function zbox(nm) {
  const b = C.symbolBox(nm);
  const zig = [...b.body.matchAll(/ d="(M[^"]+)"/g)].map(m => m[1]).find(d => (d.match(/L/g) || []).length >= 10);
  const xs = zig.match(/[ML]([\d.]+)/g).map(v => +v.slice(1)), x1 = Math.min(...xs), x2 = Math.max(...xs);
  let seen = false;
  const body = b.body.replace(/<path class="sbd-wire" d="M([\d.]+) ([\d.]+) L([\d.]+) \2"\/>/g, (m, a, y, z) => {
    if (seen) return "";
    seen = true;
    return `<path class="sbd-wire" d="M${a} ${y} L${x1} ${y} M${x2} ${y} L${z} ${y}"/>`;
  });
  return { w: b.w, h: b.h, body };
}
// two wires that cross and do not join: straight lines, no dot (British Standard; teacher, 25 Dec 2026, in place of the papers' hop)
function crossing() {
  const b = C.symbolBox("cross"), x = b.w / 2, y = b.h / 2;
  return { w: b.w, h: b.h, body: C.wire([[x, 3], [x, b.h - 3]]) + C.wire([[3, y], [b.w - 3, y]]) };
}
const meterBox = letter => { const b = C.symbolBox("vm"); return { w: b.w, h: b.h, body: b.body.replace(">V</text>", `>${letter}</text>`) }; };
// a transistor with its terminal letters beside the lead ends
function lettered(nm, L) {
  const b = C.symbolBox(nm, 14);
  let t = "";
  for (const k in L) {
    const [x, y] = b.at[k];
    const left = x < b.w / 2;
    t += q(left ? x + 2 : x + 5, left ? y - 5 : (y < b.h / 2 ? y + 9 : y - 2), L[k], { anchor: "start" });
  }
  return { w: b.w, h: b.h, body: b.body + t };
}
// a terminal is the papers' supply terminal with its label left off (approved sheet: "Terminal", 2026 Q7)
C.SYM.term = Object.assign({}, C.SYM.dcsup, { t: [] });
const SYM = {
  res: sbox("res"), vres: sbox("vres"), ldr: sbox("ldr"), ther: sbox("ther"), led: sbox("led"),
  npn: lettered("npn", { b: "b", c: "c", e: "e" }), pnp: lettered("pnp", { b: "b", c: "c", e: "e" }),
  fet: lettered("fet", { g: "g", d: "d", s: "s" }), lamp: sbox("lamp"), sw: sbox("sw"), vm: sbox("vm"), am: sbox("am"), relay: sbox("relay"),
  sol: sbox("sol"), motor: sbox("motor"), buzz: sbox("buzz"), diode: sbox("diode"), cap: sbox("cap"), ecap: sbox("ecap"),
  "g-and": sbox("and"), "g-or": sbox("or"), "g-not": sbox("not"), "g-nand": sbox("nand"), "g-nor": sbox("nor"), "g-xor": sbox("xor"),
  "i-and": sbox("i-and"), "i-or": sbox("i-or"), "i-not": sbox("i-not"), "i-nand": sbox("i-nand"), "i-nor": sbox("i-nor"), "i-xor": sbox("i-xor"),
  om: meterBox("Ω"),
  ic555: sbox("ic555"),
  opamp: sbox("opamp"), spdt: sbox("spdt"), push: sbox("push"),
  // the symbols page (5a): every approved symbol, ANSI drawings included
  cell: sbox("cell"), battery: sbox("battery"), dcsup: sbox("dcsup"), rail0: sbox("rail0"), earth: sbox("earth"),
  spk: sbox("spk"), fuse: sbox("fuse"), junc: sbox("junc"), cross: crossing(), plug: sbox("plug"), term: sbox("term"),
  "a-res": zbox("a-res"), "a-vres": zbox("a-vres"), "a-ldr": zbox("a-ldr"), "a-ther": zbox("a-ther"),
  "a-ecap": sbox("a-ecap"), "a-fuse": sbox("a-fuse")
};
// Two- and three-leg parts are turned across the tracks: with every leg in one track the part is shorted.
const FP = {
  res:  { footprint: "res-4", rot: 90 },
  vres: { footprint: "pot-3", rot: 90 },
  ldr:  { footprint: "ldr-3", rot: 90 },
  ther: { footprint: "ther-3", rot: 90 },
  led:  { footprint: "led-2", rot: 90 },
  npn:  { footprint: "npn-can" },
  fet:  { footprint: "mosfet-92", rot: 90 },
  buzz: { footprint: "buzzer-2", rot: 90 },
  diode: { footprint: "diode-4", rot: 90 },
  cap:  { footprint: "cap-2", rot: 90 },
  ecap: { footprint: "ecap-2", rot: 90 },
  ic8:  { footprint: "dip-8", id: " " },
  spdt: { footprint: "spdt-3", rot: 90 },
  push: { footprint: "button-4" }
};

/* ---------------------------------------------------------------- write */
const check = process.argv.includes("--check");
let bad = 0;
function put(rel, text) {
  const file = join(ROOT, rel);
  if (check) {
    if (!existsSync(file) || readFileSync(file, "utf8") !== text) { bad++; console.error(`STALE ${rel}`); }
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const svg = (f, cls) => `<svg class="${cls}" viewBox="0 0 ${f.w} ${f.h}" aria-hidden="true" focusable="false">${f.body}</svg>\n`;
for (const [id, f] of Object.entries(FIGS)) put(`_includes/elec-figs/${id}.svg`, svg(f, "efig-svg"));
// symbols carry their own size (--w), so every table draws them at one scale (elec-learn.css), never stretched to the cell
for (const [id, f] of Object.entries(SYM))
  put(`_includes/elec-figs/sym-${id}.svg`, svg(f, "esym-svg").replace("<svg ", `<svg style="--w:${f.w}" `));
for (const [id, o] of Object.entries(FP)) {
  const s = R.renderPart(Object.assign({ board: "34-0410" }, o));
  if (!s) { bad++; console.error(`FAIL footprint ${o.footprint}`); continue; }
  put(`_includes/elec-figs/fp-${id}.svg`,
      s.replace(/<title>[^<]*<\/title>/, "").replace(/ role="img"/, ' aria-hidden="true" focusable="false" class="efp-svg"')
       .replace(/ width="\d+(\.\d+)?" height="\d+(\.\d+)?"/, "")
       .replace(/<svg ([^>]*viewBox="\S+ \S+ (\S+) )/, (m, a, w) => `<svg style="--w:${w}" ${a}`) + "\n");
}
put("assets/css/sbd-figs.css",
    "/* Generated by tools/generators/elec-pairs/figures.mjs from the stripboard engine's styles. Do not edit. */\n" +
    String(R.STYLE).trim() + "\n");
if (bad) { console.error(`${bad} problem(s)`); process.exit(1); }
console.log(check ? "figures up to date" : `wrote ${Object.keys(FIGS).length} circuits, ${Object.keys(SYM).length} symbols, ${Object.keys(FP).length} footprints`);
