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

  var READY = ["led-resistor", "ldr-divider"];        // the circuits on the page so far, easy to hard
  var TASKS = [["trace", "Trace"], ["convert", "Convert"], ["fault", "Fault-finder"], ["reverse", "Reverse"], ["points", "Test points"]], OPEN = ["convert"];
  var LIST = READY.map(function (id) {
    var y = window.LEARN_BOARDS[id], q = window.QUESTIONS.filter(function (x) { return x.id === id; })[0];
    return { id: id, y: y, q: SBD.learn.question(q, y), title: y.title || q.title };
  });

  /* ------------------------------------------------------------ saved work
     A key of its own.  The planner's projects are never read or written here. */
  var KEY = "el-sbd-learn-v1", OLD = "el-sbd-v1", store = { v: 1, at: null, done: [], work: {} };
  function load() {
    var raw = null, old = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* damaged: start clean */ }
    if (raw && raw.v === 1) {
      if (Array.isArray(raw.done)) store.done = raw.done.filter(function (x) { return typeof x === "string"; });
      if (raw.work && typeof raw.work === "object") store.work = raw.work;
      store.at = raw.at; return;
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
  var SYMS = { Resistor: "res", LED: "led", LDR: "ldr", Thermistor: "ther", "Wire pad": "x-pad", "Bench supply": "x-supply" };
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
      var c = fromCat(p), t = copy(c.t), pad = c.pad === "wire", about = pad ? "Output wire" : c.name;
      t.value = p.value;
      PARTS[p.id] = { pre: c.pre, id: p.id, pad: c.pad, types: [t], say: p.id + (pad ? ", the output wire" : "") };
      rows.push({ key: p.id, id: p.id, sym: SYMS[c.name] || "", name: p.id, note: about + (p.value && !pad && c.name !== "LDR" ? ", " + p.value.replace(" 5 mm", "").replace(/ /g, "\u00a0") : "") });
    });
  }
  function placed() {
    var o = {}, b = PL.state.proj.boards[0];
    b.parts.concat(b.offBoard).forEach(function (x) { o[x.id] = 1; });
    return o;
  }
  function palette() {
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
    var msgs = SBD.project.check(m).messages.filter(function (x) { return x.level < 4; }), bad = msgs.filter(function (x) { return x.level < 3; })[0];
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
    if (p.pair) s.marks = p.pair.map(function (id) { return s.model.pins[id].ref; });
    else if (x) {
      if (x.link) b.links.forEach(function (l, i) { if (l.a === x.link.a && l.b === x.link.b) li = i; });
      s.sel = x.part && b.parts.some(function (q) { return q.id === x.part; }) ? { t: "part", id: x.part } : x.part && b.offBoard.some(function (q) { return q.id === x.part; }) ? { t: "off", id: x.part } :
        li >= 0 ? { t: "link", i: li } : x.cut ? { t: "cut", ref: x.cut } : null;
    }
  }
  function check() {
    if (lesson.locked) { PL.say(lesson.locked); return; }
    var s = PL.state, was = res, p = findProblem();
    s.tool = null; s.side = "top"; s.sel = null; s.marks = null; s.ptab = "checks";
    if (!p) {
      res = { ok: true }; if (!isDone(cur.id)) store.done.push(cur.id); save();
    } else {
      res = p; if (was && was.key === p.key) p.shown = true;
      if (p.shown) point(p);
    }
    PL.seeInfo(); PL.render(false);
    var small = window.innerWidth < 1100;
    PL.say(res.ok ? "This is the right circuit." : small ? (res.shown ? res.text : res.hint) : res.key === "left" ? "Place the rest, then check again." : res.shown ? "It is marked on the board." : "One thing to fix. Read the hint in Checks.", true);
    if (small && !res.ok) PL.fold("info", false, true);      // on a small screen the panel is over the board
    if (res.shown) PL.intoView();
  }
  function checksHtml() {
    var again = '<div class="row"><button type="button" class="btn" data-l="check">' + ic("check") + "Check again</button></div>";
    if (lesson.locked) return '<section class="checks"><div class="body"><p>This is the answer. Go back to your own board to check it.</p><div class="row"><button type="button" class="btn" data-l="mine">Back to my board</button></div></div></section>';
    if (!res) return '<section class="checks"><div class="body"><p class="sum">Not checked yet.</p><p>Place everything, then pick <b>Check my board</b>.</p></div></section>';
    if (res.stale) return '<section class="checks"><div class="body"><p class="sum">You have changed the board.</p>' + (res.ok ? "" : "<p>Last time: " + esc(res.shown ? res.text : res.hint) + "</p>") + again + "</div></section>";
    if (res.ok) return '<section class="checks"><div class="okbox">' + ic("ok") + '<div><p class="sum">This is the right circuit.</p><p>The wiring is safe, and it matches the diagram.</p></div></div>' + whyHtml() + '<div class="body"><div class="row">' + onward() + "</div></div></section>";
    return '<section class="checks"><div class="lprob">' + ic("warn") + '<div><p class="sum">' + (res.key === "left" ? "Not finished yet" : "One thing to fix") + "</p><p>" + esc(res.shown ? res.text : res.hint) + "</p></div></div>" +
      '<div class="body"><p>' + (res.key === "left" ? "Place the rest, then check again." : res.shown ? "Fix it, then check again." : "Fix it, then check again. Still stuck? The next check shows you where it is.") + "</p>" + again + "</div></section>";
  }

  /* ------------------------------------------------------------ the Task panel */
  function whyHtml() { return '<div class="body"><h3 class="sub3">Why this works</h3>' + (cur.y.why || []).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>"; }
  function onward() {
    var next = LIST[LIST.indexOf(cur) + 1];
    return next ? '<button type="button" class="btn primary" data-l="next">Next circuit</button>'
                : '<a class="btn primary" href="/classes/electronics/board-planner-beta.html">Now plan your own board</a>';
  }
  function taskHtml() {
    var d = SBD.learn.diagram(cur.q);
    return '<section class="ltask"><div class="body"><label class="lpick"><span>Circuit</span><select id="lrn-q">' + LIST.map(function (e, i) {
        return '<option value="' + e.id + '"' + (e === cur ? " selected" : "") + ">" + (i + 1) + ". " + esc(e.title) + (isDone(e.id) ? " (done)" : "") + "</option>"; }).join("") + "</select></label>" +
      '<figure class="lckt"><svg class="sbd-circ" viewBox="' + d.x + " 0 " + d.w + " " + d.h + '" role="img" aria-label="Circuit diagram: ' + esc(cur.title) + '">' + d.body + "</svg></figure>" +
      (cur.y.ask || []).map(function (t, i) { return (i ? "<p>" : '<p class="ldo">') + esc(t) + "</p>"; }).join("") + "</div>" + (lesson.locked ? whyHtml() : "") +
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
    var p = store.work[cur.id], f = fresh(), ids = {}; rows.forEach(function (r) { ids[r.id] = 1; });
    try {
      var b = p.boards[0];
      if (p.boards.length !== 1 || b.size.tracks !== cur.y.size[0] || b.size.holes !== cur.y.size[1]) return f;
      if (!b.parts.concat(b.offBoard).every(function (x) { return ids[x.id]; }) || SBD.project.build(copy(p)).errors.length) return f;
      return copy(p);
    } catch (e) { return f; }
  }
  function open(id) {
    cur = LIST.filter(function (e) { return e.id === id; })[0] || LIST[0];
    store.at = cur.id; lesson.locked = ""; mine = null; res = null;
    setParts(cur); last = "";
    var p = saved(); last = JSON.stringify(p); PL.state.marks = null; PL.state.ptab = "task"; PL.setProject(p); save();
  }
  function answer() {
    var s = PL.state; mine = { proj: JSON.stringify(s.proj), undo: s.undo, redo: s.redo };
    lesson.locked = "This is the answer. Your own board is kept."; s.marks = null; s.ptab = "task"; PL.setProject(SBD.learn.project(cur.q, cur.y));
  }
  function back() {
    var k = mine; mine = null; lesson.locked = ""; PL.state.ptab = "task"; PL.setProject(JSON.parse(k.proj));
    PL.state.undo = k.undo; PL.state.redo = k.redo; PL.hint();
  }
  function clear() {
    if (lesson.locked) { PL.say(lesson.locked); return; }
    PL.state.sel = null; PL.state.tool = null;
    if (PL.apply(function (p) { var b = p.boards[0]; if (!b.parts.length && !b.offBoard.length && !b.links.length && !b.cuts.length && !b.testpoints.length) return "The board is empty.";
      p.supply = null; p.netNames = {}; b.parts = []; b.offBoard = []; b.links = []; b.cuts = []; b.testpoints = []; })) PL.say("The board is clear. Undo brings it back.", true);
  }

  var lesson = window.PL_LESSON = {
    locked: "",
    words: sub,
    draw: function (svg) { return svg.replace(/>Voutput</g, '>V<tspan dy="3" font-size="75%">output</tspan><'); },
    palette: palette,
    panel: function (tab) { return tab === "checks" ? checksHtml() : taskHtml(); },
    tabs: function () { return TASKS.map(function (t) { var on = t[0] === "convert", open = OPEN.indexOf(t[0]) >= 0;
      return '<button type="button" role="tab" id="lrn-' + t[0] + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '"' + (open ? "" : ' disabled title="Not ready yet"') + '><span class="tn">' + t[1] + "</span></button>"; }).join(""); },
    status: function () { return '<span class="ttl">' + LIST.filter(function (e) { return isDone(e.id); }).length + " of " + LIST.length + " circuits done</span>"; },
    changed: function (p) {
      if (lesson.locked || !cur) return;
      var j = JSON.stringify(p); if (j === last) return;
      last = j; store.work[cur.id] = copy(p); if (res) res.stale = true; save();
    },
    check: check,
    click: function (el) {
      var b = el.closest("[data-l]"); if (!b) return;
      ({ check: check, answer: answer, mine: back, next: function () { open(LIST[LIST.indexOf(cur) + 1].id); } })[b.dataset.l]();
      var again = $("info").querySelector('[data-l="' + b.dataset.l + '"],[data-l]'); if (again) again.focus({ preventScroll: true });
      $("infopanel").scrollTop = 0;
    },
    start: function (pl) {
      PL = pl; load();
      $("info").addEventListener("change", function (e) { if (e.target.id === "lrn-q") { open(e.target.value); $("lrn-q").focus(); } });
      $("clearbtn").addEventListener("click", clear);
      open(store.at);
    }
  };
  window.LEARN = { kinds: KIND, open: open, findProblem: findProblem, list: LIST, store: function () { return store; } };      // for the tests
})();
