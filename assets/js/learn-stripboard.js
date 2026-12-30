/* Learn Stripboard (classes/electronics/stripboard-builder.html) and Learn Breadboard (breadboard-builder.html).

   The board, the tools and the keys are Plan Stripboard's own (board-planner.js).  This file is the lesson it
   reads from window.PL_LESSON: which circuit, which components, the Task and Checks panel, and "is it the right
   circuit?".  Load order: stripboard.js, stripboard-project.js, stripboard-learn.js, board-planner-parts.js,
   this file, board-planner.js.

   Circuits come from questions.js and learn-boards.js.  Answers are worked out from the board, never typed in.

   A page that sets window.PL_BOARD = "breadboard" loads breadboard-learn.js in place of stripboard-learn.js.  The lesson is
   the same; its layouts, its questions and the words in SAY that name the board are a breadboard's. */
(function () {
  "use strict";
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); }, PL = null;
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };

  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var BREAD = window.PL_BOARD === "breadboard", BOARDS = BREAD ? window.LEARN_BOARDS_BB : window.LEARN_BOARDS, POINTS = BREAD ? window.LEARN_POINTS_BB : window.LEARN_POINTS;
  var SP = SBD.project, BB = BREAD && SP.boardFor("breadboard", 14, 63);
  /* hole f9 is on the board; hole 3 of the top \u2212 rail is on a rail */
  function bh(r) { var w = SP.holeWords(BB, r), m = / rail (\d+)$/.exec(w); return m ? "hole " + m[1] + " of the " + w.replace(/ \d+$/, "") : "hole " + w; }
  function onRail(r) { return / rail /.test(SP.holeWords(BB, r)); }
  /* Everything a pupil reads that names the board.  The stripboard words do not change. */
  var SAY = {
    strip: {
      swapped: "Red (+) goes to +5 V and black (\u2212) goes to 0 V.", unused: "Look for a track or link that joins too much.",
      hole: function (r) { return "hole " + r; }, leg: function (r) { return "hole " + r; }, holes: function (a) { return "Holes " + a.join(" and "); },
      joinedQ: function (a, b) { return "Are holes " + a + " and " + b + " joined?"; },
      join: "Put both on one track, or add a link wire.", move: "Move one of them to another track.", links: "The numbers are on the links.",
      rightPoints: "Each one is on the right track, with the right reading.", plan: "/classes/electronics/board-planner-beta.html",
      hand: '<p class="lhand">For your practical activity, draw your final layout by hand.</p>',
      Link: "Link ", Links: "Links ", wrongColour: " link wires are the wrong colour. Red is for +5 V and black is for 0 V.", pickLink: "Pick a link, then pick Colour.",
      tpLine: "Pick Test point. Then pick an empty hole on the track.", faultLine: "Pick a track to see what it joins.",
      probes: function (a) { return "Probes in holes " + a[0] + " and " + a[1] + ". Pick a hole to start again."; },
      same: "Both probes are on the same connection, so the meter reads 0 V. Put one probe on the track of each leg of ", off: " Find its two legs. Then follow the track from each one.",
      toPin: ". Follow the track to IC1. Then read the pin number.", toRail: ". Follow the track, then each link wire on it.",
      tpHint: "One test point is on the wrong track. ", tpWrong: function (id, r) { return id + " in hole " + r + " is on the wrong track. Move it to the track of "; },
      start: "Then plan the stripboard layout.", trace: "Follow the tracks and link wires. A component does not join two holes.", anyHole: "Pick them on the board. Any hole on the right track counts.",
      oneEach: function (a, b) { return "One probe on the track of hole " + a + ", one on the track of hole " + b; }
    },
    bread: {
      swapped: "Red goes in the + rail and black goes in the \u2212 rail.", unused: "Look for a column or jumper wire that joins too much.",
      hole: bh, leg: function (r) { return onRail(r) ? "the " + SP.holeWords(BB, r).replace(/ \d+$/, "") : bh(r); },
      holes: function (a) { return a.some(onRail) ? cap(a.map(bh).join(" and ")) : "Holes " + a.map(function (r) { return SP.holeWords(BB, r); }).join(" and "); },
      joinedQ: function (a, b) { return "Is " + bh(a) + " joined to " + bh(b) + "?"; },
      join: "Put both in one column, or add a jumper wire.", move: "Move one of them to another column.", links: "The numbers are on the jumper wires.",
      rightPoints: "Each one is in the right column, with the right reading.", plan: "/classes/electronics/breadboard-planner-beta.html", hand: "",
      Link: "Jumper wire ", Links: "Jumper wires ", wrongColour: " jumper wires are the wrong colour. Red is for +5 V and black is for 0 V.", pickLink: "Pick a jumper wire, then pick Colour.",
      tpLine: "Pick Test point. Then pick an empty hole in the column.", faultLine: "Pick a hole to see what it joins.",
      probes: function (a) { return "Probes in " + bh(a[0]) + " and " + bh(a[1]) + ". Pick a hole to start again."; },
      same: "Both probes are on the same connection, so the meter reads 0 V. Put one probe in the column of each leg of ", off: " Find its two legs. Then follow the column from each one.",
      toPin: ". Follow the column to IC1. Then read the pin number.", toRail: ". Follow the rail, then each jumper wire on it.",
      tpHint: "One test point is in the wrong column. ", tpWrong: function (id, r) { return id + " in " + bh(r) + " is in the wrong " + (onRail(r) ? "place" : "column") + ". Move it to the column of "; },
      start: "Then plan the breadboard layout.", trace: "Follow the columns, rails and jumper wires. A component does not join two holes.", anyHole: "Pick them on the board. Any hole joined to the right leg counts.",
      oneEach: function (a, b) { return "One probe in the column of " + bh(a) + ", one in the column of " + bh(b); }
    }
  }[BREAD ? "bread" : "strip"];

  /* V output is written with its subscript wherever a pupil reads it; the ID is plain Voutput */
  var sub = function (html) { return html.replace(/>[^<]+/g, function (t) { return t.replace(/(\d) V\b/g, "$1\u00a0V").replace(/\bVoutput\b/g, "V<sub>output</sub>"); }); };

  var TASKS = [["trace", "Trace"], ["convert", "Convert"], ["fault", "Fault-finder"], ["reverse", "Reverse"], ["points", "Test points"], ["test", "Test yourself"]];
  var LIST = window.QUESTIONS.map(function (q) {                  // easy to hard
    var id = q.id, y = BOARDS[id];
    return { id: id, y: y, q: SBD.learn.question(q, y), title: y.title || q.title };
  });

  /* ------------------------------------------------------------ saved work
     A key of its own.  The planner's projects are never read or written here. */
  var KEY = BREAD ? "el-bb-learn-v1" : "el-sbd-learn-v1", OLD = "el-sbd-v1", store = { v: 1, at: null, task: null, was: {}, done: [], work: {}, test: null };
  function load() {
    var raw = null, old = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* damaged: start clean */ }
    if (raw && raw.v === 1) {
      if (Array.isArray(raw.done)) store.done = raw.done.filter(function (x) { return typeof x === "string"; });
      if (raw.work && typeof raw.work === "object") store.work = raw.work;
      if (raw.was && typeof raw.was === "object") store.was = raw.was;
      store.how = raw.how; store.at = raw.at; store.task = raw.task; store.test = goodTest(raw.test); return;
    }
    try { old = JSON.parse(localStorage.getItem(OLD) || "null"); } catch (e) { /* no ticks to carry over */ }
    if (old && Array.isArray(old.done)) store.done = old.done.filter(function (x) { return typeof x === "string" && (!BREAD || /-bb$/.test(x)); }).map(function (x) { return BREAD ? x.slice(0, -3) : x; });      // circuits finished on the page before this one
  }
  /* Two tabs can be open.  Ticks from both are kept.  A board or a test that this tab has not changed since its last
     save is taken from the saved copy, so an older tab never writes over newer work. */
  var touched = {}, testTouched = false, rereading = false, unsaved = false;
  function kept() { var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* damaged: written over */ } return raw && raw.v === 1 ? raw : null; }
  function merge(raw) {
    if (Array.isArray(raw.done)) raw.done.forEach(function (x) { if (typeof x === "string" && store.done.indexOf(x) < 0) store.done.push(x); });
    if (raw.work && typeof raw.work === "object") Object.keys(raw.work).forEach(function (k) { if (!touched[k]) store.work[k] = raw.work[k]; });
  }
  function save() {
    if (rereading) return;
    var raw = kept(), was = unsaved, out = {}; if (raw) merge(raw);
    Object.keys(store).forEach(function (k) { out[k] = store[k]; });
    if (raw && !testTouched) { out.test = goodTest(raw.test); if (!exam && mode !== "end") store.test = out.test; }
    try { localStorage.setItem(KEY, JSON.stringify(out)); unsaved = false; touched = {}; testTouched = false; } catch (e) { unsaved = true; }
    if (unsaved && !was) window.setTimeout(function () { PL.say("This browser cannot save your work. Keep this page open until you finish."); PL.render(true); }, 0);
  }
  function saveTest() { testTouched = true; save(); }
  /* Another tab has saved, or this one is back on the screen: show the newer work. */
  function reread() {
    var raw = kept(), id = it ? it.id : cur && cur.id, had, test; if (!raw || !PL || !cur || unsaved) return;
    had = JSON.stringify(store.work[id]); test = JSON.stringify(store.test); merge(raw); if (!testTouched) store.test = goodTest(raw.test);
    rereading = true;
    try {
      if (exam || task === "test") { if (JSON.stringify(store.test) !== test) testHome(); }
      else if ((task === "convert" || task === "points") && JSON.stringify(store.work[id]) !== had) { if (it) ask(task, id); else open(id); }
      else PL.render(true);
    } finally { rereading = false; }
  }
  var isDone = function (id) { return store.done.indexOf(id) >= 0; };

  /* ------------------------------------------------------------ the components of one circuit
     Each row is the planner's own part, fixed to the ID and value in the diagram.  It starts at the planner's
     usual size and way round, not the worked layout's: that is for the pupil to choose. */
  var CAT = {}, PARTS = window.PL_PARTS, cur = null, rows = [];
  Object.keys(PARTS).forEach(function (k) { CAT[k] = PARTS[k]; });
  var SYMS = { Resistor: "res", LED: "led", LDR: "ldr", Thermistor: "ther", "Wire pad": "x-pad", "Bench supply": "x-supply",
    "npn transistor": "tr", "Slide switch": "sw", "Push switch, board": "x-push", "555 timer": "555", "741 op-amp": "741", Buzzer: "buz", "Diode 1N4001": "dio", "Electrolytic capacitor": "ecap" };
  var ABOUT = { "npn transistor": "Transistor", "Push switch, board": "Push switch", "Diode 1N4001": "Diode", "Electrolytic capacitor": "Capacitor" };
  function fromCat(p) {
    var best = null;
    Object.keys(CAT).forEach(function (name) { CAT[name].types.forEach(function (t) {
      if (!t.fp || !(t.fp === p.footprint || (t.lengths || []).indexOf(p.footprint) >= 0)) return;
      if (p.footprint === "term-1" && CAT[name].pad !== "wire") return;
      var score = t.value === p.value ? 2 : 1;
      if (!best || score > best.score) best = { name: name, t: t, pre: CAT[name].pre, pad: CAT[name].pad, score: score };
    }); });
    return best;
  }
  function setParts(e) {
    Object.keys(PARTS).forEach(function (k) { delete PARTS[k]; });
    var psu = CAT["Bench supply"];
    PARTS["Bench supply"] = { pre: "PSU", id: "PSU1", supply: true, types: psu.types, say: "the bench supply" };
    rows = [{ key: "Bench supply", id: "PSU1", sym: "x-supply", name: "Bench supply", note: "5 V" }];
    SBD.learn.project(e.q, e.y).boards[0].parts.forEach(function (p) {
      var c = fromCat(p), t = copy(c.t), pad = c.pad === "wire", out = p.id === "Voutput", about = pad ? (out ? "Output wire" : "Input wire") : /^IC/.test(p.id) ? c.name + (/^74/.test(c.name) ? " chip" : "") : ABOUT[c.name] || c.name;
      if (/^IC|^(Slide|Push|Buzzer)/.test(p.id + " " + c.name) || /^(Slide|Push|Buzzer)/.test(c.name)) t.plain = true;
      t.value = p.value;
      PARTS[p.id] = { pre: c.pre, id: p.id, pad: c.pad, types: [t], say: p.id + (pad ? (out ? ", the output wire" : ", an input wire") : "") };
      rows.push({ key: p.id, id: p.id, sym: SYMS[c.name] || c.name.split(" ")[0], name: p.id, note: about + (p.value && !pad && !t.plain && c.name !== "LDR" ? ", " + p.value.replace(" 5 mm", "").replace(/ /g, "\u00a0") : "") });
    });
    (e.y.off || []).forEach(function (o) {                 // a motor comes with the terminal strip that its own wires go to
      if (o.kind === "terminal-strip") return;
      var tb = o.leads[0].to.split(".")[0];
      PARTS[o.id] = { pre: "TB", id: tb, types: [{ off: "terminal-strip", value: "2-way", leads: [["1", "green", "first lead"], ["2", "green", "second lead"]], also: { id: o.id, kind: o.kind, value: o.value, leads: o.leads } }] };
      rows.push({ key: o.id, id: o.id, with: tb, sym: "mot", name: o.id, note: "Motor, on a terminal strip" });
    });
  }
  function placed() {
    var o = {}, b = PL.state.proj.boards[0];
    b.parts.concat(b.offBoard).forEach(function (x) { o[x.id] = 1; });
    return o;
  }
  function palette() {
    if (task !== "convert") return '<p class="sub">On this board</p><ul class="lparts lonly">' + rows.map(function (r) { return "<li>" + PL.sym(r.sym) + "<span><b>" + esc(r.name) + "</b><small>" + esc(r.note) + "</small></span></li>"; }).join("") + "</ul>";
    var on = placed(), left = rows.filter(function (r) { return !on[r.id]; }).length, tool = PL.state.tool;
    return '<p class="sub" role="status">' + (left ? left + " left to place" : "Everything is on the board") + '</p><ul class="lparts">' + rows.map(function (r) {
      return '<li><button type="button" data-part="' + esc(r.key) + '" aria-pressed="' + !!(tool && tool.name === r.key) + '"' + (on[r.id] ? " disabled" : "") + ">" + PL.sym(r.sym) +
        "<span><b>" + esc(r.name) + "</b><small>" + esc(r.note) + '</small></span><span class="st">' + (on[r.id] ? ic("check") + '<span class="vh">On the board</span>' : "") + "</span></button></li>"; }).join("") + "</ul>";
  }

  /* ------------------------------------------------------------ the check
     First the planner's own checks (is it safe and joined up?), then the circuit.  One problem at a time: the first
     check says what kind of problem it is, and a second check on the same problem says where. */
  /* Every hint has two parts: what is wrong, then where to look.  Wording: VOICE.md. */
  var KIND = {
    C1: "There is a short circuit: +5 V is joined to 0 V. Follow the track from each supply lead.",
    C2: "A chip is the wrong way round. Look at its notch.",
    C3: "A capacitor is the wrong way round, or in the wrong place. Look for its stripe (\u2212 leg).",
    C4: "An LED has no resistor in series. Follow the track from each leg of the LED.",
    C5: "A component needs a diode across it. Look at the diagram for the diode.",
    C6: "A diode is the wrong way round. Look at its band.",
    C7: "A transistor needs a resistor. Look at the diagram for the resistor.",
    C8: "A chip has no power. Look for its supply pins on the data sheet.",
    C9: "One leg is joined to nothing. Look for a track with only one leg on it.",
    C10: "A chip input is joined to nothing. Look for a pin with nothing else on its track.",
    C11: "A chip output is joined to nothing. Look for the output pin on the data sheet.",
    C12: "A chip needs its tracks cut. Look at the tracks between its two rows of pins.",
    C13: "A chip is turned the wrong way. Its two rows of pins go on opposite sides of the cuts.",
    C14: "Both legs of one component are joined together. Look for two legs on the same track.",
    C18: "You could not solder one of the link wires. Look for a link under a component or at an angle.",
    C20: "One wire is the wrong colour. Red is for +5 V and black is for 0 V.",
    C21: "A chip has spare inputs. Each spare input joins to 0 V.",
    C23: "A component is the wrong way round. Look at its + and \u2212 legs.",
    C24: "A chip output is joined to the wrong place. Look for the output pin on the data sheet.",
    C25: "A switch makes a short circuit. Follow the track from each side of the switch.",
    C27: "A component is turned the wrong way. Look for legs joined by one track.",
    C29: "The supply leads look swapped. Red (+) goes to +5 V and black (\u2212) goes to 0 V.",
    C30: "One link wire does nothing. Look for a link with both ends on one track.",
    C31: "A transistor has no load. Look at the diagram for what goes between +5 V and the collector.",
    C32: "A diode makes a short circuit. Look at its band and follow the track from each leg.",
    C38: "Part of the circuit is not joined to a supply rail. Follow each line in the diagram to +5 V and to 0 V.",
    C39: "The timer cannot run. Look at its pins, the resistors and the capacitor in the diagram.",
    C41: "Too much current can flow through a component. Look at the diagram for what is in series with it.",
    C43: "A switch changes nothing. Look at the diagram for the resistor beside it.",
    C44: "Something never switches, because it cannot get to both rails. Follow each line in the diagram to +5 V and to 0 V.",
    C45: "Two things are joined that must not be, or the current goes past a component. Compare each connection with the diagram.",
    C47: "It is not certain which way the motor can run. Look at what is joined to each of its leads.",
    C46: "A relay or a lamp gets more than its own voltage. Look at the supply voltage and the component's name.",
    C35: "A component is joined straight to a chip. Look at the diagram for the transistor.",
    C33: "One track cut is in the wrong place. Look at the +5 V and 0 V tracks.",
    unused: "A chip pin that the diagram does not use is joined to something. ",
    inputs: "Two inputs of one gate are swapped. The circuit works the same, but a layout must match its diagram. Look at which resistor each input joins.",
    order: "Two components are in the other order from the diagram. Follow the diagram from +5 V to 0 V.",
    diode: "The diode is not in the right place. Look at the diagram for what joins each end of it.",
    joined: "Two connections are joined, but the diagram keeps them separate. Look for a track or link that joins too much.",
    apart: "One connection in the diagram is not on your board. Follow each line in the diagram and find its track."
  };
  if (BREAD) (function (B) { delete KIND.C12; delete KIND.C33; Object.keys(B).forEach(function (k) { KIND[k] = B[k]; }); })({
    C1: "There is a short circuit: +5 V is joined to 0 V. Follow the jumper wires from each rail.",
    C4: "An LED has no resistor in series. Follow the column from each leg of the LED.",
    C9: "One leg is joined to nothing. Look for a column with only one leg in it.",
    C10: "A chip input is joined to nothing. Look for a pin with nothing else in its column.",
    C13: "A chip is not across the centre channel. Its two rows of pins go in rows e and f.",
    C14: "Both legs of one component are joined together. Look for two legs in the same column.",
    C18: "One jumper wire is in the way. Look for a jumper wire over a component or at an angle.",
    C25: "A switch makes a short circuit. Follow the column from each side of the switch.",
    C27: "A component is turned the wrong way. Look for legs joined by one column.",
    C30: "One jumper wire does nothing. Look for a jumper wire with both ends in one column.",
    C32: "A diode makes a short circuit. Look at its band and follow the column from each leg.",
    C37: "A rail is not joined to the supply. Look at each rail with a wire in it.",
    joined: "Two connections are joined, but the diagram keeps them separate. Look for a column or jumper wire that joins too much.",
    apart: "One connection in the diagram is not on your board. Follow each line in the diagram and find its column or rail."
  });
  /* one code can cover two kinds of problem, and the hint has to be true of the board */
  function hintFor(x) {
    if (x.code === "C10" && /other end/.test(x.text)) return "One end of a resistor is loose. Look at the diagram for what joins each end.";
    if (x.code === "C10" && /resistor/.test(x.text)) return "A chip input needs a resistor. Look at the diagram for the resistor joined to each input.";
    if (x.code === "C23" && /collector|emitter/.test(x.text)) return "A transistor has a leg on the wrong rail. Look at its letters: c, b and e.";
    if (x.code === "C24" && /discharge/.test(x.text)) return "A chip pin is joined straight to +5 V. Look at the diagram for the resistor.";
    return KIND[x.code];
  }
  var res = null;
  /* the pair to talk about: the one whose legs are in most of the faults, as that is the leg in the wrong place */
  function worst(list) {
    var n = {}; list.forEach(function (p) { p.forEach(function (x) { n[x] = (n[x] || 0) + 1; }); });
    return list.slice().sort(function (a, b) { return Math.max(n[b[0]], n[b[1]]) - Math.max(n[a[0]], n[a[1]]) || n[b[0]] + n[b[1]] - n[a[0]] - n[a[1]]; })[0];
  }
  /* a motor has no hole of its own: its leads go to a terminal strip */
  function refOf(id) { var p = PL.state.model.pins, q = p[id]; return q ? q.ref || (q.to && p[q.to] && p[q.to].ref) || null : null; }
  function leg(id) { var r = refOf(id); return (id.indexOf("PSU1.") === 0 ? "the " + (id.slice(-1) === "+" ? "+" : "\u2212") + " lead of the supply" : (/ pad$/.test(PL.pinWords(id)) ? "the " : "") + PL.pinWords(id).replace(/ pad$/, " wire")) + (r ? " in " + SAY.leg(r) : ""); }
  var JOIN = SAY.join;
  function alone(id) { var n = PL.state.model.netOf(id); return !n || n.pins.length < 2; }
  function findProblem() {
    var m = PL.state.model, t = SBD.learn.match(cur.q, cur.y, m), on = placed();
    var left = rows.filter(function (r) { return !on[r.id]; });
    if (left.length) return { key: "left", shown: true, text: "Still to place: " + left.map(function (r) { return r.name; }).join(", ") + "." };
    if (SBD.learn.swapped(cur.q, cur.y, PL.state.proj)) return { key: "swapped", hint: KIND.C29, text: "The supply leads are swapped. " + SAY.swapped, at: { part: "PSU1" } };
    if (t.order) return { key: "order", hint: KIND.order, pair: Object.keys(m.pins).filter(function (p) { return t.order.indexOf(m.pins[p].comp) >= 0; }), text: (/^LED/.test(t.order[0]) ? [t.order[1], t.order[0]] : t.order).join(" and ") + " are in the other order from the diagram. " +
      (/LED/.test(t.order.join()) ? "The LED still lights, but a layout must match its diagram." : "Swap them over.") };
    var used = function (id) { return t.want[id] !== undefined; }; var pinOf = function (x) { return x.part + "." + x.key.split("|")[3]; };
    var msgs = SBD.project.check(m).messages.filter(function (x) {
      if (x.level > 3 || (x.code === "C20" && /^TB/.test(x.part))) return false;
      if (/^C(10|11)$/.test(x.code) && /^IC/.test(x.part) && !used(pinOf(x))) return false;      // a gate the diagram does not use is said below
      if (/^C(10|11)$/.test(x.code) && used(pinOf(x)) && alone(pinOf(x))) return true;
      if ((/^C(10|11|38|39|43|44|45)$/.test(x.code) || /cannot light/.test(x.text)) && (t.apart.length || t.joined.length)) return false;      // every component is on the board, so the connection that is wrong says more
      return !(x.code === "C21" && t.spare.length);
    }), bad = msgs.filter(function (x) { return x.level < 3; })[0];
    var plain = function (x) { return x.text.replace(/ \(board 1\)/g, "").replace(/ on board 1\b/g, ""); };
    var of = function (x) { return { key: x.key, hint: hintFor(x) || plain(x), text: plain(x), at: x }; }, pair;
    // a component on the wrong tracks can take the load out of the circuit: say that first
    if (bad && bad.code === "C31") bad = msgs.filter(function (x) { return /^C(14|27)$/.test(x.code); })[0] || bad;
    if (bad && /^C(10|11)$/.test(bad.code) && used(pinOf(bad)) && alone(pinOf(bad))) {
      pair = worst(t.apart.filter(function (p) { return p.indexOf(pinOf(bad)) >= 0; }));
      if (pair) { if (pair[1] === pinOf(bad)) pair = [pair[1], pair[0]];
        return { key: bad.code + "|" + pair[0], hint: hintFor(bad), text: cap(leg(pair[0])) + " is joined to nothing. In the diagram it joins " + leg(pair[1]) + ". " + JOIN, pair: pair }; }
    }
    if (bad && /^C(5|31)$/.test(bad.code)) {              // the load or its diode is on the board, so a loose leg is the fault to name
      pair = worst(t.apart.filter(function (p) { return p.some(alone); }));
      if (pair) { if (!alone(pair[0])) pair = [pair[1], pair[0]];
        return { key: "C9|" + pair[0], hint: KIND.C9, text: cap(leg(pair[0])) + " is joined to nothing. In the diagram it joins " + leg(pair[1]) + ". " + JOIN, pair: pair }; }
      if (bad.code === "C5" && on.D1) return { key: "diode", hint: KIND.diode, text: "D1 is not across the pump. Check the wire from D1's band to +5 V and the two pump leads.", at: { part: "D1" } };
    }
    if (bad && bad.code === "C9") {                       // here the circuit is known, so say what the leg should join
      pair = worst(t.apart.filter(function (p) { return p.some(function (id) { return id.split(".")[0] === bad.part && alone(id); }); }));
      if (pair) { if (!(pair[0].split(".")[0] === bad.part && alone(pair[0]))) pair = [pair[1], pair[0]];
        return { key: "C9|" + pair[0], hint: KIND.C9, text: cap(leg(pair[0])) + " is joined to nothing. In the diagram it joins " + leg(pair[1]) + ". " + JOIN, pair: pair }; }
    }
    if (bad) return of(bad);
    if (t.swap) return { key: "inputs", hint: KIND.inputs, pair: t.swap.pins, text: t.swap.pins.map(function (p) { return p.slice(0, -2); }).join(" and ") + " are swapped on one gate of " + t.swap.chip + ". The circuit works the same, but a layout must match its diagram. Swap them over." };
    if (t.joined.length) { pair = worst(t.joined); return { key: "joined|" + pair.join(), hint: KIND.joined, text: cap(leg(pair[0])) + " is joined to " + leg(pair[1]) + ". In the diagram they are separate. " + SAY.move, pair: pair }; }
    if (t.unused.length) { pair = t.unused[0]; return { key: "unused|" + pair.pin, hint: KIND.unused + SAY.unused, text: cap(leg(pair.pin)) + " is joined to " + (pair.rail ? pair.rail === "+" ? "+5 V" : "0 V" : leg(pair.to)) + ". In the diagram it is joined to nothing. " + SAY.unused, pair: pair.rail ? [pair.pin] : [pair.pin, pair.to] }; }
    if (t.apart.length) { pair = worst(t.apart); return { key: "apart|" + pair.join(), hint: KIND.apart, text: cap(leg(pair[0])) + " is not joined to " + leg(pair[1]) + ". In the diagram they are joined. " + JOIN, pair: pair }; }
    if (t.spare.length) return spares(t.spare);
    var tint = msgs.filter(function (x) { return x.code === "C20" && x.link; });
    if (tint.length > 1 && msgs[0].code === "C20") return colours(tint);
    return msgs.length ? of(msgs[0]) : null;
  }
  function spares(s) {
    var to = s.filter(function (x) { return x.to; })[0], n = s.map(function (x) { return +x.pin.split(".")[1]; }).sort(function (a, b) { return a - b; }), ic = s[0].pin.split(".")[0];
    if (to) return { key: "spare|" + to.pin, hint: KIND.C21, text: PL.pinWords(to.pin) + " is a spare input. It joins to 0 V, not to pin " + to.to.split(".")[1] + ".", pair: [to.pin, to.to] };
    return { key: "spare|" + n.join(), hint: KIND.C21, pair: s.map(function (x) { return x.pin; }), text: ic + (n.length === 1 ? " pin " + n[0] + " is a spare input. Join it to 0 V." : " pins " + n.slice(0, -1).join(", ") + " and " + n[n.length - 1] + " are spare inputs. Join them to 0 V.") };
  }
  /* A new link is blue until its colour is chosen, so there can be many to change.  They are said together, not one for each check. */
  function colours(tint) {
    var m = PL.state.model, by = { black: [], red: [], other: [] };
    tint.forEach(function (x) { var n = m.netAt(1, x.link.a), id = n && n.pins[0]; by[id && m.isNeg(id) ? "black" : id && m.isPos(id) ? "red" : "other"].push(x.link.n); });
    var list = function (a) { return a.length < 2 ? a.join() : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }, say = function (a, end) { return a.length ? [(a.length === 1 ? SAY.Link : SAY.Links) + list(a.sort(function (p, q) { return p - q; })) + (a.length === 1 ? " is " : " are ") + end] : []; };
    return { key: "colours", hint: "The connections are right. " + tint.length + SAY.wrongColour,
      text: say(by.black, "on 0\u00a0V. Make " + (by.black.length === 1 ? "it" : "them") + " black.").concat(say(by.red, "on +5\u00a0V. Make " + (by.red.length === 1 ? "it" : "them") + " red."), say(by.other, "not on +5 V or 0 V. Choose a colour that is not red or black."), SAY.pickLink).join(" ") };
  }
  function point(p) {
    var s = PL.state, b = s.proj.boards[0], x = p.at, li = -1;
    s.sel = null; s.marks = null;
    if (p.tp) { s.sel = { t: "tp", id: p.tp }; return; }
    if (p.pair) s.marks = p.pair.map(refOf).filter(Boolean);
    else if (x) {
      if (x.link) b.links.forEach(function (l, i) { if (l.a === x.link.a && l.b === x.link.b) li = i; });
      s.sel = x.part && b.parts.some(function (q) { return q.id === x.part; }) ? { t: "part", id: x.part } : x.part && b.offBoard.some(function (q) { return q.id === x.part; }) ? { t: "off", id: x.part } :
        li >= 0 ? { t: "link", i: li } : x.cut ? { t: "cut", ref: x.cut } : null;
    }
  }
  function check() {
    if (exam) return;
    if (lesson.locked) { PL.say(lesson.locked); return; }
    var pts = task === "points", did = pts ? it.id : cur.id, s = PL.state, was = res, p = pts ? pointProblem() : findProblem();
    s.tool = null; s.side = "top"; s.sel = null; s.marks = null; s.ptab = "checks";
    if (!p) {
      res = { ok: true }; tick(did);
    } else {
      res = p; if (was && was.key === p.key) p.shown = true;
      if (p.shown) point(p);
    }
    PL.seeInfo(); PL.render(false);
    var small = window.innerWidth < 1100;
    PL.say(res.ok ? RIGHT[task] : small ? (res.shown ? res.text : res.hint) : res.key === "left" ? (pts ? "Finish the test points, then check again." : "Place the rest, then check again.") : res.shown ? res.key === "colours" ? SAY.links : "It is marked on the board." : "One thing to fix. Read the hint in Checks.", true);
    if (small && !res.ok) PL.fold("info", false, true);      // on a small screen the panel is over the board
    if (res.shown) PL.intoView();
  }
  function checksHtml() {
    var again = '<div class="row"><button type="button" class="btn" data-l="check">' + ic("check") + "Check again</button></div>";
    if (lesson.locked) return '<section class="checks"><div class="body"><p>This is the answer. Go back to your own board to check it.</p><div class="row"><button type="button" class="btn" data-l="mine">Back to my board</button></div></div></section>';
    if (!res) return '<section class="checks"><div class="body"><p class="sum">Not checked yet.</p><p>' + (task === "points" ? "Place the test points and choose each reading." : "Place everything.") + ' Then pick <b>Check my board</b>.</p></div></section>';
    if (res.stale) return '<section class="checks"><div class="body"><p class="sum">You have changed the board.</p>' + (res.ok ? "" : "<p>Last time: " + esc(res.shown ? res.text : res.hint) + "</p>") + again + "</div></section>";
    if (res.ok) return '<section class="checks"><div class="okbox">' + ic("ok") + '<div><p class="sum">' + RIGHT[task] + "</p><p>" + (task === "points" ? SAY.rightPoints : "The wiring is safe, and it matches the diagram.") + '</p></div></div>' + whyHtml() + '<div class="body"><div class="row">' + onward() + "</div></div></section>";
    return '<section class="checks"><div class="lprob">' + ic("warn") + '<div><p class="sum">' + (res.key === "left" ? "Not finished yet" : "One thing to fix") + "</p><p>" + esc(res.shown ? res.text : res.hint) + "</p></div></div>" +
      '<div class="body"><p>' + (res.key === "left" ? (task === "points" ? "Finish it, then check again." : "Place the rest, then check again.") : res.shown ? "Fix it, then check again." : "Fix it, then check again. Still stuck? The next check shows you where it is.") + "</p>" + again + "</div></section>";
  }

  /* ------------------------------------------------------------ the Task panel */
  function whyHtml() { return '<div class="body"><h3 class="sub3">Why this works</h3>' + (task === "points" ? [POINTS[cur.id].why] : cur.y.why || []).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>"; }
  function onward() {
    if (nextOf()) return '<button type="button" class="btn primary" data-l="next">Next ' + (task === "convert" ? "circuit" : "question") + "</button>";
    var t = TASKS[TASKS.map(function (x) { return x[0]; }).indexOf(task) + 1];
    return t && task !== "convert" ? '<button type="button" class="btn primary" data-l="go" data-v="' + t[0] + '">Go to ' + t[1] + "</button>"
                : '<a class="btn primary" href="' + SAY.plan + '">Now plan your own board</a>';
  }
  function figure() {
    var d = SBD.learn.diagram(cur.q);
    return '<figure class="lckt"><svg class="sbd-circ" viewBox="' + d.x + " 0 " + d.w + " " + d.h + '" role="img" aria-label="Circuit diagram: ' + esc(cur.title) + '">' + d.body + '</svg><button type="button" class="lbig" data-l="big" aria-label="Make the diagram bigger" title="Make it bigger">' + ic("big") + "</button></figure>";
  }
  function big() {
    var box = $("bigckt"); box.querySelector("h2").textContent = cur.title;
    box.querySelector("div").innerHTML = $("info").querySelector(".sbd-circ").outerHTML; box.showModal();
  }
  /* the pin-out from the data sheet pupils have in the exam, for the chip on this board */
  var SHEETS = { "7404": "7404-not", "7408": "7408-and", "7432": "7432-or", "555": "555", "741": "741" }, sheetOpen = false;
  function sheet() {
    var c = SBD.learn.project(cur.q, cur.y).boards[0].parts.filter(function (p) { return p.id === "IC1"; })[0]; if (!c) return "";
    return '<details class="lsheet"' + (sheetOpen ? " open" : "") + "><summary>Data sheet for IC1 (" + esc(c.value) + ')</summary><img src="/assets/electronics/sqa-datasheet-2026-' + SHEETS[c.value] + '.png" alt="Pins of the ' + esc(c.value) + ', from the data sheet"></details>';
  }
  function taskHtml() {
    if (task !== "convert") return questionHtml();
    if (exam) return '<section class="ltask"><div class="body">' + testHead() + (looking ? testFoot() : "") + figure() +
      (looking ? marksHtml(exam.r) : (cur.y.ask || []).map(function (t, i) { return (i ? "<p>" : '<p class="ldo">') + esc(t) + "</p>"; }).join("") + sheet() + testFoot()) + "</div></section>";
    return '<section class="ltask"><div class="body"><label class="lpick"><span>Circuit</span><select id="lrn-q">' + LIST.map(function (e, i) {
        return '<option value="' + e.id + '"' + (e === cur ? " selected" : "") + ">" + (i + 1) + ". " + esc(e.title) + (isDone(e.id) ? " (done)" : "") + "</option>"; }).join("") + "</select></label>" +
      figure() +
      (cur.y.ask || []).map(function (t, i) { return (i ? "<p>" : '<p class="ldo">') + esc(t) + "</p>"; }).join("") + sheet() + "</div>" + (lesson.locked ? whyHtml() : "") +
      '<div class="body"><div class="row">' + (lesson.locked ? '<button type="button" class="btn" data-l="mine">Back to my board</button>' : '<button type="button" class="btn" data-l="answer">Show the answer</button>') +
      (isDone(cur.id) ? onward() : "") + '</div>' + SAY.hand + "</div></section>";
  }

  /* ------------------------------------------------------------ moving between circuits and the answer */
  var mine = null, last = "";
  function fresh() {
    return { app: "board-planner", v: 1, title: cur.title, name: "", boardType: BREAD ? "breadboard" : "stripboard", supply: null, strips: [], wires: [], netNames: {},
             boards: [{ name: "Board 1", size: { tracks: cur.y.size[0], holes: cur.y.size[1] }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }] };
  }
  /* saved work is only used if it still fits this circuit: its board size and its components */
  function saved() {
    var p = exam ? exam.work : store.work[cur.id], f = fresh(), ids = {}; rows.forEach(function (r) { ids[r.id] = 1; if (r.with) ids[r.with] = 1; });
    try {
      var b = p.boards[0];
      if (p.boards.length !== 1 || b.size.tracks !== cur.y.size[0] || b.size.holes !== cur.y.size[1]) return f;
      if (!b.parts.concat(b.offBoard).every(function (x) { return ids[x.id]; }) || SBD.project.build(copy(p)).errors.length) return f;
      return copy(p);
    } catch (e) { return f; }
  }
  function open(id, ex) {
    into(ex); task = "convert"; it = null; ans = null; store.task = exam ? "test" : task; document.body.setAttribute("data-task", task);
    cur = LIST.filter(function (e) { return e.id === id; })[0] || LIST[0];
    if (!exam) store.at = cur.id;
    lesson.locked = looking ? OVER : ""; mine = null; res = null;
    setParts(cur); last = "";
    var p = saved(); last = JSON.stringify(p); PL.state.marks = null; PL.state.ptab = "task"; PL.setProject(p); save();
  }
  function answer() {
    var s = PL.state; mine = { proj: JSON.stringify(s.proj), undo: s.undo, redo: s.redo };
    lesson.locked = looking ? "This is a board that gets every mark." : "This is the answer. Your own board is kept."; s.marks = null; s.ptab = "task"; PL.setProject(worked(task === "points"));
  }
  function back() {
    var k = mine; mine = null; lesson.locked = looking ? OVER : ""; PL.state.marks = null; PL.state.ptab = "task"; PL.setProject(JSON.parse(k.proj));
    PL.state.undo = k.undo; PL.state.redo = k.redo; PL.hint();
  }
  function clear() {
    if (lesson.locked) { PL.say(lesson.locked); return; }
    PL.state.sel = null; PL.state.tool = null;
    if (task === "points") { if (PL.apply(function (p) { if (!p.boards[0].testpoints.length) return "There are no test points."; p.boards[0].testpoints = []; })) PL.say("The test points are gone. Undo brings them back.", true); return; }
    if (PL.apply(function (p) { var b = p.boards[0]; if (!b.parts.length && !b.offBoard.length && !b.links.length && !b.cuts.length && !b.testpoints.length) return "The board is empty.";
      p.supply = null; p.netNames = {}; b.parts = []; b.offBoard = []; b.links = []; b.cuts = []; b.testpoints = []; })) PL.say("The board is clear. Undo brings it back.", true);
  }

  /* ------------------------------------------------------------ Trace, Fault-finder, Reverse and Test points
     One finished board and one question.  Trace has two choices, so an answer ends it.  In the others the first
     wrong answer gets a hint and the second shows the answer. */
  var task = "convert", it = null, ans = null, KINDS = BREAD ? window.LEARN_KINDS_BB : window.LEARN_KINDS;
  var SETS = { trace: BREAD ? window.LEARN_TRACE_BB : window.LEARN_TRACE, fault: BREAD ? window.LEARN_FAULTS_BB : window.LEARN_FAULTS, reverse: BREAD ? window.LEARN_REVERSE_BB : window.LEARN_REVERSE,
               points: Object.keys(POINTS).map(function (id) { return { id: "tp-" + id, on: id }; }) };
  var RIGHT = { convert: "This is the right circuit.", points: "The test points are right." };
  function tick(id) { if (!isDone(id)) store.done.push(id); save(); badge(); }
  /* The Layout Reader badge: one right in each of the five tasks.  Tasks passed on the page before this one still count. */
  function badge() {
    if (!window.Progress) return;
    var had = []; try { had = JSON.parse(localStorage.getItem(BREAD ? "el-sbd-prog-bread-learn" : "el-sbd-prog-learn") || "[]"); } catch (e) { /* damaged: count this page only */ }
    if (!Array.isArray(had)) had = [];
    window.Progress.record(BREAD ? "sbd-bl" : "sbd-lp", TASKS.slice(0, 5).filter(function (t) {
      return had.indexOf(t[0]) >= 0 || (t[0] === "convert" ? LIST : SETS[t[0]]).some(function (x) { return isDone(x.id); }); }).length, 5);
  }
  window.addEventListener("DOMContentLoaded", badge);
  function nextOf() { var l = it ? SETS[task] : LIST; return l[l.indexOf(it || cur) + 1]; }
  function go(t) { if (t === "test") testHome(); else if (t === "convert") open(store.at); else ask(t, store.was[t]); }
  function worked(points) {
    var p = SBD.learn.project(cur.q, cur.y), b = p.boards[0];
    if (!points) b.testpoints = [];
    else if (task === "points") { var m = SBD.project.build(copy(p)), k = POINTS[cur.id].read;
      b.testpoints.forEach(function (t) { Object.keys(k).forEach(function (pin) { if (m.netAt(1, t.at).i === m.netOf(pin).i) t.desc = String(k[pin]); }); }); }
    return p;
  }
  function ask(t, id, ex) {
    into(ex); task = t; it = SETS[t].filter(function (x) { return x.id === id; })[0] || SETS[t][0];
    cur = LIST.filter(function (e) { return e.id === it.on; })[0];
    if (exam) store.task = "test"; else { store.task = t; store.was[t] = it.id; }
    mine = null; res = null; ans = { tries: 0, out: [], picks: exam && exam.picks || [], boxes: exam && exam.boxes || [], last: exam && exam.a };
    document.body.setAttribute("data-task", t);
    lesson.locked = looking ? OVER : t === "points" ? "" : "The board does not change in this task.";
    setParts(cur); var p = worked(t === "fault");
    if (it.edit) it.edit(p.boards[0]);
    if (t === "points") try { var w = (exam ? exam.work : store.work[it.id]).boards[0].testpoints; if (w.every(function (x) { return typeof x.at === "string" && typeof x.id === "string"; })) { var trial = copy(p); trial.boards[0].testpoints = copy(w); if (!SBD.project.build(copy(trial)).errors.length) p = trial; } } catch (e) { /* nothing kept */ }
    last = JSON.stringify(p); PL.state.ptab = "task"; PL.state.marks = t === "trace" ? [it.a, it.b] : ans.picks.length ? ans.picks.slice() : null; PL.setProject(p);
    if (t === "reverse") ans.key = SBD.learn.reverse(it, PL.state.model);
    if (looking && t !== "points") finish(exam.r.got === exam.r.of, true);
    PL.render(true); save();
  }
  function askWords() {
    return task === "trace" ? SAY.joinedQ(it.a, it.b) : task === "fault" ? "Find the fault on this board." : task === "reverse" ? (ans.key || { ask: "" }).ask : POINTS[cur.id].ask;
  }
  /* the line above the board */
  function line() {
    if (task === "test") return "";
    if (task === "convert") return lesson.locked;
    var s = PL.state.sel;
    if (task === "points") return lesson.locked || (s ? "" : SAY.tpLine);
    if (ans.over) return ans.right ? "Right." : "This is the answer.";
    if (task === "fault") return s ? "" : SAY.faultLine;
    if (exam && ans.picks.length === 2) return SAY.probes(ans.picks);
    if (it.type === "probe") return ans.picks.length ? "First probe: " + SAY.hole(ans.picks[0]) + ". Pick a hole for the second probe." : "Pick a hole for the first probe.";
    return askWords();
  }
  /* a hole on the board was picked: true if this task has dealt with it */
  function pick(h) {
    if (task === "test") return true;
    if (task === "convert" || task === "points") return false;
    var s = PL.state, n;
    if (task === "fault" && !ans.over) { s.sel = { t: "track", ref: h }; s.msg = ""; PL.hint(); PL.overlay(); return true; }
    if (task !== "reverse" || it.type !== "probe" || ans.over) return true;
    if (s.proj.boards[0].cuts.indexOf(h) >= 0) { PL.say("The track is cut at " + h + ". Pick another hole."); return true; }
    if (exam && ans.picks.length === 2) ans.picks = [];
    if (ans.picks[0] === h) { PL.say("Pick a different hole for the second probe."); return true; }
    ans.picks.push(h); s.marks = ans.picks.slice(); ans.note = ""; s.msg = "";
    if (exam) { exam.picks = ans.picks.slice(); saveTest(); }
    else if (ans.picks.length === 2) {
      n = ans.picks.map(function (r) { var x = s.model.netAt(1, r); return x ? x.i : -1; });
      if (n.slice().sort().join() === ans.key.nets.slice().sort().join()) finish(true);
      else { ans.picks = []; miss(n[0] === n[1] && n[0] !== -1 ? SAY.same + it.of + "." : "One probe is not on a leg of " + it.of + "." + SAY.off); }
    }
    PL.render(true); return true;
  }
  function miss(why) {
    ans.tries++; ans.note = why; PL.state.marks = null;
    if (ans.tries > 1) finish(false); else PL.say("Not right yet. Read the hint, then try again.");
  }
  function finish(right, shown) {
    var s = PL.state; if (!exam && task === "trace") { howOpen = false; store.how = "read"; } ans.over = true; ans.right = right; ans.shown = !!shown; s.sel = null; s.msg = "";
    if (task === "trace") { s.marks = [it.a, it.b]; s.sel = { t: "track", ref: it.a }; }
    else if (task === "fault") s.marks = it.at;
    else if (it.type === "probe") s.marks = right ? ans.picks.slice() : ans.key.right;
    else { s.marks = [ans.key.at]; s.sel = { t: "track", ref: ans.key.at }; }
    if (right && !exam) tick(it.id);
    PL.render(true);
  }
  function choose(v) {
    if (ans.over) return;
    ans.last = v;
    if (exam) { exam.a = v; saveTest(); PL.render(true); return; }
    if (task === "trace") return finish((v === "yes") === it.joined);
    if (task === "fault") { if (v === it.is) return finish(true); ans.out.push(v); miss(KINDS[v][1]); }
    else { if (ans.key.right.indexOf(v) >= 0) return finish(true); ans.out.push(v); miss("Start at " + SAY.hole(ans.key.at) + SAY.toPin); }
    PL.render(true);
  }
  function tickBox(v) { var i = ans.boxes.indexOf(v); if (i < 0) ans.boxes.push(v); else ans.boxes.splice(i, 1); ans.note = ""; if (exam) { exam.boxes = ans.boxes.slice(); saveTest(); } PL.render(true); }
  function sum() {
    if (!ans.boxes.length) { PL.say("Choose one or more components first."); return; }
    if (ans.boxes.slice().sort().join() === ans.key.right.slice().sort().join()) return finish(true);
    var extra = ans.boxes.some(function (x) { return ans.key.right.indexOf(x) < 0; });
    miss((extra ? "One you chose is not joined to it. " : "There are more. ") + "Start at " + SAY.hole(ans.key.at) + SAY.toRail);
    PL.render(true);
  }
  /* Test points: is there one on each output asked for, and is each reading right? */
  /* the place a reading belongs to, in words */
  function pointAt(p, low) { var w = (POINTS[cur.id].where || {})[p] || "pin " + p.split(".")[1] + " of IC1"; return low ? w : w.charAt(0).toUpperCase() + w.slice(1); }
  function pointProblem() {
    var m = PL.state.model, k = POINTS[cur.id].read, want = Object.keys(k), tps = PL.state.proj.boards[0].testpoints;
    var on = function (t) { var n = m.netAt(1, t.at); return want.filter(function (p) { return n && m.netOf(p).i === n.i; })[0]; }, say = function (p) { return pointAt(p, true); }, bad;
    if (!tps.length) return { key: "left", shown: true, text: "There are no test points yet." };
    bad = tps.filter(function (t) { return !on(t); })[0];
    if (bad) return { key: "tp|" + bad.at, hint: SAY.tpHint + (POINTS[cur.id].hint || "Look for the output pin on the data sheet."), text: SAY.tpWrong(bad.id, bad.at) + say(want.filter(function (p) { return !tps.some(function (t) { return on(t) === p; }); })[0] || want[0]) + ".", tp: bad.id };
    bad = want.filter(function (p) { return !tps.some(function (t) { return on(t) === p; }); })[0];
    if (bad) return { key: "no|" + bad, hint: "One test point is missing. Read the question again.", text: "There is no test point on " + say(bad) + ".", pair: [bad] };
    bad = tps.filter(function (t) { return t.desc !== "0" && t.desc !== "1"; })[0];
    if (bad) return { key: "left", shown: true, text: "Choose logic 0 or logic 1 for " + bad.id + "." };
    bad = tps.filter(function (t) { return +t.desc !== k[on(t)]; })[0];
    if (bad) return { key: "read|" + bad.id, hint: "A reading is wrong. Follow each test point to what it joins.", text: "The reading for " + bad.id + " is wrong. It is on " + say(on(bad)) + ".", tp: bad.id };
    return null;
  }
  /* ------------------------------------------------------------ Test yourself
     Quick questions from the other tasks, then boards to plan.  Nothing is marked until Finish.  The questions, the
     answers and the marks are kept in store.test, so a test can be left and picked up again.
     exam = the question on the screen; looking = the test is finished and this is a look back at it. */
  var exam = null, looking = false, asking = false, mode = "", OVER = "The test is finished. This is your answer.", ORDER = ["trace", "fault", "reverse", "points"];
  var NAME = { trace: "Trace", fault: "Fault-finder", reverse: "Reverse", points: "Test points", convert: "Convert" };
  function into(ex) { exam = ex || null; if (!ex) looking = false; asking = false; mode = ""; $("ltest").hidden = true; document.body.classList.toggle("lexam", !!ex); document.body.classList.toggle("llook", looking); }
  function goodTest(t) {
    try { return t && t.qs.length && t.qs.every(function (x) { return x.t === "convert" ? LIST.some(function (e) { return e.id === x.id; }) : SETS[x.t].some(function (e) { return e.id === x.id; }); }) && (!t.done || t.qs.every(function (x) { return x.r && x.r.of; })) ? (t.qs[t.at] || (t.at = 0), t) : null; }
    catch (e) { return null; }
  }
  function mix(a) { a = a.slice(); for (var i = a.length - 1, j, x; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  var hasChip = function (e) { return e.y.parts.some(function (s) { return / dip-/.test(s); }); };
  /* A board to plan is never one that a quick question shows finished.  A long test plans one circuit without a chip and one with. */
  function choose4(len) {
    var all = mix(LIST), plans = len === "long" ? [all.filter(function (e) { return !hasChip(e); })[0], all.filter(hasChip)[0]] : all.slice(0, 1), n = len === "long" ? 8 : 5, got = [], round = 0;
    var pool = {}; ORDER.forEach(function (t) { pool[t] = mix(SETS[t].filter(function (x) { return !plans.some(function (e) { return e.id === x.on; }); })); });
    while (got.length < n && round++ < 9) mix(ORDER).sort(function (a, b) { return round > 1 && len !== "long" ? 0 : ORDER.indexOf(a) - ORDER.indexOf(b); }).forEach(function (t) { if (got.length < n && pool[t].length) got.push({ t: t, id: pool[t].pop().id }); });
    got.sort(function (a, b) { return ORDER.indexOf(a.t) - ORDER.indexOf(b.t); });
    return got.concat(plans.map(function (e) { return { t: "convert", id: e.id }; }));
  }
  function begin(len, qs) { store.test = { len: len, qs: qs || choose4(len), at: 0, done: false }; testTouched = true; looking = false; testQ(0); }
  function testQ(i, look) {
    var x = store.test.qs[i]; store.test.at = i; looking = !!look; if (!look && !rereading) testTouched = true;
    if (x.t === "convert") open(x.id, x); else ask(x.t, x.id, x);
  }
  function testHome() { var t = store.test; if (t && !t.done) testQ(t.at); else screen(t ? "end" : "start"); }
  function item(x) { return x.t === "convert" ? LIST.filter(function (e) { return e.id === x.id; })[0] : SETS[x.t].filter(function (e) { return e.id === x.id; })[0]; }
  function outOf(x) { var i = item(x); return x.t === "convert" ? (hasChip(i) ? 10 : 6) : x.t === "points" || i.type === "probe" ? 2 : 1; }
  function blank(x) {
    if (x.t === "convert") return !x.work || !x.work.boards[0].parts.concat(x.work.boards[0].offBoard).length;
    if (x.t === "points") return !x.work || !x.work.boards[0].testpoints.length;
    var i = item(x); return i.type === "probe" ? !(x.picks || []).length : i.type === "rail" ? !(x.boxes || []).length : !x.a;
  }
  var many = function (n, one) { return n + " " + one + (n === 1 ? "" : "s"); };
  function testHead() { var n = store.test.at, r = exam.r; return '<p class="lqn"><b>Question ' + (n + 1) + "</b><span>" + (looking ? r.got + " out of " + r.of : many(outOf(exam), "mark")) + "</span></p>"; }
  function testFoot() {
    var t = store.test, n = t.at, end = t.qs.length - 1, b = function (l, v, words, first) { return '<button type="button" class="btn' + (first ? " primary" : "") + '" data-l="' + l + '" data-v="' + v + '">' + words + "</button>"; };
    if (looking) return '<div class="row">' + (task === "convert" ? (mine ? b("mine", "", "Show my board") : b("answer", "", "Show the answer")) : "") + b("results", "", "Back to results", true) + "</div>";
    if (asking) { var gaps = t.qs.map(function (x, i) { return blank(x) ? i : -1; }).filter(function (i) { return i >= 0; });
      return '<div class="lfb">' + ic("warn") + '<div><p class="sum">Finish the test?</p><p>' + (gaps.length ? (gaps.length === 1 ? "Question " + (gaps[0] + 1) + " has" : "Questions " + gaps.map(function (i) { return i + 1; }).join(", ").replace(/, (\d+)$/, " and $1") + " have") + " no answer. " : "") + "You cannot change an answer after this.</p></div></div>" +
        '<div class="row">' + b("finish", "", "Finish", !gaps.length) + (gaps.length ? b("at", gaps[0], "Go to question " + (gaps[0] + 1), true) : b("stay", "", "Keep going")) + "</div>"; }
    return '<div class="row lnav">' + (n ? b("at", n - 1, "Back") : "") + (n < end ? b("at", n + 1, "Next", true) : "") + b("stop", "", "Finish", n === end) + "</div>";
  }
  /* what a plan's marks say, by the row and the reason that SBD.learn.mark gives */
  var MARK = {
    supply: { right: "The supply leads are on the right tracks.", swapped: "The supply leads are swapped. Red goes to +5 V and black goes to 0 V.", loose: "A supply lead is on the wrong track.", none: "The bench supply is not on the board." },
    chip: { right: "The chip goes across the tracks.", along: "The chip lies along the tracks. Its two rows of pins go on opposite sides of the cuts.", turned: "The chip is the wrong way round. Look at its notch.", none: "The chip is not on the board." },
    cuts: { right: "Every track under the chip is cut.", uncut: "A track under the chip is not cut.", none: "This mark needs the chip across the tracks." },
    inputs: { right: "The pull-down resistors and the spare inputs are right.", pull: "A pull-down resistor is missing or on the wrong track.", spare: "A spare input is joined to nothing. Join it to 0 V.", output: "A spare input is joined to an output. Join it to 0 V.", none: "The chip has no inputs on the board yet." },
    safe: { right: "The board is safe to switch on.", "else": "Nothing else on the board could be damaged.", danger: "Do not switch this board on. It could damage a component.", none: "This mark needs every component on the board." }
  };
  if (BREAD) {
    MARK.supply.right = "The supply leads are right."; MARK.supply.loose = "A supply lead is in the wrong place.";
    MARK.chip.right = "The chip goes across the centre channel."; MARK.chip.along = "The chip is not across the centre channel. One row of pins goes in row e and the other in row f.";
    MARK.rails = { right: "Every rail you use is joined to the supply.", unfed: "A rail you use is not joined to the supply.", off: "The supply leads are not both in rails.", empty: "Nothing takes the supply from the rails to the board.", none: "This mark needs the chip on the board." };
    MARK.inputs.pull = "A pull-down resistor is missing or in the wrong column."; delete MARK.cuts;
  }
  function marksHtml(r) {
    var uncut = r.rows.some(function (x) { return x.key === "cuts" && x.why === "uncut"; });
    return '<ul class="lmarks">' + r.rows.map(function (x) { var off = uncut && x.key === "safe" && x.why !== "danger" && x.why !== "none"; return "<li" + (off ? ' class="off"' : "") + ">" + ic(off ? "warn" : x.got === x.of ? "ok" : "l2") + "<span>" + esc(x.key === "joins" ? (uncut ? "With the tracks cut, " : "") + x.why[0] + " of " + x.why[1] + " connections " + (uncut ? "would be" : x.why[0] === 1 ? "is" : "are") + " right." : off ? "Do not switch this board on until the tracks are cut." : MARK[x.key][x.why]) + "</span><b>" + x.got + "<i>/</i>" + x.of + "</b></li>"; }).join("") + "</ul>" +
      (r.fix ? '<p><b>First thing to fix:</b> ' + esc(r.fix) + "</p>" : "");
  }
  function markOne(x) {
    var i = item(x), of = outOf(x), m, k, r = { of: of, got: 0 }, say = function (a) { return a && a.length ? a.join(" and ") : "No answer"; };
    if (x.t === "convert") {
      open(x.id, x); m = SBD.learn.mark(cur.q, cur.y, PL.state.proj); k = null;
      try { k = findProblem(); } catch (e) { /* the marks stand without the line on what to fix */ }
      return { got: m.got, of: m.of, rows: m.rows, fix: k ? k.text : "" };
    }
    ask(x.t, x.id, x);
    if (x.t === "trace") { r.got = x.a === (i.joined ? "yes" : "no") ? 1 : 0; r.yours = x.a ? (x.a === "yes" ? "Joined" : "Not joined") : say(); r.right = i.joined ? "Joined" : "Not joined"; r.why = i.why; }
    else if (x.t === "fault") { r.got = x.a === i.is ? 1 : 0; r.yours = x.a ? KINDS[x.a][0] : say(); r.right = KINDS[i.is][0]; r.why = i.why; }
    else if (x.t === "points") {
      var key = POINTS[cur.id], pins = Object.keys(key.read), tps = PL.state.proj.boards[0].testpoints; m = PL.state.model;
      var on = function (t) { var n = m.netAt(1, t.at); return pins.filter(function (p) { return n && m.netOf(p).i === n.i; })[0]; };
      var each = pins.every(function (p) { return tps.some(function (t) { return on(t) === p; }); });
      if (each && tps.every(on)) r.got++;                                              // one mark for the place, one for the reading
      if (each && tps.filter(on).every(function (t) { return +t.desc === key.read[on(t)] && t.desc !== ""; })) r.got++;
      r.yours = tps.length ? tps.map(function (t) { return t.id + " in " + SAY.hole(t.at) + (t.desc === "0" || t.desc === "1" ? ", logic " + t.desc : ", no reading"); }).join(". ") : say();
      r.right = pins.map(function (p) { return pointAt(p) + ", logic " + key.read[p]; }).join(". "); r.why = key.why;
    } else {
      k = ans.key; r.why = k.why;
      if (i.type === "probe") {
        var want = k.nets.slice(); (x.picks || []).forEach(function (h) { var n = PL.state.model.netAt(1, h), j = n ? want.indexOf(n.i) : -1; if (j >= 0) { want.splice(j, 1); r.got++; } });
        r.yours = x.picks && x.picks.length ? SAY.holes(x.picks) : say(); r.right = SAY.oneEach(k.right[0], k.right[1]);
      } else if (i.type === "pin") { r.got = k.right.indexOf(x.a) >= 0 ? 1 : 0; r.yours = x.a || say(); r.right = k.right[0]; }
      else { r.got = (x.boxes || []).slice().sort().join() === k.right.slice().sort().join() ? 1 : 0; r.yours = (x.boxes || []).join(", ") || say(); r.right = k.right.join(", "); }
      r.ask = k.ask;
    }
    return r;
  }
  function finishTest() {
    var t = store.test; looking = false;
    t.qs.forEach(function (x) { x.r = markOne(x); }); t.done = true; t.at = 0; testTouched = true; screen("end");
  }
  function total(t) { return t.qs.reduce(function (a, x) { return [a[0] + x.r.got, a[1] + x.r.of]; }, [0, 0]); }
  function score(t) { var a = total(t); return a[0] + " out of " + a[1]; }
  function weakest(t) {
    var by = {}; t.qs.forEach(function (x) { var a = by[x.t] = by[x.t] || [0, 0]; a[0] += x.r.got; a[1] += x.r.of; });
    return Object.keys(by).filter(function (k) { return by[k][0] < by[k][1]; }).sort(function (a, b) { return by[a][0] / by[a][1] - by[b][0] / by[b][1]; })[0];
  }
  function practise(t) { var x = store.test.qs.filter(function (q) { return q.t === t && q.r.got < q.r.of; })[0]; if (t === "convert") open(x.id); else ask(t, x.id); }
  /* the start and the results: a page of their own over the board, which is locked under it */
  function low(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  function screen(which) {
    into(null); cur = cur || LIST[0]; task = "test"; it = null; ans = null; mine = null; res = null; mode = which; store.task = "test"; document.body.setAttribute("data-task", "test");
    lesson.locked = "Choose a test first."; PL.state.marks = null; PL.state.ptab = "task"; setParts(cur); PL.setProject(worked()); save();
    var t = store.test, h, w, page = $("ltest");
    if (which === "start") h = '<h2 tabindex="-1">Test yourself</h2><p>Answer the quick questions. ' + SAY.start + ' Your marks and the answers are at the end.</p><div class="lstart">' +
      [["short", "Short test", "About 10 minutes", "5 quick questions and 1 board to plan"], ["long", "Long test", "About 20 minutes", "8 quick questions and 2 boards to plan"]].map(function (x) {
        return '<button type="button" data-l="begin" data-v="' + x[0] + '"><b>' + x[1] + "</b><span>" + x[2] + "</span><span>" + x[3] + "</span></button>"; }).join("") + "</div><p class=\"lsmall\">Your score stays on this device.</p>";
    else { w = weakest(t); h = '<h2 tabindex="-1">Your result: ' + score(t) + "</h2><p>" + (w ? "Practise <b>" + NAME[w] + "</b> next. It has your lowest score." : "You got every mark.") + '</p><div class="row">' +
      (w ? '<button type="button" class="btn primary" data-l="weak" data-v="' + w + '">Practise ' + NAME[w] + "</button>" : '<a class="btn primary" href="' + SAY.plan + '">Now plan your own board</a>') + '<button type="button" class="btn" data-l="fresh">Start a new test</button></div><ol class="lres">' +
      t.qs.map(function (x, i) { var r = x.r, e = item(x), head = x.t === "convert" ? "Plan: " + e.title : NAME[x.t] + ": " + (x.t === "trace" ? low(SAY.joinedQ(e.a, e.b)) : x.t === "fault" ? "find the fault" : x.t === "points" ? LIST.filter(function (l) { return l.id === e.on; })[0].title : low(r.ask));
        return '<li class="' + (r.got === r.of ? "full" : "") + '"><h3><span>' + (i + 1) + ". " + esc(head) + "</span><b>" + r.got + " out of " + r.of + "</b></h3>" +
          (r.rows ? marksHtml(r) : "<p><b>Your answer:</b> " + esc(r.yours) + "</p>" + (r.got === r.of ? "" : "<p><b>Right answer:</b> " + esc(r.right) + "</p>") + "<p>" + esc(r.why) + "</p>") +
          '<button type="button" class="btn" data-l="look" data-v="' + i + '">See the board<span class="vh"> for question ' + (i + 1) + "</span></button></li>"; }).join("") + "</ol>"; }
    page.innerHTML = sub('<div class="lpage">' + h + "</div>"); page.hidden = false; page.scrollTop = 0; PL.render(true);
  }
  function reading(id, v) { PL.apply(function (p) { p.boards[0].testpoints.forEach(function (t) { if (t.id === id) t.desc = v; }); }); }
  function named(x, i) {
    var e = LIST.filter(function (l) { return l.id === x.on; })[0];
    return (i + 1) + ". " + (task === "trace" ? x.title : task === "fault" ? "Fault " + (i + 1) : task === "points" ? e.title : x.type === "probe" ? "Voltage across " + x.of : x.type === "rail" ? "Joined to " + (x.of === "+" ? "+5 V" : "0 V") : "Input " + x.of);
  }
  function opts(list, verb, one) {
    return '<div class="lopts' + (one || task === "reverse" ? " two" : "") + '" role="group" aria-label="Choices">' + list.map(function (o) {
      var hit = ans.over && (one ? (o[0] === "yes") === it.joined : task === "fault" ? o[0] === it.is : ans.key.right.indexOf(o[0]) >= 0), on = verb === "box" ? ans.boxes.indexOf(o[0]) >= 0 : ans.last === o[0], no = ans.out.indexOf(o[0]) >= 0 || (ans.over && on && !hit);
      if (ans.over && !one && !hit && !no) return "";               // answered: the reason needs the room
      return '<button type="button" data-l="' + verb + '" data-v="' + esc(o[0]) + '" aria-pressed="' + on + '" class="' + (hit ? "yes" : no ? "no" : "") + '"' + (ans.over || no ? " disabled" : "") + "><span>" + esc(o[1]) + "</span>" +
        (hit ? ic("check") + '<span class="vh">Right answer</span>' : no ? ic("x") + '<span class="vh">Not right</span>' : "") + "</button>"; }).join("") + "</div>";
  }
  /* How the holes are joined, over the first question only.  It is open until the pupil folds it or answers. */
  var howOpen = false, howPicture = "";
  function howJoined() {
    if (!howPicture) {
      var p = SBD.learn.project(cur.q, cur.y), b = p.boards[0], P = SBD.projectRender.P, y = SBD.project.boardFor("breadboard", 14, 63).rowY;
      ["parts", "links", "offBoard", "testpoints"].forEach(function (k) { b[k] = []; });
      var at = function (c, r) { return [(c - 1) * P, y[r] * P]; }, mark = "#1d5fa5";
      var ring = function (a, z) { var w = P * 0.52; return '<rect x="' + (a[0] - w) + '" y="' + (a[1] - w) + '" width="' + (z[0] - a[0] + 2 * w) + '" height="' + (z[1] - a[1] + 2 * w) + '" rx="' + w + '" fill="' + mark + '" fill-opacity=".16" stroke="' + mark + '" stroke-width="4"/>'; };
      var tag = function (q, t) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="17" fill="' + mark + '"/><text x="' + q[0] + '" y="' + (q[1] + 9) + '" text-anchor="middle" font-size="25" font-weight="700" fill="#fff" style="font-size:25px">' + t + "</text>"; };
      var gap = (y[6] + y[7]) / 2 * P;
      howPicture = SBD.projectRender.board(SBD.project.build(p), 1, { scale: 1 }).svg.replace(/^<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -30 560 402" role="img"><title>Part of a breadboard. 1: one half-column of five holes, ringed. 2: the gap between the two halves. 3: one long rail, ringed.</title>')
        .replace(/<\/svg>$/, ring(at(6, 2), at(6, 6)) + ring(at(1, 0), [600, 0]) + '<path d="M -36 ' + gap + ' H 520" stroke="' + mark + '" stroke-width="4" stroke-dasharray="12 8"/>' +
          tag([at(6, 2)[0] + 40, at(6, 4)[1]], 1) + tag([at(12, 0)[0], gap], 2) + tag([at(15, 0)[0], 0], 3) + "</svg>");
    }
    return '<details class="lsheet lhow"' + (howOpen ? " open" : "") + '><summary>How a breadboard is joined</summary><div class="lhowin"><div class="lhowpic">' + howPicture + "</div><ol><li>The five holes in a half-column are joined.</li><li>The centre gap separates the two halves.</li><li>Each long rail is joined along its length.</li></ol></div></details>";
  }
  function questionHtml() {
    var h = '<section class="ltask"><div class="body lqa">' + (exam ? testHead() : '<label class="lpick"><span>' + (task === "points" ? "Board" : "Question") + '</span><select id="lrn-q">' + SETS[task].map(function (x, i) {
      return '<option value="' + x.id + '"' + (x === it ? " selected" : "") + ">" + esc(named(x, i)) + (isDone(x.id) ? " (done)" : "") + "</option>"; }).join("") + "</select></label>"), k;
    if (task === "fault" || task === "points") h += figure();
    if (BREAD && !exam && task === "trace" && it === SETS.trace[0]) h += howJoined();
    h += '<div class="lq"><p class="ldo">' + esc(askWords()) + "</p>";
    if (task === "trace") h += "<p>" + SAY.trace + "</p>" + opts([["yes", "Joined"], ["no", "Not joined"]], "pick", true);
    if (task === "fault") { k = it.not.slice(); k.splice((it.id.charCodeAt(it.id.length - 1) * 3) % 4, 0, it.is); h += opts(k.map(function (x) { return [x, KINDS[x][0]]; }), "pick"); }
    if (task === "reverse" && ans.key) {
      if (it.type === "probe") h += ans.over ? "" : "<p>" + SAY.anyHole + "</p>";
      else if (it.type === "pin") h += opts(ans.key.options.map(function (x) { return [x, x]; }), "pick");
      else h += "<p>Choose all of them.</p>" + opts(ans.key.options.map(function (x) { return [x, x]; }), "box") + (ans.over || exam ? "" : '<div class="row"><button type="button" class="btn primary" data-l="sum">Check</button></div>');
    }
    if (task === "points") {
      var tps = PL.state.proj.boards[0].testpoints;
      h += "<p>Then choose " + (Object.keys(POINTS[cur.id].read).length > 1 ? "each" : "its") + " reading when " + esc(POINTS[cur.id].given).replace(/ = /g, "&nbsp;=&nbsp;") + ".</p>" + tps.map(function (t) {
        return '<div class="lread" role="group" aria-label="Reading at ' + esc(t.id) + '"><b>' + esc(t.id) + "</b>" + ["0", "1"].map(function (v) {
          return '<button type="button" data-l="read" data-tp="' + esc(t.id) + '" data-v="' + v + '" aria-pressed="' + (t.desc === v) + '"' + (lesson.locked ? " disabled" : "") + ">Logic " + v + "</button>"; }).join("") + "</div>"; }).join("");
      if (exam) return h + (looking ? '<div class="lfb ' + (exam.r.got === exam.r.of ? "good" : "") + '">' + ic(exam.r.got === exam.r.of ? "ok" : "warn") + '<div><p class="sum">' + esc(exam.r.right) + "</p><p>" + esc(exam.r.why) + "</p></div></div>" : "") + sheet() + testFoot() + "</div></div></section>";
      h += (lesson.locked ? "<p>" + esc(POINTS[cur.id].why) + "</p>" : "") + sheet() + '<div class="row">' + (lesson.locked ? '<button type="button" class="btn" data-l="mine">Back to my board</button>' : '<button type="button" class="btn" data-l="answer">Show the answer</button>') + (isDone(it.id) ? onward() : "") + "</div>";
      return h + "</div></div></section>";
    }
    if (ans.over) h += '<div class="lfb ' + (ans.right ? "good" : "") + '">' + ic(ans.right ? "ok" : "warn") + '<div><p class="sum">' + (ans.right ? "Right." : ans.shown ? "The answer" : task === "trace" ? "Not right." : "This is the answer.") + "</p><p>" + esc(it.why || ans.key.why) + "</p></div></div>";
    else if (ans.note) h += '<div class="lfb">' + ic("warn") + '<div><p class="sum">Not right yet</p><p>' + esc(ans.note) + "</p></div></div>";
    if (task === "fault" || it.type === "pin") h += sheet();
    if (exam) return h + testFoot() + "</div></div></section>";
    return h + '<div class="row">' + (ans.over ? (ans.right ? "" : '<button type="button" class="btn" data-l="retry">Try again</button>') + onward() : '<button type="button" class="btn" data-l="show">Show the answer</button>') + "</div></div></div></section>";
  }

  var lesson = window.PL_LESSON = {
    locked: "",
    words: sub,
    draw: function (svg) { return svg.replace(/>Voutput</g, '>V<tspan dy="3" font-size="75%">output</tspan><'); },
    palette: palette,
    panel: function (tab) { return task === "test" ? "" : exam ? taskHtml() : tab === "checks" ? checksHtml() : taskHtml(); },
    tabs: function () { return TASKS.map(function (t) { var on = t[0] === (exam ? "test" : task);
      return '<button type="button" role="tab" id="lrn-' + t[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '"><span class="tn">' + t[1] + "</span></button>"; }).join(""); },
    status: function () { if (exam || task === "test") return '<span class="ttl">' + (looking || (mode === "end" && store.test) ? score(store.test) : exam ? "Question " + (store.test.at + 1) + " of " + store.test.qs.length : "") + "</span>";
      var l = task === "convert" ? LIST : SETS[task];
      return '<span class="ttl">' + l.filter(function (e) { return isDone(e.id); }).length + " of " + l.length + (task === "convert" ? " circuits" : task === "points" ? " boards" : " questions") + " done" + (unsaved ? ", not saved" : "") + "</span>"; },
    line: line, pick: pick,
    veto: function (p) {                                         // Test points: the board is finished, so only the test points can change
      if (task !== "points") return "";
      var bare = function (x) { return JSON.stringify([x.boards[0].parts, x.boards[0].links.map(function (l) { return [l.a, l.b, l.colour]; }), x.boards[0].cuts, x.boards[0].offBoard]); };
      return bare(p) === bare(PL.state.proj) ? "" : "This board is finished. Only the test points can change.";
    },
    changed: function (p) {
      if (lesson.locked || !cur || (task !== "convert" && task !== "points")) return;
      var j = JSON.stringify(p); if (j === last) return;
      last = j; if (exam) { exam.work = copy(p); testTouched = true; } else { touched[it ? it.id : cur.id] = 1; store.work[it ? it.id : cur.id] = copy(p); } if (res) res.stale = true; save();
    },
    check: check,
    click: function (el) {
      var b = el.closest("[data-l]"); if (!b) return;
      if (b.dataset.l === "big") { big(); return; }
      ({ check: check, answer: answer, mine: back, next: function () { var n = nextOf(); if (it) ask(task, n.id); else open(n.id); }, go: function () { go(b.dataset.v); },
         pick: function () { choose(b.dataset.v); }, box: function () { tickBox(b.dataset.v); }, sum: sum, show: function () { finish(false, true); }, retry: function () { ask(task, it.id); },
         read: function () { reading(b.dataset.tp, b.dataset.v); }, begin: function () { begin(b.dataset.v); }, at: function () { testQ(+b.dataset.v, looking); }, stop: function () { asking = true; PL.render(true); },
         stay: function () { asking = false; PL.render(true); }, finish: finishTest, results: function () { screen("end"); }, fresh: function () { screen("start"); }, look: function () { testQ(+b.dataset.v, true); }, weak: function () { practise(b.dataset.v); } })[b.dataset.l]();
      if (task === "test") { $("ltest").scrollTop = 0; $("ltest").querySelector("h2").focus({ preventScroll: true }); return; }
      if (b.closest("#ltest")) { PL.seeInfo(); $("infopanel").scrollTop = 0; var f = $("info").querySelector("[data-l]:not([disabled]),select"); if (f) f.focus({ preventScroll: true }); return; }
      var same = '[data-l="' + b.dataset.l + '"]' + (b.dataset.v ? '[data-v="' + b.dataset.v + '"]' : "") + (b.dataset.tp ? '[data-tp="' + b.dataset.tp + '"]' : ""), at = $("info");
      var again = at.querySelector(same + ":not([disabled])") || at.querySelector('.btn.primary[data-l]') || at.querySelector("[data-l]:not([disabled])"); if (again) again.focus({ preventScroll: true });
      if (/^(next|go|answer|mine|retry|check|at|stop|stay)$/.test(b.dataset.l)) $("infopanel").scrollTop = 0;
      else { var fb = at.querySelector(".lfb"); if (fb) fb.scrollIntoView({ block: "nearest" }); }
    },
    start: function (pl) {
      PL = pl; load(); howOpen = !store.how;
      window.addEventListener("storage", function (e) { if (e.key === KEY) reread(); });
      window.addEventListener("pageshow", function (e) { if (e.persisted) reread(); });
      $("info").addEventListener("change", function (e) { if (e.target.id === "lrn-q") { if (it) ask(task, e.target.value); else open(e.target.value); $("lrn-q").focus(); } });
      $("info").addEventListener("toggle", function (e) { if (e.target.className === "lsheet") sheetOpen = e.target.open; if (e.target.className === "lsheet lhow") { howOpen = e.target.open; if (!howOpen && !store.how) { store.how = "read"; save(); } } }, true);
      // the board is under the start and the results, so its keys do nothing there
      window.addEventListener("keydown", function (e) { if (task === "test" && e.key !== "Escape" && !e.target.closest(".howto,dialog") && !(e.target.closest("#tabs") && /^(Arrow|Enter$| $)/.test(e.key))) e.stopImmediatePropagation(); }, true);
      $("ltest").addEventListener("click", function (e) { lesson.click(e.target); });
      $("tabs").addEventListener("click", function (e) { var b = e.target.closest("[role=tab]"); if (b && b.id.slice(4) !== (exam ? "test" : task)) { go(b.id.slice(4)); $(b.id).focus(); } });
      $("bigckt").addEventListener("click", function (e) { if (e.target === $("bigckt") || e.target.closest("button")) $("bigckt").close(); });
      $("clearbtn").addEventListener("click", clear);
      go(SETS[store.task] || store.task === "convert" || store.task === "test" ? store.task : "trace");
    }
  };
  window.LEARN = { begin: begin, testQ: testQ, finishTest: finishTest, marksWords: MARK, kinds: KIND, open: open, ask: ask, go: go, sets: SETS, pointProblem: pointProblem, reply: function () { return ans; }, findProblem: findProblem, list: LIST, store: function () { return store; } };      // for the tests
})();
