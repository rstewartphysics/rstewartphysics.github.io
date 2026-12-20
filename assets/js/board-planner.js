/* Board Planner: the screen (classes/electronics/board-planner-beta.html).
   The engine does the electronics: SBD.project.build / check / netList and SBD.projectRender,
   from assets/js/stripboard.js + stripboard-project.js.  This file only shows what they return. */
(function () {
  "use strict";
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  var EXAMPLE = "/assets/boards/planner/light-alarm.json";
  var MAX_BOARDS = 4, ZMIN = 0.4, ZMAX = 2, ZOPEN_MAX = 1.5;
  var state = { proj: null, model: null, board: 1, view: "board", zoom: 1, w: 0, h: 0 };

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
    ["Output devices", [["led", "LED", "3 mm, 5 mm"], ["led", "Multi-colour LED", "3 types", "RGB"], ["buz", "Buzzer", "2 types"], ["lp", "Lamp", "", "bulb"],
      ["mot", "Motor"], ["sol", "Solenoid"], ["rly", "Relay"], ["spk", "Loudspeaker", "", "speaker"]]],
    ["Resistors, diodes, capacitors", [["res", "Resistor"], ["pot", "Preset", "4 types", "pot, VR, trimmer, variable resistor"],
      ["pot", "Rotary potentiometer", "", "pot, VR, variable resistor, knob"], ["dio", "Diode 1N4001", "", "diode"],
      ["cap", "Capacitor", "", "cap, ceramic"], ["ecap", "Electrolytic capacitor", "", "cap, electrolytic"]]],
    ["Connectors", [["tb", "Screw terminal", "2-way, 3-way"], ["x-pad", "Wire pad"]]]
  ];
  var RECENT = ["Resistor", "LED", "Diode 1N4001", "npn transistor", "Preset", "555 timer"];
  var SYM_SCALE = 0.62;                       // one scale for every symbol, so their sizes compare as they do in a circuit
  var C = SBD.circuit, drawn = ["Bench supply", "Push-to-break, panel"];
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
  function find(name) { var hit = null; GROUPS.forEach(function (g) { g[1].forEach(function (p) { if (p[1] === name) hit = p; }); }); return hit; }
  function row(p, aka) {
    return '<li><button type="button" data-part="' + esc(p[1]) + '" disabled>' + sym(p[0]) + "<span>" + esc(p[1]) +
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
    var open = state.model && isEmpty() ? "Supply" : null;
    return '<p class="sub">Recently used</p><div class="recent">' + RECENT.map(function (n) { var p = find(n);
        return '<button type="button" data-part="' + esc(p[1]) + '" disabled>' + sym(p[0], 0.5) + "<span>" + esc(p[1].replace(" 1N4001", "")) + "</span></button>"; }).join("") + "</div>" +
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
      var b = e.target.closest(".grp > button"); if (!b) return;
      var g = b.parentNode, on = !g.hasAttribute("data-open");
      if (on) g.setAttribute("data-open", ""); else g.removeAttribute("data-open");
      b.setAttribute("aria-expanded", on);
    });
  }

  /* ------------------------------------------------------------ project */
  function isEmpty() { return !state.proj.boards.some(function (b) { return b.parts.length || (b.offBoard || []).length || b.links.length || b.cuts.length; }); }
  function setProject(proj) {
    state.proj = proj; state.model = SBD.project.build(proj);
    state.board = Math.min(state.board, state.model.boards.length) || 1;
    state.view = "board";
    render();
  }
  function B() { return state.model.boards[state.board - 1]; }

  /* ------------------------------------------------------------ top bar */
  function tabs() {
    var m = state.model, h = m.boards.map(function (b, i) {
      var on = state.view === "board" && i + 1 === state.board;
      return '<button type="button" role="tab" id="pl-tab-' + (i + 1) + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-board="' + (i + 1) + '" title="Board ' + (i + 1) + ": " + esc(b.name) + '"><span class="tn">' + esc(b.name) + "</span></button>";
    }).join("");
    if (m.boards.length > 1) h += '<button type="button" role="tab" class="fix" id="pl-tab-all" aria-selected="' + (state.view === "all") + '" tabindex="' + (state.view === "all" ? 0 : -1) + '" data-board="all">All boards</button>';
    h += '<button type="button" class="fix" id="pl-addboard" title="' + (m.boards.length >= MAX_BOARDS ? "4 boards is the most" : "Add a board (up to 4)") + '" aria-label="Add a board" disabled>' + ic("plus") + '<span class="opt">Add board</span></button>';
    $("tabs").innerHTML = h;
    $("pname").textContent = (state.proj.title || "Untitled project");
  }
  function openBoard(n) { if (n === "all") state.view = "all"; else { state.view = "board"; state.board = +n; } render(); }

  /* ------------------------------------------------------------ the board */
  function fitZoom() { var s = $("pl-sheet"); return Math.min((s.clientWidth - 42) / state.w, (s.clientHeight - 84) / state.h); }
  function setZoom(z) {
    state.zoom = Math.max(ZMIN, Math.min(ZMAX, z));
    var svg = $("pl-board").firstElementChild; if (!svg) return;
    svg.setAttribute("width", (state.w * state.zoom).toFixed(1)); svg.setAttribute("height", (state.h * state.zoom).toFixed(1));
    $("zout").textContent = Math.round(state.zoom * 100) + "%";
  }
  /* A board opens as big as fits, but never under 100% (labels stay readable) or over 150%.
     Fit shows the whole drawing, however small. */
  function openZoom() { setZoom(Math.max(1, Math.min(ZOPEN_MAX, fitZoom()))); }
  function drawBoard() {
    var b = SBD.projectRender.board(state.model, state.board, { scale: 1, shortPads: true }), host = $("pl-board");
    host.innerHTML = b.svg; state.w = b.w; state.h = b.h;
    host.setAttribute("aria-label", "Board " + state.board + ": " + B().name + ", " + B().rows + " tracks by " + B().cols + " holes, component side");
    openZoom(); $("pl-sheet").scrollTo(0, 0);
  }
  function drawAll() {
    var m = state.model, bt = SBD.projectRender.between(m, { scale: 1 }), strip = function (s) { return s.replace(/ width="[^"]*" height="[^"]*"/, ""); };
    $("under").innerHTML = '<div class="allgrid">' + m.boards.map(function (b, i) {
      return '<button type="button" class="bcard" data-board="' + (i + 1) + '" aria-label="Open board ' + (i + 1) + ", " + esc(b.name) + '"><h3>Board ' + (i + 1) + ": " + esc(b.name) + " <small>" + b.rows + " x " + b.cols + "</small></h3>" +
        strip(SBD.projectRender.board(m, i + 1, { scale: 1, shortPads: true }).svg) + "</button>"; }).join("") +
      (state.proj.wires.length ? '<div class="bcard between"><h3>Between the boards: white terminal strips <small>each way is one numbered wire</small></h3>' + strip(bt.svg) + "</div>" : "") + "</div>";
  }
  function stage() {
    var all = state.view === "all";
    $("stagehead").hidden = all; $("zoom").hidden = all; $("pl-box").hidden = all;
    $("under").innerHTML = "";
    if (all) { drawAll(); $("pl-sheet").scrollTo(0, 0); }
    else { drawBoard(); $("bsz").textContent = "Board: " + B().rows + " x " + B().cols; }
    $("hint").innerHTML = ic("tap") + "<span>" + (all ? "All boards. Pick a board to open it." : "Example project. You can look at each board, but not change it yet.") + "</span>";
  }

  /* ------------------------------------------------------------ right panel */
  function panel() {
    $("ptabs").innerHTML = ["Details", "Checks", "Lists"].map(function (t, i) {
      return '<button type="button" role="tab" aria-selected="' + (i === 0) + '"' + (i ? " disabled" : "") + ">" + t + "</button>"; }).join("");
    var m = state.model, parts = Object.keys(m.parts).length;
    $("info").innerHTML = state.view === "all"
      ? '<section><h2>Whole project</h2><div class="body"><p class="big">' + esc(state.proj.title || "Untitled project") + "</p><p>" + m.boards.length + " boards, " + state.proj.wires.length + " wires between them, " + parts + " parts.</p><p>Pick a board to open it.</p></div></section>"
      : '<section><h2>This board</h2><div class="body"><p class="big">Board ' + state.board + ": " + esc(B().name) + "</p><p>" + B().rows + " tracks by " + B().cols + " holes.</p></div></section>";
  }

  function render() { tabs(); stage(); panel(); }

  /* ------------------------------------------------------------ wiring up */
  function wire() {
    $("tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-board]"); if (b) { openBoard(b.dataset.board); var t = $("pl-tab-" + b.dataset.board); if (t) t.focus(); } });
    $("tabs").addEventListener("keydown", function (e) {           // arrow keys move along the tabs
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var ts = [].slice.call($("tabs").querySelectorAll("[role=tab]")), i = ts.indexOf(document.activeElement); if (i < 0) return;
      var n = ts[(i + (e.key === "ArrowRight" ? 1 : ts.length - 1)) % ts.length]; e.preventDefault(); openBoard(n.dataset.board); $(n.id).focus();
    });
    $("under").addEventListener("click", function (e) { var b = e.target.closest(".bcard[data-board]"); if (b) openBoard(b.dataset.board); });
    $("zoom").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return;
      setZoom(b.dataset.z === "fit" ? fitZoom() : Math.round((state.zoom + 0.1 * b.dataset.z) * 10) / 10); });
    var sheet = $("pl-sheet"), drag = null;
    sheet.addEventListener("wheel", function (e) { if (!(e.ctrlKey || e.metaKey) || state.view === "all") return; e.preventDefault(); setZoom(state.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
    sheet.addEventListener("pointerdown", function (e) { if (e.button || e.target.closest("button")) return; drag = { x: e.clientX, y: e.clientY, l: sheet.scrollLeft, t: sheet.scrollTop }; });
    window.addEventListener("pointermove", function (e) { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) sheet.classList.add("drag");
      sheet.scrollLeft = drag.l - (e.clientX - drag.x); sheet.scrollTop = drag.t - (e.clientY - drag.y); });
    window.addEventListener("pointerup", function () { drag = null; sheet.classList.remove("drag"); });
    var howto = $("howto"), hb = $("howtobtn");
    function showHow(on) { if (on) howto.setAttribute("data-show", ""); else howto.removeAttribute("data-show"); hb.setAttribute("aria-expanded", on); (on ? howto.querySelector("button") : hb).focus(); }
    hb.addEventListener("click", function () { showHow(!howto.hasAttribute("data-show")); });
    howto.querySelector("header button").addEventListener("click", function () { showHow(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && howto.hasAttribute("data-show")) showHow(false); });
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (state.model && state.view === "board") openZoom(); }, 120); });
  }

  function start() {
    var st = document.createElement("style"); st.textContent = SBD.render.STYLE; document.head.appendChild(st);
    palette(); wire();
    fetch(EXAMPLE).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (p) { setProject(p); document.body.setAttribute("data-ready", "1"); })
      .catch(function (e) {
        $("under").innerHTML = '<p class="loaderr" role="alert">The example project could not be opened. Refresh the page and try again.</p>';
        document.body.setAttribute("data-ready", "error"); if (window.console) console.error(e);
      });
  }
  window.PL = { state: state, drawn: drawn, sym: sym, setProject: setProject, openBoard: openBoard, setZoom: setZoom };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
