/* Board Planner: the screen (classes/electronics/board-planner-beta.html).
   The engine does the electronics: SBD.project.build / check / netList and SBD.projectRender,
   from assets/js/stripboard.js + stripboard-project.js.  This file only shows what they return. */
(function () {
  "use strict";
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  var EXAMPLE = "/assets/boards/planner/light-alarm.json";
  var MAX_BOARDS = 4, ZMIN = 0.4, ZMAX = 2, ZOPEN_MAX = 1.5, UNDO_MAX = 50;
  var PARTS = window.PL_PARTS, P = SBD.projectRender.P || 24;
  var COLOURS = ["red", "black", "blue", "green", "yellow", "orange", "purple", "brown", "grey", "white"];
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

  function sym(key, scale) {
    var x = EXTRA[key], s = x
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-x.w / 2) + " " + (-x.h / 2) + " " + x.w + " " + x.h + '" width="' + x.w + '" height="' + x.h + '" aria-hidden="true" focusable="false">' + x.d() + "</svg>"
      : key ? C.symbol({ key: key }) : "";
    if (!s) return '<span class="sym none"></span>';
    var k = scale || SYM_SCALE;
    s = s.replace(/ width="([\d.]+)" height="([\d.]+)"/, function (_, w, h) { return ' width="' + (w * k).toFixed(1) + '" height="' + (h * k).toFixed(1) + '"'; })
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
        return '<button type="button" data-part="' + esc(p[1]) + '" aria-pressed="' + pressed(p[1]) + '">' + sym(p[0], 0.5) + "<span>" + esc(p[1].replace(" 1N4001", "")) + "</span></button>"; }).join("") + "</div>" +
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
  function setTool(t) { if (t) { state.ptab = "details"; if (state.side === "copper") { state.side = "top"; state.tool = t; state.sel = null; stage(true); } }
    state.tool = t; state.sel = null; state.ghost = null; state.msg = ""; markPalette(); hint(); overlay(); panel(); }
  function stopTool() { if (state.tool) setTool(null); }
  function startPlace(name) {
    var def = PARTS[name]; if (!def || state.view !== "board") return;
    if (state.tool && state.tool.name === name) { stopTool(); return; }
    if (def.tp) { setTool({ t: "tp", name: name }); return; }
    var ti = state.lastType[name] || 0;
    if (def.supply && state.model.supply.part) { setTool(null); say("This project already has a supply (" + state.model.supply.part + "). Delete it first to change it."); return; }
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
  function autoColour(m, pinId, dflt) { return m.isPos(pinId) ? "red" : m.isNeg(pinId) ? "black" : dflt; }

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
                function (p, m) { var l = pb(p).links[n], net = m.netAt(state.board, l.a), c = net && net.kind === "pos" ? "red" : net && net.kind === "neg" ? "black" : l.colour;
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
    $("pname").textContent = (state.proj.title || "Untitled project");
  }
  function openBoard(n) {
    var t = state.tool;
    if (n === "all") { state.view = "all"; state.tool = null; state.sel = null; state.side = "top"; }
    else {
      n = +n;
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
    svg.setAttribute("width", (state.w * state.zoom).toFixed(1)); svg.setAttribute("height", (state.h * state.zoom).toFixed(1));
    $("zout").textContent = Math.round(state.zoom * 100) + "%";
    overlay();
  }
  /* A board opens as big as fits, but never under 100% (labels stay readable) or over 150%.
     Fit shows the whole drawing, however small. */
  function openZoom() { setZoom(Math.max(1, Math.min(ZOPEN_MAX, fitZoom()))); }
  function drawBoard(keep) {
    var b = SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true }), host = $("pl-board");
    host.innerHTML = b.svg; state.w = b.w; state.h = b.h;
    host.firstElementChild.insertAdjacentHTML("beforeend", '<g id="pl-ov" pointer-events="none"></g>');
    host.setAttribute("aria-label", "Board " + state.board + ": " + B().name + ", " + B().rows + " tracks by " + B().cols + " holes, component side");
    if (keep) setZoom(state.zoom); else { openZoom(); $("pl-sheet").scrollTo(0, 0); }
  }
  /* The copper side is the same board turned over left to right: what the pupil sees when soldering.  A view only. */
  function drawCopper(keep) {
    var b = B(), rows = b.rows, cols = b.cols, X = function (c) { return (cols - c) * P; }, o = [], joints = {}, cuts = {}, host = $("pl-board");
    b.top.cuts.forEach(function (k) { cuts[k] = 1; });
    var m = state.model;
    Object.keys(m.pins).forEach(function (id) { var q = m.pins[id]; if (q.board === state.board && q.hole) joints[hid(q.hole)] = q.hole; });
    pb().links.forEach(function (l) { [l.a, l.b].forEach(function (r) { var h = parse(r); joints[hid(h)] = h; }); });
    (pb().offBoard || []).forEach(function (x) { x.leads.forEach(function (l) { if (l.at) { var h = parse(l.at); joints[hid(h)] = h; } }); });
    (pb().testpoints || []).forEach(function (t) { var h = parse(t.at); joints[hid(h)] = h; });
    for (var r = 0; r < rows; r++) {
      var L = SBD.rowLetter(r);
      o.push('<rect x="' + (-P / 2) + '" y="' + (r * P - 9) + '" width="' + (cols * P) + '" height="18" rx="3" fill="#c98f52"/>');
      o.push('<text x="' + (-P - 2) + '" y="' + (r * P + 4) + '" class="cl">' + L + '</text><text x="' + (cols * P - P / 2 + 12) + '" y="' + (r * P + 4) + '" class="cl">' + L + "</text>");
      for (var c = 1; c <= cols; c++) {
        if (cuts[hid({ r: r, c: c })]) o.push('<rect x="' + (X(c) - 8) + '" y="' + (r * P - 10) + '" width="16" height="20" fill="#fbfdfc"/><path d="M' + (X(c) - 5) + " " + (r * P - 5) + "l10 10M" + (X(c) + 5) + " " + (r * P - 5) + 'l-10 10" stroke="#c0392b" stroke-width="2.2" stroke-linecap="round"/>');
        else o.push('<circle cx="' + X(c) + '" cy="' + (r * P) + '" r="3" fill="#fbfdfc"/>');
      }
    }
    for (c = 1; c <= cols; c++) if (c === 1 || c % 5 === 0 || c === cols) o.push('<text x="' + X(c) + '" y="-19" class="cl">' + c + "</text>");
    Object.keys(joints).forEach(function (k) { var h = joints[k];
      o.push('<circle cx="' + X(h.c) + '" cy="' + (h.r * P) + '" r="7" fill="#c3c9cd" stroke="#6b7a72" stroke-width="1.2"/><circle cx="' + X(h.c) + '" cy="' + (h.r * P) + '" r="2" fill="#4b565c"/>'); });
    state.w = cols * P + 2 * P + 24; state.h = rows * P + P + 30;
    host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-P - 24) + " -40 " + state.w + " " + state.h + '"><rect x="' + (-P - 24) + '" y="-40" width="' + state.w + '" height="' + state.h + '" fill="#fbfdfc"/><style>.cl{font:700 11px ui-sans-serif,system-ui,Helvetica,sans-serif;fill:#6b7a72;text-anchor:middle}</style>' + o.join("") + "</svg>";
    host.setAttribute("aria-label", "Board " + state.board + ": " + b.name + ", copper side, seen from below. " + Object.keys(joints).length + " solder joints, " + Object.keys(cuts).length + " track cuts");
    if (keep) setZoom(state.zoom); else { openZoom(); $("pl-sheet").scrollTo(0, 0); }
  }
  function flip() {
    if (state.view !== "board") return;
    state.side = state.side === "copper" ? "top" : "copper"; state.tool = null; state.sel = null; state.ghost = null; state.msg = "";
    markPalette(); render(false);
  }
  function drawAll() {
    var m = state.model, bt = SBD.projectRender.between(m, { scale: 1 }), strip = function (s) { return s.replace(/ width="[^"]*" height="[^"]*"/, ""); };
    $("under").innerHTML = '<div class="allgrid">' + m.boards.map(function (b, i) {
      return '<button type="button" class="bcard" data-board="' + (i + 1) + '" aria-label="Open board ' + (i + 1) + ", " + esc(b.name) + '"><h3>Board ' + (i + 1) + ": " + esc(b.name) + " <small>" + b.rows + " x " + b.cols + "</small></h3>" +
        strip(SBD.projectRender.board(m, i + 1, { scale: 1, shortPads: true }).svg) + "</button>"; }).join("") +
      (state.proj.wires.length ? '<div class="bcard between"><h3>Between the boards: white terminal strips <small>each way is one numbered wire</small></h3>' + strip(bt.svg) + "</div>" : "") + "</div>";
  }
  function stage(keep) {
    var all = state.view === "all";
    $("stagehead").hidden = all; $("zoom").hidden = all; $("pl-box").hidden = all;
    $("under").innerHTML = "";
    if (all) { drawAll(); $("pl-sheet").scrollTo(0, 0); }
    else { if (state.side === "copper") drawCopper(keep); else drawBoard(keep); $("bsz").textContent = "Board: " + B().rows + " x " + B().cols; }
    var fb = $("flipbtn"), cop = state.side === "copper" && !all;
    fb.querySelector("span").textContent = cop ? "Component side" : "Copper side"; fb.setAttribute("aria-pressed", cop); fb.disabled = all;
    fb.title = cop ? "Flip back to the component side" : "Flip to the copper side"; fb.setAttribute("aria-label", fb.title);
    hint();
  }

  /* the line above the board: what to do next, or why something did not work */
  function hint() {
    var t = state.tool, s, stop = false, extra = "";
    if (state.view === "all") s = "All boards. Pick a board to open it.";
    else if (state.side === "copper") s = "Copper side, seen from below. Parts cannot be moved on this side.";
    else if (!t && state.sel && state.sel.t === "track") s = "Track picked. The Details on the right show what it joins.";
    else if (!t) s = isEmpty() ? "Pick a part in Components. Then pick a hole on the board." : state.sel ? "Use the bar beside it, or the Details on the right." : "Pick a part on the board to change it.";
    else {
      stop = true;
      if (t.t === "place") {
        var def = PARTS[t.name], type = def.types[t.ti];
        if (def.types.length > 1) extra = '<label class="pick"><span>Type</span><select id="pl-type">' + def.types.map(function (x, i) {
          return '<option value="' + i + '"' + (i === t.ti ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select></label>";
        if (type.off && !t.leads[t.i]) s = "Adding " + esc(article(t.name)) + ".";
        else if (type.off) s = "<b>" + esc(t.name) + "</b> goes off the board. Pick a hole for its " + esc(t.leads[t.i].words) + ".";
        else s = "Placing " + esc(article(t.name)) + ". Pick a hole on the board." + (type.fp === "term-1" ? "" : " Key R turns it.");
      }
      else if (t.t === "move") s = "Moving " + esc(t.id) + ". Pick the new hole for its first leg.";
      else if (t.t === "lead") s = "Pick the hole for " + esc(t.id) + "'s lead.";
      else if (t.t === "link") s = t.a ? "Link wire from " + t.a + ". Pick the second hole." : "Link wire. Pick the first hole.";
      else if (t.t === "tp") s = "Test point. Pick an empty hole on the track you want to test.";
      else if (t.t === "cut") s = "Cut a track. Pick the hole where the copper is cut. Pick a cut again to mend it.";
      else if (t.t === "wire") s = t.step === 1 ? "Wire to another board, step 1 of 3. Pick a hole on this board."
        : t.step === 2 ? "Step 2 of 3. Pick the other board in the tabs at the top." : "Step 3 of 3. Pick the hole on this board. The wire comes from board " + t.from.board + ", hole " + t.from.ref + ".";
    }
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
    var html = (part && !pad ? '<button type="button" data-a="rotate" title="Rotate (key R)">' + ic("rot") + "<span>Rotate</span></button>" : "") +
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
    if (!h) { if (!state.tool && state.sel) { state.sel = null; render(true); } return; }
    state.cur = h;
    var hit = hits()[hid(h)];
    if (state.tool) { toolClick(h, hit); return; }
    var lk = target && target.closest && target.closest("[data-link]");
    if (!hit && lk) pb().links.forEach(function (l, i) { if (l.a + "-" + l.b === lk.getAttribute("data-link")) hit = { t: "link", i: i }; });
    state.sel = !hit ? { t: "track", ref: ref(h) } : hit.t === "part" ? { t: "part", id: hit.id } : hit.t === "off" ? { t: "off", id: hit.id } : hit;
    state.msg = ""; state.ptab = "details"; state.renaming = false; tabs(); hint(); overlay(); panel();
  }

  /* ------------------------------------------------------------ right panel */
  var opt = function (list, now) { return list.map(function (c) { return '<option' + (c === now ? " selected" : "") + ">" + esc(c) + "</option>"; }).join(""); };
  var field = function (label, html) { return '<label class="field"><span>' + label + "</span>" + html + "</label>"; };
  function detailsHtml() {
    var m = state.model, s = state.sel, t = state.tool, h = "";
    if (state.view === "all") return '<section><h2>Whole project</h2><div class="body"><p class="big">' + esc(state.proj.title || "Untitled project") + "</p><p>" + m.boards.length + " boards, " +
      state.proj.wires.length + " wires between them, " + Object.keys(m.parts).length + " parts.</p><p>Pick a board to open it.</p></div></section>";
    if (t && t.t === "link") return '<section><h2>Link wire</h2><div class="body">' + field("Colour", '<select data-f="linkcolour">' + opt(COLOURS, state.linkColour) + "</select>") +
      '<p class="help-t">A link on +V turns red. A link on 0 V turns black.</p></div></section>';
    var f = selPart();
    if (s && (s.t === "part" || s.t === "off") && f) {
      var d = defFor(f.x), x = f.x, pad = x.footprint === "term-1", wire = pad && state.proj.wires.filter(function (w) { return w.from === x.id + ".1" || w.to === x.id + ".1"; })[0];
      h = '<section><h2>' + esc(d ? d.name : "Part") + '</h2><div class="body">' + field("Name", '<input type="text" data-f="id" value="' + esc(x.id) + '" maxlength="8" autocomplete="off">');
      if (d && d.def.types.length > 1) {
        var same = d.def.types.map(function (ty, i) { return { ty: ty, i: i }; }).filter(function (e) { return !!e.ty.off === !!f.off && (!f.off || e.ty.leads.length === x.leads.length); });
        if (same.length > 1) h += field("Type", '<select data-f="type">' + same.map(function (e) { return '<option value="' + e.i + '"' + (e.i === d.ti ? " selected" : "") + ">" + esc(e.ty.name) + "</option>"; }).join("") + "</select>");
      }
      if (d && d.def.colours) h += field("Colour", '<select data-f="ledcolour">' + opt(d.def.colours, d.def.colours.filter(function (c) { return String(x.value).indexOf(c) >= 0; })[0] || "red") + "</select>");
      else if (d && d.def.supply) h += field("Volts", '<input type="text" inputmode="decimal" data-f="volts" value="' + esc(m.supply.volts === null ? "" : m.supply.volts) + '" autocomplete="off">');
      else if (!(d && d.def.strip)) h += field(pad ? "Label" : "Value", '<input type="text" data-f="value" value="' + esc(x.value === null || x.value === undefined ? "" : x.value) + '" maxlength="24" autocomplete="off">');
      if (pad) h += field("Colour", '<select data-f="colour">' + opt(COLOURS, x.colour || "blue") + "</select>");
      if (wire) {
        var other = (wire.from === x.id + ".1" ? wire.to : wire.from).split(".")[0], ob = findPart(state.proj, other);
        h += '<p class="joined">Wire ' + wire.n + " goes to board " + (ob.bi + 1) + " (" + esc(state.proj.boards[ob.bi].name) + "), hole " + ob.x.at + ".</p>";
      }
      if (f.off) {
        var stripsHere = pb().offBoard.filter(function (o) { return kindOf(o) === "terminal-strip" && o.id !== x.id; }), d2 = d && d.type;
        h += '<h3 class="sub3">Leads</h3>';
        x.leads.forEach(function (l, i) {
          var words = d && d.def.strip ? "way " + l.pin : d2 && d2.leads[i] ? d2.leads[i][2] : "lead " + l.pin;
          var where = l.at ? "hole " + l.at : l.to ? "to " + l.to.replace(".", " way ").replace(/ way ([+-])$/, " $1") : "not joined";
          h += '<div class="leadrow"><b>' + esc(words) + "</b><span>" + esc(where) + '</span><select data-f="leadcolour" data-pin="' + esc(l.pin) + '" aria-label="Colour of ' + esc(words) + '">' + opt(COLOURS, l.colour || "blue") + "</select>";
          var fixed = kindOf(x) === "fuse-inline" && i === 0;
          if (!fixed) {
            h += '<select data-f="leadto" data-pin="' + esc(l.pin) + '" aria-label="Where ' + esc(words) + ' goes"><option value="">' + (l.at || l.to ? "Move to" : "Join to") + '</option><option value="hole">Pick a hole</option>' + (d && d.def.strip && (l.at || l.to) ? '<option value="none">Not joined to the board</option>' : "") +
              (d && d.def.strip ? "" : stripsHere.map(function (o) { return o.leads.map(function (w) { return '<option value="' + esc(o.id + "." + w.pin) + '">' + esc(o.id + " way " + w.pin) + "</option>"; }).join(""); }).join("")) + "</select>";
          }
          h += "</div>";
        });
        if (d && d.def.strip) h += '<div class="row"><button type="button" class="btn" data-a="way-"' + (x.leads.length <= 1 ? " disabled" : "") + '>Remove a way</button><button type="button" class="btn" data-a="way+"' + (x.leads.length >= 12 ? " disabled" : "") + ">Add a way</button></div>";
      } else {
        var legs = m.parts[x.id] ? m.parts[x.id].pins : [];
        if (!pad && legs.length <= 4) h += '<dl class="legs">' + legs.map(function (pid) { var q = m.pins[pid], net = m.netOf(pid);
          return "<dt>" + esc(SBD.project.legWords ? SBD.project.legWords(m, pid) : "leg " + q.pin) + "</dt><dd>" + q.ref + (net && net.name ? ", " + esc(net.name) : "") + "</dd>"; }).join("") + "</dl>";
        if (x.footprint.indexOf("dip-") === 0 && !(d && d.def.types.length > 1)) h += '<label class="radio"><input type="checkbox" data-f="socket"' + (x.socket ? " checked" : "") + "> In a socket</label>";
      }
      h += '<div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete " + esc(x.id) + "</button></div></div></section>";
      return h;
    }
    if (s && s.t === "link" && pb().links[s.i]) { var l2 = pb().links[s.i];
      return '<section><h2>Link wire</h2><div class="body"><p class="big">' + l2.a + " to " + l2.b + "</p>" + field("Colour", '<select data-f="thislink">' + opt(COLOURS, l2.colour || "blue") + "</select>") +
        '<div class="row"><button type="button" class="btn danger" data-a="delete">' + ic("del") + "Delete this link</button></div></div></section>"; }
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
  /* "Power" reads as "the Power board"; a board still called "Board 2" is not "the Board 2 board" */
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
        var col = { red: "#c0392b", black: "#2b2b2b", yellow: "#7a5c00", blue: "#2668b8", green: "#17703f", orange: "#b35a00", white: "#5b6770", purple: "#6b3fa0", brown: "#6b4423", grey: "#5b6770" }[w.colour] || "#46566b";
        return '<li><span class="wn" style="background:' + col + '">' + w.n + "</span><span>" + esc(boardNameOf(w.from)) + " to " + esc(boardNameOf(w.to)) + ", " + esc(w.colour || "") +
          '<br><span class="carries">Carries: ' + esc(w.signal || "not said") + "</span></span></li>"; }).join("") + "</ul>" : "<p>No wires between boards yet.</p>") + "</div>";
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
    if (k === "linkcolour") { state.linkColour = v; return; }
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

  /* ------------------------------------------------------------ board settings */
  var opener = null;
  function closePop() { $("veil").removeAttribute("data-show"); if (opener) opener.focus(); opener = null; }
  function boardSettings() {
    var b = pb(), sz = b.size, small = sz.tracks === 9 && sz.holes === 25, large = sz.tracks === 24 && sz.holes === 37;
    opener = $("boardbtn");
    $("pop").innerHTML = '<h2 id="pop-h">Board ' + state.board + " settings</h2>" +
      '<label for="bs-name">Name</label><input type="text" id="bs-name" value="' + esc(b.name) + '" maxlength="14" autocomplete="off">' +
      '<span class="lab">Size</span>' +
      '<label class="radio"><input type="radio" name="bs-size" value="small"' + (small ? " checked" : "") + "> Small, 9 tracks by 25 holes</label>" +
      '<label class="radio"><input type="radio" name="bs-size" value="large"' + (large ? " checked" : "") + "> Large, 24 tracks by 37 holes</label>" +
      '<label class="radio"><input type="radio" name="bs-size" value="own"' + (!small && !large ? " checked" : "") + "> My own size</label>" +
      '<div class="pair"><label>Tracks (4 to 40)<input type="number" id="bs-t" min="4" max="40" value="' + sz.tracks + '"></label><label>Holes (10 to 64)<input type="number" id="bs-h" min="10" max="64" value="' + sz.holes + '"></label></div>' +
      '<p class="err" id="bs-err" role="alert" hidden></p>' +
      '<div class="row end"><button type="button" class="btn" data-b="cancel">Cancel</button><button type="button" class="btn primary" data-b="save">Save</button></div>' +
      '<h3 class="sub3">Whole board</h3><div class="row"><button type="button" class="btn" data-b="renumber">Renumber parts</button><button type="button" class="btn" data-b="clear">Clear this board</button>' +
      (state.proj.boards.length > 1 ? '<button type="button" class="btn danger" data-b="del">Delete this board</button>' : "") + "</div>" +
      '<p class="note">Undo brings back anything you clear or delete.</p>';
    $("veil").setAttribute("data-show", ""); $("bs-name").focus();
  }
  function popClick(e) {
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
      var pick = (document.querySelector("[name=bs-size]:checked") || {}).value, t = pick === "small" ? 9 : pick === "large" ? 24 : Math.round(+$("bs-t").value), h = pick === "small" ? 25 : pick === "large" ? 37 : Math.round(+$("bs-h").value);
      var name = $("bs-name").value.trim() || "Board " + state.board;
      if (!(t >= 4 && t <= 40 && h >= 10 && h <= 64)) return fail("Tracks go from 4 to 40. Holes go from 10 to 64.");
      var r2 = tryEdit(function (p) { p.boards[bi].name = name; p.boards[bi].size = { tracks: t, holes: h }; });
      if (!r2.ok) return fail("The board cannot be that small yet. " + (r2.msg || "A part is in the way.") + " Move or delete it first.");
      commit(r2); closePop(); render(false);
    }
  }
  function loadExample() {
    fetch(EXAMPLE).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (p) { var u = state.undo.concat([{ proj: JSON.stringify(state.proj), board: state.board }]); state.board = 1; setProject(p); state.undo = u; hint(); })
      .catch(function (e) { say("The example could not be opened. Refresh the page and try again."); if (window.console) console.error(e); });
  }

  function render(keep) { state.tcache = {}; tabs(); stage(keep); overlay(); panel(); }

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
    $("under").addEventListener("click", function (e) { var b = e.target.closest(".bcard[data-board]"); if (b) openBoard(b.dataset.board); });
    $("zoom").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return;
      setZoom(b.dataset.z === "fit" ? fitZoom() : Math.round((state.zoom + 0.1 * b.dataset.z) * 10) / 10); });
    $("stagehead").addEventListener("click", function (e) {
      var b = e.target.closest(".lcb"); if (!b) return;
      if (state.tool && state.tool.t === b.dataset.t) { stopTool(); return; }
      if (b.dataset.t === "wire" && state.proj.boards.length < 2) { setTool(null); say("A wire goes to another board. Add a board first."); return; }
      setTool(b.dataset.t === "wire" ? { t: "wire", step: 1 } : { t: b.dataset.t });
    });
    $("boardbtn").addEventListener("click", boardSettings);
    $("pop").addEventListener("click", popClick);
    $("veil").addEventListener("pointerdown", function (e) { if (e.target === $("veil")) closePop(); });
    $("undobtn").addEventListener("click", function () { step(state.undo, state.redo); });
    $("redobtn").addEventListener("click", function () { step(state.redo, state.undo); });
    $("hint").addEventListener("click", function (e) { if (e.target.closest("#pl-stop")) stopTool(); });
    $("hint").addEventListener("change", function (e) { if (e.target.id === "pl-type") retype(+e.target.value); });
    $("info").addEventListener("change", function (e) { if (e.target.dataset.f) fieldChange(e.target); });
    $("info").addEventListener("click", function (e) {
      var a = e.target.closest("[data-a]"), s = e.target.closest("[data-sel]"), pr = e.target.closest("[data-prob]"), lt = e.target.closest("[data-ltab]"), go = e.target.closest("[data-goto]");
      if (pr) showProblem(+pr.dataset.prob);
      else if (lt) { state.ltab = lt.dataset.ltab; panel(); var nb = $("info").querySelector('[data-ltab="' + state.ltab + '"]'); if (nb) nb.focus(); }
      else if (go) { var gf = findPart(state.proj, go.dataset.goto); if (gf) { openBoard(gf.bi + 1); state.sel = { t: "track", ref: gf.x.at }; tabs(); hint(); overlay(); panel(); } }
      else if (a) action(a.dataset.a); else if (s) { state.sel = { t: "off", id: s.dataset.sel }; overlay(); panel(); hint(); }
    });
    $("info").addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "pl-netname") { e.preventDefault(); e.stopPropagation(); saveName(); } });
    $("ptabs").addEventListener("click", function (e) { var b = e.target.closest("[data-ptab]"); if (!b) return; state.ptab = b.dataset.ptab; panel(); $("ptabs").querySelector('[data-ptab="' + state.ptab + '"]').focus(); });
    $("checkbtn").addEventListener("click", runCheck);
    $("flipbtn").addEventListener("click", flip);
    $("actbar").addEventListener("click", function (e) { var a = e.target.closest("[data-a]"); if (a) action(a.dataset.a); });

    /* the board: a short press picks a hole; a drag moves the picked part, or else moves the view */
    var sheet = $("pl-sheet"), down = null;
    sheet.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey) || state.view === "all") return; e.preventDefault(); setZoom(state.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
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
      var d = down; down = null; sheet.classList.remove("drag");
      if (!d || !d.onBoard) return;
      if (d.moved && d.grab) { var h = holeAt(e); state.ghost = null; if (h) { state.sel = { t: "part", id: d.grab.id }; moveTo(d.grab.id, h, d.grab); } overlay(); return; }
      if (!d.moved) boardClick(holeAt(e), d.target);
    });
    window.addEventListener("pointercancel", function () { down = null; sheet.classList.remove("drag"); });
    sheet.addEventListener("pointerleave", function () { if (state.ghost && !down) { state.ghost = null; overlay(); } });
    sheet.addEventListener("focus", function () { if (!state.cur) state.cur = { r: 0, c: 1 }; overlay(); });
    sheet.addEventListener("blur", overlay);

    var howto = $("howto"), hb = $("howtobtn");
    function showHow(on) { if (on) howto.setAttribute("data-show", ""); else howto.removeAttribute("data-show"); hb.setAttribute("aria-expanded", on); (on ? howto.querySelector("button") : hb).focus(); }
    hb.addEventListener("click", function () { showHow(!howto.hasAttribute("data-show")); });
    howto.querySelector("header button").addEventListener("click", function () { showHow(false); });

    document.addEventListener("keydown", function (e) {
      var k = e.key, mod = e.ctrlKey || e.metaKey;
      if (k === "Escape") {
        if ($("veil").hasAttribute("data-show")) closePop();
        else if (howto.hasAttribute("data-show")) showHow(false);
        else if (state.tool) stopTool();
        else if (state.sel) { state.sel = null; render(true); }
        return;
      }
      if ($("veil").hasAttribute("data-show") || howto.hasAttribute("data-show") || state.view !== "board") return;
      if (typing(e)) { if (k === "Enter" && e.target.tagName === "INPUT") e.target.blur(); return; }
      if (mod && (k === "z" || k === "Z")) { e.preventDefault(); if (e.shiftKey) step(state.redo, state.undo); else step(state.undo, state.redo); return; }
      if (mod && (k === "y" || k === "Y")) { e.preventDefault(); step(state.redo, state.undo); return; }
      if (mod || e.altKey) return;
      var low = k.toLowerCase(), arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (low === "l" || low === "c" || low === "w") { document.querySelector('.lcb[data-t="' + { l: "link", c: "cut", w: "wire" }[low] + '"]').click(); return; }
      if (k === "/") { e.preventDefault(); $("pl-search").focus(); return; }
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
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (state.model && state.view === "board") openZoom(); }, 120); });
  }

  function start() {
    var st = document.createElement("style"); st.textContent = SBD.render.STYLE; document.head.appendChild(st);
    palette(); wire();
    setProject(emptyProject());
    document.body.setAttribute("data-ready", "1");
  }
  /* PL: for the tests, and for trying things in the console. */
  window.PL = { state: state, drawn: drawn, sym: sym, setProject: setProject, openBoard: openBoard, setZoom: setZoom, example: loadExample,
    xy: function (r) { var h = parse(r), svg = $("pl-board").firstElementChild, p = new DOMPoint((h.c - 1) * P, h.r * P).matrixTransform(svg.getScreenCTM()); return { x: p.x, y: p.y }; },
    pick: function (r) { boardClick(parse(r), null); }, place: startPlace, defFor: defFor, hits: hits, check: runCheck, flip: flip, tool: setTool, type: function (i) { retype(i); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
