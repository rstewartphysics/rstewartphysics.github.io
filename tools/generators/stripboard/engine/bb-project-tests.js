/* bb-project-tests.js: breadboard projects (SBD.project with boardType "breadboard").

   Run:  jsc sbd-engine.js sbd-project.js sbd-project-checks.js bb-project-tests.js   (run-bb-project.sh)

   Three good projects, one faulty project for each check that can fire on a breadboard, the real board's holes,
   and the physical fit.  Holes are written as the board prints them: "e12", "T+4" (top + rail 4), "B-4". */
(function () {
  "use strict";
  var P = SBD.project, pass = 0, fail = 0;
  function ok(name, good, got) { if (good) { pass++; return; } fail++; print("FAIL  " + name + (got === undefined ? "" : "\n      got: " + (typeof got === "string" ? got : JSON.stringify(got)))); }

  /* pupil name -> internal ref */
  function h(s) {
    var m = /^([TB])([+-])(\d+)$/.exec(s);
    if (m) return { "T-": "A", "T+": "B", "B-": "M", "B+": "N" }[m[1] + m[2]] + m[3];
    return "LKJIHGFEDC".charAt("abcdefghij".indexOf(s.charAt(0))) + s.slice(1);
  }
  function part(id, fp, at, rot, value, x) { var p = { id: id, footprint: fp, at: h(at), rot: rot, value: value }; Object.keys(x || {}).forEach(function (k) { p[k] = x[k]; }); return p; }
  function wire(s) { var w = s.split(" "); return { a: h(w[0]), b: h(w[1]), colour: w[2] }; }
  function pad(id, at, value, colour) { return part(id, "term-1", at, 0, value, { colour: colour }); }
  function psu(plus, minus) { return { id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V", leads: [{ pin: "+", colour: "red", at: h(plus) }, { pin: "-", colour: "black", at: h(minus) }] }; }
  function off(id, kind, value, leads) { return { id: id, kind: kind, value: value, leads: leads.map(function (l) { return { pin: l[0], colour: l[1], at: h(l[2]) }; }) }; }
  function board(name, parts, links, offBoard) { return { name: name, size: { tracks: 14, holes: 30 }, parts: parts, links: links.map(wire), cuts: [], offBoard: offBoard || [], testpoints: [] }; }
  function file(boards, wires, volts) { return { app: "board-planner", v: 1, title: "Test", boardType: "breadboard", supply: volts || 5, boards: boards, strips: [], wires: wires || [], netNames: {} }; }
  var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  function run(f) { return P.check(P.build(copy(f))); }
  function texts(r) { return r.messages.concat(r.notes).map(function (m) { return m.code + ": " + m.text; }); }

  /* one board: a resistor and an LED */
  function led() {
    return file([board("Board 1", [part("R1", "res-4", "h4", 0, "270 \u03a9"), part("LED1", "led-2", "g7", 0, "red 5 mm")],
      ["T+4 j4 red", "j8 T-8 black"], [psu("T+1", "T-1")])]);
  }
  /* one board: a 7408, a push switch and an LED.  Both - rails are used, so a jumper wire joins them. */
  function logic(volts) {
    return file([board("Logic",
      [part("IC1", "dip-14-bb", "f10", 0, "7408"), part("SW1", "button-4", "f4", 0, "push switch"), part("R1", "res-4", "b10", 90, "10 k\u03a9"),
       part("R2", "res-4", "a19", 0, "270 \u03a9"), part("LED1", "led-2", "b22", 0, "red 5 mm")],
      ["T-2 B-2 black", "T+4 j4 red", "d6 d10 blue", "c10 c11 blue", "T+10 j10 red", "a16 B-16 black", "a13 B-13 black", "a14 B-14 black",
       "j11 T-11 black", "i11 i12 black", "j14 T-14 black", "j15 T-15 black", "b12 b19 green", "a23 B-23 black"], [psu("T+1", "T-1")])], [], volts);
  }
  /* three boards joined by wires: power, logic, output */
  function three() {
    var l = logic().boards[0], f;
    l.parts = l.parts.slice(0, 3).concat(pad("P3", "T+1", "+5 V", "red"), pad("P4", "T-1", "0 V", "black"), pad("P5", "a12", "Out", "blue"));
    l.links = l.links.slice(0, 12); l.offBoard = [];
    f = file([
      board("Power", [part("C1", "ecap-2", "h4", 0, "100 \u00b5F"), pad("P1", "T+10", "+5 V", "red"), pad("P2", "T-10", "0 V", "black"), pad("P9", "T+11", "+5 V", "red"), pad("P10", "T-11", "0 V", "black")],
        ["T+4 j4 red", "j5 T-5 black"], [psu("T+1", "T-1")]),
      l,
      board("Output", [pad("P6", "T+1", "+5 V", "red"), pad("P7", "T-1", "0 V", "black"), pad("P8", "a4", "In", "blue"), part("R2", "res-4", "c4", 0, "2.2 k\u03a9"),
          part("TR1", "npn-92", "d6", 0, "BC547B"), part("D1", "diode-4", "h3", 180, "1N4001")],
        ["e6 f6 yellow", "T+3 j3 red", "T-2 B-2 black", "a8 B-8 black"], [off("M1", "motor", "motor", [["+", "red", "g3"], ["-", "blue", "g6"]])])],
      [{ n: 1, from: "P1.1", to: "P3.1", colour: "red" }, { n: 2, from: "P2.1", to: "P4.1", colour: "black" }, { n: 3, from: "P9.1", to: "P6.1", colour: "red" },
       { n: 4, from: "P10.1", to: "P7.1", colour: "black" }, { n: 5, from: "P5.1", to: "P8.1", colour: "blue" }]);
    return f;
  }

  [["LED and resistor", led()], ["7408 with a push switch", logic()], ["three boards joined by wires", three()]].forEach(function (g) {
    var m = P.build(g[1]), r = P.check(m);
    ok(g[0] + ": no problems", r.messages.length === 0 && r.summary === "Checks: no problems found", texts(r));
    ok(g[0] + ": no notes", r.notes.length === 0, texts(r));
    ok(g[0] + ": every part fits", m.errors.length === 0, m.errors);
  });

  /* a fault: { from, change(file, board 1), code, say: [words that must be in it], only: true when nothing else may be said } */
  function fault(name, base, change, code, say, only) {
    var f = copy(base), b = f.boards[0], r;
    b.p = function (id) { return b.parts.filter(function (p) { return p.id === id; })[0]; };
    b.cut = function (s) { var w = wire(s), n = b.links.length; b.links = b.links.filter(function (l) { return l.a !== w.a || l.b !== w.b; }); if (b.links.length !== n - 1) throw new Error("no wire " + s); };
    b.add = function () { [].slice.call(arguments).forEach(function (s) { b.links.push(wire(s)); }); };
    change(b, f); r = run(f);
    var hit = r.messages.concat(r.notes).filter(function (m) { return m.code === code; });
    ok(name + ": says " + code, hit.length > 0, texts(r));
    (say || []).forEach(function (w) { ok(name + ": says \"" + w + "\"", hit.some(function (m) { return m.text.indexOf(w) >= 0; }), hit.map(function (m) { return m.text; })); });
    if (only) ok(name + ": says it once and nothing else", r.messages.length === 1, texts(r));
    r.messages.concat(r.notes).forEach(function (m) {
      ok(name + ": no stripboard words", !/\btrack|\bcuts?\b|\bcopper|\bsolder|\blinks?\b|\{\w+\}|undefined|\b[A-N]\d+-[A-N]\d|(hole|from|to|in) [A-N]\d+\b(?!'s)/.test(m.text), m.text);
    });
    return r;
  }
  var L = led(), G = logic();

  fault("a jumper wire across the supply", L, function (b) { b.add("T+7 T-7 red"); }, "C1", ["the jumper wire top + rail 7 to top \u2212 rail 7 (board 1)", "short circuit"], true);
  fault("chip turned round", G, function (b) { b.p("IC1").rot = 180; }, "C2", ["IC1 is the wrong way round"]);
  fault("electrolytic turned round", three(), function (b) { b.p("C1").rot = 180; }, "C3", ["C1 is the wrong way round"], true);
  fault("LED with no resistor", L, function (b) { b.parts.shift(); b.add("i4 i7 red"); }, "C4", ["LED1 has no resistor in series"], true);
  fault("motor with no diode", (function () { var f = three(); f.boards.unshift(f.boards.pop()); f.boards[0].index = 1; return f; })(), function (b) { b.parts = b.parts.filter(function (p) { return p.id !== "D1"; }); }, "C5", ["M1 has no diode across it"], true);
  fault("diode the wrong way round", (function () { var f = three(); f.boards.unshift(f.boards.pop()); return f; })(), function (b) { b.p("D1").rot = 0; }, "C6", ["Turn D1 round"], true);
  fault("base with no resistor", (function () { var f = three(); f.boards.unshift(f.boards.pop()); return f; })(), function (b) { b.parts = b.parts.filter(function (p) { return p.id !== "R2"; }); b.add("b4 b7 blue"); }, "C7", ["TR1's base has no resistor"], true);
  fault("chip with no +5 V", G, function (b) { b.cut("T+10 j10 red"); }, "C8", ["Pin 14 (+V) is not joined to +5 V"], true);
  fault("a leg on its own", L, function (b) { b.cut("j8 T-8 black"); }, "C9", ["LED1's cathode (\u2212) is in column 8 (f to j) (board 1), but nothing else is joined to it", "A part or a jumper wire is missing there"]);
  fault("no pull-down", G, function (b) { b.parts = b.parts.filter(function (p) { return p.id !== "R1"; }); }, "C10", ["Join a pull-down resistor from this column to 0 V"]);
  fault("output joined to nothing", G, function (b) { b.cut("b12 b19 green"); }, "C11", ["IC1 pin 3 is an output"]);
  fault("chip in one half of the board", G, function (b) { b.p("IC1").at = h("d10"); b.links = []; b.parts = b.parts.slice(0, 2); }, "C13", ["IC1 is not across the centre channel", "row e", "row f"]);
  fault("8-pin chip turned along a column", G, function (b) { b.p("IC1").footprint = "dip-8-bb"; b.p("IC1").value = "555"; b.p("IC1").at = h("d10"); b.p("IC1").rot = 90; b.links = []; b.parts = b.parts.slice(0, 2); }, "C13", ["IC1 is not across the centre channel"]);
  fault("both legs in one column", L, function (b) { b.p("R1").rot = 90; b.p("R1").at = h("i4"); }, "C14", ["Both legs of R1 are in column 4 (f to j) (board 1)", "another column"]);
  fault("both legs on one rail", L, function (b) { b.parts.push(part("R2", "res-4", "T-9", 0, "1 k\u03a9")); b.parts[2].at = h("T-13"); }, "C14", ["Both legs of R2 are in the top \u2212 rail (board 1)"], true);
  fault("a transistor turned into one column", (function () { var f = three(); f.boards.unshift(f.boards.pop()); return f; })(), function (b) { b.p("TR1").rot = 90; b.p("TR1").at = h("e7"); }, "C14", ["both in column 7 (a to e)", "each leg is in its own column"]);
  fault("a part joined across by a jumper wire", L, function (b) { b.add("i4 i7 green"); }, "C14", ["Both legs of R1 are on the same connection", "jumper wires"]);
  fault("a wire to a pad with nothing on it", (function () { var f = three(); f.boards.unshift(f.boards.pop()); return f; })(), function (b) { b.parts = b.parts.filter(function (p) { return p.id !== "R2"; }); }, "C15", ["Wire 5 goes to P8"]);
  fault("9 V on a 74-series chip", logic(9), function () { }, "C16", ["These chips need 5 V"], true);
  fault("two things in one hole", L, function (b) { b.add("h4 h1 green"); }, "C17", ["the jumper wire h4 to h1 and R1 are both in h4".replace("the", "The")]);
  fault("a jumper wire in the gap of a rail", L, function (b) { b.add("T-6 j6 black"); }, "C17", ["The jumper wire top \u2212 rail 6 to j6 would miss the holes"]);
  fault("a jumper wire over a chip", G, function (b) { b.add("g13 d13 green"); }, "C18", ["runs over IC1"]);
  fault("a jumper wire over a part", G, function (b) { b.add("c20 B-20 green"); }, "C18", ["runs over R2", "jumper wire c20 to bottom \u2212 rail 20"]);
  fault("a jumper wire at an angle", L, function (b) { b.cut("T+4 j4 red"); b.add("T+3 j4 red"); }, "C18", ["runs at an angle", "along a row, or up and down a column"], true);
  fault("jumper wires on top of each other", L, function (b) { b.add("T+3 i3 red", "j3 h3 red"); }, "C18", ["lie on top of each other"]);
  fault("the wrong colour", L, function (b) { b.links[0].colour = "green"; }, "C20", ["The green jumper wire top + rail 4 to j4 (board 1) is on +5 V, so it has to be red"], true);
  fault("a lead in the wrong rail's colour", L, function (b) { b.offBoard[0].leads[0].colour = "blue"; }, "C20", ["lead of PSU1 in top + rail 1"], true);
  fault("a spare gate left open", G, function (b) { b.cut("a13 B-13 black"); b.cut("a14 B-14 black"); }, "C21", ["pins 4, 5"], true);
  fault("IRF520 on 5 V", L, function (b) { b.parts.push(part("TR1", "mosfet-3", "c10", 0, "IRF520")); }, "C22", ["IRF520"]);
  fault("LED turned round", L, function (b) { b.p("LED1").rot = 180; }, "C23", ["LED1 is the wrong way round"], true);
  fault("an output joined to a rail", G, function (b) { b.add("c12 B-12 black"); b.links.pop(); b.add("d12 d13 black"); }, "C24", ["IC1 pin 3 is an output, but it is joined straight to 0 V", "Check where the jumper wire d12 to d13 should go"]);
  fault("a switch across the supply", L, function (b) { b.parts.push(part("SW1", "button-4", "f13", 0, "push switch")); b.add("T+13 j13 red", "T-15 j15 black"); }, "C25", ["Pressing SW1 joins +5 V straight to 0 V"], true);
  fault("no supply", L, function (b) { b.offBoard = []; }, "C26", ["There is no supply"]);
  fault("a push switch turned round", G, function (b) { b.parts = [part("SW1", "button-4", "d4", 90, "push switch"), b.p("R2"), b.p("LED1")]; b.links = []; b.add("T+4 j4 red"); }, "C27", ["SW1 is turned the wrong way"]);
  fault("a push switch joined across", G, function (b) { b.add("h4 h6 red"); }, "C14", ["Both sides of SW1 are on the same connection"]);
  fault("a chip the planner does not know", G, function (b) { b.p("IC1").value = "CD4026"; }, "C28", ["does not know the chip \"CD4026\""]);
  fault("supply leads swapped", G, function (b) { b.offBoard[0].leads[0].at = h("T-1"); b.offBoard[0].leads[1].at = h("T+1"); }, "C29", ["look swapped"]);
  fault("a jumper wire that does nothing", L, function (b) { b.add("j13 g13 green"); }, "C30", ["jumper wire j13 to g13 (board 1) has both ends in column 13 (f to j)"], true);
  fault("a jumper wire along a rail", L, function (b) { b.add("T+13 T+17 red"); }, "C30", ["has both ends in the top + rail"], true);
  fault("a transistor with no load", (function () { var f = three(); f.boards.unshift(f.boards.pop()); return f; })(), function (b) { b.add("g3 g6 red"); b.links.pop(); b.offBoard = []; b.parts = b.parts.filter(function (p) { return p.id !== "D1"; }); b.add("h3 h6 red"); }, "C31", ["TR1 has no load"]);
  fault("a diode across the supply", L, function (b) { b.parts.push(part("D1", "diode-4", "h13", 0, "1N4001")); b.add("T+13 j13 red", "T-16 j16 black"); }, "C32", ["D1 joins +5 V straight to 0 V"], true);
  fault("a resistor that is too small", L, function (b) { b.p("R1").value = "47 \u03a9"; }, "C34", ["R1 is too small for LED1"], true);
  fault("a motor on a chip's output", G, function (b) { b.offBoard.push(off("M1", "motor", "motor", [["+", "red", "c12"], ["-", "black", "B-25"]])); b.parts.push(part("D1", "diode-4", "c25", 0, "1N4001")); }, "C35", ["M1 is joined straight to pin 3 of IC1"]);
  fault("a resistor that is too big", L, function (b) { b.p("R1").value = "10 k\u03a9"; }, "C36", ["LED1 will be very dim"], true);

  /* C37: a rail nobody joined to the supply */
  fault("the bottom rail is not joined", G, function (b) { b.cut("T-2 B-2 black"); }, "C37", ["The bottom \u2212 rail (board 1) has a leg in it", "Join it to 0 V with a jumper wire"], true);
  fault("legs in a rail with no supply", G, function (b) { b.cut("T-2 B-2 black"); b.parts.push(part("R3", "res-4", "b27", 90, "1 k\u03a9")); }, "C37", ["has 2 legs in it"]);
  fault("the top + rail is not joined", L, function (b) { b.offBoard[0].leads[0].at = h("B+1"); }, "C37", ["The top + rail (board 1) has a jumper wire in it", "Join it to +5 V"]);
  fault("a rail on another board", (function () { var f = three(); f.boards.push(f.boards.splice(0, 1)[0]); return f; })(), function (b, f) { f.wires.splice(0, 1); }, "C37", ["The top + rail (board 1)", "Join it to +5 V from board 3."], true);
  ok("a rail that is not used is not mentioned", run(L).messages.length === 0);
  ok("rails that are not joined to each other are not mentioned", !run(L).messages.some(function (m) { return m.code === "C37"; }));
  fault("notes: two wires for one connection", L, function (b) { b.add("T-2 B-2 black", "T-3 B-3 black"); }, "N", ["make the same connection"]);
  fault("notes: one colour, two signals", G, function (b) { b.links.forEach(function (l) { if (l.colour === "green") l.colour = "blue"; }); }, "N", ["Blue jumper wires are used for 2 different signals", "b12 to b19"]);

  /* what cannot happen on a breadboard */
  (function () {
    var f = logic(); f.boards[0].cuts = ["F5", "G11", "B9", "B3"];
    var r = run(f); ok("cuts in a breadboard file are ignored", r.messages.length === 0, texts(r));
    ok("no word table for a breadboard speaks of cuts under a chip", !["C13", "C14", "C9", "C10", "C18", "C30", "C27", "C37", "link", "N"].some(function (k) { return /\btrack|solder|\bcut\b/.test(Object.keys(P.CHECK_WORDS_BREAD[k]).map(function (w) { return P.CHECK_WORDS_BREAD[k][w]; }).join()); }));
    ok("stripboard has no rail check", P.CHECK_WORDS.C37 === undefined);
  })();

  /* the real board */
  (function () {
    var B = P.boardFor("breadboard", 14, 30), F = P.boardFor("breadboard", 14, 63);
    var holes = function (b, r) { var n = 0; for (var c = 1; c <= b.cols; c++) if (SBD.isHole(b, { r: r, c: c })) n++; return n; };
    [0, 1, 12, 13].forEach(function (r) { ok("half board: 25 holes in rail " + r, holes(B, r) === 25, holes(B, r)); ok("full board: 50 holes in rail " + r, holes(F, r) === 50, holes(F, r)); });
    var all = function (b) { for (var n = 0, r = 0; r < 14; r++) n += holes(b, r); return n; };
    ok("half board: 400 holes", all(B) === 400, all(B)); ok("full board: 830 holes", all(F) === 830, all(F));
    ok("row a is at the bottom, column 1 on the left", P.holeWords(B, "L1") === "a1" && P.holeWords(B, "C30") === "j30");
    ok("rows e and f are 0.3 in apart", B.rowY[7] - B.rowY[6] === 3);
    ok("rail names", P.holeWords(B, "A4") === "top \u2212 rail 4" && P.holeWords(B, "N9") === "bottom + rail 9");
    ok("column names", P.netWords(B, "H12") === "column 12 (a to e)" && P.netWords(B, "G12") === "column 12 (f to j)" && P.netWords(B, "B2") === "the top + rail");
    var ic = SBD.cellsOf(SBD.FOOTPRINTS["dip-14-bb"], SBD.parseRef(h("f10")), 0, B).pins, at = {}; ic.forEach(function (p) { at[p.pin] = P.holeWords(B, SBD.ref(p.hole)); });
    ok("notch to the left: pin 1 in row e, pin 14 above it in row f", at["1"] === "e10" && at["7"] === "e16" && at["8"] === "f16" && at["14"] === "f10", at);
    ok("any other size opens as one of the two boards", P.load({ boardType: "breadboard", boards: [{ size: { tracks: 9, holes: 40 } }, {}] }).boards.map(function (b) { return b.rows + "x" + b.cols; }).join() === "14x63,14x30");
  })();

  /* the physical fit */
  (function () {
    var B = P.boardFor("breadboard", 14, 30);
    var fits = function (fp, at, rot) { var f = file([board("B", [part("X1", fp, at, rot, "")], [])]); return P.build(f).errors.map(function (e) { return e.msg; }).join(); };
    ok("a resistor across the channel: e to f", !fits("res-4", "f5", 90));
    ok("a resistor cannot reach from f to d", fits("res-4", "g5", 90) === "X1 does not fit there. Some of its legs would miss the holes.", fits("res-4", "g5", 90));
    ok("a resistor from row b to the bottom \u2212 rail", !fits("res-4", "b5", 90));
    ok("a resistor cannot land in the gap of a rail", /miss the holes/.test(fits("res-4", "b6", 90)));
    ok("a resistor that hangs off the end", fits("res-7", "a26", 0) === "X1 does not fit there. It would hang off the board.", fits("res-7", "a26", 0));
    ok("a 14-pin chip fits across the channel", !fits("dip-14-bb", "f10", 0));
    ok("a 14-pin chip does not fit standing up", !!fits("dip-14-bb", "j10", 90));
    ok("the chip's legs are three holes apart", !!fits("dip-14-bb", "g10", 0));
    var f = logic(); f.boards[0].parts.push(part("R9", "res-6", "g12", 90, "1 k\u03a9"));
    ok("nothing fits over a chip", P.build(f).errors.length > 0);
    ok("a link problem in pupil words", P.linkProblem(P.build(logic()), 1, h("g13"), h("d13")) === "That jumper wire would run over IC1. Take it round the part.", P.linkProblem(P.build(logic()), 1, h("g13"), h("d13")));

    /* every part, everywhere: which can be used on a real board without joining its own legs */
    var used = {}, list = Object.keys(SBD.FOOTPRINTS).filter(function (k) { return P.breadPart(k) === k; });
    list.forEach(function (fp) {
      used[fp] = { fits: 0, clear: 0 };
      [0, 90, 180, 270].forEach(function (rot) { for (var r = 0; r < 14; r++) for (var c = 1; c <= 30; c++) {
        var pins = SBD.cellsOf(SBD.FOOTPRINTS[fp], { r: r, c: c }, rot, B).pins; if (pins.some(function (p) { return p.hole.r < 0; })) continue;
        used[fp].fits++;
        var net = function (x) { var a = pins.filter(function (p) { return p.pin === x; })[0].hole; return P.netWords(B, SBD.ref(a)); }, seen = {}, joined = SBD.FOOTPRINTS[fp].joined || [];
        if (pins.every(function (p) { var n = net(p.pin); if (seen[n] && !joined.some(function (j) { return j.indexOf(p.pin) >= 0 && j.indexOf(seen[n]) >= 0; })) return false; seen[n] = p.pin; return true; })) used[fp].clear++;
      } });
      ok("every part kept has somewhere to go: " + fp, used[fp].clear > 0, used[fp]);
    });
    if (typeof SHOW !== "undefined") print(JSON.stringify(used));
    ok("left out", ["relay-g5v1", "fuse-clips", "term-2", "term-3", "led-rgb-sq"].every(function (k) { return P.breadPart(k) === null; }));
    ok("swapped", P.breadPart("button-s4") === "button-4" && P.breadPart("dip-14") === "dip-14-bb");
  })();

  print("  breadboard projects: " + pass + " passed, " + fail + " failed");
  if (fail) quit(1);
})();
