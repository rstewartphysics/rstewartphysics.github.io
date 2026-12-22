/* Board Planner: the screen (classes/electronics/board-planner-beta.html).
   The engine does the electronics: SBD.project.build / check / netList and SBD.projectRender,
   from assets/js/stripboard.js + stripboard-project.js.  This file only shows what they return. */
(function () {
  "use strict";
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  var EXAMPLE = "/assets/boards/planner/light-alarm.json";
  var MAX_BOARDS = 4, ZMIN = 0.4, ZMAX = 2, ZOPEN_MAX = 1.5, ZOPEN_MIN = 0.85, UNDO_MAX = 50;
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
    ["Supply", [["pos", "+V supply lead"], ["neg", "0 V supply lead"], ["x-battery", "Battery", "3 types"], ["x-supply", "Bench supply"], ["fuse", "Fuse", "2 types"]]],
    ["Input devices", [["ldr", "LDR", "2 types", "light sensor, light-dependent resistor"], ["ther", "Thermistor", "", "temperature sensor, NTC"],
      ["sw", "Slide switch"], ["x-push", "Push switch, board", "", "button, tactile"], ["x-spst", "Toggle switch"],
      ["x-push", "Push-to-make, panel"], ["x-ptb", "Push-to-break, panel"]]],
    ["Process", [["tr", "npn transistor", "3 types", "BC108, BC109, BFY51, BC547, transistor"], ["fet", "MOSFET", "4 types", "2N7000, IRF520, IRL540, transistor"],
      ["7400", "7400 NAND", "", "NAND, logic gate"], ["7402", "7402 NOR", "", "NOR, logic gate"], ["7404", "7404 NOT", "", "NOT, inverter, logic gate"],
      ["7408", "7408 AND", "", "AND, logic gate"], ["7432", "7432 OR", "", "OR, logic gate"], ["7486", "7486 XOR", "", "XOR, logic gate"],
      ["555", "555 timer", "", "timer, NE555"], ["741", "741 op-amp", "", "op-amp, comparator"]]],
    ["Output devices", [["led", "LED", "3 mm, 5 mm"], ["led", "Multi-colour LED", "4 types", "RGB, bi-colour"], ["buz", "Buzzer", "2 types"], ["lp", "Lamp", "", "bulb"],
      ["mot", "Motor"], ["sol", "Solenoid"], ["rly", "Relay"], ["spk", "Loudspeaker", "", "speaker"]]],
    ["Resistors, diodes, capacitors", [["res", "Resistor"], ["pot", "Preset", "4 types", "pot, VR, trimmer, variable resistor"],
      ["pot", "Rotary potentiometer", "", "pot, VR, variable resistor, knob"], ["dio", "Diode 1N4001", "", "diode"],
      ["cap", "Capacitor", "", "cap, ceramic"], ["ecap", "Electrolytic capacitor", "", "cap, electrolytic"]]],
    ["Connectors", [["tb", "Screw terminal", "2-way, 3-way"], ["x-pad", "Wire pad"], ["tb", "Terminal strip", "1 to 12 ways", "connector block, choc block"], ["x-tp", "Test point", "", "TP, probe, meter"]]]
  ];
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
      var hits = [];
      GROUPS.forEach(function (g) { g[1].forEach(function (p) { if ((p[1] + " " + (p[3] || "")).toLowerCase().indexOf(q) >= 0) hits.push(p); }); });
      return '<p class="sub" role="status">' + hits.length + ' found for "' + esc(q) + '"</p>' +
        (hits.length ? '<ul class="results">' + hits.map(function (p) { return row(p, true); }).join("") + "</ul>"
                     : '<p class="nomatch">Try another word, or open a group.</p>');
    }
    var open = paletteBody.open || null;
    return '<p class="sub">Recently used</p><div class="recent">' + RECENT.map(function (n) { var p = find(n);
        return '<button type="button" data-part="' + esc(p[1]) + '" aria-pressed="' + pressed(p[1]) + '">' + sym(p[0], 0.5, 28, 64) + "<span>" + esc(p[1].replace(" 1N4001", "")) + "</span></button>"; }).join("") + "</div>" +
      '<p class="sub">All components</p>' + GROUPS.map(function (g) { var on = g[0] === open;
        return '<div class="grp"' + (on ? " data-open" : "") + '><button type="button" aria-expanded="' + on + '">' + esc(g[0]) + ic("chev") + "</button><ul>" +
          g[1].map(function (p) { return row(p); }).join("") + "</ul></div>"; }).join("");
  }
  function palette() {
    var pal = $("palpanel");
    pal.innerHTML = '<div class="search"><input type="search" id="pl-search" placeholder="Search components" aria-label="Search components" autocomplete="off"></div><div id="pl-palbody"></div>';
    $("pl-palbody").innerHTML = paletteBody("");
    $("pl-search").addEventListener("input", function (e) { $("pl-palbody").innerHTML = paletteBody(e.target.value); });
    pal.addEventListener("click", function (e) {
      var pb = e.target.closest("[data-part]");
      if (pb) { startPlace(pb.dataset.part); return; }
      var b = e.target.closest(".grp > button"); if (!b) return;
      var g = b.parentNode, on = !g.hasAttribute("data-open");
      if (on) g.setAttribute("data-open", ""); else g.removeAttribute("data-open");
      paletteBody.open = on ? b.textContent : null;
      b.setAttribute("aria-expanded", on);
    });
  }

  function markPalette() {
    [].forEach.call($("palpanel").querySelectorAll("[data-part]"), function (b) { b.setAttribute("aria-pressed", pressed(b.dataset.part)); });
    [].forEach.call(document.querySelectorAll(".lcb"), function (b) { b.setAttribute("aria-pressed", !!(state.tool && state.tool.t === b.dataset.t)); });
  }

  state.ptab = "details"; state.ltab = "parts"; state.side = "top"; state.checked = null; state.renaming = false; state.tcache = {};

  /* ------------------------------------------------------------ project */
  function emptyProject() {
    return { app: "board-planner", v: 1, title: "", name: "", boardType: "stripboard", supply: null,
             boards: [newBoard(1)], strips: [], wires: [], netNames: {} };
  }
  function newBoard(n) { return { name: "Board " + n, size: { tracks: 9, holes: 25 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }; }
  var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  function isEmpty() { return !state.proj.boards.some(function (b) { return b.parts.length || (b.offBoard || []).length || b.links.length || b.cuts.length || (b.testpoints || []).length; }); }
  function setProject(proj, keep) {
    state.proj = proj; state.model = SBD.project.build(proj);
    state.board = Math.min(state.board, state.model.boards.length) || 1;
    if (!keep) { state.view = "board"; state.tool = null; state.sel = null; state.undo = []; state.redo = []; state.msg = ""; state.side = "top"; state.checked = null; state.ptab = "details"; }
    render(keep);
  }
  function B() { return state.model.boards[state.board - 1]; }
  function pb(proj) { return (proj || state.proj).boards[state.board - 1]; }
  var tidy = function (m) { return String(m).replace(/\b([A-Za-z]+\d+)\.[\w+\u2212-]+/g, "$1").replace(/\s*\u2014\s*/g, ". ").replace(/\.\s+([a-z])/g, function (_, c) { return ". " + c.toUpperCase(); }); };

  /* Every change goes through here: it is made on a copy, the engine builds the copy, and the
     change is kept only if the engine finds nothing it cannot build (two things in one hole, a
     part off the edge).  post() may then set colours from the nets the engine found. */
  function tryEdit(fn, post) {
    var p = clone(state.proj), m, r = fn(p);
    if (r === false || typeof r === "string") return { ok: false, msg: r || "" };
    strips(p);
    var clash = tpClash(p); if (clash) return { ok: false, msg: clash };
    try { m = SBD.project.build(p); } catch (e) { return { ok: false, msg: "That does not fit there." }; }
    if (m.errors.length > state.model.errors.length) return { ok: false, msg: tidy(m.errors[m.errors.length - 1].msg) };
    if (post && post(p, m)) m = SBD.project.build(p);
    return { ok: true, proj: p, model: m };
  }
  function commit(r) {
    state.undo.push({ proj: JSON.stringify(state.proj), board: state.board });
    if (state.undo.length > UNDO_MAX) state.undo.shift();
    state.redo = []; state.proj = r.proj; state.model = r.model; state.msg = "";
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
    state.proj = JSON.parse(s.proj); state.model = SBD.project.build(state.proj);
    state.board = Math.min(s.board, state.proj.boards.length); state.view = "board"; state.tool = null; state.sel = null; state.msg = "";
    render(true);
  }
  function say(msg, good) { state.msg = msg; state.good = !!good; hint(); }

  /* A test point is a bare pin in a hole of its own.  The engine does not place it, so the page checks its hole. */
  function tpClash(p) {
    var msg = "";
    p.boards.forEach(function (b) {
      if (msg || !(b.testpoints || []).length) return;
      var used = {};
      b.parts.forEach(function (x) { cellsFor(x).pins.forEach(function (q) { used[hid(q.hole)] = x.id; }); });
      (b.offBoard || []).forEach(function (o) { o.leads.forEach(function (l) { if (l.at) used[hid(parse(l.at))] = o.id; }); });
      b.links.forEach(function (l) { used[hid(parse(l.a))] = used[hid(parse(l.b))] = "a link wire"; });
      b.cuts.forEach(function (c) { used[hid(parse(c))] = "a track cut"; });
      b.testpoints.forEach(function (t) {
        var h = parse(t.at);
        var sz = Array.isArray(b.size) ? { tracks: b.size[0], holes: b.size[1] } : b.size;
        if (h.r >= sz.tracks || h.c > sz.holes) msg = "Test point " + t.id + " would be off the board. Move or delete it first.";
        else if (used[hid(h)]) msg = "Test point " + t.id + " is in hole " + t.at + ". That hole cannot take " + used[hid(h)] + " as well.";
      });
    });
    return msg;
  }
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
  function cellsFor(x) { return SBD.cellsOf(FP[x.footprint], parse(x.at), x.rot || 0); }
  function hits() {
    var map = {}, b = pb();
    b.parts.forEach(function (x) {
      var c = cellsFor(x);
      c.pins.forEach(function (q) { map[hid(q.hole)] = { t: "part", id: x.id, pin: true }; });
      c.body.forEach(function (h) { if (!map[hid(h)]) map[hid(h)] = { t: "part", id: x.id }; });
    });
    (b.offBoard || []).forEach(function (o) { o.leads.forEach(function (l) { if (l.at) map[hid(parse(l.at))] = { t: "off", id: o.id, pin: l.pin }; }); });
    b.links.forEach(function (l, i) { map[hid(parse(l.a))] = { t: "link", i: i }; map[hid(parse(l.b))] = { t: "link", i: i }; });
    b.cuts.forEach(function (c) { map[hid(parse(c))] = { t: "cut", ref: c }; });
    (b.testpoints || []).forEach(function (t) { map[hid(parse(t.at))] = { t: "tp", id: t.id }; });
    return map;
  }
  function inBoard(h) { return h.r >= 0 && h.r < B().rows && h.c >= 1 && h.c <= B().cols; }
  /* where a part goes so that its first leg is in hole h */
  function atFor(fp, rot, h) {
    var c = SBD.cellsOf(FP[fp], { r: 50, c: 50 }, rot), q = c.pins[0].hole, at = { r: h.r - (q.r - 50), c: h.c - (q.c - 50) };
    return at.r < 0 || at.c < 1 ? null : at;
  }
  function defFor(x) {          // the Components row and type a part was made from
    var best = null;
    Object.keys(PARTS).forEach(function (name) {
      PARTS[name].types.forEach(function (t, ti) {
        var score = 0;
        if (x.footprint) {
          if (!t.fp || !(t.fp === x.footprint || (t.lengths && t.lengths.indexOf(x.footprint) >= 0))) return;
          score = 1;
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
    return best;
  }
  var kindOf = function (x) { return String(x.kind || x.part || "").trim().toLowerCase().replace(/\s+/g, "-"); };
  var article = function (name) { return (/^([aeiou]|LED|LDR|npn)/i.test(name) && !/^0 V/.test(name) ? "an " : "a ") + name.replace(/^([A-Z])(?=[a-z])/, function (c) { return c.toLowerCase(); }); };

  /* ------------------------------------------------------------ tools */
  function setTool(t) { if (t && narrow() && (shown.pal || shown.info)) { shown = { pal: false, info: false }; paintFolds(); }      // a tool works on the board: clear the panels off it
    if (t) { state.ptab = "details"; if (state.side === "copper") { state.side = "top"; state.tool = t; state.sel = null; stage(true); } }
    state.tool = t; state.sel = null; state.ghost = null; state.msg = ""; markPalette(); hint(); overlay(); panel(); }
  function stopTool() { if (state.tool) setTool(null); }
  function startPlace(name) {
    var def = PARTS[name]; if (!def || state.view !== "board") return;
    if (state.tool && state.tool.name === name) { stopTool(); return; }
    if (def.tp) { setTool({ t: "tp", name: name }); return; }
    var ti = state.lastType[name] || 0;
    if (def.supply && state.model.supply.part) { setTool(null); say("This project already has a supply (" + state.model.supply.part + "). Delete it first to change it."); return; }
    if (narrow() && shown.pal) setFold("pal", false, true);
    var tool = { t: "place", name: name, ti: ti };
    state.tool = tool; state.sel = null; state.ghost = null; state.msg = "";
    retype(ti);
    if (state.tool === tool) setTool(tool);
    var r = RECENT.indexOf(name); if (r >= 0) RECENT.splice(r, 1); RECENT.unshift(name); RECENT.length = Math.min(RECENT.length, 6);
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
    if (!at) { say("It would hang off the edge of the board."); return; }
    var ok = apply(function (p) {
      id = nextId(p, def.pre);
      var x = { id: id, footprint: type.fp, at: ref(at), rot: rot, value: type.value };
      if (type.type) x.type = type.type;
      if (type.socket) x.socket = true;
      if (type.colour) x.colour = type.colour;
      if (def.pad === "pos") x.value = state.model.supply.label;
      if (def.pad === "wire") x.value = "Wire";
      pb(p).parts.push(x);
    }, function (p, m) {
      var f = findPart(p, id);
      if (def.pad !== "wire") return false;
      var c = autoColour(m, id + ".1", f.x.colour);
      if (c === f.x.colour) return false;
      f.x.colour = c; f.x.value = c === "red" ? m.supply.label : "0 V"; return true;
    });
    if (ok) { state.tool = null; state.sel = { t: "part", id: id }; markPalette(); render(true); }
  }
  /* one hole for each lead of a part off the board, in turn */
  function leadPick(h) {
    var t = state.tool, map = hits(), k = hid(h);
    if (map[k] || t.leads.some(function (l) { return l.at && hid(parse(l.at)) === k; }) || B().top.cuts.has(k)) { say("That hole is in use. Pick an empty hole."); return; }
    t.leads[t.i].at = ref(h);
    do { t.i++; } while (t.leads[t.i] && t.leads[t.i].skip);
    if (t.i < t.leads.length) { state.msg = ""; hint(); overlay(); return; }
    finishOff();
  }
  function finishOff() {
    var t = state.tool, def = PARTS[t.name], type = def.types[t.ti], id;
    var ok = apply(function (p) {
      id = nextId(p, def.pre);
      var o = { id: id, kind: type.off, value: type.value, leads: t.leads.map(function (l) { var x = { pin: l.pin, colour: l.colour }; if (l.at) x.at = l.at; return x; }) };
      if (type.off === "fuse-inline" && t.fuseFrom) {
        var s = findPart(p, t.fuseFrom.id), plus = s.x.leads.filter(function (l) { return l.pin === "+"; })[0];
        o.leads[1].at = plus.at; delete plus.at; plus.to = id + ".1";
      }
      if (def.supply) { p.supply = type.volts; if (type.off === "bench-supply") o.value = "Bench supply " + type.volts + " V"; }
      pb(p).offBoard.push(o);
    }, function (p, m) {
      var f = findPart(p, id), changed = false;
      f.x.leads.forEach(function (l) {
        if (l.pin === "+" || l.pin === "-" || !l.at) return;
        var c = autoColour(m, id + "." + l.pin, l.colour);
        if (c !== l.colour) { l.colour = c; changed = true; }
      });
      return changed;
    });
    if (ok) { state.tool = null; state.sel = { t: "off", id: id }; markPalette(); render(true); }
  }

  function toolClick(h, hit) {
    var t = state.tool, here = ref(h);
    if (t.t === "place") return placeAt(h);
    if (t.t === "move") return moveTo(t.id, h, null);
    if (t.t === "lead") {
      if (apply(function (p) { var f = findPart(p, t.id), l = f.x.leads.filter(function (z) { return z.pin === t.pin; })[0];
                               if (!l) { l = { pin: t.pin, colour: "blue" }; f.x.leads.push(l); f.x.value = f.x.leads.length + "-way"; }
                               l.at = here; delete l.to; })) { state.tool = null; state.sel = { t: "off", id: t.id }; markPalette(); render(true); }
      return;
    }
    if (t.t === "tp") {
      if (hit && hit.t === "tp") { apply(function (p) { var e = findTp(p, hit.id); e.b.testpoints.splice(e.i, 1); }); return; }
      if (hit) { say("That hole is in use. A test point goes in an empty hole on the track you want to test."); return; }
      var tid;
      if (apply(function (p) { var n = 0; allTps(p).forEach(function (e) { var k = /^TP(\d+)$/.exec(e.t.id); if (k) n = Math.max(n, +k[1]); });
                               tid = "TP" + (n + 1); var b = pb(p); (b.testpoints || (b.testpoints = [])).push({ id: tid, at: here, desc: "" }); })) {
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
      if (hit) { say("That hole is in use. A link wire goes in two empty holes."); return; }
      if (!t.a) { t.a = here; state.msg = ""; hint(); overlay(); return; }
      if (t.a === here) { t.a = null; hint(); overlay(); return; }
      var a = t.a, n;
      if (apply(function (p) { n = pb(p).links.push({ a: a, b: here, colour: state.linkColour }) - 1; },
                function (p, m) { var l = pb(p).links[n], net = m.netAt(state.board, l.a), c = shorted(m) ? l.colour : net && net.kind === "pos" ? "red" : net && net.kind === "neg" ? "black" : l.colour;
                                  if (c === l.colour) return false; l.colour = c; return true; })) { t.a = null; hint(); overlay(); }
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
      n = p.wires.reduce(function (a, w) { return Math.max(a, w.n); }, 0) + 1;
      [[t.from.board, t.from.ref], [state.board, here]].forEach(function (e) {
        var b = p.boards[e[0] - 1], old = b.parts.filter(function (x) { return x.footprint === "term-1" && x.at === e[1]; })[0];
        if (old) { ids.push(old.id); return; }
        var id = nextId(p, "P");
        b.parts.push({ id: id, footprint: "term-1", at: e[1], rot: 0, value: "Wire " + n, colour: "blue" });
        ids.push(id);
      });
      var col = COLOURS[2 + (n - 1) % (COLOURS.length - 2)];
      p.wires.push({ n: n, from: ids[0] + ".1", to: ids[1] + ".1", via: null, colour: col, signal: "Wire " + n });
    }, function (p, m) {
      var c = autoColour(m, ids[0] + ".1", null), w = p.wires[p.wires.length - 1];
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
    var f = findPart(state.proj, id), c = cellsFor(f.x), first = c.pins[0].hole, o = parse(f.x.at);
    var at = grab ? { r: h.r - grab.r, c: h.c - grab.c } : { r: h.r - (first.r - o.r), c: h.c - (first.c - o.c) };
    if (at.r < 0 || at.c < 1) { say(id + " would hang off the edge of the board."); return false; }
    if (ref(at) === f.x.at) { state.tool = null; markPalette(); render(true); return true; }
    var ok = apply(function (p) { findPart(p, id).x.at = ref(at); });
    if (ok) { state.tool = null; state.sel = { t: "part", id: id }; markPalette(); render(true); }
    return ok;
  }
  function nudge(dr, dc) {
    var f = selPart(); if (!f || f.off) return;
    var o = parse(f.x.at), at = { r: o.r + dr, c: o.c + dc };
    if (at.r < 0 || at.c < 1) return;
    apply(function (p) { findPart(p, f.x.id).x.at = ref(at); });
  }
  /* A turn keeps leg 1 in its hole.  Near an edge the part is slid back on to the board. */
  function rotate() {
    var f = selPart(); if (!f || f.off || f.x.footprint === "term-1") return;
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
    if (ok) { state.sel = null; render(true); }
  }
  function removePart(p, id) {
    var f = findPart(p, id), drop = [id];
    if (f.off) {
      var users = [];
      p.boards.forEach(function (b) { b.offBoard.forEach(function (o) { if (o.id !== id && o.leads.some(function (l) { return l.to && l.to.split(".")[0] === id; })) users.push(o); }); });
      if (kindOf(f.x) === "terminal-strip" && users.length) return "Move " + users[0].id + "'s leads off " + id + " first.";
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
    if (!strip && allIds(state.proj).indexOf(to) >= 0) { say("There is already a part called " + to + "."); return false; }
    var ok = apply(function (p) { renameIn(p, id, to); });
    if (ok) { state.sel.id = to; render(true); }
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
      p.wires.forEach(function (w, i) { if (w.signal === "Wire " + w.n) w.signal = "Wire " + (i + 1); w.n = i + 1; });
      var tn = 0;
      p.boards.forEach(function (b) { (b.testpoints || []).sort(function (a, c) { var x = parse(a.at), y = parse(c.at); return x.r - y.r || x.c - y.c; }).forEach(function (t) { t.id = "TP" + (++tn); }); });
    });
    state.sel = null; render(true); say("Parts and wires are numbered in order again.", true);
  }

  /* ------------------------------------------------------------ top bar */
  function tabs() {
    var m = state.model, picking = state.tool && state.tool.t === "wire" && state.tool.step === 2;
    var tn = state.view === "board" && state.sel && state.sel.t === "track" ? m.netAt(state.board, state.sel.ref) : null;
    var h = m.boards.map(function (b, i) {
      var on = state.view === "board" && i + 1 === state.board, dot = tn && !on && tn.boards.indexOf(i + 1) >= 0;
      return '<button type="button" role="tab" id="pl-tab-' + (i + 1) + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-board="' + (i + 1) +
        '"' + (picking && !on ? ' data-pick=""' : "") + ' title="Board ' + (i + 1) + ": " + esc(b.name) + (dot ? ". The track you picked joins this board too" : "") + '"><span class="tn">' + esc(b.name) + "</span>" + (dot ? '<i class="dot" aria-hidden="true"></i>' : "") + "</button>";
    }).join("");
    if (m.boards.length > 1) h += '<button type="button" role="tab" class="fix" id="pl-tab-all" aria-selected="' + (state.view === "all") + '" tabindex="' + (state.view === "all" ? 0 : -1) + '" data-board="all">All boards</button>';
    h += '<button type="button" class="fix" id="pl-addboard" title="' + (m.boards.length >= MAX_BOARDS ? "4 boards is the most" : "Add a board (up to 4)") + '" aria-label="Add a board"' +
      (m.boards.length >= MAX_BOARDS ? " disabled" : "") + ">" + ic("plus") + '<span class="opt">Add board</span></button>';
    $("tabs").innerHTML = h;
    $("pname").textContent = (state.proj.title || "Untitled project") + (state.proj.name ? ", " + state.proj.name : "") +
      (!saved ? ", not saved" : entry(state.pid) ? ", saved" : "") + (state.from === "file" ? " (opened from a file)" : "");
  }
  function openBoard(n) {
    var t = state.tool;
    if (n === "all") {
      if (state.view !== "all") { beforeAll = { pal: shown.pal, info: shown.info }; shown = { pal: false, info: false }; paintFolds(); }
      state.view = "all"; state.tool = null; state.sel = null; state.side = "top";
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
    var n = state.proj.boards.length + 1;
    var r = tryEdit(function (p) { p.boards.push(newBoard(n)); });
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
    var b = SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true }), host = $("pl-board");
    host.innerHTML = b.svg; state.w = b.w; state.h = b.h;
    host.firstElementChild.insertAdjacentHTML("beforeend", '<g id="pl-ov" pointer-events="none"></g>');
    host.setAttribute("aria-label", "Board " + state.board + ": " + B().name + ", " + B().rows + " tracks by " + B().cols + " holes, component side");
    if (keep) setZoom(state.zoom); else { openZoom(); $("pl-sheet").scrollTo(0, 0); }
  }
  /* The copper side is the same board turned over left to right: what the pupil sees when soldering.  A view only.
     Each part shows through as a faint mirrored shadow in its real place, with its ID, and each link as a faint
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
    var w = cols * P + 2 * P + 24, h = rows * P + P + 30;
    return { w: w, h: h, joints: Object.keys(joints).length, cuts: Object.keys(cuts).length,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="' + (-P - 24) + " -40 " + w + " " + h + '" data-copper="' + (bi + 1) + '">' + (defs ? ser.serializeToString(defs) : "") +
        '<rect x="' + (-P - 24) + '" y="-40" width="' + w + '" height="' + h + '" fill="#fbfdfc"/><style>.cl{font:700 11px ui-sans-serif,system-ui,Helvetica,sans-serif;fill:#6b7a72;text-anchor:middle}' +
        ".si{font:800 11.5px ui-sans-serif,system-ui,Helvetica,sans-serif;fill:#10223a;text-anchor:middle;paint-order:stroke;stroke:#fbfdfc;stroke-width:3.5px;stroke-linejoin:round}</style>" + o.join("") + sh + top.join("") + ids + "</svg>" };
  }
  function drawCopper(keep) {
    var b = B(), r = copperDraw(state.board - 1), host = $("pl-board");
    state.w = r.w; state.h = r.h; host.innerHTML = r.svg;
    host.setAttribute("aria-label", "Board " + state.board + ": " + b.name + ", copper side, seen from below. " + r.joints + " solder joints, " + r.cuts + " track cuts. Each part shows through as a faint shadow with its ID.");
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
  function drawAll(keep) {
    var m = state.model, r = SBD.projectRender.strip(m, { scale: 1 });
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
    else { if (state.side === "copper") drawCopper(keep); else drawBoard(keep); $("bsz").textContent = "Board: " + B().rows + " x " + B().cols; }
    var fb = $("flipbtn"), cop = state.side === "copper" && !all;
    fb.querySelector("span").textContent = cop ? "Component side" : "Copper side"; fb.setAttribute("aria-pressed", cop); fb.disabled = all;
    fb.title = cop ? "Flip back to the component side" : "Flip to the copper side"; fb.setAttribute("aria-label", fb.title);
    hint();
  }

  /* the line above the board: what to do next, or why something did not work */
  function hint() {
    var t = state.tool, s, stop = false, extra = "";
    if (state.view === "all") s = "All boards, in signal order. Drag to move along. Pick a board to open it.";
    else if (state.side === "copper") s = "Copper side, seen from below. The faint shapes are the parts. Nothing can be moved on this side.";
    else if (!t && state.sel && state.sel.t === "track") { s = shown.info ? "Track picked. The Details on the right show what it joins." : "Track picked.";
      if (!shown.info) extra = '<button type="button" class="btn" data-openinfo>Show what it joins</button>'; }
    else if (!t && !state.sel && !shown.info && state.view === "board" && isEmpty() && state.proj.boards.length === 1) { s = "Pick a component to start."; extra = '<button type="button" class="btn" data-a="example" data-openexample>Open the example</button>'; }
    else if (!t) s = isEmpty() ? "Pick a part in Components. Then pick a hole on the board." : state.sel ? "Use the bar beside it, or the Details on the right." : "Pick a part on the board to change it.";
    else {
      stop = true;
      if (t.t === "place") {
        var def = PARTS[t.name], type = def.types[t.ti];
        if (def.types.length > 4) extra = '<label class="pick"><span>Type</span><select id="pl-type">' + def.types.map(function (x, i) {
          return '<option value="' + i + '"' + (i === t.ti ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select></label>";
        else if (def.types.length > 1) extra = seg("pl-type", "", def.types.map(function (x, i) { return [i, x.name]; }), t.ti, null, "", "Type");
        if (type.off && !t.leads[t.i]) s = "Adding " + esc(article(t.name)) + ".";
        else if (type.off) s = "<b>" + esc(t.name) + "</b> goes off the board. Pick a hole for its " + esc(t.leads[t.i].words) + ".";
        else s = "Placing " + esc(article(t.name)) + ". Pick a hole on the board." + (type.fp === "term-1" ? "" : " Key R turns it.");
      }
      else if (t.t === "move") s = "Moving " + esc(t.id) + ". Pick the new hole for its first leg.";
      else if (t.t === "lead") s = "Pick the hole for " + esc(t.id) + "'s lead.";
      else if (t.t === "link") { s = t.a ? "Link wire from " + t.a + ". Pick the second hole." : "Link wire. Pick the first hole."; extra = colBtn("linkcolour", state.linkColour, "Colour: " + esc(state.linkColour), null, null, "btn"); }
      else if (t.t === "tp") s = "Test point. Pick an empty hole on the track you want to test.";
      else if (t.t === "cut") s = "Cut a track. Pick the hole where the copper is cut. Pick a cut again to mend it.";
      else if (t.t === "wire") s = t.step === 1 ? "Wire to another board, step 1 of 3. Pick a hole on this board."
        : t.step === 2 ? "Step 2 of 3. Which board does the wire go to?" : "Step 3 of 3. Pick the hole on this board. The wire comes from board " + t.from.board + ", hole " + t.from.ref + ".";
    }
    if (t && t.t === "wire" && t.step === 2) extra = '<div class="seg" role="group" aria-label="Boards">' + state.model.boards.map(function (bd, i) {
      return i + 1 === t.from.board ? "" : '<button type="button" data-board="' + (i + 1) + '"><span>' + esc(bd.name) + "</span></button>"; }).join("") + "</div>";
    $("hint").className = "hint" + (t ? " on" : "") + (state.msg && !state.good ? " warn" : "");
    $("hint").innerHTML = ic(state.msg && !state.good ? "warn" : "tap") + "<span>" + (state.msg ? "<b>" + esc(state.msg) + "</b> " : "") + (state.msg && !t ? "" : s) + "</span>" + extra +
      (stop ? '<button type="button" class="btn stop" id="pl-stop">Stop <kbd class="k">Esc</kbd></button>' : "");
    var u = $("undobtn"), r = $("redobtn"); if (u) { u.disabled = !state.undo.length; r.disabled = !state.redo.length; }
  }

  /* The marks drawn over the board: the hole under the pointer, what is picked, and the bar beside it. */
  function overlay() {
    var g = document.getElementById("pl-ov"), bar = $("actbar"); if (!g) { bar.hidden = true; return; }
    var s = "", X = function (c) { return (c - 1) * P; }, Y = function (r) { return r * P; }, t = state.tool, box = null;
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
      if (state.sel.t === "part" && f && f.bi === state.board - 1) { var c = cellsFor(f.x); box = frame(c.pins.map(function (q) { return q.hole; }).concat(c.body), SEL, true); }
      else if (state.sel.t === "off" && f) f.x.leads.forEach(function (l) { if (l.at) s += ring(parse(l.at), SEL); });
      else if (state.sel.t === "link" && pb().links[state.sel.i]) { var l = pb().links[state.sel.i]; box = frame([parse(l.a), parse(l.b)], SEL, true); }
      else if (state.sel.t === "cut") box = frame([parse(state.sel.ref)], SEL, true);
      else if (state.sel.t === "tp" && findTp(state.proj, state.sel.id)) box = frame([parse(findTp(state.proj, state.sel.id).t.at)], SEL, true);
      else if (state.sel.t === "track") trackRuns(state.sel.ref).forEach(function (u) {
        s += '<rect x="' + (X(u[1]) - P * 0.46) + '" y="' + (Y(u[0]) - P * 0.4) + '" width="' + (X(u[2]) - X(u[1]) + P * 0.92) + '" height="' + P * 0.8 + '" rx="' + P * 0.4 + '" fill="#0a8f9a" fill-opacity="0.22" stroke="#0a8f9a" stroke-width="2.4"/>'; });
    }
    if (t && t.t === "link" && t.a) s += ring(parse(t.a), SEL);
    if (t && t.t === "wire" && t.from && t.from.board === state.board) s += ring(parse(t.from.ref), SEL);
    if (t && t.leads) t.leads.forEach(function (l) { if (l.at) s += ring(parse(l.at), SEL); });
    var gh = state.ghost;
    if (gh && gh.cells) { frame(gh.cells, gh.ok ? OK : BAD, false); gh.pins.forEach(function (h) { s += '<circle cx="' + X(h.c) + '" cy="' + Y(h.r) + '" r="' + P * 0.2 + '" fill="' + (gh.ok ? OK : BAD) + '"/>'; }); }
    else if (gh && gh.hole) s += ring(gh.hole, gh.ok ? OK : BAD);
    if (state.cur && document.activeElement === $("pl-sheet")) s += ring(state.cur, "#10223a", P * 0.44);
    g.innerHTML = s;

    // the bar beside the picked part
    var show = box && !t;
    bar.hidden = !show;
    if (!show) return;
    var f2 = selPart(), part = state.sel.t === "part" && f2, L = part && (defFor(f2.x) || {}).type && defFor(f2.x).type.lengths, pad = part && f2.x.footprint === "term-1";
    var li = L ? L.indexOf(f2.x.footprint) : -1;
    var ledDef = part && !pad && (defFor(f2.x) || {}).def, ledCols = ledDef && ledDef.colours, lk0 = state.sel.t === "link" && pb().links[state.sel.i];
    var colHtml = lk0 ? colBtn("thislink", lk0.colour || "blue", "Colour") : pad ? colBtn("colour", f2.x.colour || "blue", "Colour")
      : ledCols ? colBtn("ledcolour", ledCols.filter(function (c) { return String(f2.x.value).indexOf(c) >= 0; })[0] || "red", "Colour", null, LEDHEX) : "";
    var html = colHtml + (part && !pad ? '<button type="button" data-a="rotate" title="Rotate (key R)">' + ic("rot") + "<span>Rotate</span></button>" : "") +
      (L ? '<span class="legs-s"><button type="button" data-a="legs-" aria-label="Legs closer together"' + (li <= 0 ? " disabled" : "") + ">" + ic("minus") + '</button><span>Legs</span><button type="button" data-a="legs+" aria-label="Legs further apart"' + (li >= L.length - 1 ? " disabled" : "") + ">" + ic("plus") + "</button></span>" : "") +
      (part ? '<button type="button" data-a="move" title="Move: then pick the new hole">' + ic("move") + "<span>Move</span></button>" : "") +
      '<button type="button" data-a="delete" title="Delete (key Delete)">' + ic("del") + "<span>Delete</span></button>";
    if (bar.dataset.h !== html) { bar.innerHTML = html; bar.dataset.h = html; }      // never swap a button out from under a press
    var svg = $("pl-board").firstElementChild, vb = svg.viewBox.baseVal, z = state.zoom, host = $("pl-box").getBoundingClientRect(), sr = svg.getBoundingClientRect();
    var left = sr.left - host.left + (box[0] - vb.x) * z, top = sr.top - host.top + (box[1] - vb.y) * z - 54;
    if (top < 2) top = sr.top - host.top + (box[3] - vb.y) * z + 8;
    bar.style.left = Math.max(2, Math.min(left, host.width - bar.offsetWidth - 4)) + "px"; bar.style.top = top + "px";
  }

  /* every stretch of copper on this board that is joined to the picked hole: [row, first hole, last hole] */
  function trackRuns(r0) {
    var key = state.board + "|" + r0; if (state.tcache[key]) return state.tcache[key];
    var m = state.model, n = m.netAt(state.board, r0), runs = [], b = B();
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
    if (!inBoard(h) || Math.abs(pt.y - h.r * P) > P * 0.6 || Math.abs(pt.x - (h.c - 1) * P) > P * 0.6) return null;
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
        var f = findPart(state.proj, id), c0 = cellsFor(f.x), first = c0.pins[0].hole, o = parse(f.x.at);
        at = grab ? { r: h.r - grab.r, c: h.c - grab.c } : { r: h.r - (first.r - o.r), c: h.c - (first.c - o.c) };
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
    if (state.tool) { if (h) { state.cur = h; toolClick(h, hits()[hid(h)]); } return; }
    var hit = h ? hits()[hid(h)] : null;
    if (h) state.cur = h;
    var lk = near("[data-link]");
    if (!hit && lk) pb().links.forEach(function (l, i) { if (l.a + "-" + l.b === lk.getAttribute("data-link")) hit = { t: "link", i: i }; });
    if (!hit) {                                   // not on a leg hole: the body, the wire or its number still picks it
      var pw = near("[data-padwire],[data-wirepad]"), bd = near("[data-body]"), of = near("[data-off]"), lw = near("[data-leadwire]");
      if (pw) hit = { t: "part", id: pw.getAttribute("data-padwire") || pw.getAttribute("data-wirepad") };
      else if (bd) hit = { t: "part", id: bd.getAttribute("data-body") };
      else if (of) hit = { t: "off", id: of.getAttribute("data-off") };
      else if (lw) hit = { t: "off", id: lw.getAttribute("data-leadwire").split(".")[0] };
    }
    if (!h && !hit) { if (state.sel) { state.sel = null; render(true); } return; }
    state.sel = !hit ? { t: "track", ref: ref(h) } : hit.t === "part" ? { t: "part", id: hit.id } : hit.t === "off" ? { t: "off", id: hit.id } : hit;
    state.msg = ""; state.ptab = "details"; state.renaming = false; tabs(); hint(); overlay(); panel();
  }


  /* ---- choosers (teacher, 22 Dec 2026).  A colour is a row of swatches.  Two to four options are
     labelled buttons.  A number has minus and plus.  A list is kept only for long sets. ---- */
  var SIZES = [["small", "Small", "9 tracks by 25 holes"], ["large", "Large", "24 tracks by 37 holes"], ["own", "My own size", "4 to 40 by 10 to 64"]];
  var printOpt = { size: "scale", side: "top", boards: "all" };
  var HEX = { red: "#c0392b", black: "#2b2b2b", blue: "#2668b8", green: "#1d8a4e", yellow: "#d3a017", orange: "#d2691e", purple: "#8e44ad", pink: "#d9659b", brown: "#7b4a2a", grey: "#607078", white: "#ffffff" };
  var LEDHEX = { red: "#d8322b", green: "#2fa84f", yellow: "#f2c230", blue: "#2f6fd6" };
  function dataAttrs(o) { return Object.keys(o || {}).map(function (k) { return " data-" + k + '="' + esc(o[k]) + '"'; }).join(""); }
  function swatches(f, list, now, label, extra, hex) {
    hex = hex || HEX;
    return '<div class="ch"><b>' + label + "<span>" + esc(now) + '</span></b><div class="sw-set" role="radiogroup" aria-label="' + label + '">' + list.map(function (c) {
      return '<button type="button" class="sw' + (c === "white" || c === "yellow" ? " pale" : "") + '" role="radio" aria-checked="' + (c === now) + '" data-f="' + f + '" data-v="' + c + '"' + dataAttrs(extra) +
        ' aria-label="' + c + '" title="' + c + '" style="--c:' + hex[c] + '"><i></i></button>'; }).join("") + "</div></div>";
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
  function detailsHtml() {
    var m = state.model, s = state.sel, t = state.tool, h = "";
    if (state.view === "all") return '<section><h2>Whole project</h2><div class="body"><p class="big">' + esc(state.proj.title || "Untitled project") + "</p><p>" + m.boards.length + " boards, " +
      state.proj.wires.length + " wires between them, " + Object.keys(m.parts).length + " parts.</p><p>Pick a board to open it.</p></div></section>";
    if (t && t.t === "link") return '<section><h2>Link wire</h2><div class="body">' + swatches("linkcolour", COLOURS, state.linkColour, "Colour of the next link") +
      '<p class="help-t">A link on +V turns red. A link on 0 V turns black.</p></div></section>';
    var f = selPart();
    if (s && (s.t === "part" || s.t === "off") && f) {
      var d = defFor(f.x), x = f.x, pad = x.footprint === "term-1", wire = pad && state.proj.wires.filter(function (w) { return w.from === x.id + ".1" || w.to === x.id + ".1"; })[0];
      h = '<section><h2>' + esc(wire ? "Wire " + wire.n : d ? d.name : "Part") + '</h2><div class="body">';
      if (wire) {
        var other = (wire.from === x.id + ".1" ? wire.to : wire.from).split(".")[0], ob = findPart(state.proj, other);
        h += '<p class="big">Wire ' + wire.n + ": " + esc(B().name) + " to " + esc(state.proj.boards[ob.bi].name) + '</p><p class="joined">From hole ' + x.at + " here to hole " + ob.x.at + " on the " + esc(bword(state.proj.boards[ob.bi].name)) +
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
          var where = l.at ? "hole " + l.at : l.to ? "to " + l.to.replace(".", " way ").replace(/ way ([+-])$/, " $1") : "not joined";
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
        if (L && li >= 0) h += '<div class="ch"><b>Legs<span>' + (parseInt(x.footprint.split("-").pop(), 10) || "") + ' holes apart</span></b><span class="stp" role="group" aria-label="Legs"><button type="button" data-a="legs-" aria-label="Legs closer together"' + (li <= 0 ? " disabled" : "") + ">" + ic("minus") +
          '</button><output>' + (parseInt(x.footprint.split("-").pop(), 10) || "") + '</output><button type="button" data-a="legs+" aria-label="Legs further apart"' + (li >= L.length - 1 ? " disabled" : "") + ">" + ic("plus") + "</button></span></div>";
        if (!pad && legs.length <= 4) h += '<dl class="legs">' + legs.map(function (pid) { var q = m.pins[pid], net = m.netOf(pid);
          return "<dt>" + esc(SBD.project.legWords ? SBD.project.legWords(m, pid) : "leg " + q.pin) + "</dt><dd>" + q.ref + (net && net.name ? ", " + esc(net.name) : "") + "</dd>"; }).join("") + "</dl>";
        if (x.footprint.indexOf("dip-") === 0 && !(d && d.def.types.length > 1)) h += seg("socket", "Fitted", [["1", "In a socket"], ["0", "Soldered in"]], x.socket ? "1" : "0");
      }
      h += '<div class="row">' + (wire ? '<button type="button" class="btn" data-goto="' + esc((wire.from === x.id + ".1" ? wire.to : wire.from).split(".")[0]) + '">Go to the other end</button>' : "") +
        (!f.off && !pad ? '<button type="button" class="btn" data-a="rotate">' + ic("rot") + "Rotate</button>" : "") +
        '<button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete " + esc(wire ? "wire " + wire.n : x.id) + "</button></div></div></section>";
      return h;
    }
    if (s && s.t === "link" && pb().links[s.i]) { var l2 = pb().links[s.i];
      return '<section><h2>Link wire</h2><div class="body"><p class="big">' + l2.a + " to " + l2.b + "</p>" + swatches("thislink", COLOURS, l2.colour || "blue", "Colour") +
        '<p class="help-t">Red is for +V. Black is for 0 V.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete this link</button></div></div></section>"; }
    if (s && s.t === "tp" && findTp(state.proj, s.id)) { var tp = findTp(state.proj, s.id).t, tnet = m.netAt(state.board, tp.at);
      return '<section><h2>Test point</h2><div class="body"><p class="big">' + esc(tp.id) + ", hole " + tp.at + "</p>" + (tnet && tnet.name ? "<p>On the connection <b>" + esc(tnet.name) + "</b>.</p>" : "") +
        field("Should read", '<input type="text" data-f="tpdesc" data-tp="' + esc(tp.id) + '" value="' + esc(tp.desc || "") + '" maxlength="40" autocomplete="off">') +
        '<p class="help-t">Write what a meter should show here, such as 5 V or 0 V.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete " + esc(tp.id) + "</button></div></div></section>"; }
    if (s && s.t === "track") return trackHtml(s.ref);
    if (s && s.t === "cut") return '<section><h2>Track cut</h2><div class="body"><p class="big">Hole ' + s.ref + '</p><p>The copper is cut away under this hole.</p><div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Mend this cut</button></div></div></section>";

    var b = pb(), offs = b.offBoard || [];
    h = '<section><h2>This board</h2><div class="body"><p class="big">Board ' + state.board + ": " + esc(B().name) + "</p><p>" + B().rows + " tracks by " + B().cols + " holes. " +
      b.parts.length + (b.parts.length === 1 ? " part" : " parts") + " on it.</p>";
    if (offs.length) h += '<h3 class="sub3">Off the board</h3><ul class="offlist">' + offs.map(function (o) { return '<li><button type="button" class="btn" data-sel="' + esc(o.id) + '">' + esc(o.id + (o.value ? " " + o.value : "")) + "</button></li>"; }).join("") + "</ul>";
    if (isEmpty() && state.proj.boards.length === 1) h += '<div class="emptycard"><p><b>New here?</b> Open the example to see a finished project with four boards.</p><div class="row"><button type="button" class="btn" data-a="example">Open the example</button></div></div>';
    return h + "</div></section>";
  }
  function bword(name) { return /board/i.test(name) ? name : name + " board"; }
  function pinWords(id) { var q = state.model.pins[id]; return q.comp + (FP_PAD(q.comp) ? " pad" : q.offBoard ? " lead " + q.pin : " pin " + q.pin); }
  function FP_PAD(id) { var f = findPart(state.proj, id); return !!f && f.x.footprint === "term-1"; }
  function wireOf(pinId) { return state.proj.wires.filter(function (w) { return w.from === pinId || w.to === pinId; })[0]; }
  function boardNameOf(pinId) { var q = state.model.pins[pinId]; return q ? state.model.boards[q.board - 1].name : ""; }
  function trackHtml(r0) {
    var m = state.model, n = m.netAt(state.board, r0), h = '<section><h2>Track you picked</h2><div class="body"><p class="big">Track ' + r0.replace(/\d+$/, "") + ", " + esc(bword(B().name)) + "</p>";
    if (pb().cuts.indexOf(r0) >= 0) return h + "<p>The copper is cut at hole " + r0 + ".</p></div></section>";
    if (!n || !n.pins.length) return h + "<p>Nothing is joined to this track yet.</p></div></section>";
    var here = n.pins.filter(function (x) { return m.pins[x].board === state.board; });
    h += "<p>On this board it joins:</p><ul class=\"joined\">";
    here.forEach(function (x) { var w = wireOf(x);
      if (w) { var far = w.from === x ? w.to : w.from; h += '<li><button type="button" class="linkbtn" data-goto="' + esc(far.split(".")[0]) + '">Wire ' + w.n + ", to the " + esc(bword(boardNameOf(far))) + "</button></li>"; }
      else h += "<li>" + esc(pinWords(x)) + (m.pins[x].ref ? " (hole " + m.pins[x].ref + ")" : "") + "</li>"; });
    h += "</ul><p>Name of this connection:</p>";
    var fixed = n.kind === "pos" || n.kind === "neg";
    if (state.renaming && !fixed) h += '<div class="nameline edit"><input type="text" id="pl-netname" value="' + esc(n.name || "") + '" maxlength="24" autocomplete="off" aria-label="Name of this connection"><button type="button" class="btn" data-a="savename">Save</button></div>';
    else h += '<div class="nameline"><span><b>' + esc(n.name || "No name yet") + "</b></span>" + (fixed ? "" : '<button type="button" class="btn" data-a="rename">Rename</button>') + "</div>";
    var others = n.boards.filter(function (b) { return b !== state.board; }).map(function (b) { return m.boards[b - 1].name; });
    if (others.length) h += '<p class="note">This connection is also on: ' + esc(others.join(", ")) + ".</p>";
    return h + "</div></section>";
  }
  function saveName() {
    var el = $("pl-netname"), v = el ? el.value.trim() : "", n = state.model.netAt(state.board, state.sel.ref); state.renaming = false;
    if (!n || !n.pins.length || v === (n.name || "")) { panel(); return; }
    if (!apply(function (p) { var nn = p.netNames || (p.netNames = {});
      Object.keys(nn).forEach(function (k) { if (n.pins.indexOf(k) >= 0 || k === n.name || k === n.defaultName) delete nn[k]; });
      if (v) nn[n.pins[0]] = v; })) panel();
  }

  /* Check my board: the engine's messages as they are.  Once checked, the list is kept: a problem that
     goes away stays in the list with a tick, so the pupil sees the fix worked. */
  var probKey = function (x) { return [x.code, x.board, x.part, x.text].join("|"); };
  function problems() {
    var cur = SBD.project.check(state.model).messages, now = {};
    cur.forEach(function (x) { now[probKey(x)] = 1; if (!state.checked.some(function (c) { return c.key === probKey(x); })) state.checked.push({ key: probKey(x), m: x }); });
    return { open: cur, fixed: state.checked.filter(function (c) { return !now[c.key]; }).map(function (c) { return c.m; }) };
  }
  function runCheck() {
    state.checked = []; state.ptab = "checks"; state.tool = null; markPalette();
    if (!shown.info) setFold("info", true, true);
    var n = problems().open.length;
    say(n ? "Pick a problem to find it on the board. The list updates as you work." : "Checked. No problems found.", true); panel();
  }
  function probRow(x, i, fixed) {
    return '<button type="button" class="prob ' + (fixed ? "fixed" : "l" + x.level) + '"' + (fixed ? " disabled" : ' data-prob="' + i + '"') + ">" + ic(fixed ? "ok" : x.level === 3 ? "info" : "warn") +
      '<span class="lv"><span class="lv-w">' + (fixed ? "Fixed" : esc(x.label)) + '</span></span><span class="t">' + esc(x.text) + '</span><span class="tag">On the ' + esc(bword(x.tab)) + "</span></button>";
  }
  function checksHtml() {
    if (!state.checked) return '<section class="checks"><div class="body"><p class="sum">Not checked yet.</p><p>Pick <b>Check my board</b> to look for problems on every board.</p></div></section>';
    var r = problems(), nb = state.model.boards.length, h = '<section class="checks">';
    if (!r.open.length) h += '<div class="okbox">' + ic("ok") + '<div><p class="sum">No problems found.</p><p>The wiring is safe and joined up on ' + (nb === 1 ? "this board" : "all " + nb + " boards") +
      ".</p><p><b>This does not mean it is the right circuit.</b> Check it against your circuit diagram.</p></div></div>";
    else h += '<div class="body"><p class="sum">' + r.open.length + (r.open.length === 1 ? " problem" : " problems") + " found. Pick one to see it.</p><p>The list updates as you work.</p></div>";
    return h + r.open.map(function (x, i) { return probRow(x, i, false); }).join("") + r.fixed.map(function (x) { return probRow(x, 0, true); }).join("") + "</section>";
  }
  function showProblem(i) {
    var x = problems().open[i]; if (!x) return;
    if (x.board && (x.board !== state.board || state.view !== "board" || state.side === "copper")) { state.side = "top"; openBoard(x.board); }
    var f = x.part && findPart(state.proj, x.part);
    state.sel = f && f.bi === state.board - 1 ? { t: f.off ? "off" : "part", id: x.part } : null;
    state.ptab = "checks"; tabs(); hint(); overlay(); panel();
    if (narrow() && shown.info) { say(x.text, false); setFold("info", false, true); }      // on a small screen the list is over the board: show the board, keep the problem in the hint
  }

  function listsHtml() {
    var m = state.model, t = state.ltab, h = '<section><div class="ltabs" role="tablist">' + [["parts", "Components"], ["conn", "Connections"], ["wires", "Wires"], ["test", "Testing"]].map(function (x) {
      return '<button type="button" role="tab" data-ltab="' + x[0] + '" aria-selected="' + (x[0] === t) + '">' + x[1] + "</button>"; }).join("") + "</div>";
    if (t === "parts") {
      var rows = "";
      state.proj.boards.forEach(function (b) { b.parts.concat(b.offBoard || []).forEach(function (x) { if (x.footprint === "term-1") return; var d = defFor(x);
        rows += "<tr><td>" + esc(x.id) + "</td><td>" + esc(d ? d.name : (m.parts[x.id] || {}).kind || "") + "</td><td>" + esc(x.value === null || x.value === undefined ? "" : x.value) + "</td></tr>"; }); });
      h += rows ? '<table class="ltable"><thead><tr><th>ID</th><th>Component</th><th>Value</th></tr></thead><tbody>' + rows + "</tbody></table>" : '<div class="body"><p>No components yet.</p></div>';
    }
    if (t === "conn") { var nets = SBD.project.netList(m);
      h += nets.length ? nets.map(function (n) { return '<div class="net"><b>' + esc(n.name) + "</b><span>" + n.pins.length + " joined, on " + (n.boards.length === 1 ? "board " : "boards ") + n.boards.join(", ") +
        (n.wires.length ? ". Wires " + n.wires.join(", ") : "") + "</span><span>" + esc(n.pins.map(pinWords).join(", ")) + "</span></div>"; }).join("") : '<div class="body"><p>Nothing is joined yet.</p></div>'; }
    if (t === "wires") {
      h += '<div class="body">' + (state.proj.wires.length ? '<ul class="wires">' + state.proj.wires.map(function (w) {
        var col = { red: "#c0392b", black: "#2b2b2b", yellow: "#7a5c00", blue: "#2668b8", green: "#17703f", orange: "#b35a00", white: "#5b6770", purple: "#6b3fa0", pink: "#a8336f", brown: "#6b4423", grey: "#5b6770" }[w.colour] || "#46566b";
        return '<li><button type="button" class="wn" data-goto="' + esc(w.from.split(".")[0]) + '" data-as="part" style="background:' + col + '" aria-label="Find wire ' + w.n + ' on the board" title="Find wire ' + w.n + '">' + w.n + "</button><span>" + esc(boardNameOf(w.from)) + " to " + esc(boardNameOf(w.to)) +
          '<br><span class="carries">Carries: ' + esc(w.signal || "not said") + "</span></span>" + colBtn("wirecolour", w.colour || "blue", esc(w.colour || "blue"), { n: w.n }, null, "btn") + "</li>"; }).join("") + "</ul>" : "<p>No wires between boards yet.</p>") + "</div>";
    }
    if (t === "test") { var tps = allTps(state.proj);
      h += tps.length ? '<table class="ltable tptable"><thead><tr><th>Point</th><th>Where</th><th>Should read</th></tr></thead><tbody>' + tps.map(function (e) { var n = m.netAt(e.bi + 1, e.t.at);
        return "<tr><td>" + esc(e.t.id) + "</td><td>" + esc(state.proj.boards[e.bi].name) + " " + e.t.at + (n && n.name ? "<br><span class=\"carries\">" + esc(n.name) + "</span>" : "") +
          '</td><td><input type="text" data-f="tpdesc" data-tp="' + esc(e.t.id) + '" value="' + esc(e.t.desc || "") + '" maxlength="40" autocomplete="off" aria-label="What ' + esc(e.t.id) + ' should read"></td></tr>'; }).join("") + "</tbody></table>"
        : '<div class="body"><p>No test points yet. A test point marks a hole you will test with a meter.</p></div>';
      h += '<div class="body"><div class="row"><button type="button" class="btn" data-a="addtp">' + ic("plus") + "Add a test point</button></div></div>";
    }
    return h + "</section>";
  }
  function panel() {
    var n = state.checked ? problems().open.length : 0;
    $("ptabs").innerHTML = [["details", "Details"], ["checks", "Checks"], ["lists", "Lists"]].map(function (t) {
      return '<button type="button" role="tab" data-ptab="' + t[0] + '" aria-selected="' + (state.ptab === t[0]) + '">' + t[1] + (t[0] === "checks" && n ? ' <span class="cnt">' + n + "</span>" : "") + "</button>"; }).join("");
    $("info").innerHTML = state.ptab === "checks" ? checksHtml() : state.ptab === "lists" ? listsHtml() : detailsHtml();
    $("checkbtn").disabled = false;
    if (state.renaming && $("pl-netname")) { $("pl-netname").focus(); $("pl-netname").select(); }
  }
  function fieldChange(el) {
    var k = el.dataset.f, v = el.value, f = selPart(), id = f && f.x.id, d = f && defFor(f.x);
    if (k === "linkcolour") { state.linkColour = v; hint(); panel(); return; }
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
        var uf = /([\d.]+)\s*(\u00b5|u|m)?F/i.exec(v), big = uf && parseFloat(uf[1]) * (/m/i.test(uf[2] || "") ? 1000 : 1) >= 220, want = big ? "ecap-3" : "ecap-2";
        if (want !== f.x.footprint) {
          var r = tryEdit(function (p) { var x = findPart(p, id).x; x.value = v; x.footprint = want; });
          if (r.ok) { commit(r); render(true); return; }
          setField(id, function (x) { x.value = v; }); say(big ? "The bigger can does not fit here. Move " + id + " to show it at its real size." : "");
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
    else if (a === "legs-") stretch(-1);
    else if (a === "legs+") stretch(1);
    else if (a === "move") { var id = state.sel.id; setTool({ t: "move", id: id }); }
    else if (a === "delete") remove();
    else if (a === "example") loadExample();
    else if (a === "rename") { state.renaming = true; panel(); }
    else if (a === "savename") saveName();
    else if (a === "addtp") startPlace("Test point");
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
  var UIKEY = "el-sbd-ui-v1", ui = { pal: true, info: true }, shown = { pal: true, info: true }, wasNarrow = null, beforeAll = null;
  function narrow() { return window.innerWidth < 1100; }
  function paintFolds() {
    ["pal", "info"].forEach(function (k) {
      var b = document.querySelector('.fold[data-fold="' + k + '"]'), nm = k === "pal" ? "Components" : "Details, Checks and Lists";
      document.body.setAttribute("data-" + k, shown[k] ? "on" : "off");
      b.setAttribute("aria-expanded", shown[k]); b.title = (shown[k] ? "Fold " + nm + " away" : "Show " + nm) + " (key " + (k === "pal" ? "[" : "]") + ")"; b.setAttribute("aria-label", b.title);
    });
  }
  function refit() { if (!state.model) return; if (state.view === "board") openZoom(); else setAllZoom(state.zoomAll); }
  function setFold(k, open, passing) {
    shown[k] = open;
    if (open && narrow()) shown[k === "pal" ? "info" : "pal"] = false;
    if (!passing && !narrow() && state.view !== "all") { ui[k] = open; try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch (e) { /* private mode: the choice lasts for this visit */ } }
    paintFolds(); refit(); if (state.model) hint();
  }
  function startFolds() {
    try { var u = JSON.parse(localStorage.getItem(UIKEY) || "null"); if (u) { ui.pal = u.pal !== false; ui.info = u.info !== false; } } catch (e) { /* keep both open */ }
    wasNarrow = narrow(); shown = wasNarrow ? { pal: false, info: false } : { pal: ui.pal, info: ui.info }; paintFolds();
    [].forEach.call(document.querySelectorAll(".fold"), function (b) { b.addEventListener("click", function () { setFold(b.dataset.fold, !shown[b.dataset.fold]); }); });
  }

  /* ------------------------------------------------------------ board settings */
  var opener = null, showHow = null;
  function closePop() { if ($("pop").dataset.kind === "rules") return; $("veil").removeAttribute("data-show"); if (opener) opener.focus(); opener = null; }
  function boardSettings() {
    var b = pb(), sz = b.size, small = sz.tracks === 9 && sz.holes === 25, large = sz.tracks === 24 && sz.holes === 37;
    opener = $("boardbtn"); $("pop").dataset.kind = "board";
    $("pop").innerHTML = '<h2 id="pop-h">Board ' + state.board + " settings</h2>" +
      '<label for="bs-name">Name</label><input type="text" id="bs-name" value="' + esc(b.name) + '" maxlength="14" autocomplete="off">' +
      seg("size", "Size", SIZES, small ? "small" : large ? "large" : "own", null, "col2", "bs-size") +
      '<div class="ownsize"' + (small || large ? " hidden" : "") + '><div><b>Tracks</b>' + stepper("bs-t", "Tracks", 4, 40, sz.tracks) + "</div><div><b>Holes</b>" + stepper("bs-h", "Holes", 10, 64, sz.holes) + "</div></div>" +
      '<p class="err" id="bs-err" role="alert" hidden></p>' +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-b="save">Save</button></div>' +
      '<h3 class="sub3">Whole board</h3><div class="row"><button type="button" class="btn" data-b="renumber">Renumber parts</button><button type="button" class="btn" data-b="clear">Clear this board</button>' +
      (state.proj.boards.length > 1 ? '<button type="button" class="btn danger" data-b="del">Delete this board</button>' : "") + "</div>" +
      '<p class="note">Undo brings back anything you clear or delete.</p>';
    $("veil").setAttribute("data-show", ""); $("bs-name").focus();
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
        var ids = p.boards[bi].parts.map(function (x) { return x.id; });
        p.wires = p.wires.filter(function (w) { return ids.indexOf(w.from.split(".")[0]) < 0 && ids.indexOf(w.to.split(".")[0]) < 0; });
        if (p.boards[bi].offBoard.some(function (o) { return o.id === state.model.supply.part; })) p.supply = null;
        if (a === "del") p.boards.splice(bi, 1); else { var b = p.boards[bi]; b.parts = []; b.links = []; b.cuts = []; b.offBoard = []; b.testpoints = []; }
      });
      if (!r.ok) return fail(r.msg || "That could not be done.");
      commit(r); state.sel = null; state.tool = null; state.board = Math.min(state.board, state.proj.boards.length); closePop(); render(false); return;
    }
    if (a === "save") {
      var pick = (document.querySelector('[name=bs-size][aria-checked="true"]') || {}).value, t = pick === "small" ? 9 : pick === "large" ? 24 : Math.round(+$("bs-t").value), h = pick === "small" ? 25 : pick === "large" ? 37 : Math.round(+$("bs-h").value);
      var name = $("bs-name").value.trim() || "Board " + state.board;
      if (!(t >= 4 && t <= 40 && h >= 10 && h <= 64)) return fail("Tracks go from 4 to 40. Holes go from 10 to 64.");
      var r2 = tryEdit(function (p) { p.boards[bi].name = name; p.boards[bi].size = { tracks: t, holes: h }; });
      if (!r2.ok) return fail("The board cannot be that small yet. " + (r2.msg || "A part is in the way.") + " Move or delete it first.");
      commit(r2); closePop(); render(false);
    }
  }

  /* ------------------------------------------------------------ saving (SPEC-ELEC-APPS 9)
     One key of its own holds up to 10 projects.  The old planner's keys are read, never written. */
  var KEY = "el-sbd-proj-v1", OLD_KEY = "el-sbd-v1", MAX_PROJ = 10;
  var BAD_FILE = "This file could not be read.", NEWER_FILE = "This file was made by a newer planner. Refresh the page and try again.";
  var FULL = "You have 10 projects. Delete one first.";
  var store = { v: 1, open: null, oldDone: false, projects: [] }, saved = true, lastJson = "";
  function readStore() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && raw.v === 1 && Array.isArray(raw.projects))
        store = { v: 1, open: raw.open || null, oldDone: !!raw.oldDone,
                  projects: raw.projects.filter(function (e) { return e && typeof e.id === "string" && e.proj && typeof e.proj === "object" && sound(e.proj); }) };
    } catch (e) {}
  }
  function writeStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); saved = true; } catch (e) { saved = false; } return saved; }
  function entry(id) { return id ? store.projects.filter(function (e) { return e.id === id; })[0] || null : null; }
  function newId() { var n = 1; while (entry("p" + n)) n++; return "p" + n; }
  /* after every change (render calls it).  A board with nothing on it and no title is not worth a place in the list. */
  function autosave() {
    if (!state.proj) return;
    var e = entry(state.pid), j = JSON.stringify(state.proj), was = saved;
    if (e && j === lastJson) { if (store.open !== e.id) { store.open = e.id; writeStore(); } return; }
    if (!e) {
      if (isEmpty() && !state.proj.title) { lastJson = j; return; }
      if (store.projects.length >= MAX_PROJ) { saved = false; return; }
      e = { id: newId(), changed: "", proj: null }; if (state.from) e.from = state.from;
      store.projects.push(e); state.pid = e.id;
    }
    e.proj = state.proj; e.changed = new Date().toISOString(); store.open = e.id; lastJson = j;
    if (!writeStore() && was) state.msg = "This browser could not save your project. Use Save file to keep it.";
  }
  function openEntry(id) {
    var e = entry(id); if (!e) return;
    state.pid = id; state.from = e.from || null; state.board = 1; lastJson = JSON.stringify(e.proj);
    setProject(clone(e.proj));
  }
  function startProject(p, from) { state.pid = null; state.from = from || null; state.board = 1; store.open = null; setProject(p); if (!state.pid) writeStore(); }
  function when(iso) {
    var d = new Date(iso), n = new Date(); if (isNaN(d)) return "";
    return d.toDateString() === n.toDateString() ? "Changed today." :
      "Changed " + d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? " " + d.getFullYear() : "") + ".";
  }

  /* My projects */
  var mp = { rename: null, err: "" };
  function showPop(kind, from, html, focus) {
    opener = from; $("pop").dataset.kind = kind; $("pop").innerHTML = html; $("veil").setAttribute("data-show", "");
    var f = focus && $("pop").querySelector(focus); if (f) { f.focus(); if (f.select) f.select(); }
  }
  function projectsHtml() {
    var list = store.projects.slice().sort(function (a, b) { return a.id === state.pid ? -1 : b.id === state.pid ? 1 : a.changed < b.changed ? 1 : -1; });
    var rows = list.map(function (e) {
      var now = e.id === state.pid, n = e.proj.boards.length, t = e.proj.title || "Untitled project", id = esc(e.id);
      if (mp.rename === e.id) return '<div class="proj"><div><label for="mp-title" class="visually-hidden">New title for ' + esc(t) + '</label><input type="text" id="mp-title" value="' + esc(e.proj.title || "") + '" maxlength="40" autocomplete="off"></div>' +
        '<div class="acts"><button type="button" class="btn primary" data-p="rename-ok" data-id="' + id + '">Save</button><button type="button" class="btn" data-p="rename-no">Cancel</button></div></div>';
      return '<div class="proj"' + (now ? " data-now" : "") + "><div><b>" + esc(t) + "</b><small>" + n + (n === 1 ? " board. " : " boards. ") +
        (e.from === "old" ? "From the old planner. " : e.from === "file" ? "From a file. " : "") + when(e.changed) + '</small></div><div class="acts">' +
        (now ? "" : '<button type="button" class="btn" data-p="open" data-id="' + id + '">Open</button>') +
        '<button type="button" class="btn ico" data-p="rename" data-id="' + id + '" aria-label="Rename ' + esc(t) + '" title="Rename">' + ic("pen") + "</button>" +
        '<button type="button" class="btn ico" data-p="copy" data-id="' + id + '" aria-label="Make a copy of ' + esc(t) + '" title="Make a copy">' + ic("copy") + "</button>" +
        '<button type="button" class="btn ico" data-p="del" data-id="' + id + '" aria-label="Delete ' + esc(t) + '" title="Delete">' + ic("del") + "</button></div></div>";
    }).join("");
    return '<h2 id="pop-h">My projects <small class="count">' + store.projects.length + " of " + MAX_PROJ + "</small></h2>" +
      (rows || '<p>Nothing is saved yet. Your work is saved here as soon as you start.</p>') +
      '<p class="err" id="mp-err" role="alert"' + (mp.err ? "" : " hidden") + ">" + esc(mp.err) + "</p>" +
      '<div class="row mp-row"><button type="button" class="btn" data-p="new">' + ic("plus") + 'New project</button><button type="button" class="btn" data-p="file">' + ic("folder") + "Open a file</button>" +
      '<button type="button" class="btn" data-b="cancel">Close</button></div>' +
      '<p class="note">You can also drag a planner file onto this page to open it.</p>' +
      '<p class="note">Projects are saved in this browser only. Use <b>Save file</b> to keep a copy or to hand one to your teacher.</p>';
  }
  function myProjects(keepErr) { if (!keepErr) mp.err = ""; showPop("projects", opener || $("projbtn"), projectsHtml(), mp.rename ? "#mp-title" : "[data-p=new]"); if (mp.err) $("mp-err").scrollIntoView({ block: "nearest" }); }
  function newProjectPop() {
    showPop("new", opener || $("projbtn"), '<h2 id="pop-h">New project</h2>' +
      '<label for="np-title">Project title</label><input type="text" id="np-title" placeholder="Light alarm" maxlength="40" autocomplete="off">' +
      seg("size", "Size of your first board", SIZES, "small", null, "col2", "np-size") +
      '<div class="ownsize" hidden><div><b>Tracks</b>' + stepper("np-t", "Tracks", 4, 40, 9) + "</div><div><b>Holes</b>" + stepper("np-h", "Holes", 10, 64, 25) + "</div></div>" +
      '<p class="note">You can change the size later, and add up to 4 boards.</p>' +
      '<p class="err" id="np-err" role="alert" hidden></p>' +
      '<div class="row end"><button type="button" class="btn" data-p="np-example">Open the example</button><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-p="np-start">Start</button></div>', "#np-title");
  }
  function savePop() {
    showPop("save", $("savebtn"), '<h2 id="pop-h">Save file</h2>' +
      '<label for="sf-name">Your name</label><input type="text" id="sf-name" value="' + esc(state.proj.name || "") + '" maxlength="40" autocomplete="off">' +
      '<p class="note">Your name goes in the file, so your teacher knows whose it is. It is not sent anywhere.</p>' +
      '<p class="note">The file is called <b>' + esc(fileName()) + "</b>.</p>" +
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
      else if (en) { en.proj.title = t; en.changed = new Date().toISOString(); writeStore(); }
      again();
    }
    else if (a === "copy" && en) {
      if (store.projects.length >= MAX_PROJ) return again(FULL);
      var c = clone(en.id === state.pid ? state.proj : en.proj); c.title = ("Copy of " + (c.title || "Untitled project")).slice(0, 40);
      store.projects.push({ id: newId(), changed: new Date().toISOString(), proj: c }); writeStore(); again();
    }
    else if (a === "del" && en) {
      if (btn.dataset.sure !== "1") { btn.dataset.sure = "1"; btn.classList.remove("ico"); btn.classList.add("danger"); btn.textContent = "Delete? Pick again"; return; }
      store.projects = store.projects.filter(function (x) { return x.id !== id; });
      if (id === state.pid) startProject(emptyProject()); else writeStore();
      tabs(); again();
    }
    else if (a === "new") { if (store.projects.length >= MAX_PROJ) return again(FULL); newProjectPop(); }
    else if (a === "file") { if (store.projects.length >= MAX_PROJ) return again(FULL); $("pl-file").value = ""; $("pl-file").click(); }
    else if (a === "np-start" || a === "np-example") {
      var pick = (document.querySelector('[name=np-size][aria-checked="true"]') || {}).value, tr = pick === "small" ? 9 : pick === "large" ? 24 : Math.round(+$("np-t").value), ho = pick === "small" ? 25 : pick === "large" ? 37 : Math.round(+$("np-h").value);
      if (a === "np-start" && !(tr >= 4 && tr <= 40 && ho >= 10 && ho <= 64)) { $("np-err").textContent = "Tracks go from 4 to 40. Holes go from 10 to 64."; $("np-err").hidden = false; return; }
      var p = emptyProject(); p.title = $("np-title").value.trim().slice(0, 40);
      if (a === "np-start") p.boards[0].size = { tracks: tr, holes: ho };
      closePop(); startProject(p);
      if (a === "np-example") { var title = p.title; loadExample(title); }
    }
    else if (a === "rules-how") showHow(true);
    else if (a === "rules-go") { if (!$("agree").checked) return; $("pop").dataset.kind = ""; if ($("howto").hasAttribute("data-show")) showHow(false); closePop(); $("pl-sheet").focus(); }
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
      var fn = fileName(); download(fn, fileText()); closePop(); say("File saved: " + fn + ". Look in your downloads.", true);
    }
  }

  /* the project file */
  function fileName() { return (state.proj.title || "Untitled project").replace(/[\\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() + " - Board Planner.json"; }
  function fileText() { var p = clone(state.proj); p.app = "board-planner"; p.v = 1; return JSON.stringify(p, null, 1); }
  function download(name, text, type) {
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: type || "application/json" }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  /* A file is a guest: it is read, shaped and built before it is let in.  Returns the project, or the words to show. */
  function readFile(text) {
    var p, arr = function (o, k) { if (!Array.isArray(o[k])) o[k] = []; }, str = function (v, n) { return typeof v === "string" ? v.trim().slice(0, n) : ""; };
    try { p = JSON.parse(text); } catch (e) { return BAD_FILE; }
    if (p && typeof p === "object" && p.tool === "stripboard-planner" && p.a && SBD.BOARDS[p.board] && SBD.BOARDS[p.board].topo === "strip") {
      try { p = fromOld(p); } catch (e) { return BAD_FILE; }      // a file saved by the old Stripboard Planner: one board
      return sound(p) ? p : BAD_FILE;
    }
    if (!p || typeof p !== "object" || p.app !== "board-planner") return BAD_FILE;
    if (+p.v > 1) return NEWER_FILE;
    if (!Array.isArray(p.boards)) return BAD_FILE;
    p.v = 1; p.title = str(p.title, 40); p.name = str(p.name, 40); p.boardType = "stripboard";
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
    var hole = function (v) { return typeof v === "string" && /^[A-Za-z]\d+$/.test(v.trim()); };
    try {
      if (!Array.isArray(p.boards) || !p.boards.length || p.boards.length > MAX_BOARDS) return false;
      var ok = p.boards.every(function (b) {
        var sz = b && b.size, t = Array.isArray(sz) ? sz[0] : sz && sz.tracks, h = Array.isArray(sz) ? sz[1] : sz && sz.holes;
        return t >= 1 && t <= 40 && h >= 1 && h <= 64 && t === Math.round(t) && h === Math.round(h) &&
          (b.parts || []).every(function (x) { return x && typeof x.id === "string" && x.id && FP[x.footprint] && hole(x.at); }) &&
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
  function openFileText(text) {
    var inPop = $("veil").hasAttribute("data-show") && $("pop").dataset.kind === "projects";
    var tell = function (msg) { if (inPop) { mp.err = msg; myProjects(true); } else say(msg); return msg; };
    if (store.projects.length >= MAX_PROJ) return tell(FULL);
    var p = readFile(text); if (typeof p === "string") return tell(p);
    var back = { proj: state.proj, pid: state.pid, from: state.from, board: state.board, open: store.open };
    try { if (inPop) closePop(); startProject(p, "file"); }
    catch (e) { state.pid = back.pid; state.from = back.from; state.board = back.board; store.open = back.open; setProject(back.proj); return tell(BAD_FILE); }
    say("Opened " + (p.title || "Untitled project") + " from a file. It is a new project in My projects.", true);
    return "";
  }
  function openFile(f) {
    if (!f) return;
    var r = new FileReader(); r.onload = function () { openFileText(String(r.result)); }; r.onerror = function () { openFileText(""); }; r.readAsText(f);
  }

  /* The old planner's own board (SPEC 9.2).  Read only: its key is never written. */
  var OLD_ROW = { res: "Resistor", led: "LED", ldr: "LDR", cap: "Capacitor", ecap: "Electrolytic capacitor", tr: "npn transistor", tr92: "npn transistor", fet: "MOSFET", fet92: "MOSFET",
    ther: "Thermistor", dio: "Diode 1N4001", pot: "Preset", sw: "Slide switch", "7408": "7408 AND", "7432": "7432 OR", "7400": "7400 NAND", "7402": "7402 NOR", "7486": "7486 XOR", "7404": "7404 NOT",
    "555": "555 timer", "741": "741 op-amp" };
  function oldBoard() {
    try {
      var raw = JSON.parse(localStorage.getItem(OLD_KEY) || "null"), rec = raw && raw.work && raw.work.__free, bd = rec && SBD.BOARDS[rec.board], a = rec && rec.a;
      if (!a || !bd || bd.topo !== "strip") return null;
      var n = 0; ["placements", "links", "cuts", "testpoints"].forEach(function (k) { n += Array.isArray(a[k]) ? a[k].length : 0; });
      return n ? rec : null;
    } catch (e) { return null; }
  }
  function fromOld(rec) {
    var bd = SBD.BOARDS[rec.board], p = emptyProject(), b = p.boards[0], comps = {}, psu = {}, a = rec.a, list = function (k) { return Array.isArray(a[k]) ? a[k] : []; };
    var at = function (v) { return typeof v === "string" ? v : ref(v); };
    p.title = (typeof rec.title === "string" && rec.title.trim().slice(0, 40)) || "My old board";
    b.size = { tracks: bd.rows, holes: bd.cols };
    (Array.isArray(rec.comps) ? rec.comps : []).forEach(function (c) { if (c && c.id) comps[c.id] = c; });
    list("placements").forEach(function (q) {
      var c = q && comps[q.id]; if (!c || !FP[q.footprint]) return;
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
      }
      b.parts.push(x);
    });
    if (psu["+"] && psu["-"]) {
      p.supply = 5;
      b.offBoard.push({ id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V",
                        leads: [{ pin: "+", colour: "red", at: psu["+"] }, { pin: "-", colour: "black", at: psu["-"] }] });
    } else ["+", "-"].forEach(function (k) {            // only one rail on the board: it stays a pad
      if (psu[k]) b.parts.push({ id: nextId(p, "P"), footprint: "term-1", at: psu[k], rot: 0, value: k === "+" ? "+5 V" : "0 V", colour: k === "+" ? "red" : "black" });
    });
    list("links").forEach(function (l) { if (l && l.a && l.b) b.links.push({ a: at(l.a), b: at(l.b), colour: l.colour || "blue" }); });
    list("cuts").forEach(function (c) { if (c) b.cuts.push(at(c)); });
    list("testpoints").forEach(function (t, i) { if (t && t.at) b.testpoints.push({ id: "TP" + (i + 1), at: at(t.at), desc: typeof t.desc === "string" ? t.desc.trim().slice(0, 40) : "" }); });
    SBD.project.build(p);
    return p;
  }
  function banner() { $("banner").hidden = store.oldDone || !oldBoard(); }
  function bannerClick(e) {
    var b = e.target.closest("[data-ob]"); if (!b) return;
    if (b.dataset.ob === "open") {
      if (store.projects.length >= MAX_PROJ) { say(FULL + " Then open your old board."); return; }
      var p; try { p = fromOld(oldBoard()); } catch (err) { p = null; }
      if (!p) { say("Your old board could not be opened here. It is still safe in the old planner."); return; }
      store.oldDone = true; startProject(p, "old"); writeStore();
      say("Your old board is now a project here. The old planner still has its own copy.", true);
    } else { store.oldDone = true; writeStore(); }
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
  function printSize(i, side) {            // how one board page comes out: mm on the paper, its scale and whether it is turned
    var r = side === "copper" ? copperDraw(i) : SBD.projectRender.board(state.model, i + 1, { scale: 1, shortPads: true });
    var w = r.w * MM, h = r.h * MM, ph = PAGE_H - (printOpt.size === "scale" ? RULE_H : 0), up = Math.min(PAGE_W / w, ph / h), side2 = Math.min(PAGE_W / h, ph / w), turn, k;
    if (printOpt.size === "scale") { turn = w > PAGE_W; k = Math.min(1, turn ? side2 : up); }
    else { turn = side2 > up * 1.02; k = Math.min(BIG_MAX, turn ? side2 : up); }
    return { r: r, w: w, h: h, turn: turn, k: k };
  }
  function printPop(keep) {
    var m = state.model, nb = m.boards.length, n = SBD.project.check(m).messages.length, o = printOpt, old = $("pr-name"), name = keep && old ? old.value : state.proj.name || "";
    var plan = printPlan(), sideWords = o.side === "both" ? "both sides" : o.side === "copper" ? "copper side" : "component side";
    var each = plan.list.map(function (i) { var b = m.boards[i], z = printSize(i, plan.sides[0]);
      return "<li><b>" + esc(b.name) + ":</b> " + (o.size === "scale"
        ? (z.k < 1 ? "too big for the page at real size, so it prints at " + Math.round(z.k * 100) + "%" : "real size, " + Math.round(b.cols * 2.54) + " mm by " + Math.round(b.rows * 2.54) + " mm")
        : (Math.round(z.k * 10) / 10) + " times real size, " + Math.round(b.cols * 2.54 * z.k) + " mm by " + Math.round(b.rows * 2.54 * z.k) + " mm") + (z.turn ? ", turned on its side" : "") + "</li>"; }).join("");
    showPop("print", $("printbtn"), '<h2 id="pop-h">Print planning copy</h2>' +
      seg("pr-size", "Size on the paper", [["scale", "To scale", "real size, to lay the board on"], ["big", "Enlarged", "fills the page, to mark up"]], o.size, null, "col2") +
      seg("pr-side", "Which side", [["top", "Component side"], ["copper", "Copper side"], ["both", "Both sides"]], o.side) +
      (nb > 1 ? seg("pr-boards", "Which boards", [["this", "This board", B().name], ["all", "All " + nb + " boards"]], o.boards, null, "col2") : "") +
      '<div class="getbox" id="pr-get" aria-live="polite"><b>What you will get</b><ul class="plist"><li>' + (plan.list.length === 1 ? "1 board" : plan.list.length + " boards") + (o.size === "scale" ? " to scale" : " enlarged") + ", " + sideWords +
      " (" + (plan.pages.length === 1 ? "1 page" : plan.pages.length + " pages") + ")</li>" + each +
      (o.size === "scale" ? "<li>To scale means 2.54 mm from hole to hole. A 50 mm check line prints on each board page.</li>" : "") +
      "<li>Components list</li><li>Connections and wires</li>" + (allTps(state.proj).length ? "<li>Testing table</li>" : "") +
      "<li>Checks: " + (n ? n + (n === 1 ? " problem" : " problems") + " found" : "no problems found") + "</li></ul></div>" +
      '<label for="pr-name">Your name (prints at the foot of each page)</label><input type="text" id="pr-name" value="' + esc(name) + '" maxlength="40" autocomplete="off">' +
      '<p class="note">A4 paper. ' + (o.size === "scale" ? "Keep the print scale at 100%, so the boards print at real size. " : "") + 'Every board page says "' + MARK + '".</p>' +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn" data-p="pr-pic" title="Save a picture of ' + esc(B().name) + '">Save the picture</button>' +
      '<button type="button" class="btn primary" data-p="pr-print">' + ic("print") + "Print</button></div>", keep ? null : "#pr-name");
  }
  function printFoot() {
    var p = state.proj, d = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    return [esc(p.title || "Untitled project"), p.name ? esc(p.name) : "", "Printed " + d, "Made with the Board Planner, mrstewartphysics.co.uk"].filter(Boolean).join(" &middot; ");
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
      ". " + b.rows + " tracks by " + b.cols + " holes. " + (side === "copper" ? "Copper side, seen from below. The faint shapes are the parts on the other side. " : "Component side. ") + sizeWords +
      (turn ? " Turned on its side to fit the page." : "") + '</p><div class="pp-body"><div class="pp-draw" style="width:' + mm(turn ? h : w) + ";height:" + mm(turn ? w : h) + '">' + svg + "</div>" + rule +
      '<svg class="pp-wm" aria-hidden="true">' + markTexts(0, 0, 720, 920, 22) + '</svg></div><p class="pp-foot">' + foot + "</p></section>";
  }
  function printLists(foot) {
    var m = state.model, p = state.proj, nb = m.boards.length, rows = "", th = function (a) { return "<thead><tr><th>" + a.join("</th><th>") + "</th></tr></thead>"; };
    p.boards.forEach(function (b) { b.parts.concat(b.offBoard || []).forEach(function (x) { if (x.footprint === "term-1") return; var d = defFor(x);
      rows += "<tr><td>" + esc(x.id) + "</td><td>" + esc(d ? d.name : (m.parts[x.id] || {}).kind || "") + "</td><td>" + esc(x.value === null || x.value === undefined ? "" : x.value) + "</td><td>" + esc(b.name) + "</td></tr>"; }); });
    var h = '<h2>Components</h2>' + (rows ? "<table>" + th(["ID", "Component", "Value", "Board"]) + "<tbody>" + rows + "</tbody></table>" : "<p>No components yet.</p>");
    var nets = SBD.project.netList(m);
    h += "<h2>Connections</h2>" + (nets.length ? "<table>" + th(["Connection", "Boards", "What it joins"]) + "<tbody>" + nets.map(function (n) {
      return "<tr><td>" + esc(n.name) + "</td><td>" + n.boards.join(", ") + "</td><td>" + esc(n.pins.map(pinWords).join(", ")) + (n.wires.length ? ". Wires " + n.wires.join(", ") : "") + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>Nothing is joined yet.</p>");
    h += "<h2>Wires between boards</h2>" + (p.wires.length ? "<table>" + th(["Wire", "From", "To", "Colour", "Carries"]) + "<tbody>" + p.wires.map(function (w) {
      return "<tr><td>" + w.n + "</td><td>" + esc(boardNameOf(w.from)) + "</td><td>" + esc(boardNameOf(w.to)) + "</td><td>" + esc(w.colour || "") + "</td><td>" + esc(w.signal || "") + "</td></tr>"; }).join("") + "</tbody></table>" : "<p>No wires between boards.</p>");
    var tps = allTps(p);
    if (tps.length) h += "<h2>Testing</h2><table>" + th(["Point", "Where", "Should read"]) + "<tbody>" + tps.map(function (e) { var n = m.netAt(e.bi + 1, e.t.at);
      return "<tr><td>" + esc(e.t.id) + "</td><td>" + esc(p.boards[e.bi].name) + " " + e.t.at + (n && n.name ? ", " + esc(n.name) : "") + "</td><td>" + esc(e.t.desc || "") + "</td></tr>"; }).join("") + "</tbody></table>";
    var msgs = SBD.project.check(m).messages.slice().sort(function (a, c) { return a.level - c.level; });
    h += "<h2>Checks</h2>" + (msgs.length ? "<p>" + msgs.length + (msgs.length === 1 ? " problem" : " problems") + ' found.</p><ul class="pp-probs">' + msgs.map(function (x) {
      return "<li><b>" + esc(x.label) + ".</b> " + esc(x.text) + " <i>On the " + esc(bword(x.tab)) + ".</i></li>"; }).join("") + "</ul>"
      : "<p><b>No problems found.</b> The wiring is safe and joined up on " + (nb === 1 ? "this board" : "all " + nb + " boards") + ". This does not mean it is the right circuit. Check it against your circuit diagram.</p>");
    return '<section class="pp pp-lists"><table class="pp-wrap"><tbody><tr><td><p class="pp-head"><b>' + esc(p.title || "Untitled project") + "</b> Lists and checks.</p>" + h +
      '</td></tr></tbody><tfoot><tr><td><p class="pp-foot">' + foot + "</p></td></tr></tfoot></table></section>";
  }
  function buildPrint() {
    if (!state.model) return;
    var foot = printFoot();
    $("printout").innerHTML = printPlan().pages.map(function (pg) { return printBoard(pg.i, foot, pg.side); }).join("") + printLists(foot);
  }
  function pictureName() { return fileName().replace(/ - Board Planner\.json$/, " - " + B().name.replace(/[\\\/:*?"<>|]+/g, " ") + " - Board Planner.svg"); }
  function pictureText() {
    var r = SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true }), vb = /viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/.exec(r.svg).slice(1).map(Number);
    return r.svg.replace(/(<svg[^>]*>)/, function (t) { return t + "<style><![CDATA[" + SBD.render.STYLE + "]]></style>"; }).replace(/<\/svg>\s*$/, markTexts(vb[0], vb[1], vb[2], vb[3], 20) + "</svg>");
  }

  /* ---------- the rules box, on every open (D23).  No password screen: teacher, 20 Dec 2026 (T16). ---------- */
  function rulesBox() {
    showPop("rules", null, '<h2 id="pop-h">Before you start <span class="betatag">Test version</span></h2><ol>' +
      "<li>This planner helps you plan. It is not your hand-in.</li>" +
      '<li class="keyrule"><b>Your Qualifications Scotland practical activity:</b> you must draw your final stripboard layout by hand. A print from this planner can\'t be handed in.</li>' +
      '<li>Every print says "' + MARK + '".</li>' +
      "<li><b>Check my board</b> finds wiring that could damage parts or will not work. It does not tell you if your circuit is the right one.</li></ol>" +
      '<p class="note">This is a test version. Use <b>Report a problem</b> to tell me what goes wrong.</p>' +
      '<label class="agree"><input type="checkbox" id="agree"> I understand these rules.</label>' +
      '<div class="row"><button type="button" class="linkbtn" data-p="rules-how">How to use the planner</button><button type="button" class="btn primary" id="rules-go" data-p="rules-go" disabled>Start planning</button></div>', "#agree");
  }
  function boot() { start(); rulesBox(); }
  function loadExample(title) {
    fetch(EXAMPLE).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (p) { if (typeof title === "string" && title) p.title = title; var u = state.undo.concat([{ proj: JSON.stringify(state.proj), board: state.board }]); state.board = 1; setProject(p); state.undo = u; hint(); })
      .catch(function (e) { say("The example could not be opened. Refresh the page and try again."); if (window.console) console.error(e); });
  }

  function render(keep) { autosave(); state.tcache = {}; tabs(); stage(keep); overlay(); panel(); }

  /* ------------------------------------------------------------ wiring up */
  function typing(e) { var t = e.target; return t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable); }
  function wire() {
    $("tabs").addEventListener("click", function (e) {
      if (e.target.closest("#pl-addboard")) { addBoard(); return; }
      var b = e.target.closest("[data-board]"); if (b) { openBoard(b.dataset.board); var t = $("pl-tab-" + b.dataset.board); if (t) t.focus(); } });
    $("tabs").addEventListener("keydown", function (e) {           // arrow keys move along the tabs
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var ts = [].slice.call($("tabs").querySelectorAll("[role=tab]")), i = ts.indexOf(document.activeElement); if (i < 0) return;
      var n = ts[(i + (e.key === "ArrowRight" ? 1 : ts.length - 1)) % ts.length]; e.preventDefault(); e.stopPropagation(); openBoard(n.dataset.board); $(n.id).focus();
    });
    $("under").addEventListener("click", function (e) { var b = e.target.closest("[data-board]"); if (b && !dragged) openBoard(b.getAttribute("data-board")); });
    $("zoom").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.z === "fit") zoomFit();
      else if (state.view === "all") setAllZoom(state.zoomAll * (b.dataset.z > 0 ? 1.25 : 0.8));
      else setZoom(Math.round((state.zoom + 0.1 * b.dataset.z) * 10) / 10); });
    $("stagehead").addEventListener("click", function (e) {
      var b = e.target.closest(".lcb"); if (!b) return;
      if (state.tool && state.tool.t === b.dataset.t) { stopTool(); return; }
      if (b.dataset.t === "wire" && state.proj.boards.length < 2) { setTool(null); say("A wire goes to another board. Add a board first."); return; }
      setTool(b.dataset.t === "wire" ? { t: "wire", step: 1 } : { t: b.dataset.t });
    });
    $("boardbtn").addEventListener("click", boardSettings);
    $("pop").addEventListener("click", popClick);
    $("pop").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
      var go = $("pop").querySelector(".btn.primary"); if (go) { e.preventDefault(); go.click(); }
    });
    $("projbtn").disabled = false; $("savebtn").disabled = false;
    $("projbtn").addEventListener("click", function () { opener = $("projbtn"); mp.rename = null; myProjects(); });
    $("savebtn").addEventListener("click", savePop);
    $("printbtn").disabled = false; $("printbtn").addEventListener("click", printPop);
    $("pop").addEventListener("change", function (e) { if (e.target.id === "agree") $("rules-go").disabled = !e.target.checked; });
    window.addEventListener("beforeprint", buildPrint);
    $("banner").addEventListener("click", bannerClick);
    var fi = document.createElement("input"); fi.type = "file"; fi.id = "pl-file"; fi.accept = ".json,application/json"; fi.hidden = true; fi.setAttribute("aria-label", "Open a planner file");
    fi.addEventListener("change", function () { openFile(fi.files[0]); }); document.body.appendChild(fi);
    var hasFile = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], "Files") >= 0; };
    document.addEventListener("dragover", function (e) { if (hasFile(e)) e.preventDefault(); });
    document.addEventListener("drop", function (e) { if (hasFile(e)) { e.preventDefault(); openFile(e.dataTransfer.files[0]); } });
    $("veil").addEventListener("pointerdown", function (e) { if (e.target === $("veil")) closePop(); });
    $("undobtn").addEventListener("click", function () { step(state.undo, state.redo); });
    $("redobtn").addEventListener("click", function () { step(state.redo, state.undo); });
    $("hint").addEventListener("click", function (e) { var bb = e.target.closest("[data-board]"); if (e.target.closest("#pl-stop")) stopTool(); else if (bb) openBoard(bb.dataset.board); });
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-openinfo]")) { state.ptab = "details"; setFold("info", true, true); panel(); hint(); return; }
      if (e.target.closest("[data-openexample]")) { loadExample(); return; }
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
      var a = e.target.closest("[data-a]"), s = e.target.closest("[data-sel]"), pr = e.target.closest("[data-prob]"), lt = e.target.closest("[data-ltab]"), go = e.target.closest("[data-goto]");
      if (pr) showProblem(+pr.dataset.prob);
      else if (lt) { state.ltab = lt.dataset.ltab; panel(); var nb = $("info").querySelector('[data-ltab="' + state.ltab + '"]'); if (nb) nb.focus(); }
      else if (go) { var gf = findPart(state.proj, go.dataset.goto); if (gf) { openBoard(gf.bi + 1); state.sel = go.dataset.as === "part" || e.target.closest(".row") ? { t: "part", id: gf.x.id } : { t: "track", ref: gf.x.at }; state.ptab = "details"; tabs(); hint(); overlay(); panel(); } }
      else if (a) action(a.dataset.a); else if (s) { state.sel = { t: "off", id: s.dataset.sel }; overlay(); panel(); hint(); }
    });
    $("info").addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "pl-netname") { e.preventDefault(); e.stopPropagation(); saveName(); } });
    $("ptabs").addEventListener("click", function (e) { var b = e.target.closest("[data-ptab]"); if (!b) return; state.ptab = b.dataset.ptab; panel(); $("ptabs").querySelector('[data-ptab="' + state.ptab + '"]').focus(); });
    $("checkbtn").addEventListener("click", runCheck);
    $("flipbtn").addEventListener("click", flip);
    $("actbar").addEventListener("click", function (e) { var a = e.target.closest("[data-a]"); if (a) action(a.dataset.a); });

    /* the board: a short press picks a hole; a drag moves the picked part, or else moves the view */
    var sheet = $("pl-sheet"), down = null, pinch = null;
    /* zoom about a point on the screen, so what is under the pointer or the fingers stays there */
    var zoomAt = function (k, cx, cy) {
      var r = sheet.getBoundingClientRect(), z0 = state.view === "all" ? state.zoomAll : state.zoom, px = sheet.scrollLeft + cx - r.left, py = sheet.scrollTop + cy - r.top;
      zoomBy(k);
      var q = (state.view === "all" ? state.zoomAll : state.zoom) / z0; sheet.scrollLeft = px * q - (cx - r.left); sheet.scrollTop = py * q - (cy - r.top);
    };
    sheet.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY); }, { passive: false });
    var spread = function (e) { var a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    sheet.addEventListener("touchstart", function (e) { if (e.touches.length === 2) { pinch = spread(e); down = null; } }, { passive: true });
    sheet.addEventListener("touchmove", function (e) {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault(); var n = spread(e); if (Math.abs(n.d - pinch.d) < 4) return;
      zoomAt(n.d / pinch.d, n.x, n.y); pinch = n;
    }, { passive: false });
    sheet.addEventListener("touchend", function () { pinch = null; });
    sheet.addEventListener("pointerdown", function (e) {
      if (e.button || e.target.closest("button")) return;
      var onBoard = state.view === "board" && $("pl-board").contains(e.target), h = onBoard ? holeAt(e) : null, hit = h && !state.tool ? hits()[hid(h)] : null;
      down = { x: e.clientX, y: e.clientY, l: sheet.scrollLeft, t: sheet.scrollTop, onBoard: onBoard, moved: false, touch: e.pointerType === "touch", target: e.target,
               grab: hit && hit.t === "part" && e.pointerType !== "touch" ? (function () { var o = parse(findPart(state.proj, hit.id).x.at); return { id: hit.id, r: h.r - o.r, c: h.c - o.c }; })() : null };
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) { if (state.view === "board" && state.tool && e.pointerType !== "touch") ghostAt($("pl-board").contains(e.target) ? holeAt(e) : null); return; }
      if (Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6) down.moved = true;
      if (!down.moved) return;
      if (down.grab) { ghostAt(holeAt(e), down.grab); return; }
      if (down.touch) return;                     // a finger scrolls the sheet itself
      sheet.classList.add("drag"); sheet.scrollLeft = down.l - (e.clientX - down.x); sheet.scrollTop = down.t - (e.clientY - down.y);
    });
    window.addEventListener("pointerup", function (e) {
      var d = down; down = null; sheet.classList.remove("drag"); dragged = !!(d && d.moved); setTimeout(function () { dragged = false; }, 0);
      if (!d || !d.onBoard) return;
      if (d.moved && d.grab) { var h = holeAt(e); state.ghost = null; if (h) { state.sel = { t: "part", id: d.grab.id }; moveTo(d.grab.id, h, d.grab); } overlay(); return; }
      if (!d.moved) boardClick(holeAt(e), d.target);
    });
    window.addEventListener("pointercancel", function () { down = null; sheet.classList.remove("drag"); });
    sheet.addEventListener("pointerleave", function () { if (state.ghost && !down) { state.ghost = null; overlay(); } });
    sheet.addEventListener("focus", function () { if (!state.cur) state.cur = { r: 0, c: 1 }; overlay(); });
    sheet.addEventListener("blur", overlay);

    var howto = $("howto"), hb = $("howtobtn");
    showHow = function (on) { if (on) howto.setAttribute("data-show", ""); else howto.removeAttribute("data-show"); hb.setAttribute("aria-expanded", on);
      (on ? howto.querySelector("button") : $("veil").hasAttribute("data-show") && $("pop").querySelector("[data-p=rules-how]") || hb).focus(); };
    hb.addEventListener("click", function () { showHow(!howto.hasAttribute("data-show")); });
    howto.querySelector("header button").addEventListener("click", function () { showHow(false); });

    document.addEventListener("keydown", function (e) {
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
      if (typing(e)) { if (k === "Enter" && e.target.tagName === "INPUT") e.target.blur(); return; }
      if (mod && (k === "z" || k === "Z")) { e.preventDefault(); if (e.shiftKey) step(state.redo, state.undo); else step(state.undo, state.redo); return; }
      if (mod && (k === "y" || k === "Y")) { e.preventDefault(); step(state.redo, state.undo); return; }
      if (mod || e.altKey) return;
      var low = k.toLowerCase(), arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (low === "l" || low === "c" || low === "w") { document.querySelector('.lcb[data-t="' + { l: "link", c: "cut", w: "wire" }[low] + '"]').click(); return; }
      if (k === "/") { e.preventDefault(); if (!shown.pal) setFold("pal", true, true); $("pl-search").focus(); return; }
      if (low === "r") {
        if (state.tool && state.tool.t === "place") { state.tool.turn = ((state.tool.turn || 0) + 90) % 360; if (state.ghost) ghostAt(state.cur || null); return; }
        rotate(); return;
      }
      if (k === "Delete" || k === "Backspace") { if (state.sel) { e.preventDefault(); remove(); } return; }
      var onSheet = document.activeElement === sheet;
      if (arrows && !state.tool && state.sel && state.sel.t === "part" && (onSheet || document.activeElement === document.body)) { e.preventDefault(); nudge(arrows[0], arrows[1]); return; }
      if (arrows && onSheet) {
        e.preventDefault();
        var c = state.cur || { r: 0, c: 1 }; c = { r: Math.max(0, Math.min(B().rows - 1, c.r + arrows[0])), c: Math.max(1, Math.min(B().cols, c.c + arrows[1])) };
        state.cur = c; if (state.tool) ghostAt(c); else overlay();
        return;
      }
      if ((k === "Enter" || k === " ") && onSheet && state.cur) { e.preventDefault(); boardClick(state.cur, null); }
    });
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () {
      if (narrow() !== wasNarrow) { wasNarrow = narrow(); shown = wasNarrow ? { pal: false, info: false } : { pal: ui.pal, info: ui.info }; paintFolds(); }
      refit(); }, 120); });
  }

  function start() {
    var st = document.createElement("style"); st.textContent = SBD.render.STYLE; document.head.appendChild(st);
    palette(); startFolds(); wire(); readStore();
    var last = entry(store.open);
    if (last) { try { openEntry(last.id); } catch (e) { state.pid = null; state.from = null; setProject(emptyProject()); } } else setProject(emptyProject());
    banner(); if (!$("banner").hidden) openZoom();
    document.body.setAttribute("data-ready", "1");
  }
  /* PL: for the tests, and for trying things in the console. */
  window.PL = { state: state, drawn: drawn, sym: sym, setProject: setProject, openBoard: openBoard, setZoom: setZoom, example: loadExample,
    xy: function (r) { var h = parse(r), svg = $("pl-board").firstElementChild, p = new DOMPoint((h.c - 1) * P, h.r * P).matrixTransform(svg.getScreenCTM()); return { x: p.x, y: p.y }; },
    pick: function (r) { boardClick(parse(r), null); }, store: function () { return store; }, openFileText: openFileText, buildPrint: buildPrint, printOpt: printOpt, copperDraw: copperDraw, fold: setFold, shown: function () { return shown; }, pageRoom: function (w, h) { PAGE_W = w; PAGE_H = h; }, pictureText: pictureText, pictureName: pictureName, fileText: fileText, fileName: fileName, fromOld: fromOld, place: startPlace, defFor: defFor, hits: hits, check: runCheck, flip: flip, tool: setTool, type: function (i) { retype(i); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
