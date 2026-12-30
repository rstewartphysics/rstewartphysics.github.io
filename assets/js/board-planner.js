/* Plan Stripboard: the screen (classes/electronics/board-planner-beta.html).
   The engine does the electronics: SBD.project.build / check / netList and SBD.projectRender,
   from assets/js/stripboard.js + stripboard-project.js.  This file only shows what they return. */
(function () {
  "use strict";
  /* Learn Stripboard (learn-stripboard.js) sets window.PL_LESSON before this file loads.  The board, the tools and the
     keys are then the planner's own; the lesson brings the Components list, the tabs and the right panel, and keeps
     the pupil's work.  With no lesson, every test of LESSON below is false and this is the planner. */
  var LESSON = window.PL_LESSON || null;
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  /* The board type is one line in the page: window.PL_BOARD = "breadboard".  With no line it is stripboard.  Everything a
     pupil reads that names the board is in WORDS, one column for each type.  The rest of this file is shared. */
  var BREAD = window.PL_BOARD === "breadboard", SP = SBD.project;
  /* The switch is check_my_board in _config.yml.  Off: the planners have no button, panel or words for it.  The Learn pages have their own check. */
  var CHECK_MY_BOARD = document.body.hasAttribute("data-check-my-board");
  var NOT_CHECKED = 'This planner does not check your circuit yet. Do the <a href="/classes/electronics/testing.html#before">short check</a> and the <a href="/classes/electronics/testing.html#j5">voltage check</a> on your board before you use it.';
  var BBS = BREAD ? { 30: SP.boardFor("breadboard", 14, 30), 63: SP.boardFor("breadboard", 14, 63) } : null, BB = BREAD ? BBS[30] : null;
  var WORDS = {
    stripboard: {
      tool: "Plan Stripboard", file: "Plan Stripboard", other: "This file is a breadboard project. Open it in Plan Breadboard.",
      link: "link", Link: "Link", linkWire: "link wire", LinkWire: "Link wire", linksTab: "Links and cuts", linksPrint: "Links, cuts, connections and wires",
      hw: function (r) { return r; }, hole: function (r) { return "hole " + r; }, Hole: function (r) { return "Hole " + r; },
      net: function (r) { return "Track " + r.replace(/\d+$/, ""); }, thisNet: "this track", netPicked: "Track you picked", netTab: "The track you picked joins this board too", picked: "Track picked.",
      size: function (b) { return b.rows + " tracks by " + b.cols + " holes"; }, chip: function (b) { return b.rows + " x " + b.cols; }, side: ", component side",
      noFit: "It does not fit there. It would hang off the edge of the board.", offEdge: " would hang off the edge of the board.",
      oneWay: " only works one way round on stripboard, so it cannot be turned.",
      tpWhere: "A test point goes in an empty hole on the track you want to test.", tpPick: "Test point. Pick an empty hole on the track you want to test.",
      ecap: "Check the track it is on.", mm: function (b) { return [b.cols * 2.54, b.rows * 2.54]; }, printSide: "Component side. ",
      example: "Open the example to see a finished project with four boards.", oldNote: ""
    },
    breadboard: {
      tool: "Plan Breadboard", file: "Breadboard Planner", other: "This file is a stripboard project. Open it in Plan Stripboard.",
      link: "jumper wire", Link: "Jumper wire", linkWire: "jumper wire", LinkWire: "Jumper wire", linksTab: "Jumper wires", linksPrint: "Jumper wires, connections and wires between boards",
      hw: function (r) { return SP.holeWords(BB, r); }, hole: function (r) { var w = SP.holeWords(BB, r); return / /.test(w) ? "the " + w.replace(/ (\d+)$/, ", column $1") : "hole " + w; }, Hole: function (r) { return cap(W.hole(r)); },
      net: function (r) { return cap(SP.netWords(BB, r).replace(/^the /, "")); }, thisNet: "it", netPicked: "Holes you picked", netTab: "The holes you picked join this board too", picked: "Joined holes picked.",
      size: function (b) { return (b.cols > 30 ? "Full" : "Half") + " board, " + b.cols + " columns"; }, chip: function (b) { return b.cols > 30 ? "full" : "half"; }, side: "",
      noFit: "It does not fit there. A leg would miss the holes.", offEdge: " does not fit there. A leg would miss the holes.",
      oneWay: " only works one way round on a breadboard, so it cannot be turned.",
      tpWhere: "A test point goes in an empty hole in the column or rail you want to test.", tpPick: "Test point. Pick an empty hole in the column or rail you want to test.",
      ecap: "Check the column it is in.", mm: function (b) { return [(b.cols * P + 52) * 2.54 / P, (18 * P + 24) * 2.54 / P]; }, printSide: "",
      example: "Open the example to see a finished board.", oldNote: "Row a is now at the bottom, as it is on a real board, so the holes have new names."
    }
  };
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  var W = WORDS[BREAD ? "breadboard" : "stripboard"];

  var EXAMPLE = BREAD ? "/assets/boards/planner/breadboard-light-alarm.json" : "/assets/boards/planner/light-alarm.json";
  var MAX_BOARDS = 4, MAX_TRACKS = 26, ZMIN = 0.4, ZMAX = 2, ZOPEN_MAX = 1.5, ZOPEN_MIN = LESSON || BREAD ? 0.6 : 0.85, UNDO_MAX = 50;
  var PARTS = window.PL_PARTS, P = SBD.projectRender.P || 24;
  var COLOURS = ["red", "black", "blue", "green", "yellow", "orange", "purple", "pink", "brown", "grey", "white"];
  var state = { proj: null, model: null, board: 1, view: "board", zoom: 1, w: 0, h: 0,
                tool: null, sel: null, cur: null, ghost: null, undo: [], redo: [], msg: "", lastType: {}, linkColour: "blue" };

  /* ------------------------------------------------------------ Components list
     [symbol key, name, types, other names].  The symbol is the approved circuit symbol
     (SBD.circuit.symbol).  Parts the engine has no thumbnail for use EXTRA below: the approved
     shapes where one fits, and two drawn in the same style (teacher, 20 Dec 2026: "If a circuit
     symbol is appropriate add it in, or draw one").  PL.drawn names the two drawn ones. */
  var GROUPS = [
    ["Supply", [["pos", "+V supply lead", "", "power, pad"], ["neg", "0 V supply lead", "", "ground, power, pad"], ["x-battery", "Battery", "3 types", "power, PP3, AA"], ["x-supply", "Bench supply", "", "power"], ["fuse", "Fuse", "2 types"]]],
    ["Input devices", [["ldr", "LDR", "2 types", "light sensor, light-dependent resistor"], ["ther", "Thermistor", "", "temperature sensor, heat, NTC"],
      ["sw", "Slide switch", "", "SPDT"], ["x-push", "Push switch, board", "", "button, tactile"], ["x-spst", "Toggle switch", "", "SPST, on/off switch"],
      ["x-push", "Push-to-make, panel"], ["x-ptb", "Push-to-break, panel"]]],
    ["Process", [["tr", "npn transistor", "3 types", "BC108, BC109, BFY51, BC547, transistor"], ["fet", "MOSFET", "4 types", "2N7000, IRF520, IRL540, transistor"],
      ["7400", "7400 NAND", "", "NAND gate, logic gate, chip, IC"], ["7402", "7402 NOR", "", "NOR gate, logic gate, chip, IC"], ["7404", "7404 NOT", "", "NOT gate, inverter, logic gate, chip, IC"],
      ["7408", "7408 AND", "", "AND gate, logic gate, chip, IC"], ["7432", "7432 OR", "", "OR gate, logic gate, chip, IC"], ["7486", "7486 XOR", "", "XOR gate, logic gate, chip, IC"],
      ["555", "555 timer", "", "timer, NE555, chip, IC"], ["741", "741 op-amp", "", "op amp, opamp, comparator, chip, IC"]]],
    ["Output devices", [["led", "LED", "3 mm, 5 mm"], ["led", "Multi-colour LED", "4 types", "RGB, bi-colour"], ["buz", "Buzzer", "2 types"], ["lp", "Lamp", "", "bulb"],
      ["mot", "Motor"], ["sol", "Solenoid"], ["rly", "Relay"], ["spk", "Loudspeaker", "", "speaker"]]],
    ["Resistors, diodes, capacitors", [["res", "Resistor"], ["pot", "Preset", "4 types", "pot, VR, trimmer, variable resistor"],
      ["pot", "Rotary potentiometer", "", "pot, VR, variable resistor, knob"], ["dio", "Diode 1N4001", "", "diode"],
      ["cap", "Capacitor", "", "cap, ceramic"], ["ecap", "Electrolytic capacitor", "", "cap, electrolytic"]]],
    ["Connectors", [["tb", "Screw terminal", "2-way, 3-way"], ["x-pad", "Wire pad", "", "wire, flying lead"], ["tb", "Terminal strip", "1 to 12 ways", "connector block, choc block"], ["x-tp", "Test point", "", "TP, probe, meter"]]]
  ];
  if (BREAD) GROUPS.forEach(function (g) {              // only what a breadboard takes, with the number of types it has
    g[1] = g[1].filter(function (p) { return !!PARTS[p[1]]; });
    g[1].forEach(function (p) { var n = PARTS[p[1]].types.length; if (/^\d+ types$/.test(p[2] || "")) p[2] = n > 1 ? n + " types" : ""; });
  });
  var used = false;                       // the short list is only "Recently used" once something has been used
  var RECENT = ["Resistor", "LED", "Diode 1N4001", "npn transistor", "Preset", "555 timer"];
  var SYM_SCALE = 0.62;                       // one scale for every symbol, so their sizes compare as they do in a circuit
  var C = SBD.circuit, drawn = ["Bench supply", "Push-to-break, panel", "Test point"];
  /* one terminal as the papers draw a supply rail: a small circle and its lead */
  function terminal(y, label) {
    return '<circle class="sbd-wire" cx="-10" cy="' + y + '" r="3.92"/><polyline class="sbd-wire" points="-6.08,' + y + " 16," + y + '"/>' +
      (label ? '<text class="sbd-sym" x="-18" y="' + (y + 4.5) + '" font-size="13.6" text-anchor="end">' + label + "</text>" : "");
  }
  var PUSH = C.push(0, 0, {});
  var EXTRA = {
    "555":       { w: 100, h: 136, d: function () { return SBD.timer555(0, 0).svg.replace(/class="sbd-wire"/g, 'class="sbd-wire" style="stroke-width:2.4"'); } },      // drawn small, so its lines are thickened to match the rest
    "x-battery": { w: 72, h: 34, d: function () { return '<g transform="translate(0 2.9)">' + C.put("battery", { x: 0, y: 0 }).svg + "</g>"; } },
    "x-push":    { w: 64, h: 30, d: function () { return '<g transform="translate(0 -5.5)">' + PUSH + "</g>"; } },
    "x-spst":    { w: 64, h: 26, d: function () { return '<g transform="translate(0 4)">' + C.sw(0, 0, {}) + "</g>"; } },
    "x-tp":      { w: 72, h: 18, d: function () { return '<g transform="translate(14 0)">' + terminal(0, "TP") + "</g>"; } },
    "x-pad":     { w: 40, h: 16, d: function () { return '<g transform="translate(-3 0)">' + terminal(0) + "</g>"; } },
    "x-supply":  { w: 64, h: 40, d: function () { return '<g transform="translate(8 0)">' + terminal(-10, "+") + terminal(10, "\u2212") + "</g>"; } },
    /* push-to-break: the push switch with its bar resting on the two contacts, on the far side from the button */
    "x-ptb":     { w: 64, h: 30, d: function () { return '<g transform="translate(0 -5.5)">' +
        PUSH.replace('d="M10.68 10.01 L-12.08 10.01"', 'd="M10.68 -3.92 L-12.08 -3.92"').replace('d="M-0.69 9.5 L-0.69 14.99"', 'd="M-0.69 -3.92 L-0.69 14.99"') + "</g>"; } }
  };

  /* A symbol never draws outside its box: one too tall or too wide at the shared scale is shrunk to fit
     (the 555 and the transistor sat on their labels; teacher, 22 Dec 2026). */
  function sym(key, scale, maxH, maxW) {
    var x = EXTRA[key], s = x
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-x.w / 2) + " " + (-x.h / 2) + " " + x.w + " " + x.h + '" width="' + x.w + '" height="' + x.h + '" aria-hidden="true" focusable="false">' + x.d() + "</svg>"
      : key ? C.symbol({ key: key }) : "";
    if (!s) return '<span class="sym none"></span>';
    var k = scale || SYM_SCALE;
    s = s.replace(/ width="([\d.]+)" height="([\d.]+)"/, function (_, w, h) { k = Math.min(k, (maxH || 40) / h, (maxW || 58) / w);
           return ' width="' + (w * k).toFixed(1) + '" height="' + (h * k).toFixed(1) + '"'; })
         .replace(/<title>[^<]*<\/title>/, "");
    return '<span class="sym">' + s + "</span>";
  }
  function pressed(name) { return !!(state.tool && state.tool.name === name); }
  function find(name) { var hit = null; GROUPS.forEach(function (g) { g[1].forEach(function (p) { if (p[1] === name) hit = p; }); }); return hit; }
  function row(p, aka) {
    return '<li><button type="button" data-part="' + esc(p[1]) + '" aria-pressed="' + pressed(p[1]) + '">' + sym(p[0]) + "<span>" + esc(p[1]) +
      (aka && p[3] ? '<span class="aka">Also: ' + esc(p[3]) + "</span>" : "") + "</span>" + (p[2] ? '<span class="types">' + esc(p[2]) + "</span>" : "") + "</button></li>";
  }
  function paletteBody(q) {
    q = (q || "").trim().toLowerCase();
    if (q) {
      // the start of a word counts, so "ic" finds chips and not "ceramic"; "op-amp" and "op amp" are one word
      var hits = [], plain = function (t) { return " " + t.toLowerCase().replace(/[^a-z0-9+/.]+/g, " "); }, qp = plain(q).replace(/ $/, "");
      GROUPS.forEach(function (g) { g[1].forEach(function (p) { if (plain(p[1] + " " + (p[3] || "") + " " + g[0]).indexOf(qp) >= 0) hits.push(p); }); });
      // the name itself first, then its other names, then its group
      var rank = function (p) { var n = plain(p[1]).indexOf(qp); return !n ? 0 : n > 0 ? 1 : plain(p[3] || "").indexOf(qp) >= 0 ? 2 : 3; };
      hits = hits.map(function (p, i) { return [rank(p), i, p]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      return '<p class="sub" role="status">' + hits.length + ' found for "' + esc(q) + '"</p>' +
        (hits.length ? '<ul class="results">' + hits.map(function (p) { return row(p, true); }).join("") + "</ul>"
                     : '<p class="nomatch">Try another word, or open a group.</p>');
    }
    var open = paletteBody.open || null;
    return '<p class="sub">' + (used ? "Recently used" : "Used most") + '</p><div class="recent">' + RECENT.map(function (n) { var p = find(n);
        return '<button type="button" data-part="' + esc(p[1]) + '" aria-pressed="' + pressed(p[1]) + '">' + sym(p[0], 0.5, 28, 64) + "<span>" + esc(p[1].replace(" 1N4001", "")) + "</span></button>"; }).join("") + "</div>" +
      '<p class="sub">All components</p>' + GROUPS.map(function (g) { var on = g[0] === open;
        return '<div class="grp"' + (on ? " data-open" : "") + '><button type="button" aria-expanded="' + on + '">' + esc(g[0]) + ic("chev") + "</button><ul>" +
          g[1].map(function (p) { return row(p); }).join("") + "</ul></div>"; }).join("");
  }
  function palette() {
    var pal = $("palpanel");
    if (!LESSON) pal.innerHTML = '<div class="search"><input type="search" id="pl-search" placeholder="Search components" aria-label="Search components" autocomplete="off"></div><div id="pl-palbody"></div>';
    if (!LESSON) $("pl-palbody").innerHTML = paletteBody("");
    if (!LESSON) $("pl-search").addEventListener("input", function (e) { $("pl-palbody").innerHTML = paletteBody(e.target.value); });
    if (!LESSON) $("pl-search").addEventListener("keydown", function (e) {
      var top = e.key === "Enter" && e.target.value.trim() && $("pl-palbody").querySelector(".results [data-part]"); if (!top) return;
      e.preventDefault(); startPlace(top.dataset.part); if (state.tool) toBoard();
    });
    pal.addEventListener("click", function (e) {
      var pb = e.target.closest("[data-part]");
      if (pb) { if (dragged) return; startPlace(pb.dataset.part); if (!e.detail && state.tool) toBoard(); return; }      // picked by keyboard: the arrow keys work at once
      var b = e.target.closest(".grp > button"); if (!b) return;
      var g = b.parentNode, on = !g.hasAttribute("data-open");
      if (on) g.setAttribute("data-open", ""); else g.removeAttribute("data-open");
      paletteBody.open = on ? b.textContent : null;
      b.setAttribute("aria-expanded", on);
    });
    /* With a mouse a component can be dragged from the list.  A finger scrolls the list, so there it is pick, then pick. */
    pal.addEventListener("pointerdown", function (e) {
      var pb = e.target.closest("[data-part]"); if (!pb || e.button || e.pointerType === "touch") return;
      var x0 = e.clientX, y0 = e.clientY, on = false;
      var move = function (m) {
        if (!on && Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) > 8) { on = true; if (!pressed(pb.dataset.part)) startPlace(pb.dataset.part); }
      };
      var up = function (u) {
        window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        if (!on) return;
        dragged = true; setTimeout(function () { dragged = false; }, 0);
        var over = document.elementFromPoint(u.clientX, u.clientY), h = over && $("pl-board").contains(over) ? holeAt(u) : null;
        if (h && state.tool) toolClick(h, hits()[hid(h)]);
      };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    });
    pal.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }

  function markPalette() {
    if (LESSON && state.proj) put($("palpanel"), LESSON.palette());
    [].forEach.call($("palpanel").querySelectorAll("[data-part]"), function (b) { b.setAttribute("aria-pressed", pressed(b.dataset.part)); });
    [].forEach.call(document.querySelectorAll(".lcb"), function (b) { b.setAttribute("aria-pressed", !!(state.tool && state.tool.t === b.dataset.t)); });
  }

  /* written only when it changes, so the button in use keeps the keyboard */
  function put(el, html) { html = LESSON.words(html); if (el.lessonHtml !== html) { el.innerHTML = html; el.lessonHtml = html; } }
  function toDetails() { if (!LESSON) state.ptab = "details"; }      // a lesson has no Details tab: what is picked is said above the board

  state.ptab = LESSON ? "task" : "details"; state.ltab = "parts"; state.side = "top"; state.checked = null; state.renaming = false; state.tcache = {};

  /* ------------------------------------------------------------ project */
  function emptyProject() {
    return { app: "board-planner", v: 1, title: "", name: "", boardType: BREAD ? "breadboard" : "stripboard", supply: null,
             boards: [newBoard(1)], strips: [], wires: [], netNames: {} };
  }
  function newBoard(n) { return { name: "Board " + n, size: BREAD ? { tracks: 14, holes: 30 } : { tracks: 9, holes: 25 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }; }
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  function isEmpty() { return !state.proj.boards.some(function (b) { return b.parts.length || (b.offBoard || []).length || b.links.length || b.cuts.length || (b.testpoints || []).length; }); }
  function setProject(proj, keep) {
    linkNumbers(proj); state.proj = proj; state.model = SBD.project.build(proj);
    state.board = Math.min(state.board, state.model.boards.length) || 1;
    if (!keep) { state.view = "board"; state.tool = null; state.sel = null; state.undo = []; state.redo = []; state.msg = ""; state.side = "top"; state.checked = null; toDetails(); }
    render(keep);
  }
  function B() { return state.model.boards[state.board - 1]; }
  function pb(proj) { return (proj || state.proj).boards[state.board - 1]; }
  var tidy = function (m) { return String(m).replace(/\b([A-Za-z]+\d+)\.[\w+\u2212-]+/g, "$1").replace(/\s*\u2014\s*/g, ". ").replace(/\.\s+([a-z])/g, function (_, c) { return ". " + c.toUpperCase(); }); };

  /* Every change goes through here: it is made on a copy, the engine builds the copy, and the
     change is kept only if the engine finds nothing it cannot build (two things in one hole, a
     part off the edge).  post() may then set colours from the nets the engine found. */
  function tryEdit(fn, post) {
    if (LESSON && LESSON.locked) return { ok: false, msg: LESSON.locked };
    var p = clone(state.proj), m, r = fn(p);
    if (r === false || typeof r === "string") return { ok: false, msg: r || "" };
    if (LESSON && (r = LESSON.veto(p))) return { ok: false, msg: r };
    strips(p); linkNumbers(p);
    var clash = tpClash(p); if (clash) return { ok: false, msg: clash };
    try { m = SBD.project.build(p); } catch (e) { return { ok: false, msg: "That does not fit there." }; }
    if (m.errors.length > state.model.errors.length) return { ok: false, msg: tidy(m.errors[m.errors.length - 1].msg) };
    var had = {}; SBD.project.linkFaults(state.model).forEach(function (f) { had[f.key] = 1; });
    var worse = SBD.project.linkFaults(m).filter(function (f) { return !had[f.key]; })[0];
    if (worse) return { ok: false, msg: worse.text };
    if (post && post(p, m)) m = SBD.project.build(p);
    return { ok: true, proj: p, model: m };
  }
  function commit(r) {
    state.undo.push({ proj: JSON.stringify(state.proj), board: state.board });
    if (state.undo.length > UNDO_MAX) state.undo.shift();
    state.redo = []; state.proj = r.proj; state.model = r.model; state.msg = ""; state.marks = null;
  }
  function apply(fn, post) {
    var r = tryEdit(fn, post);
    if (!r.ok) { say(r.msg || "That does not fit there."); return false; }
    commit(r); render(true); return true;
  }
  function step(from, to) {
    if (!from.length) return;
    var s = from.pop();
    to.push({ proj: JSON.stringify(state.proj), board: state.board });
    var sel = state.sel, was = state.board;
    state.marks = null; state.proj = JSON.parse(s.proj); state.model = SBD.project.build(state.proj);
    state.board = Math.min(s.board, state.proj.boards.length); state.view = "board"; state.tool = null; state.sel = null; state.msg = "";
    var f = sel && (sel.t === "part" || sel.t === "off") && findPart(state.proj, sel.id);      // what was picked stays picked if it is still there
    if (f && f.bi === state.board - 1 && was === state.board) state.sel = { t: f.off ? "off" : "part", id: sel.id };
    markPalette(); render(true);
  }
  function say(msg, good) { state.msg = msg; state.good = !!good; hint(); }

  /* A test point is a bare pin in a hole of its own.  The engine does not place it, so the page checks its hole. */
  function tpClash(p) {
    var msg = "";
    p.boards.forEach(function (b) {
      if (msg || !(b.testpoints || []).length) return;
      var used = {};
      b.parts.forEach(function (x) { cellsFor(x, b).pins.forEach(function (q) { used[hid(q.hole)] = x.id; }); });
      (b.offBoard || []).forEach(function (o) { o.leads.forEach(function (l) { if (l.at) used[hid(parse(l.at))] = o.id; }); });
      b.links.forEach(function (l) { used[hid(parse(l.a))] = used[hid(parse(l.b))] = "a " + W.linkWire; });
      b.cuts.forEach(function (c) { used[hid(parse(c))] = "a track cut"; });
      b.testpoints.forEach(function (t) {
        var h = parse(t.at);
        var sz = Array.isArray(b.size) ? { tracks: b.size[0], holes: b.size[1] } : b.size;
        if (h.r >= sz.tracks || h.c > sz.holes || (BREAD && !SBD.isHole(BBS[sz.holes] || BB, h))) msg = "Test point " + t.id + " would be off the board. Move or delete it first.";
        else if (used[hid(h)]) msg = "Test point " + t.id + " is in " + W.hole(t.at) + ". That hole cannot take " + used[hid(h)] + " as well.";
      });
    });
    return msg;
  }
  /* Every link has a number, for the wiring schedule.  A new one takes the lowest number that is free, so a number
     written on paper never moves on to another link. */
  function linkNumbers(p) {
    var taken = {}, free = 1;
    p.boards.forEach(function (b) { b.links.forEach(function (l) { if (!(l.n > 0) || taken[l.n]) delete l.n; else taken[l.n] = 1; }); });
    p.boards.forEach(function (b) { b.links.forEach(function (l) { if (l.n) return; while (taken[free]) free++; l.n = free; taken[free] = 1; }); });
  }
  function lowest(list) { var n = 1; while (list.indexOf(n) >= 0) n++; return n; }
  function allTps(p) { var out = []; p.boards.forEach(function (b, bi) { (b.testpoints || []).forEach(function (t, i) { out.push({ t: t, b: b, bi: bi, i: i }); }); }); return out; }
  function findTp(p, id) { return allTps(p).filter(function (e) { return e.t.id === id; })[0] || null; }

  /* ids */
  function allIds(p) {
    var ids = [];
    p.boards.forEach(function (b) { b.parts.forEach(function (x) { ids.push(x.id); }); (b.offBoard || []).forEach(function (x) { ids.push(x.id); }); });
    (p.strips || []).forEach(function (s) { ids.push(s.id); });
    return ids;
  }
  function nextId(p, pre, taken) {
    var n = 0, re = new RegExp("^" + pre + "(\\d+)$");
    allIds(p).concat(taken || []).forEach(function (id) { var m = re.exec(id); if (m) n = Math.max(n, +m[1]); });
    return pre + (n + 1);
  }
  function findPart(p, id) {
    var hit = null;
    p.boards.forEach(function (b, bi) {
      b.parts.forEach(function (x, i) { if (x.id === id) hit = { b: b, bi: bi, list: b.parts, i: i, x: x, off: false }; });
      (b.offBoard || []).forEach(function (x, i) { if (x.id === id) hit = { b: b, bi: bi, list: b.offBoard, i: i, x: x, off: true }; });
    });
    return hit;
  }
  /* The white strips between boards are worked out from the wires: one strip for each pair of
     boards, one way for each wire. */
  function strips(p) {
    var used = {}, groups = {}, order = [], out = [];
    p.boards.forEach(function (b) { (b.offBoard || []).forEach(function (o) { used[o.id] = 1; }); });
    var boardOf = function (pin) { var f = findPart(p, String(pin).split(".")[0]); return f ? f.bi : -1; };
    p.wires.forEach(function (w) {
      var a = boardOf(w.from), c = boardOf(w.to), k = Math.min(a, c) + "-" + Math.max(a, c);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(w);
    });
    var n = 0;
    order.forEach(function (k) {
      for (var i = 0; i < groups[k].length; i += 12) {
        var ws = groups[k].slice(i, i + 12), id;
        do { id = "TB" + (++n); } while (used[id]);
        out.push({ id: id, kind: "terminal-strip", value: ws.length + "-way", ways: ws.length });
        ws.forEach(function (w, j) { w.via = id + "." + (j + 1); });
      }
    });
    p.strips = out;
  }

  /* ------------------------------------------------------------ what is where */
  var FP = SBD.FOOTPRINTS, hid = SBD.hid, ref = SBD.ref, parse = SBD.parseRef;
  function cellsFor(x, b) { return SBD.cellsOf(FP[x.footprint], parse(x.at), x.rot || 0, BREAD ? BBS[(b || pb()).size.holes] || BB : null); }
  /* A stripboard's rows are one pitch apart.  A breadboard has its channel and the gaps beside its rails. */
  function rowY(r) { return (BREAD ? BB.rowY[r] : r) * P; }
  function rowAt(y) { return BREAD ? BB.rowY.indexOf(y) : y; }
  /* the next hole that way, over the channel and the gaps in a rail; the same hole if there is none */
  function stepHole(h, dr, dc) {
    if (!BREAD) return { r: Math.max(0, Math.min(B().rows - 1, h.r + dr)), c: Math.max(1, Math.min(B().cols, h.c + dc)) };
    for (var k = 1; k < 5; k++) for (var j = 0; j < (dr ? 3 : 1); j++) {
      var n = { r: h.r + dr * k, c: h.c + dc * k + [0, -1, 1][j] }; if (inBoard(n)) return n;
    }
    return h;
  }
  function hits() {
    var map = {}, b = pb();
    b.parts.forEach(function (x) {
      var c = cellsFor(x);
      if (BREAD) c.pins = c.pins.filter(function (q) { return q.hole.r >= 0; });
      c.pins.forEach(function (q) { map[hid(q.hole)] = { t: "part", id: x.id, pin: true }; });
      c.body.forEach(function (h) { if (!map[hid(h)]) map[hid(h)] = { t: "part", id: x.id }; });
    });
    (b.offBoard || []).forEach(function (o) { o.leads.forEach(function (l) { if (l.at) map[hid(parse(l.at))] = { t: "off", id: o.id, pin: l.pin }; }); });
    b.links.forEach(function (l, i) { map[hid(parse(l.a))] = { t: "link", i: i }; map[hid(parse(l.b))] = { t: "link", i: i }; });
    b.cuts.forEach(function (c) { map[hid(parse(c))] = { t: "cut", ref: c }; });
    (b.testpoints || []).forEach(function (t) { map[hid(parse(t.at))] = { t: "tp", id: t.id }; });
    return map;
  }
  function inBoard(h) { return BREAD ? SBD.isHole(B().board, h) : h.r >= 0 && h.r < B().rows && h.c >= 1 && h.c <= B().cols; }
  /* where a part goes so that its first leg is in hole h */
  function atFor(fp, rot, h) {
    if (BREAD) {                          // legs are counted in pitches down the real board; at is the top left of the legs
      if (FP[fp].straddle && rot % 180 === 0 && (h.r === 6 || h.r === 7)) return atLeg(fp, rot, { r: (FP[fp].pins[0].dr === 1) !== !!rot ? 7 : 6, c: h.c });      // either side of the channel puts it across
      return atLeg(fp, rot, h);
    }
    var c = SBD.cellsOf(FP[fp], { r: 50, c: 50 }, rot), q = c.pins[0].hole, at = { r: h.r - (q.r - 50), c: h.c - (q.c - 50) };
    return at.r < 0 || at.c < 1 ? null : at;
  }
  function atLeg(fp, rot, h) {
    var deep = FP[fp].straddle ? 3 : 1, o = FP[fp].pins.map(function (p) { var r = p.dr * deep, c = p.dc; return rot === 90 ? [c, -r] : rot === 180 ? [-r, -c] : rot === 270 ? [-c, r] : [r, c]; });
    var least = function (k) { return Math.min.apply(null, o.map(function (z) { return z[k]; })); }, r = rowAt(BB.rowY[h.r] - (o[0][0] - least(0))), c = h.c - (o[0][1] - least(1));
    return r < 0 || c < 1 ? null : { r: r, c: c };
  }
  /* Where a part goes when its first leg, or the hole it was held by, moves to hole h. */
  function atMoved(x, h, grab) {
    var o = parse(x.at), first = cellsFor(x).pins[0].hole;
    if (!BREAD) { var at = grab ? { r: h.r - grab.r, c: h.c - grab.c } : { r: h.r - (first.r - o.r), c: h.c - (first.c - o.c) }; return at.r < 0 || at.c < 1 ? null : at; }
    if (!grab) return atFor(x.footprint, x.rot || 0, h);
    var r = rowAt(BB.rowY[o.r] + BB.rowY[h.r] - BB.rowY[grab.h.r]), c = o.c + h.c - grab.h.c;
    return r < 0 || c < 1 ? null : { r: r, c: c };
  }
  function defFor(x) {          // the Components row and type a part was made from
    var best = null, chip = /^dip-/.test(x.footprint || "") ? SBD.project.chipOf(x.value) : null;
    Object.keys(PARTS).forEach(function (name) {
      if (PARTS[name].id && PARTS[name].id !== x.id) return;      // a lesson has one row for each part of its circuit
      PARTS[name].types.forEach(function (t, ti) {
        var score = 0;
        if (x.footprint) {
          if (!t.fp || !(t.fp === x.footprint || t.big === x.footprint || (t.lengths && t.lengths.indexOf(x.footprint) >= 0))) return;
          score = 1;
          if (chip && t.value === chip) score += 4;      // 74HC08, SN74HC08N and 7408 are one chip
          if (x.footprint === "term-1") score += PARTS[name].pad === (x.colour === "red" ? "pos" : x.colour === "black" ? "neg" : "wire") ? 2 : 0;
          if (t.type && x.type && String(x.type).indexOf(t.type.split(" (")[0]) >= 0) score += 2;
          if (String(x.value || "").toLowerCase().indexOf(String(t.value).toLowerCase()) >= 0) score += 2;
          if (!!t.socket === !!x.socket) score += 0.5;
        } else {
          if (t.off !== kindOf(x)) return;
          score = 1 + (t.leads.length === x.leads.length ? 1 : 0) + (String(x.value || "").indexOf(t.value) >= 0 ? 1 : 0);
        }
        if (!best || score > best.score) best = { name: name, def: PARTS[name], ti: ti, type: t, score: score };
      });
    });
    // a chip this planner has no row for keeps its own name, rather than the first row with as many pins
    if (best && /^dip-/.test(x.footprint || "") && best.type.value !== chip) best = { name: "Chip", def: { pre: "IC", types: best.def.types }, ti: best.ti, type: best.type };
    return best;
  }
  var kindOf = function (x) { return String(x.kind || x.part || "").trim().toLowerCase().replace(/\s+/g, "-"); };
  var article = function (name) { return (/^([aeiou]|LED|LDR|npn)/i.test(name) && !/^0 V/.test(name) ? "an " : "a ") + name.replace(/^([A-Z])(?=[a-z])/, function (c) { return c.toLowerCase(); }); };

  /* ------------------------------------------------------------ tools */
  function setTool(t) { if (t && narrow() && (shown.pal || shown.info)) { shown = { pal: false, info: false }; paintFolds(); }      // a tool works on the board: clear the panels off it
    if (t) { toDetails(); if (state.side === "copper") { state.side = "top"; state.tool = t; state.sel = null; stage(true); } }
    state.tool = t; state.sel = null; state.ghost = null; state.msg = ""; markPalette(); tabs(); hint(); overlay(); panel(); }
  function stopTool() { if (state.tool) setTool(null); }
  function startPlace(name) {
    var def = PARTS[name]; if (!def) return;
    if (state.view !== "board") { say("Open a board first. Pick its tab above."); return; }
    if (state.tool && state.tool.name === name) { stopTool(); return; }
    if (def.tp) { setTool({ t: "tp", name: name }); return; }
    var ti = state.lastType[name] || 0;
    if (def.supply && state.model.supply.part) { setTool(null); say("This project already has a supply (" + state.model.supply.part + "). Delete it first to change it."); return; }
    if (narrow() && shown.pal) setFold("pal", false, true);
    var tool = { t: "place", name: name, ti: ti };
    state.tool = tool; state.sel = null; state.ghost = null; state.msg = "";
    retype(ti);
    if (state.tool === tool) setTool(tool);
    if (LESSON) return;
    var r = RECENT.indexOf(name); if (r >= 0) RECENT.splice(r, 1); RECENT.unshift(name); RECENT.length = Math.min(RECENT.length, 6); used = true;
    if (!$("pl-search").value) { $("pl-palbody").innerHTML = paletteBody(""); }
  }
  function retype(ti) {          // the type picked in the hint bar while placing
    var t = state.tool, def = PARTS[t.name], type = def.types[ti];
    t.ti = ti; state.lastType[t.name] = ti; t.leads = null; t.i = 0;
    if (type.off) {
      t.leads = type.leads.map(function (l) { return { pin: l[0], colour: l[1], words: l[2], at: null }; });
      if (type.off === "fuse-inline") {
        var sup = supplyOnBoard();
        t.leads[0].skip = true;                       // comes from the supply, not from a hole
        if (sup) { t.fuseFrom = sup; t.leads[1].skip = true; }
      }
      while (t.leads[t.i] && t.leads[t.i].skip) t.i++;
      if (t.i >= t.leads.length) { var from = t.fuseFrom.id; finishOff(); if (!state.tool) say("The fuse is now in the + lead of " + from + ".", true); return; }
    }
    hint(); overlay();
  }
  function supplyOnBoard() {
    var id = state.model.supply.part, f = id && findPart(state.proj, id);
    if (!f || f.bi !== state.board - 1) return null;
    var plus = f.x.leads.filter(function (l) { return l.pin === "+" && l.at; })[0];
    return plus ? { id: id, at: plus.at } : null;
  }
  /* While +V and 0 V are joined (links drawn before the track cuts, say) every rail reads as both.
     No colour is set by the planner then: the pupil's own choice stands. */
  function shorted(m) { var s = m.supply, a = s && s.plus && m.pins[s.plus], b = s && s.minus && m.pins[s.minus]; return !!(a && b && a.net === b.net); }
  function autoColour(m, pinId, dflt) { return shorted(m) ? dflt : m.isPos(pinId) ? "red" : m.isNeg(pinId) ? "black" : dflt; }

  function placeAt(h) {
    var t = state.tool, def = PARTS[t.name], type = def.types[t.ti], id, at;
    if (type.off) { leadPick(h); return; }
    var rot = (type.rot + (t.turn || 0)) % 360;
    at = atFor(type.fp, rot, h);
    if (!at) { say(W.noFit); return; }
    var ok = apply(function (p) {
      id = def.id || nextId(p, def.pre);
      var x = { id: id, footprint: type.fp, at: ref(at), rot: rot, value: type.value };
      if (type.type) x.type = type.type;
      if (type.socket) x.socket = true;
      if (type.colour) x.colour = type.colour;
      if (def.pad === "pos") x.value = state.model.supply.label;
      if (def.pad === "wire") x.value = LESSON ? "" : "Wire";
      pb(p).parts.push(x);
    }, function (p, m) {
      var f = findPart(p, id);
      if (def.pad !== "wire" || LESSON) return false;      // in a lesson an input wire can share a track with a rail until the track is cut
      var c = autoColour(m, id + ".1", f.x.colour);
      if (c === f.x.colour) return false;
      f.x.colour = c; f.x.value = c === "red" ? m.supply.label : "0 V"; return true;
    });
    if (ok) { state.tool = null; state.sel = { t: "part", id: id }; markPalette(); render(true); }
  }
  /* one hole for each lead of a part off the board, in turn */
  function leadPick(h) {
    var t = state.tool, def0 = PARTS[t.name], map = hits(), k = hid(h);
    if (map[k] || t.leads.some(function (l) { return l.at && hid(parse(l.at)) === k; }) || B().top.cuts.has(k)) { say("That hole is in use. Pick an empty hole."); return; }
    t.leads[t.i].at = ref(h);
    do { t.i++; } while (t.leads[t.i] && t.leads[t.i].skip);
    if (t.i < t.leads.length) { state.msg = ""; hint(); overlay(); return; }
    finishOff(); if (def0.supply && !state.tool) keepInView();
  }
  function finishOff() {
    var t = state.tool, def = PARTS[t.name], type = def.types[t.ti], id;
    var ok = apply(function (p) {
      id = def.id || nextId(p, def.pre);
      var o = { id: id, kind: type.off, value: type.value, leads: t.leads.map(function (l) { var x = { pin: l.pin, colour: l.colour }; if (l.at) x.at = l.at; return x; }) };
      if (type.off === "fuse-inline" && t.fuseFrom) {
        var s = findPart(p, t.fuseFrom.id), plus = s.x.leads.filter(function (l) { return l.pin === "+"; })[0];
        o.leads[1].at = plus.at; delete plus.at; plus.to = id + ".1";
      }
      if (def.supply) { p.supply = type.volts; if (type.off === "bench-supply") o.value = "Bench supply " + type.volts + " V"; }
      pb(p).offBoard.push(o); if (type.also) pb(p).offBoard.push(clone(type.also));      // a lesson's part that comes with its terminal strip
    }, function (p, m) {
      var f = findPart(p, id), changed = false;
      f.x.leads.forEach(function (l) {
        if (l.pin === "+" || l.pin === "-" || !l.at) return;
        var c = autoColour(m, id + "." + l.pin, l.colour);
        if (c !== l.colour) { l.colour = c; changed = true; }
      });
      if (LESSON) pb(p).offBoard.forEach(function (o) { if (o.kind === "terminal-strip") o.leads.forEach(function (l) { var c = l.at ? autoColour(m, o.id + "." + l.pin, "green") : l.colour; if (c !== l.colour) { l.colour = c; changed = true; } }); });
      return changed;
    });
    if (ok) { state.tool = null; state.sel = { t: "off", id: id }; markPalette(); render(true); }
  }

  /* A supply is drawn beside the board, so the drawing gets wider: make it fit again. */
  function keepInView() { var z = fitZoom(); if (state.zoom > z) setZoom(Math.max(0.6, z)); }

  function toolClick(h, hit) {
    var t = state.tool, here = ref(h);
    if (t.t === "place") return placeAt(h);
    if (t.t === "move") return moveTo(t.id, h, null);
    if (t.t === "tpmove") {
      if (hit && !(hit.t === "tp" && hit.id === t.id)) { say("That hole is in use. A test point goes in an empty hole."); return; }
      if (apply(function (p) { findTp(p, t.id).t.at = here; })) { state.tool = null; state.sel = { t: "tp", id: t.id }; markPalette(); render(true); toBoard(); }
      return;
    }
    if (t.t === "lead") {
      if (hit && !(hit.t === "off" && hit.id === t.id && hit.pin === t.pin)) { say("That hole is in use. Pick an empty hole."); return; }
      if (apply(function (p) { var f = findPart(p, t.id), l = f.x.leads.filter(function (z) { return z.pin === t.pin; })[0];
                               if (!l) { l = { pin: t.pin, colour: "blue" }; f.x.leads.push(l); f.x.value = f.x.leads.length + "-way"; }
                               l.at = here; delete l.to; })) { state.tool = null; state.sel = { t: "off", id: t.id, pin: t.pin }; markPalette(); render(true); }
      return;
    }
    if (t.t === "tp") {
      if (hit && hit.t === "tp") { apply(function (p) { var e = findTp(p, hit.id); e.b.testpoints.splice(e.i, 1); }); return; }
      if (hit) { say("That hole is in use. " + W.tpWhere); return; }
      var tid;
      if (apply(function (p) { tid = "TP" + lowest(allTps(p).map(function (e) { return +(/^TP(\d+)$/.exec(e.t.id) || [])[1]; })); var b = pb(p); (b.testpoints || (b.testpoints = [])).push({ id: tid, at: here, desc: "" }); })) {
        state.tool = null; state.sel = { t: "tp", id: tid }; markPalette(); render(true); }
      return;
    }
    if (t.t === "cut") {
      if (hit && hit.t === "cut") { apply(function (p) { var c = pb(p).cuts; c.splice(c.indexOf(hit.ref), 1); }); return; }
      if (pb().cuts.indexOf(here) >= 0) { apply(function (p) { var c = pb(p).cuts; c.splice(c.indexOf(here), 1); }); return; }
      if (hit && !(hit.t === "part" && !hit.pin)) { say("A leg or a wire is in that hole. A cut goes in a hole with nothing soldered in it."); return; }
      apply(function (p) { pb(p).cuts.push(here); });
      return;
    }
    if (t.t === "link") {
      if (hit) { say("That hole is in use. A " + W.linkWire + " goes in two empty holes."); return; }
      if (!t.a) { t.a = here; state.msg = ""; hint(); overlay(); return; }
      if (t.a === here) { t.a = null; hint(); overlay(); return; }
      var a = t.a, n, no = SBD.project.linkProblem(state.model, state.board, a, here);
      if (no) { say(no); return; }
      /* a link keeps the colour the pupil picked (teacher, 22 Dec 2026): the check says if red is off +V or black is off 0 V */
      if (apply(function (p) { n = pb(p).links.push({ a: a, b: here, colour: state.linkColour }) - 1; })) { t.a = null; hint(); overlay(); }
      return;
    }
    if (t.t === "wire") {
      if (hit && !(hit.t === "part" && freePad(hit.id))) { say("That hole is in use. A wire goes in an empty hole."); return; }
      if (t.step === 1) { t.from = { board: state.board, ref: here }; t.step = 2; state.msg = ""; hint(); overlay(); tabs(); return; }
      if (t.step === 3) return wireTo(here);
    }
  }
  function freePad(id) {
    var f = findPart(state.proj, id);
    return f && f.x.footprint === "term-1" && !state.proj.wires.some(function (w) { return w.from === id + ".1" || w.to === id + ".1"; });
  }
  function wireTo(here) {
    var t = state.tool, ids = [], n;
    var ok = apply(function (p) {
      n = lowest(p.wires.map(function (w) { return w.n; }));
      [[t.from.board, t.from.ref], [state.board, here]].forEach(function (e) {
        var b = p.boards[e[0] - 1], old = b.parts.filter(function (x) { return x.footprint === "term-1" && x.at === e[1]; })[0];
        if (old) { ids.push(old.id); return; }
        var id = nextId(p, "P");
        b.parts.push({ id: id, footprint: "term-1", at: e[1], rot: 0, value: "Wire " + n, colour: "blue" });
        ids.push(id);
      });
      var col = COLOURS[2 + (n - 1) % (COLOURS.length - 2)];
      p.wires.push({ n: n, from: ids[0] + ".1", to: ids[1] + ".1", via: null, colour: col, signal: "Wire " + n });
      p.wires.sort(function (a, b) { return a.n - b.n; });
    }, function (p, m) {
      var c = autoColour(m, ids[0] + ".1", null), w = p.wires.filter(function (x) { return x.n === n; })[0];
      if (!c) { ids.forEach(function (id) { findPart(p, id).x.colour = w.colour; }); return true; }
      var name = c === "red" ? m.supply.label : "0 V";
      w.colour = c; w.signal = name;
      ids.forEach(function (id) { var x = findPart(p, id).x; x.colour = c; x.value = name; });
      return true;
    });
    if (ok) { state.tool = null; state.sel = { t: "part", id: ids[1] }; markPalette(); render(true); say("Wire " + n + " added. The planner put a wire pad at each end.", true); }
  }

  /* ------------------------------------------------------------ changing what is there */
  function selPart() { return state.sel && (state.sel.t === "part" || state.sel.t === "off") ? findPart(state.proj, state.sel.id) : null; }
  function moveTo(id, h, grab) {
    var f = findPart(state.proj, id), at = atMoved(f.x, h, grab);
    if (!at) { say(id + W.offEdge); return false; }
    if (ref(at) === f.x.at) { state.tool = null; markPalette(); render(true); return true; }
    var ok = apply(function (p) { findPart(p, id).x.at = ref(at); });
    if (ok) { state.tool = null; state.sel = { t: "part", id: id }; markPalette(); render(true); }
    return ok;
  }
  function nudge(dr, dc) {
    if (state.sel && state.sel.t === "tp") {
      var e = findTp(state.proj, state.sel.id), q = parse(e.t.at), to = BREAD ? stepHole(q, dr, dc) : { r: q.r + dr, c: q.c + dc };
      if (inBoard(to)) apply(function (p) { findTp(p, state.sel.id).t.at = ref(to); });
      return;
    }
    var f = selPart(); if (!f) return;
    if (f.off) {
      var l = f.x.leads.filter(function (z) { return z.pin === state.sel.pin && z.at; })[0]; if (!l) return;
      var g = parse(l.at), k = BREAD ? stepHole(g, dr, dc) : { r: g.r + dr, c: g.c + dc }; if (!inBoard(k) || ref(k) === l.at) return;
      if (hits()[hid(k)]) { say(W.Hole(ref(k)) + " is in use."); return; }
      apply(function (p) { findPart(p, f.x.id).x.leads.filter(function (z) { return z.pin === l.pin; })[0].at = ref(k); });
      return;
    }
    var o = parse(f.x.at), at = { r: o.r + dr, c: o.c + dc };
    if (BREAD) for (var hop = 1; hop < 13; hop++) {      // to the next place where every leg meets a hole
      at = { r: o.r + dr * hop, c: o.c + dc * hop }; if (at.r < 0 || at.r > 13 || at.c < 1 || at.c > B().cols) return;
      if (cellsFor({ footprint: f.x.footprint, rot: f.x.rot, at: ref(at) }).pins.every(function (z) { return z.hole.r >= 0; })) break;
    }
    if (at.r < 0 || at.c < 1) return;
    apply(function (p) { findPart(p, f.x.id).x.at = ref(at); });
  }
  /* How many ways round a part can go: 4, 2 (a half turn), or 0.  A quarter turn puts legs of these on one track,
     and a relay's track cuts and a push switch's pairs only suit one way. */
  function turnsOf(fp) { if (BREAD) return fp === "button-4" ? 0 : /^dip-|-can$/.test(fp) ? 2 : 4; return !FP[fp] || !FP[fp].fixedRot ? (/^npn-can|^pnp-can/.test(fp) ? 2 : 4) : fp === "led-rgb-sq" ? 2 : 0; }
  /* A turn keeps leg 1 in its hole.  Near an edge the part is slid back on to the board. */
  function rotate() {
    var f = selPart(); if (!f || f.off || f.x.footprint === "term-1") return;
    var turns = turnsOf(f.x.footprint);
    if (!turns && !f.x.rot) { say(f.x.id + W.oneWay); return; }
    if (BREAD) { turnBread(f, turns); return; }
    if (turns < 4) {                       // a half turn, about the middle of its legs
      var want = turns ? ((f.x.rot || 0) + 180) % 360 : 0, box = function (rt) { return SBD.cellsOf(FP[f.x.footprint], { r: 50, c: 50 }, rt).pins.map(function (z) { return z.hole; }); };
      var low = function (hs, k) { return Math.min.apply(null, hs.map(function (z) { return z[k]; })); }, cur = cellsFor(f.x).pins.map(function (z) { return z.hole; });
      var to = { r: 50 + low(cur, "r") - low(box(want), "r"), c: 50 + low(cur, "c") - low(box(want), "c") };
      if (!apply(function (p) { var x = findPart(p, f.x.id).x; x.rot = want; x.at = ref(to); })) say(f.x.id + " does not fit when it is turned here. Move it first.");
      return;
    }
    var first = cellsFor(f.x).pins[0].hole, rot = ((f.x.rot || 0) + 90) % 360;
    var c = SBD.cellsOf(FP[f.x.footprint], { r: 50, c: 50 }, rot), q = c.pins[0].hole, all = c.pins.map(function (z) { return z.hole; }).concat(c.body);
    var h = Math.max.apply(null, all.map(function (z) { return z.r; })) - 49, w = Math.max.apply(null, all.map(function (z) { return z.c; })) - 49;
    var at = { r: Math.max(0, Math.min(B().rows - h, first.r - (q.r - 50))), c: Math.max(1, Math.min(B().cols - w + 1, first.c - (q.c - 50))) };
    var r = tryEdit(function (p) { var x = findPart(p, f.x.id).x; x.rot = rot; x.at = ref(at); });
    if (!r.ok) {
      /* No room for a quarter turn (a chip between its links).  A half turn in the same holes may still fit,
         and it is what "turn it round" in a check message asks for. */
      var now = cellsFor(f.x).pins.map(function (z) { return z.hole; }), half = SBD.cellsOf(FP[f.x.footprint], { r: 50, c: 50 }, (rot + 90) % 360).pins.map(function (z) { return z.hole; });
      var lo = function (hs, k) { return Math.min.apply(null, hs.map(function (z) { return z[k]; })); };
      var at2 = { r: 50 + lo(now, "r") - lo(half, "r"), c: 50 + lo(now, "c") - lo(half, "c") };
      r = tryEdit(function (p) { var x = findPart(p, f.x.id).x; x.rot = (rot + 90) % 360; x.at = ref(at2); });
    }
    if (!r.ok) { say(f.x.id + " does not fit when it is turned here. Move it first."); return; }
    commit(r); render(true);
  }
  /* A part that only works one way round can be turned round in the same holes.  The middle leg of a transistor stays on its track. */
  function canTurn(x) { return (/^(led-\d|ecap-|diode-|buzzer-)/.test(x.footprint) && FP[x.footprint].pins.length === 2) || /^(npn|pnp|mosfet)-/.test(x.footprint); }
  function turnRound() {
    var f = selPart(); if (!f || f.off || !canTurn(f.x)) return;
    var rot = ((f.x.rot || 0) + 180) % 360, at = f.x.at;
    // a metal can over the middle gap: turned here, its legs would change halves
    if (BREAD && /-can$/.test(f.x.footprint)) { var top = cellsFor(f.x).pins.filter(function (z) { return /^[A-E]/i.test(ref(z.hole)); }).length; if (top % 3) { say(f.x.id + " cannot be turned over the middle gap. Move it first."); return; } }
    if (!BREAD) {
      var low = function (hs, k) { return Math.min.apply(null, hs.map(function (z) { return z.hole[k]; })); }, now = cellsFor(f.x).pins, half = SBD.cellsOf(FP[f.x.footprint], { r: 50, c: 50 }, rot).pins;
      at = ref({ r: 50 + low(now, "r") - low(half, "r"), c: 50 + low(now, "c") - low(half, "c") });
    }
    if (!apply(function (p) { var x = findPart(p, f.x.id).x; x.rot = rot; x.at = at; })) say(f.x.id + " does not fit when it is turned here. Move it first.");
  }
  /* On a breadboard: about leg 1, or else about the corner of its legs, or else a half turn in the same holes. */
  function turnBread(f, turns) {
    var was = f.x.rot || 0, tries = [], first = cellsFor(f.x).pins[0].hole, corner = parse(f.x.at), r = null;
    if (turns === 4) { var q = (was + 90) % 360; tries.push([q, first.r >= 0 ? atLeg(f.x.footprint, q, first) : null], [q, corner], [q, { r: corner.r - 1, c: corner.c }], [q, { r: corner.r - 2, c: corner.c }]); }
    tries.push([turns ? (was + 180) % 360 : 0, corner]);
    tries.some(function (t) {
      if (!t[1] || t[1].r < 0) return false;
      r = tryEdit(function (p) { var x = findPart(p, f.x.id).x; x.rot = t[0]; x.at = ref(t[1]); }); return r.ok;
    });
    if (!r || !r.ok) { say(f.x.id + " does not fit when it is turned here. Move it first."); return; }
    commit(r); render(true);
  }
  function stretch(d) {
    var f = selPart(), def = f && !f.off && defFor(f.x), L = def && def.type.lengths; if (!L) return;
    var i = L.indexOf(f.x.footprint) + d;
    if (i < 0 || i >= L.length) return;
    apply(function (p) { findPart(p, f.x.id).x.footprint = L[i]; });
  }
  function remove() {
    var s = state.sel; if (!s) return;
    var ok;
    if (s.t === "link") ok = apply(function (p) { pb(p).links.splice(s.i, 1); });
    else if (s.t === "cut") ok = apply(function (p) { var c = pb(p).cuts; c.splice(c.indexOf(s.ref), 1); });
    else if (s.t === "tp") ok = apply(function (p) { var e = findTp(p, s.id); e.b.testpoints.splice(e.i, 1); });
    else if (s.t === "track") return;
    else ok = apply(function (p) { return removePart(p, s.id); });
    if (ok) { state.sel = null; render(true); toBoard(); }
  }
  /* Keyboard focus goes back to the board, so the next key works there. */
  function toBoard() { if (!$("veil").hasAttribute("data-show")) $("pl-sheet").focus({ preventScroll: true }); }
  function removePart(p, id) {
    var f = findPart(p, id), drop = [id];
    if (f.off) {
      var users = [];
      p.boards.forEach(function (b) { b.offBoard.forEach(function (o) { if (o.id !== id && o.leads.some(function (l) { return l.to && l.to.split(".")[0] === id; })) users.push(o); }); });
      if (LESSON) users.forEach(function (o) { drop.push(o.id); });
      else if (kindOf(f.x) === "terminal-strip" && users.length) return "Move " + users[0].id + "'s leads off " + id + " first.";
      if (kindOf(f.x) === "fuse-inline") users.forEach(function (o) {            // the supply's + lead goes back to the board
        o.leads.forEach(function (l) { if (l.to && l.to.split(".")[0] === id) { delete l.to; var out = f.x.leads[1]; if (out && out.at) l.at = out.at; } }); });
      var d = defFor(f.x); if (d && d.def.supply) p.supply = null;
    } else if (f.x.footprint === "term-1") {
      // a wire goes with its pad, and so does the planner's pad at the other end
      p.wires = p.wires.filter(function (w) {
        if (w.from !== id + ".1" && w.to !== id + ".1") return true;
        drop.push((w.from === id + ".1" ? w.to : w.from).split(".")[0]);
        return false;
      });
    }
    drop.forEach(function (d) { var g = findPart(p, d); if (g) g.list.splice(g.i, 1); });
  }
  function setField(id, fn, post) { return apply(function (p) { return fn(findPart(p, id).x, p); }, post); }
  function rename(id, to) {
    to = String(to).trim().replace(/[^A-Za-z0-9]/g, "").slice(0, 8);
    if (!to || to === id) return false;
    var strip = state.proj.strips.some(function (x) { return x.id === to; });      // the planner renames its own strips to make room
    if (!strip && allIds(state.proj).indexOf(to) >= 0) { say("There is already a component called " + to + "."); return false; }
    var ok = apply(function (p) { renameIn(p, id, to); });
    if (ok) {
      (state.checked || []).forEach(function (c) { if (c.m.part === id) { c.key = c.key.replace("|" + id + "|", "|" + to + "|"); c.m.part = to; } });
      state.sel.id = to; render(true);
    }
    return ok;
  }
  function renameIn(p, id, to) {
    var sw = function (s) { return s && s.split(".")[0] === id ? to + s.slice(id.length) : s; };
    findPart(p, id).x.id = to;
    p.wires.forEach(function (w) { w.from = sw(w.from); w.to = sw(w.to); });
    p.boards.forEach(function (b) { b.offBoard.forEach(function (o) { o.leads.forEach(function (l) { if (l.to) l.to = sw(l.to); }); }); });
    if (p.supply && typeof p.supply === "object" && p.supply.part === id) p.supply.part = to;
    var nn = p.netNames || {};
    Object.keys(nn).forEach(function (k) { var k2 = sw(k); if (k2 !== k) { nn[k2] = nn[k]; delete nn[k]; } });
  }
  /* Renumber (kept from the old planner, plan T12): R1, R2 ... in board order, wires 1, 2, 3. */
  function renumber() {
    apply(function (p) {
      var list = [], count = {}, map = {};
      p.boards.forEach(function (b, bi) {
        b.parts.map(function (x) { var h = parse(x.at); return { x: x, k: [bi, h.r, h.c] }; })
          .sort(function (a, c) { return a.k[1] - c.k[1] || a.k[2] - c.k[2]; }).forEach(function (e) { list.push(e.x); });
        b.offBoard.forEach(function (o) { list.push(o); });
      });
      list.forEach(function (x) { var pre = /^[A-Za-z]+/.exec(x.id); pre = pre ? pre[0] : "X"; count[pre] = (count[pre] || 0) + 1; map[x.id] = pre + count[pre]; });
      var olds = list.map(function (x) { return x.id; });
      olds.forEach(function (old, i) { renameIn(p, old, "\u0001" + i); });            // two passes, so no two parts share a name on the way
      olds.forEach(function (old, i) { renameIn(p, "\u0001" + i, map[old]); });
      p.wires.forEach(function (w, i) {
        var was = "Wire " + w.n, now = "Wire " + (i + 1);
        if (w.signal === was) w.signal = now;
        [w.from, w.to].forEach(function (e) { var q = findPart(p, e.split(".")[0]); if (q && q.x.value === was) q.x.value = now + "\u0001"; });
        w.n = i + 1;
      });
      p.boards.forEach(function (b) { b.parts.forEach(function (x) { if (typeof x.value === "string") x.value = x.value.replace("\u0001", ""); }); b.links.forEach(function (l) { delete l.n; }); });
      var tn = 0;
      p.boards.forEach(function (b) { (b.testpoints || []).sort(function (a, c) { var x = parse(a.at), y = parse(c.at); return x.r - y.r || x.c - y.c; }).forEach(function (t) { t.id = "TP" + (++tn); }); });
    });
    state.sel = null; render(true); state.checked = null; panel(); say(BREAD ? "Components, jumper wires and wires between boards are numbered in order again." : "Components, links and wires are numbered in order again.", true);
  }

  /* ------------------------------------------------------------ top bar */
  function tabs() {
    if (LESSON) { put($("tabs"), LESSON.tabs()); put($("pname"), LESSON.status()); return; }
    var m = state.model, picking = state.tool && state.tool.t === "wire" && state.tool.step === 2;
    var tn = state.view === "board" && state.sel && state.sel.t === "track" ? m.netAt(state.board, state.sel.ref) : null;
    var h = m.boards.map(function (b, i) {
      var on = state.view === "board" && i + 1 === state.board, dot = tn && !on && tn.boards.indexOf(i + 1) >= 0;
      return '<button type="button" role="tab" id="pl-tab-' + (i + 1) + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-board="' + (i + 1) +
        '"' + (picking && !on ? ' data-pick=""' : "") + ' title="Board ' + (i + 1) + ": " + esc(b.name) + (dot ? ". " + W.netTab : "") + '"><span class="tn">' + esc(b.name) + "</span>" + (dot ? '<i class="dot" aria-hidden="true"></i>' : "") + "</button>";
    }).join("");
    if (m.boards.length > 1) h += '<button type="button" role="tab" class="fix" id="pl-tab-all" aria-selected="' + (state.view === "all") + '" tabindex="' + (state.view === "all" ? 0 : -1) + '" data-board="all">All boards</button>';
    h += '<button type="button" class="fix" id="pl-addboard" title="' + (m.boards.length >= MAX_BOARDS ? "4 boards is the most" : "Add a board (up to 4)") + '" aria-label="Add a board"' +
      (m.boards.length >= MAX_BOARDS ? " disabled" : "") + ">" + ic("plus") + '<span class="opt">Add board</span></button>';
    $("tabs").innerHTML = h;
    var ttl = state.proj.title || "Untitled project", more = (state.proj.name ? ", " + state.proj.name : "") + (state.look ? ", only looking" : !saved ? ", not saved" : entry(state.pid) ? ", saved" : "") + (state.from === "file" && !state.look ? " (opened from a file)" : "");
    $("pname").innerHTML = '<span class="ttl">' + esc(ttl) + '</span><span class="who">' + esc(more) + "</span>";
    $("pname").title = ttl + more;
  }
  function openBoard(n) {
    var t = state.tool;
    if (n === "all") {
      if (state.view !== "all") { beforeAll = { pal: shown.pal, info: shown.info }; shown = { pal: false, info: false }; paintFolds(); }
      state.view = "all"; state.tool = null; state.sel = null; state.side = "top"; state.msg = "";
    }
    else {
      n = +n;
      if (state.view === "all" && beforeAll) { shown = narrow() ? { pal: false, info: false } : beforeAll; beforeAll = null; paintFolds(); }
      if (t && t.t === "wire" && t.step >= 2) {
        if (n === t.from.board) { state.tool.step = 2; state.view = "board"; state.board = n; state.msg = "Pick a different board for the other end of the wire."; render(false); return; }
        t.step = 3;
      } else { state.tool = null; }
      state.sel = null; state.view = "board"; state.board = n; state.msg = "";
    }
    markPalette(); render(false);
  }
  function addBoard() {
    if (state.proj.boards.length >= MAX_BOARDS) return;
    var n = state.proj.boards.length + 1, no = lowest(state.proj.boards.map(function (b) { return +(/^Board (\d+)$/i.exec(b.name) || [])[1]; }));
    var r = tryEdit(function (p) { p.boards.push(newBoard(no)); });
    commit(r); state.board = n; state.view = "board"; state.tool = null; state.sel = null; render(false);
  }

  /* ------------------------------------------------------------ the board */
  function fitZoom() { var s = $("pl-sheet"); return Math.min((s.clientWidth - 42) / state.w, (s.clientHeight - 84) / state.h); }
  function setZoom(z) {
    state.zoom = Math.max(ZMIN, Math.min(ZMAX, z));
    var svg = $("pl-board").firstElementChild; if (!svg) return;
    var zw = (state.w * state.zoom).toFixed(1), zh = (state.h * state.zoom).toFixed(1);
    svg.setAttribute("width", zw); svg.setAttribute("height", zh); svg.style.width = zw + "px"; svg.style.height = zh + "px";   // the style too: WebKit sizes the box from it
    $("zout").textContent = Math.round(state.zoom * 100) + "%";
    overlay();
  }
  /* A board opens as big as fits, but never under 85% (labels stay readable) or over 150%.
     Fit shows the whole drawing, however small. */
  function openZoom() { setZoom(Math.max(ZOPEN_MIN, Math.min(ZOPEN_MAX, fitZoom()))); }
  function drawBoard(keep) {
    var b = SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true, smallSupply: !!LESSON }), host = $("pl-board");
    host.innerHTML = LESSON ? LESSON.draw(b.svg) : b.svg; state.w = b.w; state.h = b.h;
    host.firstElementChild.insertAdjacentHTML("beforeend", '<g id="pl-ov" pointer-events="none"></g>');
    host.setAttribute("aria-label", "Board " + state.board + ": " + B().name + ", " + W.size(B()) + W.side);
    if (keep) setZoom(state.zoom); else { openZoom(); $("pl-sheet").scrollTo(0, 0); }
  }
  /* The copper side is the same board turned over left to right: what the pupil sees when soldering.  A view only.
     Each component shows through as a faint mirrored shadow in its real place, with its ID, and each link as a faint
     line, so a joint can be matched to its part (teacher, 22 Dec 2026).  Copper, cuts and joints are drawn on top. */
  function copperDraw(bi) {
    var m = state.model, b = m.boards[bi], pbd = state.proj.boards[bi], rows = b.rows, cols = b.cols, X = function (c) { return (cols - c) * P; }, o = [], top = [], joints = {}, cuts = {};
    b.top.cuts.forEach(function (k) { cuts[k] = 1; });
    Object.keys(m.pins).forEach(function (id) { var q = m.pins[id]; if (q.board === bi + 1 && q.hole) joints[hid(q.hole)] = q.hole; });
    pbd.links.forEach(function (l) { [l.a, l.b].forEach(function (r) { var h = parse(r); joints[hid(h)] = h; }); });
    (pbd.offBoard || []).forEach(function (x) { x.leads.forEach(function (l) { if (l.at) { var h = parse(l.at); joints[hid(h)] = h; } }); });
    (pbd.testpoints || []).forEach(function (t) { var h = parse(t.at); joints[hid(h)] = h; });
    for (var r = 0; r < rows; r++) {
      var L = SBD.rowLetter(r);
      o.push('<rect x="' + (-P / 2) + '" y="' + (r * P - 9) + '" width="' + (cols * P) + '" height="18" rx="3" fill="#c98f52"/>');
      o.push('<text x="' + (-P - 2) + '" y="' + (r * P + 4) + '" class="cl">' + L + '</text><text x="' + (cols * P - P / 2 + 12) + '" y="' + (r * P + 4) + '" class="cl">' + L + "</text>");
      for (var c = 1; c <= cols; c++) {
        if (cuts[hid({ r: r, c: c })]) top.push('<rect x="' + (X(c) - 8) + '" y="' + (r * P - 10) + '" width="16" height="20" fill="#fbfdfc"/><path data-ccut="' + SBD.rowLetter(r) + c + '" d="M' + (X(c) - 5) + " " + (r * P - 5) + "l10 10M" + (X(c) + 5) + " " + (r * P - 5) + 'l-10 10" stroke="#c0392b" stroke-width="2.2" stroke-linecap="round"/>');
        else top.push('<circle cx="' + X(c) + '" cy="' + (r * P) + '" r="3" fill="#fbfdfc"/>');
      }
    }
    for (c = 1; c <= cols; c++) if (c === 1 || c % 5 === 0 || c === cols) o.push('<text x="' + X(c) + '" y="-19" class="cl">' + c + "</text>");
    Object.keys(joints).forEach(function (k) { var h = joints[k];
      top.push('<circle data-joint="' + SBD.rowLetter(h.r) + h.c + '" cx="' + X(h.c) + '" cy="' + (h.r * P) + '" r="7" fill="#c3c9cd" stroke="#6b7a72" stroke-width="1.2"/><circle cx="' + X(h.c) + '" cy="' + (h.r * P) + '" r="2" fill="#4b565c"/>'); });
    /* a joint with no part shadow behind it gets the name of the wire that is soldered there */
    var wireAt = {};
    pbd.parts.forEach(function (x) { if (x.footprint !== "term-1") return; var w = m.wires.filter(function (q) { return q.from === x.id + ".1" || q.to === x.id + ".1"; })[0]; wireAt[x.at] = w ? "wire " + w.n : String(x.value || x.id); });
    (pbd.offBoard || []).forEach(function (x) { x.leads.forEach(function (l) { if (l.at) wireAt[l.at] = x.id + (l.pin === "+" ? " +" : l.pin === "-" ? " \u2212" : ""); }); });
    /* the shadows: the component side's own drawings, mirrored and faint */
    var doc = new DOMParser().parseFromString(SBD.projectRender.board(m, bi + 1, { scale: 1, shortPads: true }).svg, "image/svg+xml"), ser = new XMLSerializer(), sh = "", ids = "";
    var defs = doc.querySelector("defs"), bodies = [].map.call(doc.querySelectorAll("[data-body]"), function (g) { return ser.serializeToString(g); }).join("");
    sh += '<g class="pl-shadow" data-shadows="' + pbd.parts.filter(function (x) { return x.footprint !== "term-1"; }).length + '" transform="translate(' + ((cols - 1) * P) + ' 0) scale(-1 1)" opacity="0.34" style="filter:grayscale(1)">' + bodies +
      pbd.links.map(function (l) { var a = parse(l.a), z = parse(l.b); return '<line data-shadowlink="' + l.a + "-" + l.b + '" x1="' + ((a.c - 1) * P) + '" y1="' + (a.r * P) + '" x2="' + ((z.c - 1) * P) + '" y2="' + (z.r * P) + '" stroke="#10223a" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="7 5"/>'; }).join("") + "</g>";
    pbd.parts.forEach(function (x) {
      if (x.footprint === "term-1") return;
      var cs = cellsFor(x), hs = cs.pins.map(function (q) { return q.hole; }).concat(cs.body), cx = 0, cy = 0, minR = 99;
      hs.forEach(function (h) { cx += X(h.c); cy += h.r * P; minR = Math.min(minR, h.r); });
      cx /= hs.length; cy /= hs.length;
      var tall = hs.some(function (h) { return h.r !== hs[0].r; });
      ids += '<text data-shadowid="' + esc(x.id) + '" x="' + (tall ? cx + P * 0.75 : cx).toFixed(1) + '" y="' + (tall ? cy + 4 : minR * P - 13).toFixed(1) + '" class="si"' + (tall ? ' text-anchor="start"' : "") + ">" + esc(x.id) + "</text>";
    });
    Object.keys(wireAt).forEach(function (k) { var h = parse(k); ids += '<text data-jointname="' + k + '" x="' + X(h.c) + '" y="' + (h.r * P - 10) + '" class="si" style="font-size:9.5px">' + esc(wireAt[k]) + "</text>"; });
    var w = cols * P + 2 * P + 24, h = rows * P + P + 30;
    return { w: w, h: h, joints: Object.keys(joints).length, cuts: Object.keys(cuts).length,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="' + (-P - 24) + " -40 " + w + " " + h + '" data-copper="' + (bi + 1) + '">' + (defs ? ser.serializeToString(defs) : "") +
        '<rect x="' + (-P - 24) + '" y="-40" width="' + w + '" height="' + h + '" fill="#fbfdfc"/><style>.cl{font:700 11px ui-sans-serif,system-ui,Helvetica,sans-serif;fill:#6b7a72;text-anchor:middle}' +
        ".si{font:800 11.5px ui-sans-serif,system-ui,Helvetica,sans-serif;fill:#10223a;text-anchor:middle;paint-order:stroke;stroke:#fbfdfc;stroke-width:3.5px;stroke-linejoin:round}</style>" + o.join("") + sh + top.join("") + ids + "</svg>" };
  }
  function drawCopper(keep) {
    var b = B(), r = copperDraw(state.board - 1), host = $("pl-board");
    state.w = r.w; state.h = r.h; host.innerHTML = LESSON ? LESSON.draw(r.svg) : r.svg;
    host.setAttribute("aria-label", "Board " + state.board + ": " + b.name + ", copper side, seen from below. " + r.joints + " solder joints, " + r.cuts + " track cuts. Each component shows through as a faint shadow with its ID.");
    if (keep) setZoom(state.zoom); else { openZoom(); $("pl-sheet").scrollTo(0, 0); }
  }
  function flip() {
    if (state.view !== "board") return;
    state.side = state.side === "copper" ? "top" : "copper"; state.tool = null; state.sel = null; state.ghost = null; state.msg = "";
    markPalette(); render(false);
  }
  /* All boards (teacher, 22 Dec 2026): one strip that scrolls sideways, drawn by the engine.  It opens as
     tall as the stage so the boards can be read; Fit shows every board at once. */
  function allFit() { var sh = $("pl-sheet"); return Math.min((sh.clientWidth - 30) / state.aw, (sh.clientHeight - 84) / state.ah); }
  function setAllZoom(z) {
    var svg = $("under").querySelector("svg[data-strip-view]"); if (!svg) return;
    state.zoomAll = Math.max(Math.min(0.1, allFit()), Math.min(ZMAX, z));
    var w = (state.aw * state.zoomAll).toFixed(1), h = (state.ah * state.zoomAll).toFixed(1);
    svg.setAttribute("width", w); svg.setAttribute("height", h); svg.style.width = w + "px"; svg.style.height = h + "px";
    svg.style.setProperty("--tf", Math.min(52, Math.max(20, 15 / state.zoomAll)).toFixed(1) + "px");      // board names stay readable when zoomed out
    $("zout").textContent = Math.round(state.zoomAll * 100) + "%";
  }
  function allRows() { var sh = $("pl-sheet"); return sh.clientHeight > sh.clientWidth * 1.05 ? 2 : 1; }      // an upright tablet: two rows, twice the size
  function drawAll(keep) {
    var m = state.model, rows = allRows(), r = SBD.projectRender.strip(m, { scale: 1, rows: rows });
    if (state.arows !== rows) { state.arows = rows; keep = false; }
    state.aw = r.w; state.ah = r.h;
    $("under").innerHTML = '<div id="pl-strip" role="img" aria-label="All boards, left to right in signal order: ' + esc(r.order.map(function (k) { return m.boards[k - 1].name; }).join(", ")) +
      '. Use the board tabs to open one.">' + r.svg + "</div>";
    setAllZoom(keep && state.zoomAll ? state.zoomAll : Math.min(1, ($("pl-sheet").clientHeight - 84) / r.h));
  }
  function zoomBy(k) { if (state.view === "all") setAllZoom(state.zoomAll * k); else setZoom(state.zoom * k); }
  function zoomFit() { if (state.view === "all") setAllZoom(allFit()); else setZoom(fitZoom()); }
  function stage(keep) {
    var all = state.view === "all";
    $("stagehead").hidden = all; $("pl-box").hidden = all;
    $("zoom").querySelector("[data-z=fit]").title = all ? "Show every board" : "Show the whole board";
    $("under").innerHTML = "";
    if (all) { drawAll(keep); if (!keep) $("pl-sheet").scrollTo(0, 0); }
    else { if (state.side === "copper") drawCopper(keep); else drawBoard(keep); if (!LESSON) $("bsz").textContent = "Board: " + W.chip(B()); }
    var fb = $("flipbtn"), cop = state.side === "copper" && !all;
    if (!fb) { hint(); return; }                    // a breadboard has no copper side to turn to
    fb.querySelector("span").textContent = cop ? "Component side" : "Copper side"; fb.setAttribute("aria-pressed", cop); fb.disabled = all;
    fb.title = cop ? "Flip back to the component side" : "Flip to the copper side"; fb.setAttribute("aria-label", fb.title);
    hint();
  }

  function touch() { return !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches); }
  function selWords() {
    var s = state.sel, l = s.t === "link" && pb().links[s.i];
    return l ? W.Link + " " + l.n + ", " + W.hw(l.a) + " to " + W.hw(l.b) + "." : s.t === "cut" ? "Track cut at " + s.ref + "." : s.id ? (LESSON && s.id === "PSU1" ? "Bench supply" : s.id) + " picked." : "";
  }
  /* a lesson says here what the planner says in Details */
  function pickedWords() {
    var s = state.sel, n = s.t === "track" ? state.model.netAt(state.board, s.ref) : null, here;
    if (s.t !== "track") return selWords();
    if (B().top.cuts.has(hid(parse(s.ref)))) return "The track is cut at " + s.ref + ".";
    here = n && n.pins.length ? legList(n) : "";
    return W.net(s.ref) + (here ? " joins " + esc(here) + "." : ": nothing is joined to it yet.");
  }
  /* the leg that goes in the hole that is picked, for a part whose legs have names */
  function tapLeg(fp) { var n = { c: "collector", b: "base", e: "emitter", d: "drain", g: "gate", s: "source" }, p = fp && FP[fp] && FP[fp].pins.length === 3 && FP[fp].pins[0].pin; return p && n[p] ? n[p] + " (" + p + ")" : ""; }
  /* the line above the board: what to do next, or why something did not work */
  function hint() {
    var t = state.tool, s, stop = false, extra = "";
    if (LESSON && !t && state.side === "top") s = LESSON.line() || (state.sel ? pickedWords() : isEmpty() ? "Pick a component. Then pick a hole on the board." : "Pick a component on the board to change it.");
    else if (state.view === "all") s = "All boards, in signal order. Drag to move along. Pick a board to open it.";
    else if (state.side === "copper") s = "Copper side, seen from below. The faint shapes are the components. Nothing can be moved on this side.";
    else if (!t && state.sel && state.sel.t === "track") { s = shown.info ? W.picked + (BREAD ? " The Details on the right show what they join." : " The Details on the right show what it joins.") : W.picked;
      if (!shown.info) extra = '<button type="button" class="btn" data-openinfo>Show what ' + (BREAD ? "they join" : "it joins") + '</button>'; }
    else if (state.look && !t && !state.sel) { s = "You are only looking at this file. It is not saved here."; extra = '<button type="button" class="btn" data-keepfile>Keep it</button>'; }
    else if (!t && !state.sel && !shown.info && state.view === "board" && isEmpty() && state.proj.boards.length === 1) { s = "Pick a component to start."; extra = '<button type="button" class="btn" data-a="example" data-openexample>Open the example</button>'; }
    else if (!t) s = isEmpty() ? "Pick a component. Then pick a hole on the board." : state.sel ? selWords() + (shown.info ? "" : " Open Details for more.") : "Pick a component on the board to change it.";
    else {
      stop = true;
      if (t.t === "place") {
        var def = PARTS[t.name], type = def.types[t.ti];
        if (def.types.length > 4) extra = '<label class="pick"><span>Type</span><select id="pl-type">' + def.types.map(function (x, i) {
          return '<option value="' + i + '"' + (i === t.ti ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select></label>";
        else if (def.types.length > 1) extra = seg("pl-type", "", def.types.map(function (x, i) { return [i, x.name]; }), t.ti, null, "", "Type");
        if (type.off && !t.leads[t.i]) s = "Adding " + esc(def.say || article(t.name)) + ".";
        else if (type.off) s = "<b>" + esc(t.name) + "</b> goes off the board. Pick a hole for its " + esc(t.leads[t.i].words) + ".";
        else s = "Placing " + esc(def.say || article(t.name)) + ". " + (tapLeg(type.fp) ? "Pick the hole for its " + tapLeg(type.fp) + "." : "Pick a hole on the board.") + (type.tip ? " " + esc(type.tip) : "") + (type.fp === "term-1" || touch() || !turnsOf(type.fp) ? "" : " Key R turns it.");
      }
      else if (t.t === "move") s = "Moving " + esc(t.id) + ". Pick the new hole for its " + (tapLeg((findPart(state.proj, t.id) || { x: {} }).x.footprint) || "first leg") + ".";
      else if (t.t === "tpmove") s = "Moving " + esc(t.id) + ". Pick an empty hole.";
      else if (t.t === "lead") s = "Pick the new hole for " + esc(t.id) + "'s lead.";
      else if (t.t === "link") { s = t.a ? W.LinkWire + " from " + W.hw(t.a) + ". Pick the second hole." : W.LinkWire + ". Pick the first hole."; extra = colBtn("linkcolour", state.linkColour, "Colour: " + esc(state.linkColour), null, null, "btn"); }
      else if (t.t === "tp") s = W.tpPick;
      else if (t.t === "cut") s = "Cut a track. Pick the hole where the copper is cut. Pick a cut again to mend it.";
      else if (t.t === "wire") s = t.step === 1 ? "Wire to another board, step 1 of 3. Pick a hole on this board."
        : t.step === 2 ? "Step 2 of 3. Which board does the wire go to?" : "Step 3 of 3. Pick the hole on this board. The wire comes from board " + t.from.board + ", " + W.hole(t.from.ref) + ".";
    }
    if (t && t.t === "wire" && t.step === 2) extra = '<div class="seg" role="group" aria-label="Boards">' + state.model.boards.map(function (bd, i) {
      return i + 1 === t.from.board ? "" : '<button type="button" data-board="' + (i + 1) + '"><span>' + esc(bd.name) + "</span></button>"; }).join("") + "</div>";
    /* If the browser cannot save, the line says so until it can. */
    var warn = !state.msg && !saved && !t;
    if (warn) s = "<b>" + esc(saveWords()) + "</b>";
    $("hint").className = "hint" + (t ? " on" : "") + (warn || (state.msg && !state.good) ? " warn" : "");
    $("hint").innerHTML = ic(warn || (state.msg && !state.good) ? "warn" : "tap") + '<span class="say">' + (state.msg ? "<b>" + esc(state.msg) + (/[.?!]$/.test(state.msg) ? "" : ".") + "</b> " : "") + (state.msg && !t ? "" : s) + "</span>" + extra +
      (stop ? '<button type="button" class="btn stop" id="pl-stop">Stop' + (touch() ? "" : ' <kbd class="k">Esc</kbd>') + '</button>' : "");
    if (LESSON) $("hint").innerHTML = LESSON.words($("hint").innerHTML);
    var u = $("undobtn"), r = $("redobtn"); if (u) { u.disabled = !state.undo.length; r.disabled = !state.redo.length; }
  }

  /* The marks drawn over the board: the hole under the pointer, what is picked, and the bar beside it. */
  function overlay() {
    var g = document.getElementById("pl-ov"), bar = $("actbar"); if (!g) { bar.hidden = true; return; }
    var s = "", X = function (c) { return (c - 1) * P; }, Y = rowY, t = state.tool, box = null;
    var ring = function (h, col, r) { return '<circle cx="' + X(h.c) + '" cy="' + Y(h.r) + '" r="' + (r || P * 0.36) + '" fill="none" stroke="' + col + '" stroke-width="2.6"/>'; };
    var frame = function (hs, col, dash) {
      var xs = hs.map(function (h) { return X(h.c); }), ys = hs.map(function (h) { return Y(h.r); }), k = P * 0.5;
      var b = [Math.min.apply(null, xs) - k, Math.min.apply(null, ys) - k, Math.max.apply(null, xs) + k, Math.max.apply(null, ys) + k];
      s += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + (b[2] - b[0]) + '" height="' + (b[3] - b[1]) + '" rx="6" fill="' + col + '" fill-opacity="0.12" stroke="' + col + '" stroke-width="2.4"' + (dash ? ' stroke-dasharray="6 4"' : "") + "/>";
      return b;
    };
    var SEL = "#1f5fbf", OK = "#1d8a4e", BAD = "#c0392b";
    if (state.sel && state.view === "board") {
      var f = selPart();
      if (state.sel.t === "part" && f && f.bi === state.board - 1) { var c = cellsFor(f.x); box = frame(c.pins.map(function (q) { return q.hole; }).concat(c.body).filter(function (q) { return q.r >= 0; }), SEL, true); }
      else if (state.sel.t === "off" && f) { f.x.leads.forEach(function (l) { if (l.at) s += ring(parse(l.at), SEL, l.pin === state.sel.pin ? P * 0.5 : 0); }); box = true; }
      else if (state.sel.t === "link" && pb().links[state.sel.i]) { var l = pb().links[state.sel.i]; box = frame([parse(l.a), parse(l.b)], SEL, true); }
      else if (state.sel.t === "cut") box = frame([parse(state.sel.ref)], SEL, true);
      else if (state.sel.t === "tp" && findTp(state.proj, state.sel.id)) box = frame([parse(findTp(state.proj, state.sel.id).t.at)], SEL, true);
      else if (state.sel.t === "track") trackRuns(state.sel.ref).forEach(function (u) {
        if (BREAD) { s += '<rect data-net="1" x="' + (X(u[1]) - P * 0.45) + '" y="' + (Y(u[0]) - P * 0.45) + '" width="' + (X(u[3]) - X(u[1]) + P * 0.9) + '" height="' + (Y(u[2]) - Y(u[0]) + P * 0.9) + '" rx="' + P * 0.45 + '" fill="#0a8f9a" fill-opacity="0.22" stroke="#0a8f9a" stroke-width="2.4"/>'; return; }
        s += '<rect x="' + (X(u[1]) - P * 0.46) + '" y="' + (Y(u[0]) - P * 0.4) + '" width="' + (X(u[2]) - X(u[1]) + P * 0.92) + '" height="' + P * 0.8 + '" rx="' + P * 0.4 + '" fill="#0a8f9a" fill-opacity="0.22" stroke="#0a8f9a" stroke-width="2.4"/>'; });
    }
    (state.marks || []).forEach(function (h) { h = parse(h);      // white under blue, so it shows on a red LED too
      s += '<circle cx="' + X(h.c) + '" cy="' + Y(h.r) + '" r="' + P * 0.55 + '" fill="none" stroke="#fff" stroke-width="6"/>' + ring(h, SEL, P * 0.55); });
    if (t && t.t === "link" && t.a) s += ring(parse(t.a), SEL);
    if (t && t.t === "wire" && t.from && t.from.board === state.board) s += ring(parse(t.from.ref), SEL);
    if (t && t.leads) t.leads.forEach(function (l) { if (l.at) s += ring(parse(l.at), SEL); });
    var gh = state.ghost;
    if (gh && gh.cells) { frame(gh.cells, gh.ok ? OK : BAD, false); gh.pins.forEach(function (h) { s += '<circle cx="' + X(h.c) + '" cy="' + Y(h.r) + '" r="' + P * 0.2 + '" fill="' + (gh.ok ? OK : BAD) + '"/>'; }); }
    else if (gh && gh.hole) s += ring(gh.hole, gh.ok ? OK : BAD);
    if (state.cur && document.activeElement === $("pl-sheet")) s += ring(state.cur, "#10223a", P * 0.44);
    g.innerHTML = s;

    /* The bar for the picked part has a row of its own above the board.  It used to sit on the board, over holes. */
    var show = box && !t;
    bar.hidden = !show;
    if (!show) return;
    var f2 = selPart(), part = state.sel.t === "part" && f2, L = part && (defFor(f2.x) || {}).type && defFor(f2.x).type.lengths, pad = part && f2.x.footprint === "term-1";
    var li = L ? L.indexOf(f2.x.footprint) : -1;
    var ledDef = part && !pad && (defFor(f2.x) || {}).def, ledCols = ledDef && ledDef.colours, lk0 = state.sel.t === "link" && pb().links[state.sel.i];
    var colHtml = lk0 ? colBtn("thislink", lk0.colour || "blue", "Colour") : pad ? colBtn("colour", f2.x.colour || "blue", "Colour")
      : ledCols ? colBtn("ledcolour", ledCols.filter(function (c) { return String(f2.x.value).indexOf(c) >= 0; })[0] || "red", "Colour", null, LEDHEX) : "";
    var html = colHtml + (part && !pad && (turnsOf(f2.x.footprint) || f2.x.rot) ? '<button type="button" data-a="rotate" title="Rotate (key R)">' + ic("rot") + "<span>Rotate</span></button>" : "") +
      (part && canTurn(f2.x) ? '<button type="button" data-a="turn" title="Turn round: the legs swap holes">' + ic("turn") + "<span>Turn round</span></button>" : "") +
      (L ? '<span class="legs-s"><button type="button" data-a="legs-" aria-label="Legs closer together"' + (li <= 0 ? " disabled" : "") + ">" + ic("minus") + '</button><span>Legs</span><button type="button" data-a="legs+" aria-label="Legs further apart"' + (li >= L.length - 1 ? " disabled" : "") + ">" + ic("plus") + "</button></span>" : "") +
      (part || state.sel.t === "tp" ? '<button type="button" data-a="move" title="Move: then pick the new hole">' + ic("move") + "<span>Move</span></button>" : "") +
      (state.sel.t === "off" && state.sel.pin && f2.x.leads.some(function (l) { return l.pin === state.sel.pin && l.at; }) ? '<button type="button" data-a="movelead" title="Move this lead: then pick the new hole">' + ic("move") + "<span>Move this lead</span></button>" : "") +
      '<button type="button" data-a="delete" title="Delete">' + ic("del") + "<span>Delete</span></button>";
    if (bar.dataset.h !== html) { bar.innerHTML = html; bar.dataset.h = html; }      // never swap a button out from under a press
  }

  /* every stretch of copper on this board that is joined to the picked hole: [row, first hole, last hole] */
  function trackRuns(r0) {
    var key = state.board + "|" + r0; if (state.tcache[key]) return state.tcache[key];
    var m = state.model, n = m.netAt(state.board, r0), runs = [], b = B();
    if (BREAD) {                          // [top row, first column, bottom row, last column] of each column or rail that is joined
      var at0 = parse(r0), sets = b.board.rails.map(function (q) { var c1 = 0, c2 = 0; for (var k = 1; k <= b.cols; k++) if (b.board.hole(q.r, k)) { c1 = c1 || k; c2 = k; } return [q.r, c1, q.r, c2]; });
      b.board.bands.forEach(function (q) { for (var k = 1; k <= b.cols; k++) sets.push([q[0], k, q[1], k]); });
      runs = sets.filter(function (u) {
        if (at0.r >= u[0] && at0.r <= u[2] && at0.c >= u[1] && at0.c <= u[3]) return true;
        var z = n && m.netAt(state.board, ref({ r: u[0], c: u[1] })); return !!z && z.i === n.i;
      });
      return (state.tcache[key] = runs);
    }
    if (!n) {
      var h0 = parse(r0), cut = {}, lo = h0.c, hi = h0.c;
      pb().cuts.forEach(function (k) { var q = parse(k); if (q.r === h0.r) cut[q.c] = 1; });
      if (!cut[h0.c]) { while (lo > 1 && !cut[lo - 1]) lo--; while (hi < b.cols && !cut[hi + 1]) hi++; runs.push([h0.r, lo, hi]); }
    }
    else for (var r = 0; r < b.rows; r++) {
      var from = 0;
      for (var c = 1; c <= b.cols + 1; c++) {
        var q = c <= b.cols ? m.netAt(state.board, ref({ r: r, c: c })) : null, same = !!q && q.i === n.i;
        if (same && !from) from = c;
        if (!same && from) { runs.push([r, from, c - 1]); from = 0; }
      }
    }
    return (state.tcache[key] = runs);
  }
  function holeAt(e) {
    var svg = $("pl-board").firstElementChild; if (!svg) return null;
    var m = svg.getScreenCTM(); if (!m) return null;
    var pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    var h = { r: Math.round(pt.y / P), c: Math.round(pt.x / P) + 1 };
    if (BREAD) { for (var k = 0, best = 99; k < 14; k++) { var far = Math.abs(BB.rowY[k] - pt.y / P); if (far < best) { best = far; h.r = k; } } }
    if (!inBoard(h) || Math.abs(pt.y - rowY(h.r)) > P * 0.6 || Math.abs(pt.x - (h.c - 1) * P) > P * 0.6) return null;
    return h;
  }
  /* what the pointer would do in this hole: green if it fits, red if not */
  function ghostAt(h, grab) {
    var t = state.tool, g = null;
    if (!h) { state.ghost = null; overlay(); return; }
    state.cur = h;
    if (grab || (t && (t.t === "move" || (t.t === "place" && !PARTS[t.name].types[t.ti].off)))) {
      var x, at, id = grab ? grab.id : t.id;
      if (grab || t.t === "move") {
        var f = findPart(state.proj, id); at = atMoved(f.x, h, grab);
        x = { footprint: f.x.footprint, rot: f.x.rot || 0 };
      } else { var type = PARTS[t.name].types[t.ti]; x = { footprint: type.fp, rot: (type.rot + (t.turn || 0)) % 360 }; at = atFor(type.fp, x.rot, h); }
      if (!at || at.r < 0 || at.c < 1) g = { hole: h, ok: false };
      else {
        x.at = ref(at);
        var c = cellsFor(x), cells = c.pins.map(function (q) { return q.hole; }).concat(c.body);
        var ok = cells.every(inBoard) && tryEdit(function (p) {
          if (id) findPart(p, id).x.at = x.at; else pb(p).parts.push({ id: "\u0001new", footprint: x.footprint, at: x.at, rot: x.rot });
        }).ok;
        g = { cells: cells, pins: c.pins.map(function (q) { return q.hole; }), ok: ok };
        if (BREAD && !ok) { g.cells = cells.filter(inBoard); g.pins = g.pins.filter(inBoard); if (!g.cells.length) g = { hole: h, ok: false }; }
      }
    } else if (t) {
      var hit = hits()[hid(h)];
      g = { hole: h, ok: t.t === "cut" ? (!hit || hit.t === "cut" || (hit.t === "part" && !hit.pin)) : t.t === "wire" ? (!hit || (hit.t === "part" && freePad(hit.id))) : !hit };
    }
    state.ghost = g; overlay();
  }
  function boardClick(h, target) {
    if (state.side === "copper") return;
    var near = function (q) { return target && target.closest ? target.closest(q) : null; };
    if (LESSON && h && LESSON.pick(ref(h))) { state.cur = h; return; }
    if (state.tool) { if (h) { state.cur = h; toolClick(h, hits()[hid(h)]); } return; }
    var hit = h ? hits()[hid(h)] : null;
    if (h) state.cur = h;
    var lk = near("[data-link]");
    if (!hit && lk) pb().links.forEach(function (l, i) { if (l.a + "-" + l.b === lk.getAttribute("data-link")) hit = { t: "link", i: i }; });
    if (!hit) {                                   // not on a leg hole: the body, the wire or its number still picks it
      var pw = near("[data-padwire],[data-wirepad]"), bd = near("[data-body]"), of = near("[data-off]"), lw = near("[data-leadwire]");
      var lb = near("[data-label]");
      if (lb) hit = findPart(state.proj, lb.getAttribute("data-label")) ? { t: "part", id: lb.getAttribute("data-label") } : null;
      else if (pw) hit = { t: "part", id: pw.getAttribute("data-padwire") || pw.getAttribute("data-wirepad") };
      else if (bd) hit = { t: "part", id: bd.getAttribute("data-body") };
      else if (of) hit = { t: "off", id: of.getAttribute("data-off") };
      else if (lw) hit = { t: "off", id: lw.getAttribute("data-leadwire").split(".")[0], pin: lw.getAttribute("data-leadwire").split(".")[1] };
    }
    if (!h && !hit) { if (state.sel) { state.sel = null; render(true); } return; }
    state.sel = !hit ? { t: "track", ref: ref(h) } : hit.t === "part" ? { t: "part", id: hit.id } : hit.t === "off" ? { t: "off", id: hit.id, pin: hit.pin } : hit;
    state.marks = null; state.msg = ""; toDetails(); state.renaming = false; tabs(); hint(); overlay(); panel();
  }


  /* ---- choosers (teacher, 22 Dec 2026).  A colour is a row of swatches.  Two to four options are
     labelled buttons.  A number has minus and plus.  A list is kept only for long sets. ---- */
  var SIZES = [["small", "Small", "9 tracks by 25 holes"], ["large", "Large", "24 tracks by 37 holes"], ["own", "My own size", "4 to 26 by 10 to 64"]];
  if (BREAD) SIZES = [["half", "Half board", "30 columns"], ["full", "Full board", "63 columns"]];
  function sizeOf(pick, t, h) { return pick === "half" ? [14, 30] : pick === "full" ? [14, 63] : pick === "small" ? [9, 25] : pick === "large" ? [24, 37] : [Math.round(+$(t).value), Math.round(+$(h).value)]; }
  var printOpt = { size: "scale", side: "top", boards: "all" };
  var HEX = { red: "#c0392b", black: "#2b2b2b", blue: "#2668b8", green: "#1d8a4e", yellow: "#d3a017", orange: "#d2691e", purple: "#8e44ad", pink: "#d9659b", brown: "#7b4a2a", grey: "#607078", white: "#ffffff" };
  var LEDHEX = { red: "#d8322b", green: "#2fa84f", yellow: "#f2c230", blue: "#2f6fd6" };
  function dataAttrs(o) { return Object.keys(o || {}).map(function (k) { return " data-" + k + '="' + esc(o[k]) + '"'; }).join(""); }
  function swatches(f, list, now, label, extra, hex) {
    hex = hex || HEX;
    return '<div class="ch"><b>' + label + "<span>" + esc(now) + '</span></b><div class="sw-set" role="radiogroup" aria-label="' + label + '">' + list.map(function (c) {
      return '<button type="button" class="sw' + (c === "white" || c === "yellow" ? " pale" : "") + '" role="radio" aria-checked="' + (c === now) + '" data-f="' + f + '" data-v="' + c + '"' + dataAttrs(extra) +
        ' aria-label="' + c + '" title="' + c + '" style="--c:' + hex[c] + '"><i></i><em>' + c + "</em></button>"; }).join("") + "</div></div>";
  }
  function seg(f, label, opts, now, extra, cls, name) {
    return '<div class="ch">' + (label ? "<b>" + label + "</b>" : "") + '<div class="seg' + (cls ? " " + cls : "") + '" role="radiogroup" aria-label="' + (label || name || "Options") + '">' + opts.map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (String(o[0]) === String(now)) + '" data-f="' + f + '" data-v="' + esc(o[0]) + '"' + (name ? ' name="' + name + '" value="' + esc(o[0]) + '"' : "") + dataAttrs(extra) + ">" +
        "<span>" + esc(o[1]) + (o[2] ? "<small>" + esc(o[2]) + "</small>" : "") + "</span></button>"; }).join("") + "</div></div>";
  }
  function colBtn(f, now, word, extra, hex, cls) {
    return '<button type="button" class="colbtn' + (cls ? " " + cls : "") + '" data-colpop="' + f + '" data-now="' + esc(now) + '"' + dataAttrs(extra) + ' aria-haspopup="dialog" title="Colour: ' + esc(now) + '. Pick to change it" style="--c:' + (hex || HEX)[now] + '"><i></i><span>' + word + "</span></button>";
  }
  function stepper(id, label, min, max, val) {
    return '<span class="stp" role="group" aria-label="' + label + '"><button type="button" data-step="-1" data-for="' + id + '" aria-label="' + label + ': one fewer">' + ic("minus") + '</button><input type="number" id="' + id + '" min="' + min + '" max="' + max + '" value="' + val +
      '" aria-label="' + label + " (" + min + " to " + max + ')"><button type="button" data-step="1" data-for="' + id + '" aria-label="' + label + ': one more">' + ic("plus") + "</button></span>";
  }
  /* the colour box that opens from a Colour button (the bar beside a part, the hint line, the Wires list) */
  var swpop = null;
  function closeSw(focus) {
    if (!swpop) return;
    var o = swpop.opener, f = swpop.f; swpop.el.remove(); swpop = null;
    if (focus) { if (!document.contains(o)) o = document.querySelector('[data-colpop="' + f + '"]'); if (o) o.focus(); }
  }
  function colourPop(opener) {
    var same = swpop && swpop.opener === opener; closeSw(); if (same) return;
    var ds = opener.dataset, extra = {}, el = document.createElement("div");
    ["pin", "n"].forEach(function (k) { if (ds[k] !== undefined) extra[k] = ds[k]; });
    el.className = "swpop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Pick a colour");
    el.innerHTML = ds.colpop === "ledcolour" ? swatches("ledcolour", PARTS.LED.colours, ds.now, "Colour", extra, LEDHEX) : swatches(ds.colpop, COLOURS, ds.now, "Colour", extra);
    document.body.appendChild(el);
    var r = opener.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(6, Math.min(r.left, window.innerWidth - w - 6)) + "px";
    el.style.top = (r.bottom + 6 + h > window.innerHeight ? Math.max(6, r.top - h - 6) : r.bottom + 6) + "px";
    swpop = { el: el, opener: opener, f: ds.colpop };
    (el.querySelector('[aria-checked="true"]') || el.querySelector("button")).focus();
  }
  /* one press on a swatch or an option button */
  function choose(b) {
    var ds = b.dataset, f = ds.f, v = ds.v, host = b.closest("#info,#hint,#pop"), inPop = swpop && swpop.el.contains(b);
    if (f === "pl-type") retype(+v);
    else if (f === "size") {
      [].forEach.call(b.parentNode.children, function (o) { o.setAttribute("aria-checked", o === b); });
      var own = $("pop").querySelector(".ownsize"); if (own) own.hidden = v !== "own";
      return;
    }
    else if (f.indexOf("pr-") === 0) { printOpt[f.slice(3)] = v; printPop(true); }
    else fieldChange({ dataset: ds, value: v, checked: v === "1" });
    if (inPop) { closeSw(true); return; }
    var nb = (host || document).querySelector('[data-f="' + f + '"][data-v="' + v + '"]' + (ds.pin !== undefined ? '[data-pin="' + ds.pin + '"]' : ""));
    if (nb) nb.focus();
  }

  /* ------------------------------------------------------------ right panel */
  var opt = function (list, now) { return list.map(function (c) { return '<option' + (c === now ? " selected" : "") + ">" + esc(c) + "</option>"; }).join(""); };
  var field = function (label, html) { return '<label class="field"><span>' + label + "</span>" + html + "</label>"; };
  /* what each leg does, for parts whose drawing shows only the pin numbers */
  var JOBS = { "relay-g5v1": { 2: "coil", 9: "coil", 5: "common (joined to 6)", 6: "common (joined to 5)", 1: "normally closed contact", 10: "normally open contact" },
    "led-bi-3": { 1: "red +", 2: "common \u2212", 3: "green +" }, "led-rgb-rd": { 1: "red +", 2: "common \u2212", 3: "blue +", 4: "green +" }, "led-rgb-sq": { 1: "common +", 2: "blue \u2212", 3: "green \u2212", 4: "red \u2212" } };
  function detailsHtml() {
    var m = state.model, s = state.sel, t = state.tool, h = "";
    if (state.view === "all") return '<section><h2>Whole project</h2><div class="body"><p class="big">' + esc(state.proj.title || "Untitled project") + "</p><p>" + m.boards.length + " boards, " +
      state.proj.wires.length + " wires between them, " + Object.keys(m.parts).filter(function (id) { return m.parts[id].footprint !== "term-1"; }).length + " components.</p><p>Pick a board to open it.</p></div></section>";
    if (t && t.t === "link") return '<section><h2>' + W.LinkWire + '</h2><div class="body">' + swatches("linkcolour", COLOURS, state.linkColour, "Colour of the next " + W.link) +
      '<p class="help-t">Red is for +V. Black is for 0 V.</p></div></section>';
    var f = selPart();
    if (s && (s.t === "part" || s.t === "off") && f) {
      var d = defFor(f.x), x = f.x, pad = x.footprint === "term-1", wire = pad && state.proj.wires.filter(function (w) { return w.from === x.id + ".1" || w.to === x.id + ".1"; })[0];
      h = '<section><h2>' + esc(wire ? "Wire " + wire.n : d ? d.name : "Component") + '</h2><div class="body">';
      if (wire) {
        var other = (wire.from === x.id + ".1" ? wire.to : wire.from).split(".")[0], ob = findPart(state.proj, other);
        h += '<p class="big">Wire ' + wire.n + ": " + esc(B().name) + " to " + esc(state.proj.boards[ob.bi].name) + '</p><p class="joined">From ' + W.hole(x.at) + " here to " + W.hole(ob.x.at) + " " + esc(onBoard(state.proj.boards[ob.bi].name)) +
          (wire.via ? ", through " + esc(wire.via.replace(".", " way ")) : "") + ".</p>";
      }
      h += field("Name", '<input type="text" data-f="id" value="' + esc(x.id) + '" maxlength="8" autocomplete="off">');
      if (d && d.def.types.length > 1) {
        var same = d.def.types.map(function (ty, i) { return { ty: ty, i: i }; }).filter(function (e) { return !!e.ty.off === !!f.off && (!f.off || e.ty.leads.length === x.leads.length); });
        if (same.length > 4) h += field("Type", '<select data-f="type">' + same.map(function (e) { return '<option value="' + e.i + '"' + (e.i === d.ti ? " selected" : "") + ">" + esc(e.ty.name) + "</option>"; }).join("") + "</select>");
        else if (same.length > 1) h += seg("type", "Type", same.map(function (e) { return [e.i, e.ty.name]; }), d.ti, null, same.length > 2 ? "col2" : "");
      }
      if (d && d.def.colours) h += swatches("ledcolour", d.def.colours, d.def.colours.filter(function (c) { return String(x.value).indexOf(c) >= 0; })[0] || "red", "Colour", null, LEDHEX);
      else if (d && d.def.supply && kindOf(x) === "bench-supply") {
        var vs = [5, 6, 9, 12], vnow = m.supply.volts;
        h += seg("volts", "Supply voltage", vs.map(function (v) { return [v, v + " V"]; }), vnow) +
          '<label class="field other"><span>Other voltage</span><input type="text" inputmode="decimal" data-f="volts" value="' + esc(vnow === null || vs.indexOf(vnow) >= 0 ? "" : vnow) + '" autocomplete="off"></label>';
      }
      else if (d && d.def.supply) h += field("Volts", '<input type="text" inputmode="decimal" data-f="volts" value="' + esc(m.supply.volts === null ? "" : m.supply.volts) + '" autocomplete="off">');
      else if (!(d && d.def.strip)) h += field(pad ? "Label" : "Value", '<input type="text" data-f="value" value="' + esc(x.value === null || x.value === undefined ? "" : x.value) + '" maxlength="24" autocomplete="off">');
      if (pad) h += swatches("colour", COLOURS, x.colour || "blue", "Colour") + (wire ? '<p class="help-t">Both ends of the wire change colour together.</p>' : "");
      if (f.off) {
        var stripsHere = pb().offBoard.filter(function (o) { return kindOf(o) === "terminal-strip" && o.id !== x.id; }), d2 = d && d.type, many = x.leads.length > 2;
        h += '<h3 class="sub3">Leads</h3>';
        x.leads.forEach(function (l, i) {
          var words = d && d.def.strip ? "way " + l.pin : d2 && d2.leads[i] ? d2.leads[i][2] : "lead " + l.pin;
          var where = l.at ? W.hole(l.at) : l.to ? "to " + l.to.replace(".", " way ").replace(/ way ([+-])$/, " $1") : "not joined";
          var fixed = kindOf(x) === "fuse-inline" && i === 0, col = l.colour || "blue";
          h += '<div class="lead2"><div class="hd"><b>' + esc(words) + "</b><span>" + esc(where) + "</span></div>" +
            (many ? "" : swatches("leadcolour", COLOURS, col, "Colour", { pin: l.pin })) + '<div class="seg goes" role="group" aria-label="Where ' + esc(words) + ' goes">' +
            (many ? colBtn("leadcolour", col, esc(col), { pin: l.pin }) : "");
          if (!fixed) {
            h += '<button type="button" data-f="leadto" data-v="hole" data-pin="' + esc(l.pin) + '"><span>' + (l.at || l.to ? "Pick a new hole" : "Pick a hole") + "</span></button>" +
              (d && d.def.strip && (l.at || l.to) ? '<button type="button" data-f="leadto" data-v="none" data-pin="' + esc(l.pin) + '"><span>Not joined</span></button>' : "");
            if (!(d && d.def.strip) && stripsHere.length) h += '<select data-f="leadto" data-pin="' + esc(l.pin) + '" aria-label="Join ' + esc(words) + ' to a terminal strip way"><option value="">A strip way</option>' +
              stripsHere.map(function (o) { return o.leads.map(function (w) { return '<option value="' + esc(o.id + "." + w.pin) + '">' + esc(o.id + " way " + w.pin) + "</option>"; }).join(""); }).join("") + "</select>";
          }
          h += "</div></div>";
        });
        if (d && d.def.strip) h += '<div class="row"><button type="button" class="btn" data-a="way-"' + (x.leads.length <= 1 ? " disabled" : "") + '>Remove a way</button><button type="button" class="btn" data-a="way+"' + (x.leads.length >= 12 ? " disabled" : "") + ">Add a way</button></div>";
      } else {
        var legs = m.parts[x.id] ? m.parts[x.id].pins : [], L = d && d.type && d.type.lengths, li = L ? L.indexOf(x.footprint) : -1;
        if (L && li >= 0) h += '<div class="ch"><b>Legs<span>covers ' + (parseInt(x.footprint.split("-").pop(), 10) || "") + ' holes</span></b><span class="stp" role="group" aria-label="Legs"><button type="button" data-a="legs-" aria-label="Legs closer together"' + (li <= 0 ? " disabled" : "") + ">" + ic("minus") +
          '</button><output>' + (parseInt(x.footprint.split("-").pop(), 10) || "") + '</output><button type="button" data-a="legs+" aria-label="Legs further apart"' + (li >= L.length - 1 ? " disabled" : "") + ">" + ic("plus") + "</button></span></div>";
        var job = JOBS[x.footprint] || {};
        if (!pad && (legs.length <= 4 || JOBS[x.footprint])) h += (d && d.type.tip && (x.rot || 0) === d.type.rot ? '<p class="note">' + esc(d.type.tip) + "</p>" : "") + '<dl class="legs">' + legs.map(function (pid) { var q = m.pins[pid], net = m.netOf(pid);
          return "<dt>" + esc((SBD.project.legWords ? SBD.project.legWords(m, pid) : "leg " + q.pin) + (job[q.pin] ? ", " + job[q.pin] : "")) + "</dt><dd>" + (q.ref ? W.hole(q.ref) : "not in a hole") + (net && net.name ? ", " + esc(netWords(net)) : "") + "</dd>"; }).join("") + "</dl>";
        if (!BREAD && x.footprint.indexOf("dip-") === 0 && !(d && d.def.types.length > 1)) h += seg("socket", "Fitted", [["1", "In a socket"], ["0", "Soldered in"]], x.socket ? "1" : "0");
      }
      h += '<div class="row">' + (wire ? '<button type="button" class="btn" data-goto="' + esc((wire.from === x.id + ".1" ? wire.to : wire.from).split(".")[0]) + '">Go to the other end</button>' : "") +
        (!f.off && !pad ? '<button type="button" class="btn" data-a="rotate">' + ic("rot") + "Rotate</button>" : "") + (!f.off && canTurn(x) ? '<button type="button" class="btn" data-a="turn">' + ic("turn") + "Turn round</button>" : "") +
        '<button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete " + esc(wire ? "wire " + wire.n : x.id) + "</button></div></div></section>";
      return h;
    }
    if (s && s.t === "link" && pb().links[s.i]) { var l2 = pb().links[s.i];
      return '<section><h2>' + W.LinkWire + " " + l2.n + '</h2><div class="body"><p class="big">' + W.hw(l2.a) + " to " + W.hw(l2.b) + "</p>" + swatches("thislink", COLOURS, l2.colour || "blue", "Colour") +
        '<p class="help-t">Red is for +V. Black is for 0 V.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete this " + W.link + "</button></div></div></section>"; }
    if (s && s.t === "tp" && findTp(state.proj, s.id)) { var tp = findTp(state.proj, s.id).t, tnet = m.netAt(state.board, tp.at);
      return '<section><h2>Test point</h2><div class="body"><p class="big">' + esc(tp.id) + ", " + W.hole(tp.at) + "</p>" + (tnet && tnet.name ? "<p>On the connection <b>" + esc(netWords(tnet)) + "</b>.</p>" : "") +
        field("Should read", '<input type="text" data-f="tpdesc" data-tp="' + esc(tp.id) + '" value="' + esc(tp.desc || "") + '" maxlength="40" autocomplete="off">') +
        '<p class="help-t">Write what a meter should show here, such as 5 V or 0 V.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete " + esc(tp.id) + "</button></div></div></section>"; }
    if (s && s.t === "track") return trackHtml(s.ref);
    if (s && s.t === "cut") return '<section><h2>Track cut</h2><div class="body"><p class="big">Hole ' + s.ref + '</p><p>The copper is cut away under this hole.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Mend this cut</button></div></div></section>";

    var b = pb(), offs = b.offBoard || [];
    h = '<section><h2>This board</h2><div class="body"><p class="big">Board ' + state.board + ": " + esc(B().name) + "</p><p>" + W.size(B()) + ". " + onIt(b) + " on it.</p>";
    if (offs.length) h += '<h3 class="sub3">Off the board</h3><ul class="offlist">' + offs.map(function (o) { return '<li><button type="button" class="btn" data-sel="' + esc(o.id) + '">' + esc(o.id + (o.value ? " " + o.value : "")) + "</button></li>"; }).join("") + "</ul>";
    if (isEmpty() && state.proj.boards.length === 1) h += '<div class="emptycard"><p><b>New here?</b> ' + W.example + '</p><div class="row"><button type="button" class="btn" data-a="example">Open the example</button></div></div>';
    return h + "</div></section>";
  }
  function onIt(b) { var n = b.parts.filter(function (x) { return x.footprint !== "term-1"; }).length; return n + (n === 1 ? " component" : " components"); }
  function bword(name) { return /board/i.test(name) ? name : name + " board"; }
  function onBoard(name) { return /^board \d+$/i.test(name) ? "on " + name.toLowerCase() : "on the " + bword(name); }
  function toBoardWords(name) { return onBoard(name).replace(/^on /, "to "); }
  /* the engine calls an unnamed connection "Net 3"; a pupil reads "Connection 3" */
  function netWords(n) { return String(n.name || "").replace(/^Net (\d+)$/, "Connection $1"); }
  /* every leg on a connection.  A fuse clip has two legs with one name, so it is said once. */
  function legList(n) {
    var o = [], c = {}; n.pins.map(pinWords).forEach(function (w) { if (!c[w]) o.push(w); c[w] = (c[w] || 0) + 1; });
    return o.map(function (w) { return w + (c[w] > 1 ? " (" + c[w] + " legs)" : ""); }).join(", ");
  }
  /* one leg, named as the checks name it: "LED1's anode (+)", "IC1 pin 3" */
  function pinWords(id) {
    var q = state.model.pins[id], p = state.model.parts[q.comp];
    if (FP_PAD(q.comp)) return q.comp + " pad";
    return p.kind === "chip" ? q.comp + " pin " + q.pin : q.comp + "'s " + SBD.project.legWords(state.model, id);
  }
  function FP_PAD(id) { var f = findPart(state.proj, id); return !!f && f.x.footprint === "term-1"; }
  function wireOf(pinId) { return state.proj.wires.filter(function (w) { return w.from === pinId || w.to === pinId; })[0]; }
  function boardNameOf(pinId) { var q = state.model.pins[pinId]; return q ? state.model.boards[q.board - 1].name : ""; }
  function trackHtml(r0) {
    var m = state.model, n = m.netAt(state.board, r0), h = '<section><h2>' + W.netPicked + '</h2><div class="body"><p class="big">' + W.net(r0) + ", " + esc(bword(B().name)) + "</p>";
    if (pb().cuts.indexOf(r0) >= 0) return h + "<p>The copper is cut at hole " + r0 + ".</p></div></section>";
    if (!n || !n.pins.length) return h + "<p>Nothing is joined to " + W.thisNet + " yet.</p></div></section>";
    var here = n.pins.filter(function (x) { return m.pins[x].board === state.board; });
    h += "<p>On this board it joins:</p><ul class=\"joined\">";
    here.forEach(function (x) { var w = wireOf(x);
      if (w) { var far = w.from === x ? w.to : w.from; h += '<li><button type="button" class="linkbtn" data-goto="' + esc(far.split(".")[0]) + '">Wire ' + w.n + ", " + esc(toBoardWords(boardNameOf(far))) + "</button></li>"; }
      else h += "<li>" + esc(pinWords(x)) + (m.pins[x].ref ? " (" + W.hole(m.pins[x].ref) + ")" : "") + "</li>"; });
    h += "</ul><p>Name of this connection:</p>";
    var fixed = n.kind === "pos" || n.kind === "neg";
    if (state.renaming && !fixed && n.kind !== "alone") h += '<div class="nameline edit"><input type="text" id="pl-netname" value="' + esc(netWords(n)) + '" maxlength="24" autocomplete="off" aria-label="Name of this connection"><button type="button" class="btn" data-a="savename">Save</button></div>';
    else h += '<div class="nameline"><span><b>' + esc(netWords(n) || "No name yet") + "</b></span>" + (fixed || n.kind === "alone" ? "" : '<button type="button" class="btn" data-a="rename">Rename</button>') + "</div>";
    var others = n.boards.filter(function (b) { return b !== state.board; }).map(function (b) { return m.boards[b - 1].name; });
    if (others.length) h += '<p class="note">This connection is also on: ' + esc(others.join(", ")) + ".</p>";
    return h + "</div></section>";
  }
  function saveName() {
    var el = $("pl-netname"), v = el ? el.value.trim() : "", n = state.model.netAt(state.board, state.sel.ref); state.renaming = false;
    if (!n || !n.pins.length || v === netWords(n)) { panel(); toBoard(); return; }
    var same = function (t) { return String(t).toLowerCase().replace(/\s+/g, ""); }, bad = v && /^(net|connection)\s*\d+$/i.test(v);
    var rail = /^(0\s*v|gnd|ground|\+?\s*\d+(\.\d+)?\s*v|\+\s*v)$/i.test(v);
    var twin = v && state.model.nets.some(function (o) { return o.pins.join() !== n.pins.join() && same(o.name || "") === same(v); });
    if (bad || rail || twin) { say(rail ? "That is the name of a supply connection. Pick a different name." : bad ? "Names like \"" + v + "\" are kept for connections with no name. Pick a different one." : "Another connection is already called " + v + ". Pick a different name."); panel(); return; }
    if (!apply(function (p) { var nn = p.netNames || (p.netNames = {});
      Object.keys(nn).forEach(function (k) { if (n.pins.indexOf(k) >= 0 || k === n.name || k === n.defaultName) delete nn[k]; });
      if (v) nn[n.pins[0]] = v; })) panel();
    toBoard();
  }

  /* Check my board: the engine's messages as they are.  Once checked, the list is kept: a problem that has gone
     stays in the list with a tick, so the pupil sees the fix worked.  A problem is known by the engine's key (what is
     wrong, and where), not by its words, so a leg that only moved is not "fixed".  While the supply is shorted
     nothing else can be checked, so nothing else is ticked. */
  var FIXED_MAX = 5;
  function split(res) { return { bad: res.messages.filter(function (x) { return x.level < 3; }), tidy: res.messages.filter(function (x) { return x.level > 2; }), notes: res.notes || [], shorted: res.shorted }; }
  function problems() {
    var res = SBD.project.check(state.model), cur = res.messages, now = {}, r = split(res);
    cur.forEach(function (x) {
      var was = state.checked.filter(function (c) { return c.key === x.key; })[0];
      now[x.key] = 1; if (was) was.m = x; else state.checked.push({ key: x.key, m: x });
    });
    r.open = r.bad.concat(r.tidy, r.notes);
    r.fixed = r.shorted ? [] : state.checked.filter(function (c) { return !now[c.key]; }).map(function (c) { return c.m; });
    return r;
  }
  function runCheck() {
    if (!CHECK_MY_BOARD) return;
    state.checked = []; state.ptab = "checks"; state.tool = null; markPalette(); tabs();
    if (!shown.info) setFold("info", true, true);
    var r = problems();
    say(bare() && !r.open.length ? "There is nothing to check yet." : r.bad.length ? "Pick a problem to find it on the board. The list updates as you work." : fixedWords(r) ? "Checked. " + fixedWords(r) + "." : r.tidy.length ? "Checked. No problems found, but there is something to tidy up." : "Checked. No problems found.", true); panel();
  }
  function probRow(x, i, fixed) {
    return '<button type="button" class="prob ' + (fixed ? "fixed" : "l" + x.level) + '"' + (fixed ? " disabled" : ' data-prob="' + i + '"') + ">" + ic(fixed ? "ok" : x.level > 2 ? "info" : "warn") +
      '<span class="lv"><span class="lv-w">' + (fixed ? "Fixed" : esc(x.label)) + '</span></span><span class="t">' + esc(x.text) + '</span><span class="tag">' + esc(onBoard(x.tab).replace(/^o/, "O")) + "</span></button>";
  }
  function bare() { return !state.proj.boards.some(function (b) { return b.parts.length || (b.offBoard || []).length; }); }
  function safeWords(nb) { return "No unsafe wiring or gaps were found on " + (nb === 1 ? "this board" : nb === 2 ? "either board" : "any of the " + nb + " boards") + "."; }
  function tidyCount(n) { return n + (n === 1 ? " thing" : " things") + " to tidy up"; }
  /* An output that never changes has a heading of its own: "No problems found" would be wrong, and it may be the only thing wrong. */
  function fixedWords(r) {
    var on = r.bad.concat(r.tidy).filter(function (x) { return x.fixed; }); if (!on.length || r.bad.some(function (x) { return !x.fixed; })) return "";
    // the message is about one transistor or gate, so with more than one output on the project it is "an" output
    var outs = state.model.parts, one = Object.keys(outs).filter(function (id) { return /^(led|lamp|motor|solenoid|buzzer|loudspeaker|relay)/.test(outs[id].kind); }).length < 2, the = one ? "The" : "An";
    return the + (on.some(function (x) { return x.fixed === "on"; }) ? " output never changes" : " output may never change");
  }
  function countWords(r) { var f = fixedWords(r), n = r.tidy.length; if (f) f += ". "; if (f && !r.bad.length) return f + n + (n === 1 ? " thing" : " things") + " to look at"; return f + (r.bad.length ? r.bad.length + (r.bad.length === 1 ? " problem" : " problems") + " found" : "No problems found") + (r.tidy.length ? ", and " + tidyCount(r.tidy.length) : ""); }
  function checksHtml() {
    if (!state.checked) return '<section class="checks"><div class="body"><p class="sum">Not checked yet.</p><p>Pick <b>Check my board</b> to look for problems on every board.</p></div></section>';
    if (bare() && !problems().open.length) return '<section class="checks"><div class="body"><p class="sum">There is nothing to check yet.</p><p>Place a component first.</p></div></section>';
    var r = problems(), nb = state.model.boards.length, h = '<section class="checks">', more = r.fixed.length - FIXED_MAX;
    if (!r.bad.length && !fixedWords(r)) h += '<div class="okbox">' + ic("ok") + '<div><p class="sum">' + countWords(r) + ".</p><p>" + safeWords(nb) + "</p><p><b>This does not mean it is the right circuit.</b> The check cannot see every mistake, so compare the board with your circuit diagram before you switch on.</p></div></div>";
    else h += '<div class="body"><p class="sum">' + countWords(r) + ". Pick one to see it.</p><p>" + (r.shorted ? "Fix this short circuit first. The other checks cannot run until it has gone." : "The list updates as you work.") + "</p></div>";
    return h + r.open.map(function (x, i) { return probRow(x, i, false); }).join("") + r.fixed.slice(-FIXED_MAX).map(function (x) { return probRow(x, 0, true); }).join("") +
      (more > 0 ? '<div class="body"><p class="note">' + more + " more fixed.</p></div>" : "") + "</section>";
  }
  /* Pick a problem: open its board, light the part, link, wire or cut it is about, and bring it into view. */
  function showProblem(i) {
    var x = problems().open[i]; if (!x) return;
    if (x.board && (x.board !== state.board || state.view !== "board" || state.side === "copper")) { state.side = "top"; state.tool = null; openBoard(x.board); }
    var f = x.part && findPart(state.proj, x.part), li = -1, w = x.wire && state.proj.wires.filter(function (q) { return q.n === x.wire; })[0];
    if (x.link) pb().links.forEach(function (l, k) { if (l.a === x.link.a && l.b === x.link.b) li = k; });
    var end = w && [w.from, w.to].map(function (e) { return e.split(".")[0]; }).filter(function (id) { var g = findPart(state.proj, id); return g && g.bi === state.board - 1; })[0];
    state.tool = null;
    state.sel = f && f.bi === state.board - 1 ? { t: f.off ? "off" : "part", id: x.part } : li >= 0 ? { t: "link", i: li } : end ? { t: "part", id: end } : x.cut ? { t: "cut", ref: x.cut } : null;
    state.msg = ""; state.ptab = "checks"; markPalette(); tabs(); hint(); overlay(); panel(); intoView();
    if (narrow() && shown.info) { say(x.text, false); setFold("info", false, true); intoView(); }      // on a small screen the list is over the board: show the board, keep the problem in the hint
    toBoard();
  }
  function intoView() {
    var g = document.getElementById("pl-ov"), m = g && g.querySelector("rect,circle"), sh = $("pl-sheet"); if (!m || !state.sel) return;
    var a = m.getBoundingClientRect(), b = sh.getBoundingClientRect(), pad = 24;
    if (a.left < b.left + pad || a.right > b.right - pad) sh.scrollLeft += (a.left + a.right) / 2 - (b.left + b.right) / 2;
    if (a.top < b.top + pad || a.bottom > b.bottom - 70) sh.scrollTop += (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2;
  }

  function linkRows() { var o = []; state.proj.boards.forEach(function (b, bi) { b.links.forEach(function (l, i) { o.push({ b: b, bi: bi, l: l, i: i }); }); }); return o.sort(function (a, c) { return a.l.n - c.l.n; }); }
  /* a relay brings two cuts of its own, so the list is the engine's */
  function cutRows() {
    return state.proj.boards.map(function (b, bi) { var c = []; state.model.boards[bi].top.cuts.forEach(function (k) { c.push(k); });
      return { b: b, cuts: c.sort(function (x, y) { return x - y; }).map(function (k) { return ref({ r: Math.floor(k / 1000), c: k % 1000 }); }) }; }).filter(function (e) { return e.cuts.length; });
  }
  function listsHtml() {
    var m = state.model, t = state.ltab, h = '<section><div class="ltabs" role="tablist">' + [["parts", "Components"], ["conn", "Connections"], ["links", W.linksTab], ["wires", "Wires"], ["test", "Testing"]].map(function (x) {
      return '<button type="button" role="tab" data-ltab="' + x[0] + '" aria-selected="' + (x[0] === t) + '" tabindex="' + (x[0] === t ? 0 : -1) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    if (t === "parts") {
      var rows = "";
      state.proj.boards.forEach(function (b) { b.parts.concat(b.offBoard || []).forEach(function (x) { if (x.footprint === "term-1") return; var d = defFor(x);
        rows += "<tr><td>" + esc(x.id) + "</td><td>" + esc(d ? d.name : (m.parts[x.id] || {}).kind || "") + "</td><td>" + esc(x.value === null || x.value === undefined ? "" : x.value) + "</td></tr>"; }); });
      state.proj.strips.forEach(function (x) { rows += "<tr><td>" + esc(x.id) + "</td><td>Terminal strip</td><td>" + esc(x.value) + "</td></tr>"; });
      h += rows ? '<table class="ltable"><thead><tr><th>ID</th><th>Component</th><th>Value</th></tr></thead><tbody>' + rows + "</tbody></table>" : '<div class="body"><p>No components yet.</p></div>';
    }
    if (t === "conn") { var nets = SBD.project.netList(m);
      h += nets.length ? nets.map(function (n) { return '<div class="net"><b>' + esc(netWords(n)) + "</b><span>" + n.pins.length + " joined, on " + (n.boards.length === 1 ? "board " : "boards ") + n.boards.join(", ") +
        (n.wires.length ? ". Wires " + n.wires.join(", ") : "") + "</span><span>" + esc(legList(n)) + "</span></div>"; }).join("") : '<div class="body"><p>Nothing is joined yet.</p></div>'; }
    if (t === "links") {
      var many = state.proj.boards.length > 1, lr = linkRows(), cr = cutRows();
      h += lr.length ? '<table class="ltable"><thead><tr><th>' + (BREAD ? "Wire" : "Link") + '</th><th>From</th><th>To</th><th>Colour</th>' + (many ? "<th>Board</th>" : "") + "</tr></thead><tbody>" + lr.map(function (e) {
        return '<tr><td><button type="button" class="linkbtn" data-golink="' + e.bi + "," + e.i + '" aria-label="Find ' + W.link + " " + e.l.n + ' on the board">' + e.l.n + "</button></td><td>" + W.hw(e.l.a) + "</td><td>" + W.hw(e.l.b) + "</td><td>" + esc(e.l.colour || "blue") + "</td>" + (many ? "<td>" + esc(e.b.name) + "</td>" : "") + "</tr>"; }).join("") + "</tbody></table>"
        : '<div class="body"><p>No ' + W.linkWire + "s yet.</p></div>";
      if (!BREAD) h += '<div class="body"><h3 class="sub3">Track cuts</h3>' + (cr.length ? cr.map(function (e) { return "<p>" + (many ? "<b>" + esc(e.b.name) + ":</b> " : "") + e.cuts.length + (e.cuts.length === 1 ? " cut, " : " cuts, ") + e.cuts.join(", ") + ".</p>"; }).join("") : "<p>No track cuts yet.</p>") + "</div>";
    }
    if (t === "wires") {
      h += '<div class="body">' + (state.proj.wires.length ? '<ul class="wires">' + state.proj.wires.map(function (w) {
        var col = { red: "#c0392b", black: "#2b2b2b", yellow: "#7a5c00", blue: "#2668b8", green: "#17703f", orange: "#b35a00", white: "#5b6770", purple: "#6b3fa0", pink: "#a8336f", brown: "#6b4423", grey: "#5b6770" }[w.colour] || "#46566b";
        return '<li><button type="button" class="wn" data-goto="' + esc(w.from.split(".")[0]) + '" data-as="part" style="background:' + col + '" aria-label="Find wire ' + w.n + ' on the board" title="Find wire ' + w.n + '">' + w.n + "</button><span>" + esc(boardNameOf(w.from)) + " to " + esc(boardNameOf(w.to)) +
          '<br><span class="carries">Carries: ' + esc(w.signal || "not said") + "</span></span>" + colBtn("wirecolour", w.colour || "blue", esc(w.colour || "blue"), { n: w.n }, null, "btn") + "</li>"; }).join("") + "</ul>" : "<p>No wires between boards yet.</p>") + "</div>";
    }
    if (t === "test") { var tps = allTps(state.proj);
      h += tps.length ? '<table class="ltable tptable"><thead><tr><th>Point</th><th>Where</th><th>Should read</th></tr></thead><tbody>' + tps.map(function (e) { var n = m.netAt(e.bi + 1, e.t.at);
        return "<tr><td>" + esc(e.t.id) + "</td><td>" + esc(state.proj.boards[e.bi].name) + " " + W.hw(e.t.at) + (n && n.name ? "<br><span class=\"carries\">" + esc(netWords(n)) + "</span>" : "") +
          '</td><td><input type="text" data-f="tpdesc" data-tp="' + esc(e.t.id) + '" value="' + esc(e.t.desc || "") + '" maxlength="40" autocomplete="off" aria-label="What ' + esc(e.t.id) + ' should read"></td></tr>'; }).join("") + "</tbody></table>"
        : '<div class="body"><p>No test points yet. A test point marks a hole you will test with a meter.</p></div>';
      h += '<div class="body"><div class="row"><button type="button" class="btn" data-a="addtp">' + ic("plus") + "Add a test point</button></div></div>";
    }
    return h + "</section>";
  }
  function panel() {
    if (LESSON) {
      put($("ptabs"), [["task", "Task"], ["checks", "Checks"]].map(function (t) {
        return '<button type="button" role="tab" id="pl-pt-' + t[0] + '" aria-controls="info" data-ptab="' + t[0] + '" aria-selected="' + (state.ptab === t[0]) + '" tabindex="' + (state.ptab === t[0] ? 0 : -1) + '">' + t[1] + "</button>"; }).join(""));
      put($("info"), LESSON.panel(state.ptab));
      return;
    }
    var n = state.checked ? problems().bad.length : 0;
    $("ptabs").innerHTML = [["details", "Details"], ["checks", "Checks"], ["lists", "Lists"]].filter(function (t) { return CHECK_MY_BOARD || t[0] !== "checks"; }).map(function (t) {
      return '<button type="button" role="tab" id="pl-pt-' + t[0] + '" aria-controls="info" data-ptab="' + t[0] + '" aria-selected="' + (state.ptab === t[0]) + '" tabindex="' + (state.ptab === t[0] ? 0 : -1) + '">' + t[1] + (t[0] === "checks" && n ? ' <span class="cnt">' + n + "</span>" : "") + "</button>"; }).join("");
    $("info").innerHTML = state.ptab === "checks" ? checksHtml() : state.ptab === "lists" ? listsHtml() : detailsHtml();
    if (CHECK_MY_BOARD) $("checkbtn").disabled = false;
    if (state.renaming && $("pl-netname")) { $("pl-netname").focus(); $("pl-netname").select(); }
  }
  function fieldChange(el) {
    var k = el.dataset.f, v = el.value, f = selPart(), id = f && f.x.id, d = f && defFor(f.x);
    if (k === "linkcolour") { state.linkColour = v; keepUi("link", v); hint(); panel(); return; }
    if (k === "wirecolour") { var wn = +el.dataset.n; apply(function (p) { p.wires.forEach(function (w) { if (w.n !== wn) return; w.colour = v;
      [w.from, w.to].forEach(function (e) { var o = findPart(p, e.split(".")[0]); if (o) o.x.colour = v; }); }); }); return; }
    if (k === "tpdesc") { var tid = el.dataset.tp; apply(function (p) { findTp(p, tid).t.desc = v.trim(); }); return; }
    if (k === "thislink") { var i = state.sel.i; apply(function (p) { pb(p).links[i].colour = v; }); return; }
    if (!f) return;
    if (k === "id") { if (!rename(id, v)) panel(); return; }
    if (k === "value") {
      v = v.trim();
      if (f.x.footprint === "term-1") {            // a wire's two pads share one label
        setField(id, function (x, p) { x.value = v; p.wires.forEach(function (w) { [w.from, w.to].forEach(function (e, j) { if (e === id + ".1") { w.signal = v; var o = findPart(p, (j ? w.from : w.to).split(".")[0]); if (o) o.x.value = v; } }); }); });
        return;
      }
      if (d && d.def.ecap) {                        // the can's size goes with the value (SPEC 5.2 row 17)
        var uf = /([\d.]+)\s*(\u00b5|\u03bc|u|m)?F/i.exec(v), big = uf && parseFloat(uf[1]) * (/m/i.test(uf[2] || "") ? 1000 : 1) >= 220, want = big ? "ecap-3" : "ecap-2";
        if (want !== f.x.footprint) {
          var r = tryEdit(function (p) { var x = findPart(p, id).x; x.value = v; x.footprint = want; });
          if (r.ok) {
            var last = cellsFor({ footprint: want, at: f.x.at, rot: f.x.rot }).pins[1].hole; commit(r); render(true);
            say(id + (big ? " is a bigger can now" : " is a small can now") + ", so its \u2212 leg has moved to " + W.hole(ref(last)) + ". " + W.ecap, true); return;
          }
          setField(id, function (x) { x.value = v; }); say("The " + (big ? "bigger" : "small") + " can does not fit here. Move " + id + ", then type its value again.");
          return;
        }
      }
      setField(id, function (x) { x.value = v; });
      return;
    }
    if (k === "volts") { var n = parseFloat(v); if (!(n > 0 && n <= 30)) { say("Type the supply voltage as a number, up to 30."); panel(); return; }
      apply(function (p) { p.supply = n; var x = findPart(p, id).x; x.value = kindOf(x) === "bench-supply" ? "Bench supply " + n + " V" : n + " V";
        p.boards.forEach(function (b) { b.parts.forEach(function (q) { if (q.footprint === "term-1" && q.colour === "red" && /^\+/.test(String(q.value))) q.value = "+" + n + " V"; }); });
        p.wires.forEach(function (w) { if (/^\+[\d.]* ?V/.test(String(w.signal))) w.signal = "+" + n + " V"; }); });
      return; }
    if (k === "type") { var ty = d.def.types[+v], old = d.type;
      if (!setField(id, function (x, p) {
        if (ty.off) { delete x.part; x.kind = ty.off; if (d.def.supply) p.supply = ty.volts; }
        else { x.footprint = ty.lengths && ty.lengths.indexOf(x.footprint) >= 0 ? x.footprint : ty.fp; if (ty.type) x.type = ty.type; else delete x.type; if (ty.socket) x.socket = true; else delete x.socket; }
        if (d.def.colours) x.value = String(x.value).replace(old.type, ty.type); else if (x.value === old.value || d.def.supply) x.value = ty.value;
      }, null)) panel();
      state.lastType[d.name] = +v; return; }
    if (k === "ledcolour") { setField(id, function (x) { x.value = v + " " + d.type.type; }); return; }
    if (k === "colour") { setField(id, function (x, p) { x.colour = v; p.wires.forEach(function (w) { [w.from, w.to].forEach(function (e, j) { if (e === id + ".1") { w.colour = v; var o = findPart(p, (j ? w.from : w.to).split(".")[0]); if (o) o.x.colour = v; } }); }); }); return; }
    if (k === "socket") { setField(id, function (x) { if (el.checked) x.socket = true; else delete x.socket; }); return; }
    if (k === "leadcolour") { setField(id, function (x) { x.leads.forEach(function (l) { if (l.pin === el.dataset.pin) l.colour = v; }); }); return; }
    if (k === "leadto") {
      if (v === "hole") { setTool({ t: "lead", id: id, pin: el.dataset.pin }); state.sel = null; return; }
      if (v) setField(id, function (x) { x.leads.forEach(function (l) { if (l.pin === el.dataset.pin) { delete l.at; delete l.to; if (v !== "none") l.to = v; } }); });
    }
  }
  function action(a) {
    var f = selPart();
    if (a === "rotate") rotate();
    else if (a === "turn") turnRound();
    else if (a === "legs-") stretch(-1);
    else if (a === "legs+") stretch(1);
    else if (a === "move") { var id = state.sel.id; setTool({ t: state.sel.t === "tp" ? "tpmove" : "move", id: id }); toBoard(); }
    else if (a === "movelead") { setTool({ t: "lead", id: state.sel.id, pin: state.sel.pin }); toBoard(); }
    else if (a === "delete") remove();
    else if (a === "example") loadExample();
    else if (a === "rename") { state.renaming = true; panel(); }
    else if (a === "savename") saveName();
    else if (a === "addtp") { if (state.view === "all") openBoard(state.board); startPlace("Test point"); toBoard(); }
    else if (a === "way+" && f) { var n = String(f.x.leads.length + 1), sid = f.x.id; setTool({ t: "lead", id: sid, pin: n }); }
    else if (a === "way-" && f) { var last = f.x.leads[f.x.leads.length - 1], sid2 = f.x.id;
      apply(function (p) {
        var used = false; pb(p).offBoard.forEach(function (o) { o.leads.forEach(function (l) { if (l.to === sid2 + "." + last.pin) used = true; }); });
        if (used) return "A lead goes to way " + last.pin + ". Move it first.";
        var x = findPart(p, sid2).x; x.leads.pop(); x.value = x.leads.length + "-way";
      }); }
  }


  /* ------------------------------------------------------------ the two side panels fold away
     (teacher, 22 Dec 2026).  Each leaves a strip with an arrow that is always on screen.  On a
     narrow screen both start folded and open over the board, one at a time.  The choice made on a
     wide screen is remembered in this browser. */
  var dragged = false;
  var UIKEY = BREAD ? (LESSON ? "el-bb-learn-ui-v1" : "el-bb-ui-v1") : LESSON ? "el-sbd-learn-ui-v1" : "el-sbd-ui-v1", HOWKEY = BREAD ? "el-bb-how-v1" : "el-sbd-how-v1", NEWSKEY = BREAD ? "el-bb-news-v1" : "el-sbd-news-v1", RULESKEY = BREAD ? "el-bb-rules-v1" : "el-sbd-rules-v1", ui = { pal: true, info: true }, shown = { pal: true, info: true }, wasNarrow = null, beforeAll = null;
  function narrow() { return window.innerWidth < 1100; }
  function keepUi(k, v) { ui[k] = v; try { localStorage.setItem(UIKEY, JSON.stringify({ pal: ui.pal, info: ui.info, link: ui.link })); } catch (e) { /* private mode: the choice lasts for this visit */ } }
  function paintFolds() {
    ["pal", "info"].forEach(function (k) {
      var b = document.querySelector('.fold[data-fold="' + k + '"]'), nm = k === "pal" ? "Components" : LESSON ? "Task and Checks" : CHECK_MY_BOARD ? "Details, Checks and Lists" : "Details and Lists";
      document.body.setAttribute("data-" + k, shown[k] ? "on" : "off");
      b.setAttribute("aria-expanded", shown[k]); b.title = (shown[k] ? "Fold " + nm + " away" : "Show " + nm) + " (key " + (k === "pal" ? "[" : "]") + ")"; b.setAttribute("aria-label", b.title);
    });
  }
  function refit() { if (!state.model) return; if (state.view === "board") openZoom(); else if (allRows() !== state.arows) drawAll(false); else setAllZoom(state.zoomAll); }
  function setFold(k, open, passing) {
    shown[k] = open;
    if (open && narrow()) shown[k === "pal" ? "info" : "pal"] = false;
    if (!passing && !narrow() && state.view !== "all") keepUi(k, open);
    paintFolds(); refit(); if (state.model) hint();
  }
  function startFolds() {
    try { ui.how = localStorage.getItem(HOWKEY) === "1"; } catch (e) { /* private mode: How to use opens on each visit */ }
    try { var u = JSON.parse(localStorage.getItem(UIKEY) || "null"); if (u) { ui.pal = u.pal !== false; ui.info = u.info !== false; if (COLOURS.indexOf(u.link) >= 0) ui.link = state.linkColour = u.link; }
      else if (!LESSON && touch() && window.innerWidth < 1300) ui.info = false;       // a tablet starts with one panel folded, so the holes are big enough for a finger
    } catch (e) { /* keep both open */ }
    wasNarrow = narrow(); shown = wasNarrow ? { pal: false, info: !!LESSON } : { pal: ui.pal, info: ui.info }; paintFolds();
    [].forEach.call(document.querySelectorAll(".fold"), function (b) { b.addEventListener("click", function () { setFold(b.dataset.fold, !shown[b.dataset.fold]); }); });
  }

  /* ------------------------------------------------------------ board settings */
  var opener = null, showHow = null;
  function closePop() { if (/^(rules|news)$/.test($("pop").dataset.kind)) return; $("veil").removeAttribute("data-show"); fence(); if (opener) opener.focus(); opener = null; }
  /* While a box is open the page behind it is out of reach, from the keyboard too. */
  function fence() {
    var on = $("veil").hasAttribute("data-show") || $("howto").hasAttribute("data-full");
    [].forEach.call(document.querySelectorAll(".top,.main > :not(.veil):not(.howto)"), function (el) { el.inert = on; });
    $("howto").inert = on && !$("howto").hasAttribute("data-show");
  }
  function trap(e) {
    if (e.key !== "Tab" || $("clipbox").open) return;
    var how = $("howto").hasAttribute("data-show"), box = how && $("howto").hasAttribute("data-full") ? $("howto") : $("veil").hasAttribute("data-show") ? (how ? $("howto") : $("pop")) : null; if (!box) return;
    var all = [].filter.call(box.querySelectorAll("a[href],button,input,select,[tabindex]"), function (x) { return !x.disabled && x.tabIndex >= 0 && x.offsetParent; });
    if (!all.length) { e.preventDefault(); return; }
    var at = document.activeElement, first = all[0], last = all[all.length - 1];
    if (!box.contains(at) || (e.shiftKey ? at === first : at === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }
  function boardSettings() {
    var b = pb(), sz = b.size, small = sz.tracks === 9 && sz.holes === 25, large = sz.tracks === 24 && sz.holes === 37;
    opener = $("boardbtn"); $("pop").dataset.kind = "board";
    $("pop").innerHTML = '<h2 id="pop-h">Board ' + state.board + " settings</h2>" +
      '<label for="bs-name">Name</label><input type="text" id="bs-name" value="' + esc(b.name) + '" maxlength="14" autocomplete="off">' +
      seg("size", "Size", SIZES, BREAD ? (sz.holes > 30 ? "full" : "half") : small ? "small" : large ? "large" : "own", null, "col2", "bs-size") +
      (BREAD ? "" : '<div class="ownsize"' + (small || large ? " hidden" : "") + '><div><b>Tracks</b>' + stepper("bs-t", "Tracks", 4, Math.max(MAX_TRACKS, sz.tracks), sz.tracks) + "</div><div><b>Holes</b>" + stepper("bs-h", "Holes", 10, 64, sz.holes) + "</div></div>") +
      '<p class="err" id="bs-err" role="alert" hidden></p>' +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-b="save">Save</button></div>' +
      '<h3 class="sub3">Whole board</h3><div class="row"><button type="button" class="btn" data-b="renumber">Renumber components</button><button type="button" class="btn" data-b="clear">Clear this board</button>' +
      (state.proj.boards.length > 1 ? '<button type="button" class="btn danger" data-b="del">Delete this board</button>' : "") + "</div>" +
      '<p class="note">Undo brings back anything you clear or delete.</p>';
    $("veil").setAttribute("data-show", ""); fence(); $("bs-name").focus();
  }
  function popClick(e) {
    if ($("pop").dataset.kind !== "board") return savePopClick(e);
    var btn = e.target.closest("[data-b]"), a = btn && btn.dataset.b, bi = state.board - 1, err = $("bs-err"); if (!a) return;
    var fail = function (msg) { err.textContent = msg; err.hidden = false; };
    if (a === "cancel") return closePop();
    if (a === "renumber") { closePop(); return renumber(); }
    if (a === "clear" || a === "del") {
      if (btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.textContent = a === "clear" ? "Clear it? Pick again" : "Delete it? Pick again"; return; }
      var r = tryEdit(function (p) {
        var ids = p.boards[bi].parts.map(function (x) { return x.id; }), far = [];
        p.wires = p.wires.filter(function (w) {
          var a = w.from.split(".")[0], z = w.to.split(".")[0], ia = ids.indexOf(a) >= 0, iz = ids.indexOf(z) >= 0;
          if (ia !== iz) far.push(ia ? z : a);          // the planner's pad at the other end goes with its wire
          return !ia && !iz;
        });
        far.forEach(function (id) { var g = findPart(p, id); if (g) g.list.splice(g.i, 1); });
        if (p.boards[bi].offBoard.some(function (o) { return o.id === state.model.supply.part; })) p.supply = null;
        if (a === "del") p.boards.splice(bi, 1); else { var b = p.boards[bi]; b.parts = []; b.links = []; b.cuts = []; b.offBoard = []; b.testpoints = []; }
      });
      if (!r.ok) return fail(r.msg || "That could not be done.");
      commit(r); state.sel = null; state.tool = null; state.board = Math.min(state.board, state.proj.boards.length); closePop(); render(false); return;
    }
    if (a === "save") {
      var pick = (document.querySelector('[name=bs-size][aria-checked="true"]') || {}).value, th = sizeOf(pick, "bs-t", "bs-h"), t = th[0], h = th[1];
      var name = $("bs-name").value.trim() || "Board " + state.board;
      if (!(t >= 4 && (t <= MAX_TRACKS || t === pb().size.tracks) && h >= 10 && h <= 64)) return fail("Tracks go from 4 to 26. Holes go from 10 to 64.");
      var out = pb().cuts.filter(function (c) { var q = parse(c); return q.r >= t || q.c > h; });
      var shrink = function (p) { var bd = p.boards[bi]; bd.name = name; if (BREAD && h !== bd.size.holes) shiftBoard(bd, h > bd.size.holes ? 2 : -2); bd.size = { tracks: t, holes: h }; bd.cuts = bd.cuts.filter(function (c) { return out.indexOf(c) < 0; }); };
      var r2 = tryEdit(shrink);
      if (!r2.ok) return fail("The board cannot be that small yet. " + (r2.msg || "A component is in the way.") + " Move or delete it first.");
      if (out.length && btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.textContent = "Save and lose " + (out.length === 1 ? "that cut" : "those cuts"); return fail((out.length === 1 ? "The track cut at " : "The track cuts at ") + out.join(", ") + " would be off the board."); }
      commit(r2); closePop(); render(false);
    }
  }

  /* The rails of a full board start two columns further in than a half board's, so a changed board moves along two columns
     and every leg in a rail still has a hole. */
  function shiftBoard(b, d) {
    var on = function (v) { var q = v && parse(v); return q ? ref({ r: q.r, c: Math.max(1, q.c + d) }) : v; };
    b.parts.forEach(function (x) { x.at = on(x.at); }); b.links.forEach(function (l) { l.a = on(l.a); l.b = on(l.b); });
    b.testpoints.forEach(function (q) { q.at = on(q.at); }); b.offBoard.forEach(function (o) { o.leads.forEach(function (l) { l.at = on(l.at); }); });
  }

  /* ------------------------------------------------------------ saving (SPEC-ELEC-APPS 9)
     One key of its own holds up to 10 projects.  The old planner's keys are read, never written. */
  var KEY = BREAD ? "el-bb-proj-v1" : "el-sbd-proj-v1", OLD_KEY = "el-sbd-v1", MAX_PROJ = 10;
  var BIG_FILE = "This file is too big to be a planner file.", FILE_MAX = 1000000;
  var BAD_FILE = "This file could not be read.", NEWER_FILE = "This file was made by a newer planner. Refresh the page and try again.";
  var FULL = "You have 10 projects. Delete one first.";
  var store = { v: 1, open: null, oldDone: false, projects: [] }, saved = true, lastJson = "";
  /* Two tabs can be open at once, so what is in the browser is the truth and this page's list is a copy of it.
     Every write reads it again and changes only the projects this tab changed or deleted.  If the other tab has
     changed the same project since this one last read it, both are kept: this tab's work goes in as a second copy. */
  var dirty = {}, gone = {}, seen = {}, good = {}, hurt = 0, full = false, TAB = BREAD ? "el-bb-open" : "el-sbd-open", BROKEN = KEY + "-damaged";
  function readRaw() {
    var t = null;
    try { t = localStorage.getItem(KEY); var raw = JSON.parse(t || "null"); if (raw && raw.v === 1 && Array.isArray(raw.projects)) return raw; } catch (e) { /* damaged: dealt with below */ }
    if (t) { hurt = Math.max(hurt, 1); try { if (localStorage.getItem(BROKEN) === null) localStorage.setItem(BROKEN, t); } catch (e) { /* nothing more can be done */ } }
    return { v: 1, open: null, projects: [] };
  }
  function usable(e) {
    if (!e || typeof e.id !== "string" || !e.proj || typeof e.proj !== "object") return false;
    var k = e.id + "|" + e.changed; if (!(k in good)) good[k] = sound(e.proj); return good[k];
  }
  function takeStore(raw) {
    var list = raw.projects.filter(usable); hurt = Math.max(hurt, raw.projects.length - list.length);
    store = { v: 1, open: raw.open || null, oldDone: !!raw.oldDone, projects: list };
    list.forEach(function (e) { if (!dirty[e.id]) seen[e.id] = e.changed; });
  }
  function readStore() { takeStore(readRaw()); }
  function writeStore() {
    var raw = readRaw(), open = store.open, forked = false, ids = Object.keys(dirty);
    var list = raw.projects.filter(function (e) { return !(e && gone[e.id]); });
    ids.forEach(function (id) {
      var mine = entry(id), at = -1; if (!mine) return;
      list.forEach(function (e, i) { if (e && e.id === id) at = i; });
      if (at < 0) { list.push(mine); return; }
      if (seen[id] !== undefined && list[at].changed !== seen[id]) {
        mine = { id: newId(), changed: mine.changed, from: mine.from, proj: mine.proj }; mine.proj.title = ((mine.proj.title || "Untitled project").slice(0, 28) + " (2nd copy)");
        list.push(mine); if (state.pid === id) { state.pid = mine.id; open = mine.id; forked = true; }
      } else list[at] = mine;
    });
    var out = { v: 1, open: open, oldDone: !!(store.oldDone || raw.oldDone), projects: list };
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { saved = false; return false; }
    saved = true; full = false; ids.forEach(function (id) { delete seen[id]; }); Object.keys(dirty).forEach(function (id) { var e = entry(id); if (e) good[id + "|" + e.changed] = true; }); dirty = {}; gone = {}; takeStore(out);
    try { sessionStorage.setItem(TAB, state.pid || ""); } catch (e) { /* the last project opens instead */ }
    if (forked) { lastJson = JSON.stringify(state.proj); state.msg = "This project was changed in another tab too. Your work here is now a second copy in My projects."; state.good = false; }
    return true;
  }
  /* another tab has saved */
  function otherTab(e) {
    if (e.key !== KEY || !saved) return;
    var was = seen[state.pid]; readStore();
    var now = entry(state.pid);
    if (now && was !== undefined && now.changed !== was) { var b = state.board; openEntry(now.id, b); say("This project was changed in another tab. This is the newest version.", true); }
    if ($("veil").hasAttribute("data-show") && $("pop").dataset.kind === "projects" && !mp.rename) myProjects(true);
    tabs();
  }
  function saveWords() { return full ? "This project is not saved. " + FULL : "This browser cannot save your project. Use Save file to keep it."; }
  function entry(id) { return id ? store.projects.filter(function (e) { return e.id === id; })[0] || null : null; }
  function newId() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  /* after every change (render calls it).  A board with nothing on it and no title is not worth a place in the list. */
  function autosave() {
    if (!state.proj) return;
    if (LESSON) { LESSON.changed(state.proj); return; }
    if (state.look) { saved = true; full = false; return; }
    var e = entry(state.pid), j = JSON.stringify(state.proj);
    if (j === lastJson && saved) { if (e && store.open !== e.id) { store.open = e.id; writeStore(); } return; }
    if (!e) {
      if (isEmpty() && !state.proj.title) { lastJson = j; saved = true; full = false; return; }
      if (store.projects.length >= MAX_PROJ) { saved = false; full = true; return; }
      e = { id: newId(), changed: "", proj: null }; if (state.from) e.from = state.from;
      store.projects.push(e); state.pid = e.id;
    }
    e.proj = state.proj; e.changed = new Date().toISOString(); store.open = e.id; dirty[e.id] = 1; lastJson = j;
    writeStore();
  }
  function openEntry(id, board) {
    var e = entry(id); if (!e) return;
    var p = clone(e.proj); linkNumbers(p);
    state.pid = id; state.look = false; state.from = e.from || null; state.board = board || 1; saved = true; full = false; lastJson = JSON.stringify(p);
    setProject(p);
  }
  function startProject(p, from, look) { state.pid = null; state.look = !!look; state.from = from || null; state.board = 1; store.open = null; lastJson = ""; setProject(p); if (!state.pid && !look) writeStore(); }
  function when(iso) {
    var d = new Date(iso), n = new Date(); if (isNaN(d)) return "";
    return d.toDateString() === n.toDateString() ? "Changed today." :
      "Changed " + d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? " " + d.getFullYear() : "") + ".";
  }

  /* My projects */
  var mp = { rename: null, err: "" };
  function showPop(kind, from, html, focus) {
    opener = from; $("pop").dataset.kind = kind; $("pop").innerHTML = html; $("veil").setAttribute("data-show", ""); fence();
    var f = (focus && $("pop").querySelector(focus)) || $("pop").querySelector("button,input"); if (f) { f.focus(); if (f.select) f.select(); }
  }
  function projectsHtml() {
    var list = store.projects.slice().sort(function (a, b) { return a.id === state.pid ? -1 : b.id === state.pid ? 1 : a.changed < b.changed ? 1 : -1; });
    var rows = list.map(function (e) {
      var now = e.id === state.pid, n = e.proj.boards.length, t = e.proj.title || "Untitled project", id = esc(e.id);
      if (mp.rename === e.id) return '<div class="proj"><div><label for="mp-title" class="visually-hidden">New title for ' + esc(t) + '</label><input type="text" id="mp-title" value="' + esc(e.proj.title || "") + '" maxlength="40" autocomplete="off"></div>' +
        '<div class="acts"><button type="button" class="btn primary" data-p="rename-ok" data-id="' + id + '">Save</button><button type="button" class="btn" data-p="rename-no">Cancel</button></div></div>';
      return '<div class="proj"' + (now ? " data-now" : "") + "><div><b>" + esc(t) + "</b><small>" + (e.proj.name ? esc(e.proj.name) + ". " : "") + n + (n === 1 ? " board. " : " boards. ") +
        (e.from === "old" ? "From the old planner. " : e.from === "file" ? "From a file. " : "") + when(e.changed) + '</small></div><div class="acts">' +
        (now ? "" : '<button type="button" class="btn" data-p="open" data-id="' + id + '">Open</button>') +
        '<button type="button" class="btn ico" data-p="rename" data-id="' + id + '" aria-label="Rename ' + esc(t) + '" title="Rename">' + ic("pen") + "</button>" +
        '<button type="button" class="btn ico" data-p="copy" data-id="' + id + '" aria-label="Make a copy of ' + esc(t) + '" title="Make a copy">' + ic("copy") + "</button>" +
        '<button type="button" class="btn ico" data-p="del" data-id="' + id + '" aria-label="Delete ' + esc(t) + '" title="Delete">' + ic("del") + "</button></div></div>";
    }).join("");
    return '<h2 id="pop-h">My projects <small class="count">' + store.projects.length + " of " + MAX_PROJ + "</small></h2>" +
      (saved ? "" : '<p class="err">' + esc(saveWords()) + "</p>") +
      (hurt ? '<p class="note">Some saved work on this browser is damaged and cannot be opened. It has not been deleted.</p>' : "") +
      (state.look ? '<p class="note"><b>' + esc(state.proj.title || "Untitled project") + '</b> is open, but only to look at. It is not saved here. <button type="button" class="linkbtn" data-p="keep">Keep it in My projects</button></p>' : "") +
      (rows || '<p>Nothing is saved yet. Your work is saved here as soon as you start.</p>') +
      '<p class="err" id="mp-err" role="alert"' + (mp.err ? "" : " hidden") + ">" + esc(mp.err) + "</p>" +
      '<div class="row mp-row"><button type="button" class="btn" data-p="new">' + ic("plus") + 'New project</button><button type="button" class="btn" data-p="file">' + ic("folder") + "Open a file</button>" +
      '<button type="button" class="btn" data-p="look" title="Open a file without saving it here">Look at a file</button>' + (oldBoard() ? '<button type="button" class="btn" data-p="old">Open my old board</button>' : "") +
      '<button type="button" class="btn" data-b="cancel">Close</button></div>' +
      '<p class="note"><b>Look at a file</b> opens it without saving it here, so it does not use one of the 10 places. You can also drag a planner file onto this page to open it.</p>' +
      '<p class="note">Projects are saved in this browser only. Use <b>Save file</b> to keep a copy or to hand one to your teacher.</p>';
  }
  function myProjects(keepErr) { if (!keepErr) mp.err = ""; showPop("projects", opener || $("projbtn"), projectsHtml(), mp.rename ? "#mp-title" : "[data-p=new]"); if (mp.err) $("mp-err").scrollIntoView({ block: "nearest" }); }
  function newProjectPop() {
    showPop("new", opener || $("projbtn"), '<h2 id="pop-h">New project</h2>' +
      '<label for="np-title">Project title</label><input type="text" id="np-title" placeholder="Light alarm" maxlength="40" autocomplete="off">' +
      seg("size", "Size of your first board", SIZES, SIZES[0][0], null, "col2", "np-size") +
      (BREAD ? "" : '<div class="ownsize" hidden><div><b>Tracks</b>' + stepper("np-t", "Tracks", 4, MAX_TRACKS, 9) + "</div><div><b>Holes</b>" + stepper("np-h", "Holes", 10, 64, 25) + "</div></div>") +
      '<p class="note">You can change the size later, and add up to 4 boards.</p>' +
      '<p class="err" id="np-err" role="alert" hidden></p>' +
      '<div class="row end"><button type="button" class="btn" data-p="np-example">Open the example</button><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-p="np-start">Start</button></div>', "#np-title");
  }
  function savePop() {
    showPop("save", $("savebtn"), '<h2 id="pop-h">Save file</h2>' +
      '<label for="sf-name">Your name</label><input type="text" id="sf-name" value="' + esc(state.proj.name || "") + '" maxlength="40" autocomplete="off">' +
      '<p class="note">Your name goes in the file, so your teacher knows whose it is. It is not sent anywhere.</p>' +
      '<p class="note">The file is called <b id="sf-file">' + esc(fileName()) + "</b>.</p>" +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-p="sf-save">' + ic("save") + "Save file</button></div>", "#sf-name");
  }
  function savePopClick(e) {
    var btn = e.target.closest("[data-b],[data-p]"); if (!btn) return;
    if (btn.dataset.b === "cancel") { mp.rename = null; return closePop(); }
    var a = btn.dataset.p, id = btn.dataset.id, en = entry(id);
    var again = function (msg) { mp.err = msg || ""; myProjects(true); };
    if (a === "open") { closePop(); openEntry(id); }
    else if (a === "rename") { mp.rename = id; again(); }
    else if (a === "rename-no") { mp.rename = null; again(); }
    else if (a === "rename-ok") {
      var t = $("mp-title").value.trim().slice(0, 40); mp.rename = null;
      if (id === state.pid) { state.proj.title = t; lastJson = ""; autosave(); tabs(); panel(); }
      else if (en) { en.proj.title = t; en.changed = new Date().toISOString(); dirty[id] = 1; writeStore(); }
      again();
    }
    else if (a === "copy" && en) {
      if (store.projects.length >= MAX_PROJ) return again(FULL);
      var c = clone(en.id === state.pid ? state.proj : en.proj); c.title = ("Copy of " + (c.title || "Untitled project")).slice(0, 40);
      var cid = newId(); store.projects.push({ id: cid, changed: new Date().toISOString(), proj: c }); dirty[cid] = 1; writeStore(); again();
    }
    else if (a === "del" && en) {
      if (btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.classList.remove("ico"); btn.classList.add("danger"); btn.textContent = "Delete? Pick again"; return; }
      store.projects = store.projects.filter(function (x) { return x.id !== id; }); gone[id] = 1; delete dirty[id];
      if (id === state.pid) startProject(emptyProject()); else { writeStore(); if (!entry(state.pid)) { lastJson = ""; autosave(); } }      // a project waiting for a place gets it
      tabs(); hint(); again();
    }
    else if (a === "new") { if (store.projects.length >= MAX_PROJ) return again(FULL); newProjectPop(); }
    else if (a === "file" || a === "look") { if (a === "file" && store.projects.length >= MAX_PROJ) return again(FULL); lookNext = a === "look"; $("pl-file").value = ""; $("pl-file").click(); }
    else if (a === "keep") { if (store.projects.length >= MAX_PROJ) return again(FULL); keepFile(); again(); }
    else if (a === "old") { if (store.projects.length >= MAX_PROJ) return again(FULL); closePop(); openOld(); }
    else if (a === "np-start" || a === "np-example") {
      var pick = (document.querySelector('[name=np-size][aria-checked="true"]') || {}).value, th = sizeOf(pick, "np-t", "np-h"), tr = th[0], ho = th[1];
      if (a === "np-start" && !(tr >= 4 && tr <= MAX_TRACKS && ho >= 10 && ho <= 64)) { $("np-err").textContent = "Tracks go from 4 to 26. Holes go from 10 to 64."; $("np-err").hidden = false; return; }
      var p = emptyProject(); p.title = $("np-title").value.trim().slice(0, 40);
      if (a === "np-start") p.boards[0].size = { tracks: tr, holes: ho };
      closePop(); startProject(p);
      if (a === "np-example") { var title = p.title; loadExample(title, true); }
    }
    else if (a === "news-go") { hideNext(NEWSKEY); rulesOrBoard(); }
    else if (a === "rules-how") showHow(true, !ui.how);
    else if (a === "rules-go") { if (!$("agree").checked) return; hideNext(RULESKEY); enter(); }
    else if (a === "rules-new") { if (!$("agree").checked) return; hideNext(RULESKEY); $("pop").dataset.kind = ""; closePop(); startProject(emptyProject()); toBoard(); showHow(true, true); }
    else if (a === "pr-print" || a === "pr-pic") {
      var pn = $("pr-name").value.trim().slice(0, 40);
      if (pn !== (state.proj.name || "")) { state.proj.name = pn; autosave(); tabs(); }
      closePop();
      if (a === "pr-print") { buildPrint(); window.print(); }
      else { var pf = pictureName(); download(pf, pictureText(), "image/svg+xml"); say("Picture saved: " + pf + ". Look in your downloads.", true); }
    }
    else if (a === "sf-save") {
      var nm = $("sf-name").value.trim().slice(0, 40);
      if (nm !== (state.proj.name || "")) { state.proj.name = nm; autosave(); tabs(); }
      var fn = fileName(); download(fn, fileText()); kept = JSON.stringify(state.proj); closePop(); say("File saved: " + fn + ". Look in your downloads.", true);
    }
  }

  /* the project file */
  function fileBase() {
    var d = new Date(), two = function (v) { return (v < 10 ? "0" : "") + v; };
    return [state.proj.title || "Untitled project", state.proj.name, d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate())].filter(Boolean)
      .map(function (t) { return t.replace(/[\\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim(); }).join(" - ");
  }
  function fileName() { return fileBase() + " - " + W.file + ".json"; }
  function fileText() { var p = clone(state.proj); p.app = "board-planner"; p.v = 1; return JSON.stringify(p, null, 1); }
  function download(name, text, type) {
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: type || "application/json" }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  /* A file is a guest: it is read, shaped and built before it is let in.  Returns the project, or the words to show. */
  function readFile(text) {
    fileNotes = []; if (String(text).length > FILE_MAX) return BIG_FILE;
    var p, arr = function (o, k) { if (!Array.isArray(o[k])) o[k] = []; }, str = function (v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; };
    try { p = JSON.parse(text); } catch (e) { return BAD_FILE; }
    if (p && typeof p === "object" && p.tool === "stripboard-planner" && p.a && SBD.BOARDS[p.board]) {
      if ((SBD.BOARDS[p.board].topo === "bread") !== BREAD) return W.other;
      try { p = fromOld(p); } catch (e) { return BAD_FILE; }      // a file saved by the old planner: one board
      return sound(p) ? p : BAD_FILE;
    }
    if (!p || typeof p !== "object" || p.app !== "board-planner") return BAD_FILE;
    if (+p.v > 1) return NEWER_FILE;
    if (!Array.isArray(p.boards)) return BAD_FILE;
    if (p.boardType === undefined || p.boardType === null) p.boardType = "stripboard";
    if (p.boardType !== "stripboard" && p.boardType !== "breadboard") return BAD_FILE;
    if ((p.boardType === "breadboard") !== BREAD) return W.other;
    if (typeof p.title === "string" && p.title.trim().length > 40) fileNotes.push("Its title was cut to 40 letters.");
    p.v = 1; p.title = str(p.title, 40); p.name = str(p.name, 40);
    arr(p, "strips"); arr(p, "wires"); if (!p.netNames || typeof p.netNames !== "object") p.netNames = {};
    if (p.supply === undefined) p.supply = null;
    for (var i = 0; i < p.boards.length; i++) {
      var b = p.boards[i]; if (!b || typeof b !== "object") return BAD_FILE;
      b.name = str(b.name, 14) || "Board " + (i + 1);
      ["parts", "links", "cuts", "offBoard", "testpoints"].forEach(function (k) { arr(b, k); });
    }
    return sound(p) ? p : BAD_FILE;
  }
  /* Can the planner draw and edit this project?  Every hole named must be a hole, every part a part it knows. */
  function sound(p) {
    var hole = function (v) { return typeof v === "string" && /^[A-Za-z]\d+$/.test(v.trim()); }, turn = function (v) { return v === undefined || v === null || [0, 90, 180, 270].indexOf(v) >= 0; };
    try {
      if (!Array.isArray(p.boards) || !p.boards.length || p.boards.length > MAX_BOARDS) return false;
      var ok = p.boards.every(function (b) {
        var sz = b && b.size, t = Array.isArray(sz) ? sz[0] : sz && sz.tracks, h = Array.isArray(sz) ? sz[1] : sz && sz.holes;
        if (BREAD && (t !== 14 || !BBS[h] || (b.cuts || []).length || !b.parts.every(function (x) { return x && SP.breadPart(x.footprint) === x.footprint; }))) return false;
        return t >= 1 && t <= 40 && h >= 1 && h <= 64 && t === Math.round(t) && h === Math.round(h) &&
          (b.parts || []).every(function (x) { return x && typeof x.id === "string" && x.id && FP[x.footprint] && hole(x.at) && turn(x.rot); }) &&
          (b.links || []).every(function (l) { return l && hole(l.a) && hole(l.b); }) &&
          (b.cuts || []).every(hole) &&
          (b.testpoints || []).every(function (q) { return q && typeof q.id === "string" && hole(q.at); }) &&
          (b.offBoard || []).every(function (o) { return o && typeof o.id === "string" && o.id && Array.isArray(o.leads); });
      });
      if (!ok) return false;
      SBD.project.build(p);
      return true;
    } catch (e) { return false; }
  }
  var fileNotes = [], lookNext = false, kept = "";
  /* the last test before a file is let in: every drawing the planner makes of it */
  function drawable(p) {
    var was = state.proj, wm = state.model;
    try {
      var m = SBD.project.build(clone(p)); m.boards.forEach(function (b) { SBD.projectRender.board(m, b.index, { scale: 1, shortPads: true }); }); SBD.projectRender.strip(m, { scale: 1 }); SBD.project.check(m);
      return true;
    } catch (e) { return false; } finally { state.proj = was; state.model = wm; }
  }
  function openFileText(text, look) {
    var inPop = $("veil").hasAttribute("data-show") && $("pop").dataset.kind === "projects";
    var tell = function (msg) { if (inPop) { mp.err = msg; myProjects(true); } else say(msg); return msg; };
    if (!look && store.projects.length >= MAX_PROJ) return tell(FULL);
    var p = readFile(text); if (typeof p === "string") return tell(p);
    if (!drawable(p)) return tell(BAD_FILE);
    if (inPop) closePop(); startProject(p, "file", look);
    var more = fileNotes.length ? " " + fileNotes.join(" ") : "", name = p.title || "Untitled project";
    if (look) say("Looking at " + name + (p.name ? ", by " + p.name : "") + ". It is not saved here." + more, true);
    else if (saved) say("Opened " + name + " from a file. It is a new project in My projects." + more, true);
    return "";
  }
  function keepFile() { state.look = false; lastJson = ""; autosave(); tabs(); hint(); }
  function openFile(f, look) {
    if (!f) return;
    if (f.size > FILE_MAX) { openFileText(new Array(FILE_MAX + 2).join(" "), look); return; }
    var r = new FileReader(); r.onload = function () { openFileText(String(r.result), look); }; r.onerror = function () { openFileText("", look); }; r.readAsText(f);
  }

  /* The old planner's own board (SPEC 9.2).  Read only: its key is never written. */
  var OLD_ROW = { res: "Resistor", led: "LED", ldr: "LDR", cap: "Capacitor", ecap: "Electrolytic capacitor", tr: "npn transistor", tr92: "npn transistor", fet: "MOSFET", fet92: "MOSFET",
    ther: "Thermistor", dio: "Diode 1N4001", pot: "Preset", sw: "Slide switch", "7408": "7408 AND", "7432": "7432 OR", "7400": "7400 NAND", "7402": "7402 NOR", "7486": "7486 XOR", "7404": "7404 NOT",
    "555": "555 timer", "741": "741 op-amp" };
  /* What the old planner drew as a 2-way block with the part's name on it.  Here the part itself is drawn, off the board. */
  var OLD_OFF = { mot: "Motor", sol: "Solenoid", buz: "Buzzer", lp: "Lamp", spk: "Loudspeaker", fuse: "Fuse" };
  function oldBoard() {
    try {
      var raw = JSON.parse(localStorage.getItem(OLD_KEY) || "null"), rec = raw && raw.work && raw.work[BREAD ? "__free_bread" : "__free"], bd = rec && SBD.BOARDS[rec.board], a = rec && rec.a;
      if (!a || !bd || (bd.topo === "bread") !== BREAD) return null;
      var n = 0; ["placements", "links", "cuts", "testpoints"].forEach(function (k) { n += Array.isArray(a[k]) ? a[k].length : 0; });
      return n ? rec : null;
    } catch (e) { return null; }
  }
  /* A board from the old Breadboard Planner.  Its picture had a at the top, a hole in every column of a rail, and + above
     minus.  Every part keeps its place in the picture, so the circuit is the same.  The holes take the real board's names,
     each rail its real place, and a leg in a rail goes to the nearest hole there is. */
  var OLD_BREAD_ROW = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 12];
  function oldHoles(cols) {
    var bd = BBS[cols], taken = {}, net = function (h) { return SP.netWords(bd, ref(h)); };
    var map = function (h) {
      h = { r: OLD_BREAD_ROW[h.r], c: h.c };
      for (var d = 0; d < cols; d++) for (var k = 0; k < 2; k++) { var n = { r: h.r, c: h.c + (k ? d : -d) }; if (SBD.isHole(bd, n) && (h.r > 1 && h.r < 12 || !taken[hid(n)])) return n; }
      return h;
    };
    return {
      hole: function (v) { var n = map(typeof v === "string" ? parse(v) : v); taken[hid(n)] = 1; return ref(n); },
      /* the same part with each leg in the same column or rail: perhaps another length, or another hole of that column */
      part: function (fp, at, rot) {
        var want = {}, hit = null, now = SP.breadPart(fp); if (!now) return null;
        SBD.cellsOf(FP[fp], parse(at), rot).pins.forEach(function (q) { want[q.pin] = map(q.hole); });
        var lens = [now]; Object.keys(PARTS).forEach(function (n) { PARTS[n].types.forEach(function (t) { if (t.lengths && t.lengths.indexOf(now) >= 0) lens = lens.concat(t.lengths); }); });
        var first = want[FP[now].pins[0].pin], rows = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].sort(function (a, b) { return Math.abs(a - first.r) - Math.abs(b - first.r); });
        lens.some(function (f) { return rows.some(function (r) {
          var a = atLeg(f, rot, { r: r, c: first.c }); if (!a) return false;
          var pins = SBD.cellsOf(FP[f], a, rot, bd).pins;
          if (!pins.every(function (q) { return q.hole.r >= 0 && !taken[hid(q.hole)] && net(q.hole) === net(want[q.pin]); })) return false;
          pins.forEach(function (q) { taken[hid(q.hole)] = 1; }); hit = { footprint: f, at: ref(a) }; return true;
        }); });
        return hit;
      }
    };
  }
  function fromOld(rec) {
    var bd = SBD.BOARDS[rec.board], p = emptyProject(), b = p.boards[0], comps = {}, psu = {}, a = rec.a, list = function (k) { return Array.isArray(a[k]) ? a[k] : []; };
    var at = function (v) { return typeof v === "string" ? v : ref(v); }, old = BREAD ? oldHoles(bd.cols) : null, lost = [];
    var long = typeof rec.title === "string" ? rec.title.trim() : "", cutNotes = 0, swap = [];
    fileNotes = []; if (long.length > 40) fileNotes.push("Its title was cut to 40 letters.");
    p.title = long.slice(0, 40) || "My old board";
    b.size = { tracks: bd.rows, holes: bd.cols };
    (Array.isArray(rec.comps) ? rec.comps : []).forEach(function (c) { if (c && c.id) comps[c.id] = c; });
    list("placements").forEach(function (q) {
      var c = q && comps[q.id]; if (!c || !FP[q.footprint]) return;
      if (BREAD && q.footprint === "term-1") q = { id: q.id, footprint: q.footprint, at: old.hole(q.at), rot: 0 };
      var x = { id: q.id, footprint: q.footprint, at: at(q.at), rot: q.rot || 0, value: c.part || String(c.name || "").split(" \u2014 ")[1] || "" };
      if (q.footprint === "term-1") {
        // The old planner's supply was its first + and first 0 V terminal.  Here they are the two leads of a bench supply,
        // so the checks have a supply to follow.  Any more + or 0 V terminals stay as wire pads.
        var rail = c.pos ? "+" : c.neg ? "-" : null;
        if (rail && !psu[rail]) { psu[rail] = at(q.at); return; }
        x.id = nextId(p, "P"); x.value = c.pos ? "+5 V" : c.neg ? "0 V" : c.id; x.colour = c.pos ? "red" : c.neg ? "black" : (c.colour || "blue");
      }
      else {
        var def = PARTS[OLD_ROW[c.key]], t = def && def.types.filter(function (y) { return y.fp === q.footprint || (y.lengths && y.lengths.indexOf(q.footprint) >= 0); })[0];
        if (t) { x.value = t.value; if (t.type) x.type = t.type; if (t.socket) x.socket = true; }
        if (c.key === "led" && t && PARTS.LED.colours.indexOf(c.colour) >= 0) x.value = c.colour + " " + t.type;
        if (q.footprint === "term-2" && OLD_OFF[c.key]) {
          var od = PARTS[OLD_OFF[c.key]].types.filter(function (y) { return y.off; })[0], holes = SBD.cellsOf(FP["term-2"], parse(x.at), x.rot).pins.map(function (z) { return BREAD ? old.hole(z.hole) : ref(z.hole); });
          b.offBoard.push({ id: x.id, kind: od.off, value: od.value, leads: od.leads.map(function (l, i) { return { pin: l[0], colour: l[1], at: holes[i] }; }) });
          return;
        }
        if (c.key === "rly" || /^trp/.test(c.key || "")) swap.push(q.id + (c.key === "rly" ? " (relay)" : " (pnp transistor)"));
      }
      if (BREAD && x.footprint !== "term-1") {
        var fit = old.part(x.footprint, x.at, x.rot); if (!fit) { lost.push(x.id); return; }
        x.footprint = fit.footprint; x.at = fit.at;
      }
      b.parts.push(x);
    });
    if (BREAD) at = old.hole;
    if (psu["+"] && psu["-"]) {
      p.supply = 5;
      b.offBoard.push({ id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V",
                        leads: [{ pin: "+", colour: "red", at: psu["+"] }, { pin: "-", colour: "black", at: psu["-"] }] });
    } else ["+", "-"].forEach(function (k) {            // only one rail on the board: it stays a pad
      if (psu[k]) b.parts.push({ id: nextId(p, "P"), footprint: "term-1", at: psu[k], rot: 0, value: k === "+" ? "+5 V" : "0 V", colour: k === "+" ? "red" : "black" });
    });
    list("links").forEach(function (l) { if (l && l.a && l.b) b.links.push({ a: at(l.a), b: at(l.b), colour: l.colour || "blue" }); });
    list("cuts").forEach(function (c) { if (c) b.cuts.push(at(c)); });
    list("testpoints").forEach(function (t, i) { if (t && t.at) b.testpoints.push({ id: "TP" + (i + 1), at: at(t.at), desc: typeof t.desc === "string" ? t.desc.trim().slice(0, 40) : "" }); if (t && typeof t.desc === "string" && t.desc.trim().length > 40) cutNotes++; });
    if (cutNotes) fileNotes.push(cutNotes === 1 ? "One test point note was cut to 40 letters." : cutNotes + " test point notes were cut to 40 letters.");
    if (lost.length) { fileNotes.push("Put " + lost.join(" and ") + " on again. " + (lost.length > 1 ? "They do" : "It does") + " not fit this board as " + (lost.length > 1 ? "they were." : "it was.")); swap = swap.filter(function (t) { return lost.indexOf(t.split(" ")[0]) < 0; }); }
    if (W.oldNote) fileNotes.push(W.oldNote);
    if (swap.length) fileNotes.push("Replace " + swap.join(" and ") + ". This planner does not have the old one.");
    SBD.project.build(p);
    return p;
  }
  function banner() { $("banner").hidden = store.oldDone || !oldBoard(); }
  function openOld() {
    if (store.projects.length >= MAX_PROJ) { say(FULL + " Then open your old board."); return false; }
    var p; try { p = fromOld(oldBoard()); } catch (err) { p = null; }
    if (!p) { say("Your old board could not be opened here. It is still safe in the old planner."); return false; }
    var more = fileNotes.length ? " " + fileNotes.join(" ") : "";
    store.oldDone = true; startProject(p, "old"); writeStore(); banner();
    say("Your old board is now a project here." + (more || " The old planner still has its own copy."), true);
    return true;
  }
  function bannerClick(e) {
    var b = e.target.closest("[data-ob]"); if (!b) return;
    if (b.dataset.ob === "open") {
      if (!openOld()) return;
    } else { store.oldDone = true; writeStore(); say("Your old board is still there. Open it from My projects at any time.", true); }
    banner(); if (state.view === "board") openZoom();
  }


  /* ---------- printing (spec 8) ----------
     Every board at true size: one drawing unit is 2.54 / P mm.  A board too wide for the page is turned on its
     side on the same portrait sheet, because a landscape page is not something every browser will give.
     Every board page and every saved picture carries the planning-copy mark right across it. */
  var MM = 2.54 / P, PAGE_W = 186, PAGE_H = 236, RULE_H = 12, BIG_MAX = 5, MARK = "Planning copy, not for hand-in";
  function markTexts(x0, y0, w, h, fs) {
    var d = Math.sqrt(w * w + h * h), cx = x0 + w / 2, cy = y0 + h / 2, dy = fs * 4.2, dx = fs * 17, o = [], i = 0;
    for (var y = cy - d / 2; y <= cy + d / 2; y += dy, i++) for (var x = cx - d / 2 - (i % 2 ? dx / 2 : 0); x <= cx + d / 2; x += dx)
      o.push('<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' + MARK + "</text>");
    return '<g class="pl-mark" transform="rotate(-24 ' + cx.toFixed(1) + " " + cy.toFixed(1) + ')" font-family="Trebuchet MS,Helvetica,Arial,sans-serif" font-size="' + fs + '" font-weight="700" fill="#000" fill-opacity=".13">' + o.join("") + "</g>";
  }
  /* The Print box (teacher, 22 Dec 2026): to scale or enlarged, either side or both, this board or all.
     It says what will come out, and how big. */
  function printPlan() {
    var m = state.model, o = printOpt, list = m.boards.length > 1 && o.boards === "this" ? [state.board - 1] : m.boards.map(function (b, i) { return i; });
    var sides = o.side === "both" ? ["top", "copper"] : [o.side], pages = [];
    list.forEach(function (i) { sides.forEach(function (sd) { pages.push({ i: i, side: sd }); }); });
    return { list: list, sides: sides, pages: pages };
  }
  function printSize(i, side, alone) {            // how one board page comes out: mm on the paper, its scale and whether it is turned
    var r = side === "copper" ? copperDraw(i) : SBD.projectRender.board(state.model, i + 1, { scale: 1, shortPads: true });
    var w = r.w * MM, h = r.h * MM, ph = PAGE_H - (printOpt.size === "scale" ? RULE_H : 0), up = Math.min(PAGE_W / w, ph / h), side2 = Math.min(PAGE_W / h, ph / w), turn, k;
    if (printOpt.size === "scale") { turn = w > PAGE_W; k = Math.min(1, turn ? side2 : up); }
    else {
      turn = side2 > up * 1.02; k = Math.min(BIG_MAX, turn ? side2 : up);
      if (printOpt.side === "both" && !alone) k = Math.min(k, printSize(i, side === "copper" ? "top" : "copper", true).k);      // both sides at one size, so one can be laid on the other
    }
    return { r: r, w: w, h: h, turn: turn, k: k };
  }
  function printPop(keep) {
    var m = state.model, nb = m.boards.length, res = split(SBD.project.check(m)), o = printOpt, old = $("pr-name"), name = keep && old ? old.value : state.proj.name || "";
    var plan = printPlan(), sideWords = o.side === "both" ? "both sides" : o.side === "copper" ? "copper side" : "component side";
    var each = plan.list.map(function (i) { var b = m.boards[i], z = printSize(i, plan.sides[0]);
      return "<li><b>" + esc(b.name) + ":</b> " + (o.size === "scale"
        ? (z.k < 1 ? "too big for the page at real size, so it prints at " + Math.round(z.k * 100) + "%" : "real size, " + Math.round(W.mm(b)[0]) + " mm by " + Math.round(W.mm(b)[1]) + " mm")
        : (Math.round(z.k * 10) / 10) + " times real size, " + Math.round(W.mm(b)[0] * z.k) + " mm by " + Math.round(W.mm(b)[1] * z.k) + " mm") + (z.turn ? ", turned on its side" : "") + "</li>"; }).join("");
    showPop("print", $("printbtn"), '<h2 id="pop-h">Print planning copy</h2>' +
      seg("pr-size", "Size on the paper", [["scale", "To scale", "real size, to lay the board on"], ["big", "Enlarged", "fills the page, to mark up"]], o.size, null, "col2") +
      (BREAD ? "" : seg("pr-side", "Which side", [["top", "Component side"], ["copper", "Copper side"], ["both", "Both sides"]], o.side)) +
      (nb > 1 ? seg("pr-boards", "Which boards", [["this", "This board", B().name], ["all", "All " + nb + " boards"]], o.boards, null, "col2") : "") +
      '<div class="getbox" id="pr-get" aria-live="polite"><b>What you will get</b><ul class="plist"><li>' + (plan.list.length === 1 ? "1 board" : plan.list.length + " boards") + (o.size === "scale" ? " to scale" : " enlarged") + (BREAD ? "" : ", " + sideWords) +
      " (" + (plan.pages.length === 1 ? "1 page" : plan.pages.length + " pages") + ")</li>" + each +
      (o.size === "scale" ? "<li>To scale means 2.54 mm from hole to hole. A 50 mm check line prints on each board page." + (BREAD ? " The rails are drawn a little nearer the columns than they really are." : "") + "</li>" : "") +
      "<li>Components list</li><li>" + W.linksPrint + "</li>" + (allTps(state.proj).length ? "<li>Testing table</li>" : "") +
      (!CHECK_MY_BOARD ? "" : "<li>Checks: " + (bare() && !res.bad.concat(res.tidy, res.notes).length ? "nothing to check yet" : countWords(res).replace(/^N/, "n").replace(/^T/, "t")) + "</li>") + "</ul></div>" +
      '<label for="pr-name">Your name (prints at the foot of each page)</label><input type="text" id="pr-name" value="' + esc(name) + '" maxlength="40" autocomplete="off">' +
      '<p class="note">A4 paper. ' + (o.size === "scale" ? "Keep the print scale at 100%, so the boards print at real size. " : "") + 'Every page says "' + MARK + '". <b>Save the picture</b> saves the board you have open, ' + esc(B().name) + (BREAD ? "" : ", " + (o.side === "copper" ? "copper" : "component") + " side") + '.</p>' +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn" data-p="pr-pic" title="Save a picture of ' + esc(B().name) + '">Save the picture</button>' +
      '<button type="button" class="btn primary" data-p="pr-print">' + ic("print") + "Print</button></div>", keep ? null : '[data-f="pr-size"][aria-checked="true"]');
  }
  function printFoot() {
    var p = state.proj, d = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    return [esc(p.title || "Untitled project"), p.name ? esc(p.name) : "", "Printed " + d, "Made with " + W.tool + ", mrstewartphysics.co.uk"].filter(Boolean).join(" &middot; ");
  }
  function printBoard(i, foot, side, n, of) {
    var m = state.model, b = m.boards[i], z = printSize(i, side), k = z.k, w = z.w, h = z.h, turn = z.turn, scale = printOpt.size === "scale";
    var mm = function (v) { return (v * k).toFixed(2) + "mm"; };
    var svg = z.r.svg.replace(/ width="[^"]*" height="[^"]*"/, ' width="' + mm(w) + '" height="' + mm(h) + '"' + (turn ? ' style="transform:translateX(' + mm(h) + ') rotate(90deg)"' : ""));
    var sizeWords = scale ? (k < 1 ? "Printed at " + Math.round(k * 100) + "% of real size, to fit the page." : "To scale: 2.54 mm from hole to hole.")
      : "Enlarged: " + (Math.round(k * 10) / 10) + " times real size, " + (2.54 * k).toFixed(1) + " mm from hole to hole.";
    var rule = scale && k === 1 ? '<div class="pp-rule"><svg width="54mm" height="6mm" viewBox="0 0 54 6" aria-hidden="true"><path d="M2 3h50M2 .5v5M52 .5v5M27 1.5v3" fill="none" stroke="#000" stroke-width=".3"/></svg>' +
      "<span>Check line: 50 mm. If it measures something else, print again with the scale at 100%.</span></div>" : "";
    return '<section class="pp pp-board" data-k="' + k.toFixed(4) + '" data-side="' + side + '" data-size="' + printOpt.size + '"' + (turn ? " data-turn" : "") + '><p class="pp-head"><b>' + esc(state.proj.title || "Untitled project") + "</b> Board " + (i + 1) + " of " + m.boards.length + ": " + esc(b.name) +
      ". " + W.size(b) + ". " + (side === "copper" ? "Copper side, seen from below. The faint shapes are the components on the other side. " : W.printSide) + sizeWords +
      (turn ? " Turned on its side to fit the page." : "") + '</p><div class="pp-body"><div class="pp-draw" style="width:' + mm(turn ? h : w) + ";height:" + mm(turn ? w : h) + '">' + svg + "</div>" + rule +
      '<svg class="pp-wm" aria-hidden="true">' + markTexts(0, 0, 720, 920, 22) + '</svg></div><p class="pp-foot">' + foot + "</p></section>";
  }
  function printLists(foot) {
    var m = state.model, p = state.proj, nb = m.boards.length, rows = "", th = function (a) { return "<thead><tr><th>" + a.join("</th><th>") + "</th></tr></thead>"; };
    p.boards.forEach(function (b) { b.parts.concat(b.offBoard || []).forEach(function (x) { if (x.footprint === "term-1") return; var d = defFor(x);
      rows += "<tr><td>" + esc(x.id) + "</td><td>" + esc(d ? d.name : (m.parts[x.id] || {}).kind || "") + "</td><td>" + esc(x.value === null || x.value === undefined ? "" : x.value) + "</td><td>" + esc(b.name) + "</td></tr>"; }); });
    p.strips.forEach(function (x) { rows += "<tr><td>" + esc(x.id) + "</td><td>Terminal strip</td><td>" + esc(x.value) + "</td><td>Between boards</td></tr>"; });
    var h = '<h2>Components</h2>' + (rows ? "<table>" + th(["ID", "Component", "Value", "Board"]) + "<tbody>" + rows + "</tbody></table>" : "<p>No components yet.</p>");
    var lr = linkRows(), cr = cutRows();
    h += "<h2>" + W.LinkWire + "s</h2>" + (lr.length ? "<table>" + th([BREAD ? "Wire" : "Link", "From", "To", "Colour", "Board"]) + "<tbody>" + lr.map(function (e) {
      return "<tr><td>" + e.l.n + "</td><td>" + W.hw(e.l.a) + "</td><td>" + W.hw(e.l.b) + "</td><td>" + esc(e.l.colour || "blue") + "</td><td>" + esc(e.b.name) + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>No " + W.linkWire + "s yet.</p>");
    if (!BREAD) h += "<h2>Track cuts</h2>" + (cr.length ? "<table>" + th(["Board", "How many", "Holes"]) + "<tbody>" + cr.map(function (e) {
      return "<tr><td>" + esc(e.b.name) + "</td><td>" + e.cuts.length + "</td><td>" + e.cuts.join(", ") + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>No track cuts yet.</p>");
    var nets = SBD.project.netList(m);
    h += "<h2>Connections</h2>" + (nets.length ? "<table>" + th(["Connection", "Boards", "What it joins"]) + "<tbody>" + nets.map(function (n) {
      return "<tr><td>" + esc(netWords(n)) + "</td><td>" + n.boards.join(", ") + "</td><td>" + esc(legList(n)) + (n.wires.length ? ". Wires " + n.wires.join(", ") : "") + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>Nothing is joined yet.</p>");
    h += "<h2>Wires between boards</h2>" + (p.wires.length ? "<table>" + th(["Wire", "From", "To", "Colour", "Carries"]) + "<tbody>" + p.wires.map(function (w) {
      return "<tr><td>" + w.n + "</td><td>" + esc(boardNameOf(w.from)) + "</td><td>" + esc(boardNameOf(w.to)) + "</td><td>" + esc(w.colour || "") + "</td><td>" + esc(w.signal || "") + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>No wires between boards.</p>");
    var tps = allTps(p);
    if (tps.length) h += "<h2>Testing</h2><table>" + th(["Point", "Where", "Should read", "I measured"]).replace("<th>I measured", '<th class="pp-write">I measured') + "<tbody>" + tps.map(function (e) { var n = m.netAt(e.bi + 1, e.t.at);
      return "<tr><td>" + esc(e.t.id) + "</td><td>" + esc(p.boards[e.bi].name) + " " + W.hw(e.t.at) + (n && n.name ? ", " + esc(netWords(n)) : "") + "</td><td>" + esc(e.t.desc || "") + "</td><td></td></tr>"; }).join("") + "</tbody></table>";
    var res = CHECK_MY_BOARD && split(SBD.project.check(m)), msgs = res ? res.bad.concat(res.tidy, res.notes) : [];
    if (!res) h += "<h2>Before you use the board</h2><p>" + NOT_CHECKED.replace(/<[^>]+>/g, "") + "</p>";
    else h += "<h2>Checks</h2>" + (bare() && !msgs.length ? "<p>There is nothing to check yet.</p>" : res.bad.length || fixedWords(res) ? "<p><b>" + countWords(res) + ".</b></p>" : "<p><b>" + countWords(res) + ".</b> " + safeWords(nb) + " This does not mean it is the right circuit. The check cannot see every mistake, so compare the board with your circuit diagram before you switch on.</p>") + (msgs.length ? '<ul class="pp-probs">' + msgs.map(function (x) {
      return "<li><b>" + esc(x.label) + ".</b> " + esc(x.text) + " <i>" + esc(onBoard(x.tab).replace(/^o/, "O")) + ".</i></li>"; }).join("") + "</ul>" : "");
    return '<section class="pp pp-lists"><table class="pp-wrap"><thead><tr><td><p class="pp-mark">' + MARK + '</p></td></tr></thead><tbody><tr><td><p class="pp-head"><b>' + esc(p.title || "Untitled project") + "</b> Lists" + (res ? " and checks" : "") + ".</p>" + h +
      '</td></tr></tbody><tfoot><tr><td><p class="pp-foot">' + foot + "</p></td></tr></tfoot></table></section>";
  }
  function buildPrint() {
    if (!state.model) return;
    var foot = printFoot();
    $("printout").innerHTML = printPlan().pages.map(function (pg) { return printBoard(pg.i, foot, pg.side); }).join("") + printLists(foot);
  }
  function pictureName() { return fileBase() + " - " + B().name.replace(/[\\\/:*?"<>|]+/g, " ") + (printOpt.side === "copper" ? " copper side" : "") + " - " + W.file + ".svg"; }
  function pictureText() {
    var r = printOpt.side === "copper" ? copperDraw(state.board - 1) : SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true }), vb = /viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/.exec(r.svg).slice(1).map(Number);
    return r.svg.replace(/(<svg[^>]*>)/, function (t) { return t + "<style><![CDATA[" + SBD.render.STYLE + "]]></style>"; }).replace(/<\/svg>\s*$/, markTexts(vb[0], vb[1], vb[2], vb[3], 20) + "</svg>");
  }

  /* ---------- the rules box, on every open (D23) until its "Don't show this again" is ticked (teacher, 29 Dec 2026).  No password screen: teacher, 20 Dec 2026 (T16). ---------- */
  function rulesBox() {
    var last = state.pid && entry(state.pid);
    showPop("rules", null, '<h2 id="pop-h">Before you start <span class="betatag">Beta</span></h2><ol>' +
      "<li>This planner helps you plan. It is not your hand-in.</li>" +
      (BREAD ? "" : '<li class="keyrule"><b>Your Qualifications Scotland practical activity:</b> you must draw your final stripboard layout by hand. A print from this planner can\'t be handed in.</li>') +
      '<li>Every print says "' + MARK + '".</li>' +
      "<li>" + (CHECK_MY_BOARD ? "<b>Check my board</b> finds wiring that could damage parts or will not work. It does not tell you if your circuit is the right one." : NOT_CHECKED) + "</li></ol>" +
      '<p class="note">This planner is still being tested. Use <b>Report a problem</b> to tell me what goes wrong.</p>' +
      '<label class="agree"><input type="checkbox" id="agree" autocomplete="off"> I understand these rules.</label>' + AGAIN +
      (last ? '<p class="note" id="rules-last">The last project here is <b>' + esc(last.proj.title || "Untitled project") + "</b>" + (last.proj.name ? ", by <b>" + esc(last.proj.name) + "</b>" : "") + '. If it is not yours, pick <b>New pupil</b>. That starts an empty project and keeps theirs.</p>' : "") +
      '<div class="row"><button type="button" class="linkbtn" data-p="rules-how">How to use ' + W.tool + '</button>' + (last ? '<button type="button" class="btn" id="rules-new" data-p="rules-new" disabled>New pupil</button>' : "") + '<button type="button" class="btn primary" id="rules-go" data-p="rules-go" disabled>Start planning</button></div>', "#agree");
  }
  function agreed() { var a = $("agree"); if (!a) return; $("rules-go").disabled = !a.checked; if ($("rules-new")) $("rules-new").disabled = !a.checked; }
  /* ---------- the opening note, before the rules box, on every open until its own tick (teacher, 29 Dec 2026) ---------- */
  var AGAIN = '<label class="again"><input type="checkbox" id="again" autocomplete="off"> Don\'t show this again</label>';
  function hideNext(key) { if ($("again") && $("again").checked) try { localStorage.setItem(key, "1"); } catch (e) { /* private mode: it opens on each visit */ } }
  function hidden(key) { try { return localStorage.getItem(key) === "1"; } catch (e) { return false; } }
  function rulesOrBoard() { if (hidden(RULESKEY)) enter(); else rulesBox(); }
  function enter() { $("pop").dataset.kind = ""; if ($("howto").hasAttribute("data-show")) showHow(false); closePop(); toBoard(); if (!ui.how) showHow(true, true); }
  function newsBox() {
    var list = function (h, rows) { return "<section><h3>" + h + "</h3><ul>" + rows.filter(Boolean).map(function (r) { return "<li><b>" + r[0] + ":</b> " + r[1] + "</li>"; }).join("") + "</ul></section>"; };
    if (BREAD) {
      showPop("news", null, '<h2 id="pop-h">What\'s new in Plan Breadboard <span class="betatag">Beta</span></h2><p>This is what has changed from the first Breadboard Planner.</p><div class="cols">' +
        list("New", [
          ["Up to four boards", "join them with numbered wires. All boards shows them together."],
          ["Values and supply", "type each component's value. Pick a battery or a bench supply, and its voltage."],
          ["My projects", "keep up to ten projects in this browser. Your board from the first planner opens too."],
          ["Zoom and more room", "zoom in, or fold the side panels away."],
          ["Keyboard shortcuts", "L for a jumper wire, W for a wire between boards. How to use lists them all."],
          ["Help", "How to use has a picture for each step. Open the example to see a finished project."]]) +
        list("Improved", [
          ["The board", "it is drawn like a real one. Row a is at the bottom, and the rails have gaps."],
          CHECK_MY_BOARD && ["Check my board", "it finds more faults, such as a rail with no supply. Pick a problem to see where it is."],
          ["Components", "there are more, such as batteries, panel switches and multi-colour LEDs. You can search."],
          ["Changing a component", "drag it with a mouse, or pick Move. You can also turn it or stretch its legs."],
          ["Lists", "see your components, connections, jumper wires and test points. You can name a connection."],
          ["Print", "print to scale or enlarged."]]) +
        '</div><div class="row">' + AGAIN + '<button type="button" class="btn primary" id="news-go" data-p="news-go">Next</button></div>', "#news-go");
      return;
    }
    showPop("news", null, '<h2 id="pop-h">What\'s new in Plan Stripboard <span class="betatag">Beta</span></h2><p>This is what has changed from the first Stripboard Planner.</p><div class="cols">' +
      list("New", [
        ["Up to four boards", "join them with numbered wires. All boards shows them together."],
        ["Values and supply", "type each component's value. Pick a battery or a bench supply, and its voltage."],
        ["Copper side", "turn the board over to see your solder joints and track cuts."],
        ["My projects", "keep up to ten projects in this browser. Your board from the first planner opens too."],
        ["Zoom and more room", "zoom in, or fold the side panels away."],
        ["Keyboard shortcuts", "L for a link, C for a cut, W for a wire. How to use lists them all."],
        ["Help", "How to use has " + (CHECK_MY_BOARD ? "nine" : "eight") + " short clips. Open the example to see a finished project."]]) +
      list("Improved", [
        CHECK_MY_BOARD && ["Check my board", "it finds more faults, such as an LED with no resistor. Pick a problem to see where it is."],
        ["Components", "there are more, such as batteries, panel switches and multi-colour LEDs. You can search."],
        ["Changing a component", "drag it with a mouse, or pick Move. You can also turn it or stretch its legs."],
        ["Board size", "pick any size from 4 to 26 tracks. Change it later and keep your work."],
        ["Lists", "see your components, connections, links, cuts and test points. You can name a connection."],
        ["Print", "print to scale or enlarged, on the component side, the copper side or both."]]) +
      '</div><div class="row">' + AGAIN + '<button type="button" class="btn primary" id="news-go" data-p="news-go">Next</button></div>', "#news-go");
  }
  function boot() { start(); if (LESSON) return; if (hidden(NEWSKEY)) rulesOrBoard(); else newsBox(); }
  /* The example takes the place of a board with nothing on it and no title.  Otherwise it is a new project, so
     nothing the pupil has made or named is replaced.  over: the empty project just made for it. */
  function loadExample(title, over) {
    var fresh = !over && !(isEmpty() && !state.proj.title);
    if (fresh && store.projects.length >= MAX_PROJ) { say(FULL + " Then open the example."); return; }
    fetch(EXAMPLE).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (p) {
        if (typeof title === "string" && title) p.title = title;
        if (fresh) { startProject(p); return; }
        var u = state.undo.concat([{ proj: JSON.stringify(state.proj), board: state.board }]); state.board = 1; setProject(p); state.undo = u; hint();
      })
      .catch(function (e) { say("The example could not be opened. Check your internet connection, then try again."); if (window.console) console.error(e); });
  }

  function render(keep) { autosave(); state.tcache = {}; if (LESSON) markPalette(); tabs(); stage(keep); overlay(); panel(); }

  /* ------------------------------------------------------------ wiring up */
  function typing(e) { var t = e.target; return t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable); }
  function wire() {
    $("tabs").addEventListener("click", function (e) {
      if (e.target.closest("#pl-addboard")) { addBoard(); return; }
      var b = e.target.closest("[data-board]"); if (b) { openBoard(b.dataset.board); var t = $("pl-tab-" + b.dataset.board); if (t) t.focus(); } });
    $("tabs").addEventListener("keydown", function (e) {           // arrow keys move along the tabs
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var ts = [].slice.call($("tabs").querySelectorAll("[role=tab]")), i = ts.indexOf(document.activeElement); if (i < 0) return;
      var n = ts[(i + (e.key === "ArrowRight" ? 1 : ts.length - 1)) % ts.length]; e.preventDefault(); e.stopPropagation(); if (LESSON) n.click(); else openBoard(n.dataset.board); $(n.id).focus();
    });
    var alongTabs = function (box, sel) {                          // the same for the panel's tabs, and the tabs in Lists
      box.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, b = d && e.target.closest(sel); if (!b) return;
        var ts = [].slice.call(box.querySelectorAll(sel)); e.preventDefault(); e.stopPropagation();
        ts[(ts.indexOf(b) + d + ts.length) % ts.length].click();
      });
    };
    alongTabs($("ptabs"), "[data-ptab]"); alongTabs($("info"), "[data-ltab]");
    $("under").addEventListener("click", function (e) { var b = e.target.closest("[data-board]"); if (b && !dragged) openBoard(b.getAttribute("data-board")); });
    $("zoom").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.z === "fit") zoomFit();
      else if (state.view === "all") setAllZoom(state.zoomAll * (b.dataset.z > 0 ? 1.25 : 0.8));
      else setZoom(Math.round((state.zoom + 0.1 * b.dataset.z) * 10) / 10); });
    $("stagehead").addEventListener("click", function (e) {
      var b = e.target.closest(".lcb"); if (!b) return;
      if (state.tool && state.tool.t === b.dataset.t) { stopTool(); return; }
      if (b.dataset.t === "wire" && state.proj.boards.length < 2) { setTool(null); say("A wire goes to another board. Add a board first."); return; }
      setTool(b.dataset.t === "wire" ? { t: "wire", step: 1 } : { t: b.dataset.t }); if (!e.detail) toBoard();
    });
    if (!LESSON) $("boardbtn").addEventListener("click", boardSettings);
    $("pop").addEventListener("click", popClick);
    $("pop").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
      var go = $("pop").querySelector(".btn.primary"); if (go) { e.preventDefault(); go.click(); }
    });
    if (!LESSON) {                                                  // projects, files and prints are the planner's
    $("projbtn").disabled = false; $("savebtn").disabled = false;
    $("projbtn").addEventListener("click", function () { opener = $("projbtn"); mp.rename = null; myProjects(); });
    $("savebtn").addEventListener("click", savePop);
    $("printbtn").disabled = false; $("printbtn").addEventListener("click", printPop);
    $("pop").addEventListener("change", function (e) { if (e.target.id === "agree") agreed(); });
    /* Coming back with the Back button, the browser may put the old tick back: the button follows it. */
    window.addEventListener("pageshow", agreed); setTimeout(agreed, 0);
    $("pop").addEventListener("input", function (e) {              // the file name shows the pupil's name as it is typed
      if (e.target.id !== "sf-name" || !$("sf-file")) return;
      var was = state.proj.name; state.proj.name = e.target.value.trim().slice(0, 40); $("sf-file").textContent = fileName(); state.proj.name = was;
    });
    window.addEventListener("storage", otherTab);
    window.addEventListener("beforeunload", function (e) {         // only when the browser could not save and no file has been saved either
      if (saved || state.look || JSON.stringify(state.proj) === kept) return; e.preventDefault(); e.returnValue = "";
    });
    window.addEventListener("beforeprint", buildPrint);
    $("banner").addEventListener("click", bannerClick);
    var fi = document.createElement("input"); fi.type = "file"; fi.id = "pl-file"; fi.accept = ".json,application/json"; fi.hidden = true; fi.setAttribute("aria-label", "Open a planner file");
    fi.addEventListener("change", function () { openFile(fi.files[0], lookNext); }); document.body.appendChild(fi);
    var hasFile = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], "Files") >= 0; };
    document.addEventListener("dragover", function (e) { if (hasFile(e)) e.preventDefault(); });
    document.addEventListener("drop", function (e) { if (hasFile(e)) { e.preventDefault(); openFile(e.dataTransfer.files[0], store.projects.length >= MAX_PROJ); } });
    }
    $("veil").addEventListener("pointerdown", function (e) { if (e.target === $("veil")) closePop(); });
    $("undobtn").addEventListener("click", function () { step(state.undo, state.redo); });
    $("redobtn").addEventListener("click", function () { step(state.redo, state.undo); });
    $("hint").addEventListener("click", function (e) { var bb = e.target.closest("[data-board]"); if (e.target.closest("#pl-stop")) stopTool(); else if (bb) openBoard(bb.dataset.board); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-openinfo]")) { state.ptab = "details"; setFold("info", true, true); panel(); hint(); return; }
      if (e.target.closest("[data-openexample]")) { loadExample(); return; }
      if (e.target.closest("[data-keepfile]")) { if (store.projects.length >= MAX_PROJ) say(FULL); else { keepFile(); say(saved ? "Kept in My projects." : saveWords(), saved); } return; }
      var cp = e.target.closest("[data-colpop]"), b = e.target.closest("button[data-f][data-v]"), st = e.target.closest("[data-step]");
      if (cp) { colourPop(cp); return; }
      if (b) { choose(b); return; }
      if (swpop && !swpop.el.contains(e.target)) closeSw();
      if (st) { var inp = $(st.dataset["for"]), nv = Math.round(+inp.value || 0) + +st.dataset.step; inp.value = Math.max(+inp.min, Math.min(+inp.max, nv)); }
    });
    document.addEventListener("keydown", function (e) {            // arrow keys move along a row of options
      var r = e.target.closest && e.target.closest("[role=radio]"), g = r && r.closest("[role=radiogroup]"), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!g || !d) return;
      var all = [].slice.call(g.querySelectorAll("[role=radio]")), nx = all[(all.indexOf(r) + d + all.length) % all.length];
      e.preventDefault(); e.stopPropagation();
      if (nx.closest(".swpop")) { nx.focus(); return; }                 // a pop-up of swatches closes on a pick: there the arrows only move
      /* as with radio buttons, moving picks.  The panel is drawn again, so focus goes back to the same option. */
      var q = '[role=radio][data-f="' + nx.dataset.f + '"][data-v="' + nx.dataset.v + '"]' + (nx.dataset.pin ? '[data-pin="' + nx.dataset.pin + '"]' : ""), host = nx.closest("#info, #hint, #pop");
      nx.click(); var again = host && host.querySelector(q); (again || nx).focus();
    }, true);
    $("hint").addEventListener("change", function (e) { if (e.target.id === "pl-type") retype(+e.target.value); });
    $("info").addEventListener("change", function (e) { if (e.target.dataset.f) fieldChange(e.target); });
    $("info").addEventListener("click", function (e) {
      var a = e.target.closest("[data-a]"), s = e.target.closest("[data-sel]"), pr = e.target.closest("[data-prob]"), gl = e.target.closest("[data-golink]"), lt = e.target.closest("[data-ltab]"), go = e.target.closest("[data-goto]");
      if (LESSON) { LESSON.click(e.target); return; }
      if (pr) showProblem(+pr.dataset.prob);
      else if (gl) { var gp = gl.dataset.golink.split(","); openBoard(+gp[0] + 1); state.sel = { t: "link", i: +gp[1] }; hint(); overlay(); intoView(); toBoard(); }
      else if (lt) { state.ltab = lt.dataset.ltab; panel(); var nb = $("info").querySelector('[data-ltab="' + state.ltab + '"]'); if (nb) nb.focus(); }
      else if (go) { var gf = findPart(state.proj, go.dataset.goto); if (gf) { openBoard(gf.bi + 1); state.sel = go.dataset.as === "part" || e.target.closest(".row") ? { t: "part", id: gf.x.id } : { t: "track", ref: gf.x.at }; state.ptab = "details"; tabs(); hint(); overlay(); panel(); intoView(); } }
      else if (a) action(a.dataset.a); else if (s) { state.sel = { t: "off", id: s.dataset.sel }; overlay(); panel(); hint(); }
    });
    $("info").addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "pl-netname") { e.preventDefault(); e.stopPropagation(); saveName(); } });
    $("ptabs").addEventListener("click", function (e) { var b = e.target.closest("[data-ptab]"); if (!b) return; state.ptab = b.dataset.ptab; panel(); $("ptabs").querySelector('[data-ptab="' + state.ptab + '"]').focus(); });
    if ($("checkbtn")) $("checkbtn").addEventListener("click", LESSON ? LESSON.check : runCheck);
    if ($("flipbtn")) $("flipbtn").addEventListener("click", flip);
    $("actbar").addEventListener("click", function (e) { var a = e.target.closest("[data-a]"); if (a) action(a.dataset.a); });

    /* the board: a short press picks a hole; a drag moves the picked part, or else moves the view */
    var sheet = $("pl-sheet"), down = null, pinch = null;
    var grabOf = function (hit, h) {
      if (hit.t === "part") { var o = parse(findPart(state.proj, hit.id).x.at); return { id: hit.id, r: h.r - o.r, c: h.c - o.c, h: h }; }
      return hit.t === "off" ? { tool: { t: "lead", id: hit.id, pin: hit.pin } } : hit.t === "tp" ? { tool: { t: "tpmove", id: hit.id } } : null;
    };
    /* zoom about a point on the screen, so what is under the pointer or the fingers stays there */
    var zoomAt = function (k, cx, cy) {
      var r = sheet.getBoundingClientRect(), z0 = state.view === "all" ? state.zoomAll : state.zoom, px = sheet.scrollLeft + cx - r.left, py = sheet.scrollTop + cy - r.top;
      zoomBy(k);
      var q = (state.view === "all" ? state.zoomAll : state.zoom) / z0; sheet.scrollLeft = px * q - (cx - r.left); sheet.scrollTop = py * q - (cy - r.top);
    };
    sheet.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY); }, { passive: false });
    var spread = function (e) { var a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    sheet.addEventListener("touchstart", function (e) { if (e.touches.length === 2) { pinch = spread(e); pinch.d0 = pinch.d; pinch.z0 = state.view === "all" ? state.zoomAll : state.zoom; down = null; } }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault(); var n = spread(e); n.d0 = pinch.d0; n.z0 = pinch.z0;
      sheet.scrollLeft -= n.x - pinch.x; sheet.scrollTop -= n.y - pinch.y;      // two fingers move the board as well as zoom it
      /* from where the pinch began: step by step, the zoom limit swallowed one way and not the other, and the board crept smaller */
      if (Math.abs(n.d - pinch.d) >= 4) zoomAt(n.z0 * n.d / n.d0 / (state.view === "all" ? state.zoomAll : state.zoom), n.x, n.y); else n.d = pinch.d;
      pinch = n;
    }, { passive: false });
    sheet.addEventListener("touchend", function () { pinch = null; });
    sheet.addEventListener("pointerdown", function (e) {
      if (e.button || e.target.closest("button")) return;
      var onBoard = state.view === "board" && $("pl-board").contains(e.target), h = onBoard ? holeAt(e) : null, hit = h && !state.tool ? hits()[hid(h)] : null;
      down = { x: e.clientX, y: e.clientY, l: sheet.scrollLeft, t: sheet.scrollTop, onBoard: onBoard, moved: false, touch: e.pointerType === "touch", target: e.target,
               grab: hit && e.pointerType !== "touch" ? grabOf(hit, h) : null };
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) { if (state.view === "board" && state.tool && e.pointerType !== "touch") ghostAt($("pl-board").contains(e.target) ? holeAt(e) : null); return; }
      if (Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6) down.moved = true;
      if (!down.moved) return;
      if (down.grab && down.grab.tool) { var gh = holeAt(e); state.ghost = gh ? { hole: gh, ok: !hits()[hid(gh)] } : null; overlay(); return; }
      if (down.grab) { ghostAt(holeAt(e), down.grab); return; }
      if (down.touch) return;                     // a finger scrolls the sheet itself
      sheet.classList.add("drag"); sheet.scrollLeft = down.l - (e.clientX - down.x); sheet.scrollTop = down.t - (e.clientY - down.y);
    });
    window.addEventListener("pointerup", function (e) {
      var d = down; down = null; sheet.classList.remove("drag"); dragged = !!(d && d.moved); setTimeout(function () { dragged = false; }, 0);
      if (!d || !d.onBoard) return;
      if (d.moved && d.grab && d.grab.tool) { var th = holeAt(e); state.ghost = null; if (th) { state.tool = d.grab.tool; toolClick(th, hits()[hid(th)]); state.tool = null; hint(); } overlay(); return; }
      if (d.moved && d.grab) { var h = holeAt(e); state.ghost = null; if (h) { state.sel = { t: "part", id: d.grab.id }; moveTo(d.grab.id, h, d.grab); } overlay(); return; }
      if (!d.moved) boardClick(holeAt(e), d.target);
    });
    window.addEventListener("pointercancel", function () { down = null; sheet.classList.remove("drag"); });
    sheet.addEventListener("pointerleave", function () { if (state.ghost && !down) { state.ghost = null; overlay(); } });
    sheet.addEventListener("focus", function () { if (!state.cur) state.cur = { r: BREAD ? 2 : 0, c: 1 }; overlay(); });
    sheet.addEventListener("blur", overlay);

    var howto = $("howto"), hb = $("howtobtn");
    /* It fills the screen the first time in this browser and for a new pupil, then opens beside the board. */
    showHow = function (on, full) {
      full = !!(on && full); var was = howto.hasAttribute("data-full");
      howto.toggleAttribute("data-show", !!on); howto.toggleAttribute("data-full", full); fence(); hb.setAttribute("aria-expanded", !!on);
      $("how-size").textContent = full ? "Side panel" : "Full screen";
      if (full) { howto.scrollTop = 0; ui.how = true; try { localStorage.setItem(HOWKEY, "1"); } catch (e) { /* as above */ } }
      if (on) $(full ? "how-go" : "how-x").focus();
      else if ($("veil").hasAttribute("data-show")) $("pop").querySelector("[data-p=rules-how]").focus();
      else if (was) toBoard(); else hb.focus();
    };
    $("how-size").addEventListener("click", function () { showHow(true, !howto.hasAttribute("data-full")); $("how-size").focus(); });
    $("how-go").addEventListener("click", function () { showHow(false); });
    hb.addEventListener("click", function () { showHow(!howto.hasAttribute("data-show")); });
    $("how-x").addEventListener("click", function () { showHow(false); });

    /* The How to use clips.  Nothing is fetched until a clip is picked.  The dialog element keeps the keyboard inside it and gives it back. */
    var cbox = $("clipbox"), cv = $("clip-v");
    howto.addEventListener("click", function (e) {
      var c = e.target.closest("[data-clip]"); if (!c) return;
      $("clip-h").textContent = c.querySelector("span > span").lastChild.textContent; $("clip-says").textContent = c.dataset.says;
      cv.poster = c.querySelector("img").src; cv.src = "/assets/electronics/planner-clips/" + c.dataset.clip + ".mp4";
      cbox.showModal();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { var go = cv.play(); if (go) go.catch(function () {}); }
    });
    cbox.addEventListener("close", function () { cv.pause(); cv.removeAttribute("src"); cv.load(); });
    cbox.addEventListener("click", function (e) { if (e.target === cbox) cbox.close(); });
    $("clip-x").addEventListener("click", function () { cbox.close(); });

    document.addEventListener("keydown", trap, true);
    document.addEventListener("keydown", function (e) {
      if (cbox.open) return;
      var k = e.key, mod = e.ctrlKey || e.metaKey;
      if (k === "Escape") {
        if (swpop) closeSw(true);
        else if (howto.hasAttribute("data-show")) showHow(false);
        else if ($("veil").hasAttribute("data-show")) closePop();
        else if (state.tool) stopTool();
        else if (state.sel) { state.sel = null; render(true); }
        return;
      }
      if ($("veil").hasAttribute("data-show") || howto.hasAttribute("data-show")) return;
      if (!typing(e) && !mod && !e.altKey && (k === "+" || k === "=" || k === "-" || k === "0")) { e.preventDefault(); if (k === "0") zoomFit(); else zoomBy(k === "-" ? 0.8 : 1.25); return; }
      if (!typing(e) && !mod && !e.altKey && (k === "[" || k === "]")) { var fk = k === "[" ? "pal" : "info"; setFold(fk, !shown[fk]); return; }
      if (state.view !== "board") return;
      if (typing(e)) { if (k === "Enter" && e.target.tagName === "INPUT" && e.target.id !== "pl-search") { e.target.blur(); toBoard(); } return; }
      if (mod && (k === "z" || k === "Z")) { e.preventDefault(); if (e.shiftKey) step(state.redo, state.undo); else step(state.undo, state.redo); return; }
      if (mod && (k === "y" || k === "Y")) { e.preventDefault(); step(state.redo, state.undo); return; }
      if (mod || e.altKey) return;
      var low = k.toLowerCase(), arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (low === "c" && BREAD) return;                              // nothing to cut
      if (low === "l" || low === "c" || (low === "w" && !LESSON)) { document.querySelector('.lcb[data-t="' + { l: "link", c: "cut", w: "wire" }[low] + '"]').click(); return; }
      if (k === "/" && !LESSON) { e.preventDefault(); if (!shown.pal) setFold("pal", true, true); $("pl-search").focus(); return; }
      if (low === "r") {
        if (state.tool && state.tool.t === "place") {
          var fpn = PARTS[state.tool.name].types[state.tool.ti].fp, tn = fpn ? turnsOf(fpn) : 0; if (!tn) return;
          state.tool.turn = ((state.tool.turn || 0) + 360 / tn) % 360; if (state.ghost) ghostAt(state.cur || null); return; }
        rotate(); return;
      }
      if (k === "Delete" || k === "Backspace") { if (state.sel) { e.preventDefault(); remove(); } return; }
      var act = document.activeElement, onSheet = act === sheet;
      /* the arrows also work after a press on a button, but not where arrows already mean something */
      var free = onSheet || act === document.body || (act && act.tagName === "BUTTON" && !act.closest("[role=tablist],[role=radiogroup],.swpop"));
      if (arrows && !state.tool && state.sel && (state.sel.t === "part" || state.sel.t === "tp" || (state.sel.t === "off" && state.sel.pin)) && free) { e.preventDefault(); nudge(arrows[0], arrows[1]); return; }
      if (arrows && onSheet) {
        e.preventDefault();
        var c = stepHole(state.cur || { r: BREAD ? 2 : 0, c: 1 }, arrows[0], arrows[1]);
        state.cur = c; if (state.tool) ghostAt(c); else overlay();
        tell(c);
        return;
      }
      if ((k === "Enter" || k === " ") && onSheet && state.cur) { e.preventDefault(); boardClick(state.cur, null); }
    });
    /* where the keyboard is on the board, for a screen reader */
    var tell = function (h) {
      var here = hits()[hid(h)], n = state.model.netAt(state.board, ref(h)), what = "empty", pid = "";
      if (here && here.t === "part") { Object.keys(state.model.pins).forEach(function (id) { var q = state.model.pins[id]; if (q.board === state.board && q.ref === ref(h)) pid = id; }); what = here.pin && pid ? pinWords(pid) : "under " + here.id; }
      else if (here && here.t === "off") what = pinWords(here.id + "." + here.pin);
      else if (here && here.t === "link") { var l = pb().links[here.i]; what = W.link + " " + l.n + ", " + (l.colour || "blue") + ", " + W.hw(l.a) + " to " + W.hw(l.b); }
      else if (here && here.t === "cut") what = "track cut";
      else if (here && here.t === "tp") what = "test point " + here.id;
      $("pl-say").textContent = W.hw(ref(h)) + ", " + what + (n && n.name && what !== "track cut" ? ", on " + netWords(n) : "") + (state.ghost && state.tool ? (state.ghost.ok ? ". It fits here" : ". It does not fit here") : "") + ".";
    };
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () {
      if (narrow() !== wasNarrow) { wasNarrow = narrow(); shown = wasNarrow ? { pal: false, info: !!LESSON } : { pal: ui.pal, info: ui.info }; paintFolds(); }
      refit(); }, 120); });
  }

  function start() {
    var st = document.createElement("style"); st.textContent = SBD.render.STYLE; document.head.appendChild(st);
    palette(); startFolds(); wire();
    if (LESSON) { LESSON.start(window.PL); document.body.setAttribute("data-ready", "1"); return; }
    readStore();
    var mine = null; try { mine = sessionStorage.getItem(TAB); } catch (e) { /* use the last one opened */ }
    var last = (mine && entry(mine)) || entry(store.open);
    if (last) { try { openEntry(last.id); } catch (e) { state.pid = null; state.from = null; setProject(emptyProject()); } } else setProject(emptyProject());
    banner(); if (!$("banner").hidden) openZoom();
    document.body.setAttribute("data-ready", "1");
  }
  /* PL: for the tests, and for trying things in the console. */
  window.PL = { render: render, panel: panel, hint: hint, overlay: overlay, say: say, apply: apply, pinWords: pinWords, intoView: intoView, seeInfo: function () { if (!shown.info) setFold("info", true, true); }, state: state, drawn: drawn, sym: sym, setProject: setProject, openBoard: openBoard, setZoom: setZoom, example: loadExample,
    xy: function (r) { var h = parse(r), svg = $("pl-board").firstElementChild, p = new DOMPoint((h.c - 1) * P, rowY(h.r)).matrixTransform(svg.getScreenCTM()); return { x: p.x, y: p.y }; },
    pick: function (r) { boardClick(parse(r), null); }, store: function () { return store; }, openFileText: openFileText, buildPrint: buildPrint, printOpt: printOpt, copperDraw: copperDraw, fold: setFold, shown: function () { return shown; }, pageRoom: function (w, h) { PAGE_W = w; PAGE_H = h; }, pictureText: pictureText, pictureName: pictureName, fileText: fileText, fileName: fileName, fromOld: fromOld, problems: problems, legList: legList, place: startPlace, defFor: defFor, hits: hits, check: runCheck, flip: flip, tool: setTool, type: function (i) { retype(i); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
