/* Learn Stripboard (classes/electronics/learn-stripboard.html).

   The board, the tools and the keys are the Stripboard Planner's own (board-planner.js).  This file is the lesson it
   reads from window.PL_LESSON: which circuit, which components, the Task and Checks panel, and "is it the right
   circuit?".  Load order: stripboard.js, stripboard-project.js, stripboard-learn.js, board-planner-parts.js,
   this file, board-planner.js.

   Circuits come from questions.js and learn-boards.js.  Answers are worked out from the board, never typed in. */
(function () {
  "use strict";
  var SBD = window.SBD, $ = function (id) { return document.getElementById(id); }, PL = null;
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };

  /* V output is written with its subscript wherever a pupil reads it; the ID is plain Voutput */
  var sub = function (html) { return html.replace(/>[^<]+/g, function (t) { return t.replace(/\bVoutput\b/g, "V<sub>output</sub>"); }); };

  var TASKS = [["trace", "Trace"], ["convert", "Convert"], ["fault", "Fault-finder"], ["reverse", "Reverse"], ["points", "Test points"]];
  var LIST = window.QUESTIONS.map(function (q) {                  // easy to hard
    var id = q.id, y = window.LEARN_BOARDS[id];
    return { id: id, y: y, q: SBD.learn.question(q, y), title: y.title || q.title };
  });

  /* ------------------------------------------------------------ saved work
     A key of its own.  The planner's projects are never read or written here. */
  var KEY = "el-sbd-learn-v1", OLD = "el-sbd-v1", store = { v: 1, at: null, task: null, was: {}, done: [], work: {} };
  function load() {
    var raw = null, old = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* damaged: start clean */ }
    if (raw && raw.v === 1) {
      if (Array.isArray(raw.done)) store.done = raw.done.filter(function (x) { return typeof x === "string"; });
      if (raw.work && typeof raw.work === "object") store.work = raw.work;
      if (raw.was && typeof raw.was === "object") store.was = raw.was;
      store.at = raw.at; store.task = raw.task; return;
    }
    try { old = JSON.parse(localStorage.getItem(OLD) || "null"); } catch (e) { /* no ticks to carry over */ }
    if (old && Array.isArray(old.done)) store.done = old.done.filter(function (x) { return typeof x === "string"; });      // circuits finished on the page before this one
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: the work lasts for this visit */ } }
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
    C3: "A capacitor is the wrong way round. Look for its stripe (\u2212 leg).",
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
    C33: "One track cut is in the wrong place. Look at the +5 V and 0 V tracks.",
    joined: "Two connections are joined, but the diagram keeps them separate. Look for a track or link that joins too much.",
    apart: "One connection in the diagram is not on your board. Follow each line in the diagram and find its track."
  };
  var res = null;
  /* the pair to talk about: the one whose legs are in most of the faults, as that is the leg in the wrong place */
  function worst(list) {
    var n = {}; list.forEach(function (p) { p.forEach(function (x) { n[x] = (n[x] || 0) + 1; }); });
    return list.slice().sort(function (a, b) { return Math.max(n[b[0]], n[b[1]]) - Math.max(n[a[0]], n[a[1]]) || n[b[0]] + n[b[1]] - n[a[0]] - n[a[1]]; })[0];
  }
  function leg(id) { return (id.indexOf("PSU1.") === 0 ? "the " + (id.slice(-1) === "+" ? "+" : "\u2212") + " lead of the supply" : (/ pad$/.test(PL.pinWords(id)) ? "the " : "") + PL.pinWords(id).replace(/ pad$/, " wire")) + " in hole " + PL.state.model.pins[id].ref; }
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var JOIN = "Put both on one track, or add a link wire.";
  function alone(id) { var n = PL.state.model.netOf(id); return !n || n.pins.length < 2; }
  function findProblem() {
    var m = PL.state.model, t = SBD.learn.match(cur.q, cur.y, m), on = placed();
    var left = rows.filter(function (r) { return !on[r.id]; });
    if (left.length) return { key: "left", shown: true, text: "Still to place: " + left.map(function (r) { return r.name; }).join(", ") + "." };
    var msgs = SBD.project.check(m).messages.filter(function (x) { return x.level < 4 && !(x.code === "C20" && /^TB/.test(x.part)); }), bad = msgs.filter(function (x) { return x.level < 3; })[0];
    var plain = function (x) { return x.text.replace(/ \(board 1\)/g, "").replace(/ on board 1\b/g, ""); };
    var of = function (x) { return { key: x.key, hint: KIND[x.code] || plain(x), text: plain(x), at: x }; }, pair;
    if (bad && bad.code === "C9") {                       // here the circuit is known, so say what the leg should join
      pair = worst(t.apart.filter(function (p) { return p.some(function (id) { return id.split(".")[0] === bad.part && alone(id); }); }));
      if (pair) { if (!(pair[0].split(".")[0] === bad.part && alone(pair[0]))) pair = [pair[1], pair[0]];
        return { key: "C9|" + pair[0], hint: KIND.C9, text: cap(leg(pair[0])) + " is joined to nothing. In the diagram it joins " + leg(pair[1]) + ". " + JOIN, pair: pair }; }
    }
    if (bad) return of(bad);
    if (t.joined.length) { pair = worst(t.joined); return { key: "joined|" + pair.join(), hint: KIND.joined, text: cap(leg(pair[0])) + " is joined to " + leg(pair[1]) + ". In the diagram they are separate. Move one of them to another track.", pair: pair }; }
    if (t.apart.length) { pair = worst(t.apart); return { key: "apart|" + pair.join(), hint: KIND.apart, text: cap(leg(pair[0])) + " is not joined to " + leg(pair[1]) + ". In the diagram they are joined. " + JOIN, pair: pair }; }
    return msgs.length ? of(msgs[0]) : null;
  }
  function point(p) {
    var s = PL.state, b = s.proj.boards[0], x = p.at, li = -1;
    s.sel = null; s.marks = null;
    if (p.tp) { s.sel = { t: "tp", id: p.tp }; return; }
    if (p.pair) s.marks = p.pair.map(function (id) { return s.model.pins[id].ref; });
    else if (x) {
      if (x.link) b.links.forEach(function (l, i) { if (l.a === x.link.a && l.b === x.link.b) li = i; });
      s.sel = x.part && b.parts.some(function (q) { return q.id === x.part; }) ? { t: "part", id: x.part } : x.part && b.offBoard.some(function (q) { return q.id === x.part; }) ? { t: "off", id: x.part } :
        li >= 0 ? { t: "link", i: li } : x.cut ? { t: "cut", ref: x.cut } : null;
    }
  }
  function check() {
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
    PL.say(res.ok ? RIGHT[task] : small ? (res.shown ? res.text : res.hint) : res.key === "left" ? (pts ? "Finish the test points, then check again." : "Place the rest, then check again.") : res.shown ? "It is marked on the board." : "One thing to fix. Read the hint in Checks.", true);
    if (small && !res.ok) PL.fold("info", false, true);      // on a small screen the panel is over the board
    if (res.shown) PL.intoView();
  }
  function checksHtml() {
    var again = '<div class="row"><button type="button" class="btn" data-l="check">' + ic("check") + "Check again</button></div>";
    if (lesson.locked) return '<section class="checks"><div class="body"><p>This is the answer. Go back to your own board to check it.</p><div class="row"><button type="button" class="btn" data-l="mine">Back to my board</button></div></div></section>';
    if (!res) return '<section class="checks"><div class="body"><p class="sum">Not checked yet.</p><p>' + (task === "points" ? "Place the test points and choose each reading." : "Place everything.") + ' Then pick <b>Check my board</b>.</p></div></section>';
    if (res.stale) return '<section class="checks"><div class="body"><p class="sum">You have changed the board.</p>' + (res.ok ? "" : "<p>Last time: " + esc(res.shown ? res.text : res.hint) + "</p>") + again + "</div></section>";
    if (res.ok) return '<section class="checks"><div class="okbox">' + ic("ok") + '<div><p class="sum">' + RIGHT[task] + "</p><p>" + (task === "points" ? "Each one is on the right track, with the right reading." : "The wiring is safe, and it matches the diagram.") + '</p></div></div>' + whyHtml() + '<div class="body"><div class="row">' + onward() + "</div></div></section>";
    return '<section class="checks"><div class="lprob">' + ic("warn") + '<div><p class="sum">' + (res.key === "left" ? "Not finished yet" : "One thing to fix") + "</p><p>" + esc(res.shown ? res.text : res.hint) + "</p></div></div>" +
      '<div class="body"><p>' + (res.key === "left" ? (task === "points" ? "Finish it, then check again." : "Place the rest, then check again.") : res.shown ? "Fix it, then check again." : "Fix it, then check again. Still stuck? The next check shows you where it is.") + "</p>" + again + "</div></section>";
  }

  /* ------------------------------------------------------------ the Task panel */
  function whyHtml() { return '<div class="body"><h3 class="sub3">Why this works</h3>' + (task === "points" ? [window.LEARN_POINTS[cur.id].why] : cur.y.why || []).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>"; }
  function onward() {
    if (nextOf()) return '<button type="button" class="btn primary" data-l="next">Next ' + (task === "convert" ? "circuit" : "question") + "</button>";
    var t = TASKS[TASKS.map(function (x) { return x[0]; }).indexOf(task) + 1];
    return t && task !== "convert" ? '<button type="button" class="btn primary" data-l="go" data-v="' + t[0] + '">Go to ' + t[1] + "</button>"
                : '<a class="btn primary" href="/classes/electronics/board-planner-beta.html">Now plan your own board</a>';
  }
  function figure() {
    var d = SBD.learn.diagram(cur.q);
    return '<figure class="lckt"><svg class="sbd-circ" viewBox="' + d.x + " 0 " + d.w + " " + d.h + '" role="img" aria-label="Circuit diagram: ' + esc(cur.title) + '">' + d.body + '</svg><button type="button" class="lbig" data-l="big" aria-label="Make the diagram bigger" title="Make it bigger">' + ic("plus") + "</button></figure>";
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
    return '<section class="ltask"><div class="body"><label class="lpick"><span>Circuit</span><select id="lrn-q">' + LIST.map(function (e, i) {
        return '<option value="' + e.id + '"' + (e === cur ? " selected" : "") + ">" + (i + 1) + ". " + esc(e.title) + (isDone(e.id) ? " (done)" : "") + "</option>"; }).join("") + "</select></label>" +
      figure() +
      (cur.y.ask || []).map(function (t, i) { return (i ? "<p>" : '<p class="ldo">') + esc(t) + "</p>"; }).join("") + sheet() + "</div>" + (lesson.locked ? whyHtml() : "") +
      '<div class="body"><div class="row">' + (lesson.locked ? '<button type="button" class="btn" data-l="mine">Back to my board</button>' : '<button type="button" class="btn" data-l="answer">Show the answer</button>') +
      (isDone(cur.id) ? onward() : "") + '</div><p class="lhand">For your practical activity, draw your final layout by hand.</p></div></section>';
  }

  /* ------------------------------------------------------------ moving between circuits and the answer */
  var mine = null, last = "";
  function fresh() {
    return { app: "board-planner", v: 1, title: cur.title, name: "", boardType: "stripboard", supply: null, strips: [], wires: [], netNames: {},
             boards: [{ name: "Board 1", size: { tracks: cur.y.size[0], holes: cur.y.size[1] }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }] };
  }
  /* saved work is only used if it still fits this circuit: its board size and its components */
  function saved() {
    var p = store.work[cur.id], f = fresh(), ids = {}; rows.forEach(function (r) { ids[r.id] = 1; if (r.with) ids[r.with] = 1; });
    try {
      var b = p.boards[0];
      if (p.boards.length !== 1 || b.size.tracks !== cur.y.size[0] || b.size.holes !== cur.y.size[1]) return f;
      if (!b.parts.concat(b.offBoard).every(function (x) { return ids[x.id]; }) || SBD.project.build(copy(p)).errors.length) return f;
      return copy(p);
    } catch (e) { return f; }
  }
  function open(id) {
    task = "convert"; it = null; ans = null; store.task = task; document.body.setAttribute("data-task", task);
    cur = LIST.filter(function (e) { return e.id === id; })[0] || LIST[0];
    store.at = cur.id; lesson.locked = ""; mine = null; res = null;
    setParts(cur); last = "";
    var p = saved(); last = JSON.stringify(p); PL.state.marks = null; PL.state.ptab = "task"; PL.setProject(p); save();
  }
  function answer() {
    var s = PL.state; mine = { proj: JSON.stringify(s.proj), undo: s.undo, redo: s.redo };
    lesson.locked = "This is the answer. Your own board is kept."; s.marks = null; s.ptab = "task"; PL.setProject(worked(task === "points"));
  }
  function back() {
    var k = mine; mine = null; lesson.locked = ""; PL.state.marks = null; PL.state.ptab = "task"; PL.setProject(JSON.parse(k.proj));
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
  var task = "convert", it = null, ans = null, KINDS = window.LEARN_KINDS;
  var SETS = { trace: window.LEARN_TRACE, fault: window.LEARN_FAULTS, reverse: window.LEARN_REVERSE,
               points: Object.keys(window.LEARN_POINTS).map(function (id) { return { id: "tp-" + id, on: id }; }) };
  var RIGHT = { convert: "This is the right circuit.", points: "The test points are right." };
  function tick(id) { if (!isDone(id)) store.done.push(id); save(); }
  function nextOf() { var l = it ? SETS[task] : LIST; return l[l.indexOf(it || cur) + 1]; }
  function go(t) { if (t === "convert") open(store.at); else ask(t, store.was[t]); }
  function worked(points) {
    var p = SBD.learn.project(cur.q, cur.y), b = p.boards[0];
    if (!points) b.testpoints = [];
    else if (task === "points") { var m = SBD.project.build(copy(p)), k = window.LEARN_POINTS[cur.id].read;
      b.testpoints.forEach(function (t) { Object.keys(k).forEach(function (pin) { if (m.netAt(1, t.at).i === m.netOf(pin).i) t.desc = String(k[pin]); }); }); }
    return p;
  }
  function ask(t, id) {
    task = t; it = SETS[t].filter(function (x) { return x.id === id; })[0] || SETS[t][0];
    cur = LIST.filter(function (e) { return e.id === it.on; })[0];
    store.task = t; store.was[t] = it.id; mine = null; res = null; ans = { tries: 0, out: [], picks: [], boxes: [] };
    document.body.setAttribute("data-task", t);
    lesson.locked = t === "points" ? "" : "The board does not change in this task.";
    setParts(cur); var p = worked(t === "fault");
    if (it.edit) it.edit(p.boards[0]);
    if (t === "points") try { var w = store.work[it.id].boards[0].testpoints; if (w.every(function (x) { return typeof x.at === "string" && typeof x.id === "string"; })) { var trial = copy(p); trial.boards[0].testpoints = copy(w); if (!SBD.project.build(copy(trial)).errors.length) p = trial; } } catch (e) { /* nothing kept */ }
    last = JSON.stringify(p); PL.state.ptab = "task"; PL.state.marks = t === "trace" ? [it.a, it.b] : null; PL.setProject(p);
    if (t === "reverse") ans.key = SBD.learn.reverse(it, PL.state.model);
    PL.render(true); save();
  }
  function askWords() {
    return task === "trace" ? "Are holes " + it.a + " and " + it.b + " joined?" : task === "fault" ? "Find the fault on this board." : task === "reverse" ? (ans.key || { ask: "" }).ask : window.LEARN_POINTS[cur.id].ask;
  }
  /* the line above the board */
  function line() {
    if (task === "convert") return lesson.locked;
    var s = PL.state.sel;
    if (task === "points") return lesson.locked || (s ? "" : "Pick Test point. Then pick an empty hole on the track.");
    if (ans.over) return ans.right ? "Right." : "This is the answer.";
    if (task === "fault") return s ? "" : "Pick a track to see what it joins.";
    if (it.type === "probe") return ans.picks.length ? "First probe: hole " + ans.picks[0] + ". Pick a hole for the second probe." : "Pick a hole for the first probe.";
    return askWords();
  }
  /* a hole on the board was picked: true if this task has dealt with it */
  function pick(h) {
    if (task === "convert" || task === "points") return false;
    var s = PL.state, n;
    if (task === "fault" && !ans.over) { s.sel = { t: "track", ref: h }; s.msg = ""; PL.hint(); PL.overlay(); return true; }
    if (task !== "reverse" || it.type !== "probe" || ans.over) return true;
    if (s.proj.boards[0].cuts.indexOf(h) >= 0) { PL.say("The track is cut at " + h + ". Pick another hole."); return true; }
    ans.picks.push(h); s.marks = ans.picks.slice(); ans.note = ""; s.msg = "";
    if (ans.picks.length === 2) {
      n = ans.picks.map(function (r) { var x = s.model.netAt(1, r); return x ? x.i : -1; });
      if (n.slice().sort().join() === ans.key.nets.slice().sort().join()) finish(true);
      else { ans.picks = []; miss(n[0] === n[1] && n[0] !== -1 ? "Both probes are on the same connection, so the meter reads 0 V. Put one probe on the track of each leg of " + it.of + "." : "One probe is not on a leg of " + it.of + ". Find its two legs. Then follow the track from each one."); }
    }
    PL.render(true); return true;
  }
  function miss(why) {
    ans.tries++; ans.note = why; PL.state.marks = null;
    if (ans.tries > 1) finish(false); else PL.say("Not right yet. Read the hint, then try again.");
  }
  function finish(right, shown) {
    var s = PL.state; ans.over = true; ans.right = right; ans.shown = !!shown; s.sel = null; s.msg = "";
    if (task === "trace") { s.marks = [it.a, it.b]; s.sel = { t: "track", ref: it.a }; }
    else if (task === "fault") s.marks = it.at;
    else if (it.type === "probe") s.marks = right ? ans.picks.slice() : ans.key.right;
    else { s.marks = [ans.key.at]; s.sel = { t: "track", ref: ans.key.at }; }
    if (right) tick(it.id);
    PL.render(true);
  }
  function choose(v) {
    if (ans.over) return;
    ans.last = v;
    if (task === "trace") return finish((v === "yes") === it.joined);
    if (task === "fault") { if (v === it.is) return finish(true); ans.out.push(v); miss(KINDS[v][1]); }
    else { if (ans.key.right.indexOf(v) >= 0) return finish(true); ans.out.push(v); miss("Start at hole " + ans.key.at + ". Follow the track to IC1. Then read the pin number."); }
    PL.render(true);
  }
  function tickBox(v) { var i = ans.boxes.indexOf(v); if (i < 0) ans.boxes.push(v); else ans.boxes.splice(i, 1); ans.note = ""; PL.render(true); }
  function sum() {
    if (!ans.boxes.length) { PL.say("Choose one or more components first."); return; }
    if (ans.boxes.slice().sort().join() === ans.key.right.slice().sort().join()) return finish(true);
    var extra = ans.boxes.some(function (x) { return ans.key.right.indexOf(x) < 0; });
    miss((extra ? "One you chose is not joined to it. " : "There are more. ") + "Start at hole " + ans.key.at + ". Follow the track, then each link wire on it.");
    PL.render(true);
  }
  /* Test points: is there one on each output asked for, and is each reading right? */
  function pointProblem() {
    var m = PL.state.model, k = window.LEARN_POINTS[cur.id].read, want = Object.keys(k), tps = PL.state.proj.boards[0].testpoints;
    var on = function (t) { var n = m.netAt(1, t.at); return want.filter(function (p) { return n && m.netOf(p).i === n.i; })[0]; }, say = function (p) { return "pin " + p.split(".")[1] + " of IC1"; }, bad;
    if (!tps.length) return { key: "left", shown: true, text: "There are no test points yet." };
    bad = tps.filter(function (t) { return !on(t); })[0];
    if (bad) return { key: "tp|" + bad.at, hint: "One test point is on the wrong track. Look for the output pin on the data sheet.", text: bad.id + " in hole " + bad.at + " is on the wrong track. Move it to the track of " + say(want.filter(function (p) { return !tps.some(function (t) { return on(t) === p; }); })[0] || want[0]) + ".", tp: bad.id };
    bad = want.filter(function (p) { return !tps.some(function (t) { return on(t) === p; }); })[0];
    if (bad) return { key: "no|" + bad, hint: "One test point is missing. Read the question again.", text: "There is no test point on " + say(bad) + ".", pair: [bad] };
    bad = tps.filter(function (t) { return t.desc !== "0" && t.desc !== "1"; })[0];
    if (bad) return { key: "left", shown: true, text: "Choose logic 0 or logic 1 for " + bad.id + "." };
    bad = tps.filter(function (t) { return +t.desc !== k[on(t)]; })[0];
    if (bad) return { key: "read|" + bad.id, hint: "One reading is wrong. Work out each output from the inputs.", text: "The reading for " + bad.id + " is wrong. It is on " + say(on(bad)) + ".", tp: bad.id };
    return null;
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
  function questionHtml() {
    var h = '<section class="ltask"><div class="body lqa"><label class="lpick"><span>' + (task === "points" ? "Board" : "Question") + '</span><select id="lrn-q">' + SETS[task].map(function (x, i) {
      return '<option value="' + x.id + '"' + (x === it ? " selected" : "") + ">" + esc(named(x, i)) + (isDone(x.id) ? " (done)" : "") + "</option>"; }).join("") + "</select></label>", k;
    if (task === "fault" || task === "points") h += figure();
    h += '<div class="lq"><p class="ldo">' + esc(askWords()) + "</p>";
    if (task === "trace") h += "<p>Follow the tracks and link wires. A component does not join two holes.</p>" + opts([["yes", "Joined"], ["no", "Not joined"]], "pick", true);
    if (task === "fault") { k = it.not.slice(); k.splice((it.id.charCodeAt(it.id.length - 1) * 3) % 4, 0, it.is); h += opts(k.map(function (x) { return [x, KINDS[x][0]]; }), "pick"); }
    if (task === "reverse" && ans.key) {
      if (it.type === "probe") h += ans.over ? "" : "<p>Pick them on the board. Any hole on the right track counts.</p>";
      else if (it.type === "pin") h += opts(ans.key.options.map(function (x) { return [x, x]; }), "pick");
      else h += "<p>Choose all of them.</p>" + opts(ans.key.options.map(function (x) { return [x, x]; }), "box") + (ans.over ? "" : '<div class="row"><button type="button" class="btn primary" data-l="sum">Check</button></div>');
    }
    if (task === "points") {
      var tps = PL.state.proj.boards[0].testpoints;
      h += "<p>Then choose its reading when " + esc(window.LEARN_POINTS[cur.id].given).replace(/ = /g, "&nbsp;=&nbsp;") + ".</p>" + tps.map(function (t) {
        return '<div class="lread" role="group" aria-label="Reading at ' + esc(t.id) + '"><b>' + esc(t.id) + "</b>" + ["0", "1"].map(function (v) {
          return '<button type="button" data-l="read" data-tp="' + esc(t.id) + '" data-v="' + v + '" aria-pressed="' + (t.desc === v) + '"' + (lesson.locked ? " disabled" : "") + ">Logic " + v + "</button>"; }).join("") + "</div>"; }).join("");
      h += (lesson.locked ? "<p>" + esc(window.LEARN_POINTS[cur.id].why) + "</p>" : "") + sheet() + '<div class="row">' + (lesson.locked ? '<button type="button" class="btn" data-l="mine">Back to my board</button>' : '<button type="button" class="btn" data-l="answer">Show the answer</button>') + (isDone(it.id) ? onward() : "") + "</div>";
      return h + "</div></div></section>";
    }
    if (ans.over) h += '<div class="lfb ' + (ans.right ? "good" : "") + '">' + ic(ans.right ? "ok" : "warn") + '<div><p class="sum">' + (ans.right ? "Right." : ans.shown ? "The answer" : task === "trace" ? "Not right." : "This is the answer.") + "</p><p>" + esc(it.why || ans.key.why) + "</p></div></div>";
    else if (ans.note) h += '<div class="lfb">' + ic("warn") + '<div><p class="sum">Not right yet</p><p>' + esc(ans.note) + "</p></div></div>";
    if (task === "fault" || it.type === "pin") h += sheet();
    return h + '<div class="row">' + (ans.over ? (ans.right ? "" : '<button type="button" class="btn" data-l="retry">Try again</button>') + onward() : '<button type="button" class="btn" data-l="show">Show the answer</button>') + "</div></div></div></section>";
  }

  var lesson = window.PL_LESSON = {
    locked: "",
    words: sub,
    draw: function (svg) { return svg.replace(/>Voutput</g, '>V<tspan dy="3" font-size="75%">output</tspan><'); },
    palette: palette,
    panel: function (tab) { return tab === "checks" ? checksHtml() : taskHtml(); },
    tabs: function () { return TASKS.map(function (t) { var on = t[0] === task;
      return '<button type="button" role="tab" id="lrn-' + t[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '"><span class="tn">' + t[1] + "</span></button>"; }).join(""); },
    status: function () { var l = task === "convert" ? LIST : SETS[task];
      return '<span class="ttl">' + l.filter(function (e) { return isDone(e.id); }).length + " of " + l.length + (task === "convert" ? " circuits" : task === "points" ? " boards" : " questions") + " done</span>"; },
    line: line, pick: pick,
    veto: function (p) {                                         // Test points: the board is finished, so only the test points can change
      if (task !== "points") return "";
      var bare = function (x) { return JSON.stringify([x.boards[0].parts, x.boards[0].links.map(function (l) { return [l.a, l.b, l.colour]; }), x.boards[0].cuts, x.boards[0].offBoard]); };
      return bare(p) === bare(PL.state.proj) ? "" : "This board is finished. Only the test points can change.";
    },
    changed: function (p) {
      if (lesson.locked || !cur || (task !== "convert" && task !== "points")) return;
      var j = JSON.stringify(p); if (j === last) return;
      last = j; store.work[it ? it.id : cur.id] = copy(p); if (res) res.stale = true; save();
    },
    check: check,
    click: function (el) {
      var b = el.closest("[data-l]"); if (!b) return;
      if (b.dataset.l === "big") { big(); return; }
      ({ check: check, answer: answer, mine: back, next: function () { var n = nextOf(); if (it) ask(task, n.id); else open(n.id); }, go: function () { go(b.dataset.v); },
         pick: function () { choose(b.dataset.v); }, box: function () { tickBox(b.dataset.v); }, sum: sum, show: function () { finish(false, true); }, retry: function () { ask(task, it.id); },
         read: function () { reading(b.dataset.tp, b.dataset.v); } })[b.dataset.l]();
      var same = '[data-l="' + b.dataset.l + '"]' + (b.dataset.v ? '[data-v="' + b.dataset.v + '"]' : "") + (b.dataset.tp ? '[data-tp="' + b.dataset.tp + '"]' : ""), at = $("info");
      var again = at.querySelector(same + ":not([disabled])") || at.querySelector('.btn.primary[data-l]') || at.querySelector("[data-l]:not([disabled])"); if (again) again.focus({ preventScroll: true });
      if (/^(next|go|answer|mine|retry|check)$/.test(b.dataset.l)) $("infopanel").scrollTop = 0;
      else { var fb = at.querySelector(".lfb"); if (fb) fb.scrollIntoView({ block: "nearest" }); }
    },
    start: function (pl) {
      PL = pl; load();
      $("info").addEventListener("change", function (e) { if (e.target.id === "lrn-q") { if (it) ask(task, e.target.value); else open(e.target.value); $("lrn-q").focus(); } });
      $("info").addEventListener("toggle", function (e) { if (e.target.className === "lsheet") sheetOpen = e.target.open; }, true);
      $("tabs").addEventListener("click", function (e) { var b = e.target.closest("[role=tab]"); if (b && b.id.slice(4) !== task) { go(b.id.slice(4)); $(b.id).focus(); } });
      $("bigckt").addEventListener("click", function (e) { if (e.target === $("bigckt") || e.target.closest("button")) $("bigckt").close(); });
      $("clearbtn").addEventListener("click", clear);
      go(SETS[store.task] || store.task === "convert" ? store.task : "trace");
    }
  };
  window.LEARN = { kinds: KIND, open: open, ask: ask, go: go, sets: SETS, pointProblem: pointProblem, reply: function () { return ans; }, findProblem: findProblem, list: LIST, store: function () { return store; } };      // for the tests
})();
