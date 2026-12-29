/* project-tests.js: tests for SBD.project.check (SPEC-ELEC-APPS 12).

   Run:  jsc sbd-engine.js sbd-project.js sbd-project-checks.js project-tests.js
   (jsc = /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc)

   One good board and one faulty board per check, and the three cross-board
   tests: supply on board 1 with the chip on board 3, a wire to nowhere, and a
   short that only exists through a wire.  The projects are small ones made
   here, so the tests need nothing outside the repo; the 36 approved stage 4
   projects are run by run-stage4.sh. */
(function () {
  "use strict";
  var P = SBD.project, pass = 0, fail = 0;

  /* Three boards.  1 Power: battery, smoothing capacitor, two pairs of supply pads.
     2 Output: transistor, motor with its diode, LED with its resistor.
     3 Logic: a 7408 with a push button and pull-down on gate 1; the other gates tied to 0 V. */
  function base() {
    var pad = function (id, at, value, colour) { return { id: id, footprint: "term-1", at: at, value: value, colour: colour }; };
    var link = function (a, b, colour) { return { a: a, b: b, colour: colour }; };
    return {
      app: "board-planner", v: 1, title: "Test project", boardType: "stripboard", supply: 5,
      boards: [
        { name: "Power", size: { tracks: 4, holes: 12 }, cuts: [],
          parts: [{ id: "C1", footprint: "ecap-2", at: "A5", rot: 90, value: "100 \u00b5F" },
                  pad("P1", "A10", "+5 V", "red"), pad("P2", "C10", "0 V", "black"),
                  pad("P3", "A12", "+5 V", "red"), pad("P4", "C12", "0 V", "black")],
          links: [link("B7", "C7", "black")],
          offBoard: [{ id: "B1", kind: "battery", value: "5 V pack",
                       leads: [{ pin: "+", colour: "red", at: "A2" }, { pin: "-", colour: "black", at: "C2" }] }] },
        { name: "Output", size: { tracks: 9, holes: 16 }, cuts: [],
          parts: [pad("P5", "A2", "+5 V", "red"), pad("P6", "I2", "0 V", "black"), pad("P7", "B2", "Out", "blue"),
                  { id: "R3", footprint: "res-7", at: "A4", rot: 90, value: "330 \u03a9" },
                  { id: "R2", footprint: "res-4", at: "B5", rot: 90, value: "2.2 k\u03a9" },
                  { id: "TR1", footprint: "npn-92", at: "D8", rot: 90, value: "BC547B" },
                  { id: "D1", footprint: "diode-4", at: "A12", rot: 270, value: "1N4001" },
                  { id: "LED1", footprint: "led-2", at: "G15", rot: 90, value: "red" }],
          links: [link("F10", "I10", "black"), link("H9", "I9", "black")],
          offBoard: [{ id: "M1", kind: "motor", value: "small d.c. motor",
                       leads: [{ pin: "+", colour: "red", at: "A14" }, { pin: "-", colour: "blue", at: "D14" }] }] },
        { name: "Logic", size: { tracks: 10, holes: 20 }, cuts: ["B11", "C11", "D11", "E11", "F11", "G11", "H11"],
          parts: [pad("P8", "A2", "+5 V", "red"), pad("P9", "J2", "0 V", "black"), pad("P10", "D2", "Out", "blue"),
                  { id: "S1", footprint: "button-s4", at: "A4", value: "push to make" },
                  { id: "R1", footprint: "res-4", at: "C6", rot: 90, value: "10 k\u03a9" },
                  { id: "IC1", footprint: "dip-14", at: "B10", value: "7408", socket: true }],
          links: [link("B5", "C5", "green"), link("E7", "F7", "black"), link("F9", "H9", "black"), link("H8", "J8", "black"),
                  link("A16", "B16", "red"), link("G15", "J15", "black"), link("F17", "G17", "black"),
                  link("D18", "F18", "black"), link("C19", "D19", "black")],
          offBoard: [] }
      ],
      strips: [],
      wires: [{ n: 1, from: "P1.1", to: "P5.1", colour: "red" }, { n: 2, from: "P2.1", to: "P6.1", colour: "black" },
              { n: 3, from: "P3.1", to: "P8.1", colour: "red" }, { n: 4, from: "P4.1", to: "P9.1", colour: "black" },
              { n: 5, from: "P10.1", to: "P7.1", colour: "blue" }],
      netNames: {}
    };
  }

  /* One board: +5 V on track A, 0 V on track H.  Used for the parts the three boards do not hold. */
  function mini(parts, links, cuts, offBoard) {
    return {
      app: "board-planner", v: 1, title: "Mini", boardType: "stripboard", supply: 5,
      boards: [{ name: "Board 1", size: { tracks: 8, holes: 12 }, cuts: cuts || [], parts: parts, links: links,
                 offBoard: [{ id: "B1", kind: "battery", value: "5 V pack",
                              leads: [{ pin: "+", colour: "red", at: "A1" }, { pin: "-", colour: "black", at: "H1" }] }].concat(offBoard || []) }],
      strips: [], wires: [], netNames: {}
    };
  }
  function mosfet(value, gateResistor) {
    return mini(
      [{ id: "TR2", footprint: "mosfet-3", at: "D6", rot: 90, value: value }]
        .concat(gateResistor ? [{ id: "R4", footprint: "res-4", at: "A4", rot: 90, value: "220 \u03a9" }] : []),
      [{ a: "F8", b: "H8", colour: "black" }].concat(gateResistor ? [] : [{ a: "A4", b: "D4", colour: "red" }]),
      [], [{ id: "LP1", kind: "lamp", value: "6 V lamp", leads: [{ pin: "1", colour: "red", at: "A10" }, { pin: "2", colour: "blue", at: "E10" }] }]);
  }
  function rgb(linked) {          // linked: the resistor swapped for a link ("R5" red, "R6" green, "R7" blue)
    var rs = [{ id: "R5", footprint: "res-6", at: "C3", rot: 90, value: "330 \u03a9", b: "H3" },
              { id: "R6", footprint: "res-4", at: "E2", rot: 90, value: "330 \u03a9", b: "H2" },
              { id: "R7", footprint: "res-4", at: "E10", rot: 90, value: "330 \u03a9", b: "H10" }];
    var links = [{ a: "A9", b: "C9", colour: "red" }], parts = [{ id: "LED3", footprint: "led-rgb-sq", at: "C5", value: "common anode" }];
    rs.forEach(function (r) {
      if (r.id === linked) links.push({ a: r.at, b: r.b, colour: "black" });
      else parts.push({ id: r.id, footprint: r.footprint, at: r.at, rot: r.rot, value: r.value });
    });
    return mini(parts, links, ["C6", "E6"]);
  }
  function relay(diodeRot) {      // diodeRot: 270 right way, 90 wrong way, null no diode
    return mini(
      [{ id: "RLY1", footprint: "relay-g5v1", at: "C4", value: "5 V relay" },
       { id: "R8", footprint: "res-5", at: "A8", rot: 90, value: "2.2 k\u03a9" },
       { id: "TR3", footprint: "npn-92", at: "D9", rot: 90, value: "BC547B" }]
        .concat(diodeRot === null ? [] : [{ id: "D2", footprint: "diode-4", at: "A10", rot: diodeRot, value: "1N4001" }]),
      [{ a: "A2", b: "D2", colour: "red" }, { a: "F11", b: "H11", colour: "black" }]);
  }

  var board = function (f, n) { return f.boards[n - 1]; };
  var drop = function (list, test) { for (var i = list.length - 1; i >= 0; i--) if (test(list[i])) list.splice(i, 1); };
  var part = function (f, id) {
    var hit = null;
    f.boards.forEach(function (b) { b.parts.forEach(function (p) { if (p.id === id) hit = p; }); });
    return hit;
  };
  var unlink = function (f, n, a) { drop(board(f, n).links, function (l) { return l.a === a; }); };
  var change = function (edit) { var f = base(); edit(f); return f; };

  /* A test: the codes, in order, and (for a faulty board) a few words each message must hold. */
  function test(name, file, codes, words) {
    var out, got, ok = true, why = "";
    try {
      var model = P.build(file);
      out = P.check(model);
      // a good board must also be one that could be built: no placement errors
      if (codes && !codes.length && model.errors.length) { ok = false; why = "placement: " + model.errors[0].msg; }
    } catch (e) { fail++; print("  FAIL  " + name + ": threw " + e.message); return; }
    got = out.messages.map(function (m) { return m.code; });
    if (ok && codes && got.join(" ") !== codes.join(" ")) { ok = false; why = "codes " + (got.join(" ") || "(none)") + ", wanted " + (codes.join(" ") || "(none)"); }
    if (!codes) {                  // codes null: some message must hold the words, whatever else is said
      codes = got;
      if (!out.messages.some(function (m) { return m.text.indexOf(words[0]) >= 0; })) { ok = false; why = "no message says \"" + words[0] + "\": " + out.messages.map(function (m) { return m.text; }).join(" / "); }
      words = null;
    }
    (words || []).forEach(function (w, i) {
      if (w === null) return;
      if (ok && out.messages[i].text.indexOf(w) < 0) { ok = false; why = "message " + (i + 1) + " is \"" + out.messages[i].text + "\", wanted \"" + w + "\""; }
    });
    out.messages.forEach(function (m) {
      if (ok && (/[{}]/.test(m.text) || m.label !== P.LEVELS[m.level] || !m.tab)) { ok = false; why = "bad message " + JSON.stringify(m); }
    });
    var n = codes.length, sum = n === 0 ? "Checks: no problems found" : n === 1 ? "Checks: 1 problem found" : "Checks: " + n + " problems found";
    if (ok && out.summary !== sum) { ok = false; why = "summary \"" + out.summary + "\""; }
    if (ok) pass++; else { fail++; print("  FAIL  " + name + ": " + why); }
  }

  /* ------------------------------------------------------------ good boards */
  test("good: three boards", base(), []);
  // these three are held on all the time by a resistor to +V, so there is tidy-up advice and nothing worse
  test("good: MOSFET with a gate resistor", mosfet("IRL540", true), ["C44"], ["never switches off"]);
  test("good: RGB LED, a resistor on each colour leg", rgb(null), []);
  test("good: relay with its diode", relay(270), ["C44"], ["Nothing can switch TR3 off"]);
  test("good: IRF520 on 12 V", (function () { var f = mosfet("IRF520", true); f.supply = 12; f.boards[0].offBoard[1].value = "12 V lamp"; return f; })(), ["C44"], ["never switches off"]);
  function timer(outputJoined) {   // a 555 with its timing pins wired, C2 on pins 6 and 7; pin 3 feeds R11
    var f = mini(
      [{ id: "IC2", footprint: "dip-8", at: "C5", value: "555" }, { id: "R9", footprint: "res-4", at: "A9", rot: 90, value: "1 k\u03a9" },
       { id: "R10", footprint: "res-4", at: "D1", rot: 90, value: "10 k\u03a9" }, { id: "C2", footprint: "cap-2", at: "G7", rot: 90, value: "10 nF" }]
        .concat(outputJoined ? [{ id: "R11", footprint: "res-4", at: "E3", rot: 90, value: "330 \u03a9" }] : []),
      [{ a: "A10", b: "C10", colour: "red" }, { a: "C2", b: "H2", colour: "black" }, { a: "A4", b: "F4", colour: "red" },
       { a: "D11", b: "E11", colour: "green" }, { a: "E12", b: "G12", colour: "green" }],
      ["C6", "D6", "E6", "F6"]);
    f.supply = 9;
    return f;
  }
  test("good: 555 on 9 V gives no C16", timer(true), []);

  /* ------------------------------------------------- one faulty board each */
  test("C1: a link joins +5 V to 0 V", change(function (f) { board(f, 1).links.push({ a: "A9", b: "C9", colour: "red" }); }),
       ["C1"], ["by the link A9-C9 (board 1)"]);
  test("C2: 7408 turned round", change(function (f) { part(f, "IC1").rot = 180; }),
       ["C2"], ["Pin 14 is on 0 V and pin 7 is on +5 V"]);
  test("C3: capacitor turned round", change(function (f) { part(f, "C1").rot = 270; }), ["C3"], ["Its + leg is on 0 V"]);
  test("C4: LED with a link in place of its resistor", change(function (f) {
    drop(board(f, 2).parts, function (p) { return p.id === "R3"; }); board(f, 2).links.push({ a: "A4", b: "G4", colour: "red" });
  }), ["C4"], ["LED1 has no resistor in series"]);
  test("C4: RGB red leg", rgb("R5"), ["C4"], ["LED3's red leg"]);
  test("C4: RGB green leg", rgb("R6"), ["C4"], ["LED3's green leg"]);
  test("C4: RGB blue leg", rgb("R7"), ["C4"], ["LED3's blue leg"]);
  test("C5: motor with no diode", change(function (f) { drop(board(f, 2).parts, function (p) { return p.id === "D1"; }); }),
       ["C5"], ["M1 has no diode across it"]);
  test("C5: relay with no diode", relay(null), ["C5", "C44"], ["RLY1 has no diode across its coil", "Nothing can switch"]);
  test("C6: motor diode turned round", change(function (f) { part(f, "D1").rot = 90; }), ["C6"], ["D1 is across the motor the wrong way round"]);
  test("C6: relay diode turned round", relay(90), ["C6", "C44"], ["D2 is across the coil the wrong way round", "Nothing can switch"]);
  test("C7: base driven straight from the gate", change(function (f) {
    drop(board(f, 2).parts, function (p) { return p.id === "R2"; }); board(f, 2).links.push({ a: "B5", b: "E5", colour: "blue" });
  }), ["C7"], ["TR1's base has no resistor"]);
  test("C44: MOSFET gate straight to +V", mosfet("IRL540", false), ["C44"], ["TR2's gate is joined straight to +5 V, so TR2 never switches off"]);
  test("C8: 0 V link to the chip left out", change(function (f) { unlink(f, 3, "H8"); }), ["C8"], ["Pin 7 (0 V) is not joined to 0 V"]);
  test("C9: a leg alone on its track", change(function (f) { unlink(f, 2, "H9"); }),
       ["C9"], ["LED1's cathode (\u2212) is on track H (board 2)"]);
  test("C10: gate input joined to nothing", change(function (f) { unlink(f, 3, "B5"); }), ["C10"], ["IC1 pin 1 is a gate input joined to nothing"]);
  test("C10: push button with no pull-down", change(function (f) { drop(board(f, 3).parts, function (p) { return p.id === "R1"; }); }),
       ["C10", "C10"], ["IC1 pin 1 is joined to a push button (S1)", "IC1 pin 2 is joined to a push button (S1)"]);
  test("C11: gate output joined to nothing", change(function (f) { drop(board(f, 3).parts, function (p) { return p.id === "P10"; }); f.wires.pop(); }),
       ["C11"], ["IC1 pin 3 is an output"]);
  test("C11: 555 output joined to nothing", timer(false), ["C11"], ["IC2 pin 3 is an output"]);
  test("C2: 555 turned round", (function () { var f = timer(true); f.boards[0].parts[0].rot = 180; return f; })(),
       ["C2"], ["Pin 8 goes to +9 V and pin 1 goes to 0 V"]);
  test("C16: 74-series chip on 9 V", change(function (f) { f.supply = 9; }), ["C16"], ["IC1 is a 74-series chip on 9 V"]);
  test("C20: blue lead on a +5 V pad", change(function (f) { part(f, "P8").colour = "blue"; }),
       ["C20"], ["The blue lead on pad P8 (board 3) is on +5 V, so it has to be red."]);
  test("C20: red link on a signal", change(function (f) { board(f, 3).links[0].colour = "red"; }), ["C20"], ["The red link B5-C5 (board 3) is not on +5 V"]);
  test("C21: spare gate left loose", change(function (f) { unlink(f, 3, "C19"); unlink(f, 3, "D18"); }),
       ["C21"], ["IC1 has a spare gate with loose inputs (pins 12, 13)"]);
  test("C22: IRF520 on 5 V", mosfet("IRF520", true), ["C22", "C44"], ["TR2 is an IRF520", "never switches off"]);

  /* ------------------------------------------------------ across the boards */
  test("cross-board: supply on board 1, chip on board 3, +5 V wire left out",
       change(function (f) { drop(f.wires, function (w) { return w.n === 3; }); }),
       ["C8"], ["Pin 14 (+V) is not joined to +5 V. Check the wire that brings +5 V from board 1."]);
  test("cross-board: a wire to nowhere", change(function (f) { part(f, "P7").at = "C2"; }),
       ["C9", "C15"], ["R2's top leg is on track B (board 2)", "Wire 5 goes to P7 (board 2), but nothing else is joined to P7"]);
  test("cross-board: a short that only exists through a wire", change(function (f) { f.wires[0].to = "P6.1"; }),
       ["C1"], ["through wire 1. It goes from P1 on board 1 to P6 on board 2"]);

  /* ------------------------------------------------------ rules of SPEC 4.3 */
  test("rule 1: a tied spare gate is quiet; one loose input of a used gate is C10, not C21",
       change(function (f) { unlink(f, 3, "C19"); }), ["C10"], ["IC1 pin 13 is a gate input joined to nothing"]);
  test("rule 4: a turned chip gets C2 only, with C16 if the supply is too high",
       change(function (f) { part(f, "IC1").rot = 180; f.supply = 9; }), ["C2", "C16"]);
  test("rule 5: a short is reported alone", change(function (f) {
    board(f, 1).links.push({ a: "A9", b: "C9", colour: "red" }); part(f, "C1").rot = 270; unlink(f, 3, "B5");
  }), ["C1"]);
  test("rule 8: C20 stands down on a supply net cut off by a missing wire",
       change(function (f) { drop(f.wires, function (w) { return w.n === 4; }); }), ["C8"], ["Check the wire that brings 0 V from board 1."]);
  test("order: level 1 first, then level 2, then level 3", change(function (f) {
    unlink(f, 3, "C19"); unlink(f, 3, "D18"); unlink(f, 2, "H9"); part(f, "C1").rot = 270; board(f, 3).links[0].colour = "red";
  }), ["C3", "C21", "C9", "C20"]);

  /* ------------------------------------ the December 2026 test report (docs/board-planner-test-report-2026-12.md) */
  var res = function (id, at, b, v) { return { id: id, footprint: "res-" + b, at: at, rot: 90, value: v || "330 \u03a9" }; };
  var L = function (a, b, colour) { return { a: a, b: b, colour: colour || "blue" }; };
  var led = function (id, at, rot) { return { id: id, footprint: "led-2", at: at, rot: rot, value: "red" }; };

  // W1: missing cuts are named, and never blamed on a good link
  test("W1: no cuts under a chip", change(function (f) { board(f, 3).cuts = []; }), ["C12"], ["IC1 has no cuts under it. Each pin is joined to the pin opposite it. Cut tracks B to H"]);
  test("W1: one cut missing", change(function (f) { board(f, 3).cuts = ["B11", "C11", "E11", "F11", "G11", "H11"]; }), ["C12"], ["IC1 needs a cut on track D"]);
  test("W1: a missing cut that shorts the supply blames the chip, not a link", (function () { var f = timer(true); f.boards[0].cuts = []; return f; })(), ["C12"], ["IC2 has no cuts under it"]);
  // W2: a part joined to itself
  test("W2: resistor along one track", mini([{ id: "R1", footprint: "res-4", at: "C3", rot: 0, value: "330 \u03a9" }, led("LED1", "C8", 90)], [L("A2", "C2", "red"), L("D10", "H10", "black")]), ["C4", "C14"], ["LED1 has no resistor", "Both legs of R1 are on track C (board 1)"]);
  test("W2: LED the wrong way round", mini([res("R1", "A4", 4), led("LED1", "D6", 270)], [L("D8", "D8")].slice(1).concat([L("E8", "H8", "black")])), ["C23"], ["LED1 is the wrong way round. Its cathode (\u2212) faces +5 V"]);
  test("W2: LED the right way round", mini([res("R1", "A4", 4), led("LED1", "D6", 90)], [L("E8", "H8", "black")]), []);
  // W3: a switch on the way limits nothing
  var pushLed = function (r) {
    return mini([{ id: "S1", footprint: "button-s4", at: "A3" }, led("LED1", "D8", 90)].concat(r ? [res("R1", "C6", 0)].slice(1).concat([res("R1", "E10", 4)]) : []), [L("C7", "D7")].concat(r ? [L("H11", "H12")].slice(1) : [L("E10", "H10", "black")]));
  };
  test("W3: LED behind a push button, no resistor", pushLed(false), ["C4"], ["LED1 has no resistor in series"]);
  // W6
  test("W6: gate output tied to 0 V", change(function (f) { board(f, 3).links.push(L("D3", "J3", "black")); }), ["C24"], ["IC1 pin 3 is an output, but it is joined straight to 0 V. This can damage the chip. Check where the link D3-J3 should go."]);
  test("W6: gate output tied to +5 V", change(function (f) { board(f, 3).links.push(L("A3", "D3", "red")); }), ["C24"], ["joined straight to +5 V"]);
  // W7
  test("W7: push button across the supply", mini([{ id: "S1", footprint: "button-s4", at: "A3" }], [L("C7", "H7", "black")]), ["C25"], ["Pressing S1 joins +5 V straight to 0 V"]);
  // W8
  test("W8: no supply", change(function (f) { board(f, 1).offBoard = []; ["P1", "P2", "P3", "P4"].forEach(function (id) { part(f, id).value = ""; }); f.wires = f.wires.slice(4); ["P5", "P6", "P8", "P9"].forEach(function (id) { part(f, id).value = ""; }); }), null, ["There is no supply. Add a battery"]);
  // W9: supply lead pads are a supply
  (function () {
    var f = mini([res("R1", "A4", 4), led("LED1", "D6", 90), { id: "P1", footprint: "term-1", at: "A2", value: "+5 V", colour: "red" }, { id: "P2", footprint: "term-1", at: "H2", value: "0 V", colour: "black" }], [L("E8", "H8", "black")]);
    f.boards[0].offBoard = [];
    test("W9: +V and 0 V supply lead pads are a supply", f, []);
  })();
  // W10: the spare side of a slide switch is meant to be free
  // W11: a spare gate held high is tied
  test("W11: spare gate tied to +5 V", change(function (f) { unlink(f, 3, "C19"); unlink(f, 3, "D18"); board(f, 3).links.push(L("A19", "C19", "red"), L("C18", "D18", "red")); }), []);
  // W12, W13
  test("W12: 555 trigger open", (function () { var f = timer(true); drop(f.boards[0].parts, function (p) { return p.id === "R10"; }); return f; })(), ["C10"], ["IC2 pin 2 (trigger) is an input joined to nothing"]);
  test("W13: 741 input open", mini([{ id: "IC1", footprint: "dip-8", at: "C5", value: "741" }, res("R1", "D2", 4, "10 k\u03a9")], [L("A9", "D9", "red"), L("F4", "H4", "black"), L("G3", "H3", "black")], ["C6", "D6", "E6", "F6"]), ["C10"], ["IC1 pin 3 is an input joined to nothing. The op-amp"]);
  // W14: a toggle switch in a signal lead needs a pull-down; one in the supply lead does not
  var toggle = function (held) {
    return change(function (f) {
      drop(board(f, 3).parts, function (p) { return p.id === "S1" || (!held && p.id === "R1"); });
      board(f, 3).offBoard.push({ id: "SW1", kind: "switch", value: "toggle", leads: [{ pin: "1", colour: "red", at: "A5" }, { pin: "2", colour: "blue", at: "C4" }] });
    });
  };
  test("W14: toggle switch with no pull-down", toggle(false), ["C10", "C10"], ["IC1 pin 1 is joined to a switch (SW1), but nothing pulls it down"]);
  test("W14: toggle switch with a pull-down", toggle(true), []);
  // W15: a button joined on one side only
  test("W15: push button joined on one side", mini([{ id: "S1", footprint: "button-s4", at: "C4" }], [L("A8", "C8", "red")]), null, ["S1's"]);
  test("W15: push button turned a quarter turn", mini([{ id: "S1", footprint: "button-s4", at: "C4", rot: 90 }], [L("A8", "C8", "red")]), null, ["S1 is turned the wrong way"]);
  // W20: a resistor on the next board counts
  test("W20: LED with its resistor on another board", change(function (f) {
    drop(board(f, 2).parts, function (p) { return p.id === "R3"; }); board(f, 2).parts.push({ id: "P22", footprint: "term-1", at: "G4", value: "" });
    board(f, 1).size.tracks = 8; board(f, 1).parts.push(res("R3", "A8", 5), { id: "P23", footprint: "term-1", at: "E10", value: "" });
    f.wires.push({ n: 6, from: "P23.1", to: "P22.1", colour: "blue" });
  }), []);
  // W17: the family letters on a chip
  ["74HC08", "SN74HC08N", "74LS08", "7408N"].forEach(function (v) { test("W17: " + v, change(function (f) { part(f, "IC1").value = v; }), []); });
  test("W17: an unknown chip is said so", change(function (f) { part(f, "IC1").value = "4011"; }), null, ["The planner does not know the chip \"4011\""]);
  // W19: the wire that makes the short, not a good one that feeds a board
  test("W19: a new wire across the rails is the one named", change(function (f) { board(f, 1).parts.push({ id: "P20", footprint: "term-1", at: "A9", value: "" }); board(f, 2).parts.push({ id: "P21", footprint: "term-1", at: "I3", value: "" }); f.wires.push({ n: 6, from: "P20.1", to: "P21.1", colour: "blue" }); }), ["C1"], ["through wire 6"]);
  // W21
  test("W21: supply leads swapped", change(function (f) { var o = board(f, 1).offBoard[0].leads; o[0].at = "C2"; o[1].at = "A2"; }), ["C29"], ["The supply leads look swapped, so"]);
  // links
  test("links: diagonal", change(function (f) { board(f, 1).links.push(L("B9", "D11")); }), null, ["The link B9-D11 (board 1) runs at an angle"]);
  test("links: both ends on one track", change(function (f) { board(f, 1).links.push(L("A6", "A8", "red")); }), ["C30"], ["The link A6-A8 (board 1) has both ends on the same track"]);
  test("C3: a stray cut in the 0 V track", change(function (f) { board(f, 3).cuts.push("J5"); }), ["C33"], ["The cut at J5 (board 3) breaks the 0 V track"]);

  /* What the planner says when a link is drawn */
  (function () {
    var m = P.build(base()), ok = function (name, got, want) { if (want ? got.indexOf(want) >= 0 : got === "") pass++; else { fail++; print("  FAIL  " + name + ": " + got); } };
    ok("link: at an angle", P.linkProblem(m, 1, "B9", "D11"), "at an angle");
    ok("link: under a chip", P.linkProblem(m, 3, "A11", "J11"), "under IC1");
    ok("link: over a link", P.linkProblem(m, 1, "A7", "D7"), "on top of the link B7-C7");
    ok("link: straight and clear", P.linkProblem(m, 1, "A9", "D9"), "");
  })();

  /* The table holds every word: no check writes its own. */
  (function () {
    var W = P.CHECK_WORDS, codes = Object.keys(P.CHECK_LEVELS), missing = codes.filter(function (c) { return !W[c] && c !== "C17"; });   // C17 passes on the engine's own placement words
    if (missing.length) { fail++; print("  FAIL  wording table: no words for " + missing.join(", ")); } else pass++;
  })();

  /* The fuse covers the holes between its clips: a part there is a placement error (teacher, 20 Dec 2026). */
  (function () {
    var file = function (at) {
      return { app: "board-planner", v: 1, title: "fuse", name: "", boardType: "stripboard", supply: 5, strips: [], wires: [], netNames: {},
               boards: [{ name: "Power", size: { tracks: 10, holes: 12 }, links: [], cuts: [], offBoard: [],
                          parts: [{ id: "F1", footprint: "fuse-clips", at: "B4" }, { id: "R1", footprint: "res-4", at: at }] }] };
    };
    var under = P.build(file("D4")).errors.length, clear = P.build(file("D8")).errors.length;
    if (under > 0 && clear === 0) pass++; else { fail++; print("  FAIL  fuse body: under " + under + " errors, clear " + clear); }
  })();

  /* From the teacher's own circuits (22 Dec 2026): a spare gate tied to 0 V through a resistor is quiet,
     and a buzzer driven from a signal keeps its red lead. */
  (function () {
    var f = { app: "board-planner", v: 1, title: "tied", name: "", boardType: "stripboard", supply: 5, strips: [], wires: [], netNames: {},
      boards: [{ name: "Logic", size: { tracks: 10, holes: 20 }, cuts: ["C8", "D8", "E8", "F8", "G8", "H8", "I8"],
        links: [{ a: "A12", b: "C12", colour: "red" }, { a: "I5", b: "J5", colour: "black" }],
        parts: [{ id: "IC1", footprint: "dip-14", at: "C7", value: "7404" }, { id: "R1", footprint: "res-7", at: "C3", rot: 90, value: "10 k\u03a9" }],
        offBoard: [{ id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V", leads: [{ pin: "+", colour: "red", at: "A1" }, { pin: "-", colour: "black", at: "J1" }] },
                   { id: "BZ1", kind: "buzzer-leads", value: "buzzer", leads: [{ pin: "+", colour: "red", at: "B2" }, { pin: "-", colour: "black", at: "J3" }] }] }] };
    var m = P.build(f), codes = P.check(m).messages.map(function (x) { return x.code; });
    if (!m.errors.length && codes.indexOf("C11") < 0 && codes.indexOf("C20") < 0) pass++;
    else { fail++; print("  FAIL  tied spare gate / buzzer lead: " + codes.join(" ") + " errors " + m.errors.length); }
    f.boards[0].parts.push({ id: "P1", footprint: "term-1", at: "C2", value: "A", colour: "green" });   // a signal comes in: the gate is in use, its output open
    codes = P.check(P.build(f)).messages.map(function (x) { return x.code; });
    if (codes.indexOf("C11") >= 0) pass++; else { fail++; print("  FAIL  untied gate should give C11: " + codes.join(" ")); }
  })();

  /* The All boards strip (teacher, 22 Dec 2026): every board once, left to right from the supply board,
     every wire drawn, each body and wire number tagged so the page can pick it. */
  (function () {
    if (!SBD.projectRender) return;
    var f = base(), m = P.build(f), r = SBD.projectRender.strip(m, { scale: 1 }), ok = function (c, what) { if (c) pass++; else { fail++; print("  FAIL  strip: " + what); } };
    ok(r.boards.length === f.boards.length && r.order.length === f.boards.length, "every board once");
    ok(r.order[0] === 1, "the supply board is first: " + r.order.join(","));
    ok(r.boards.every(function (b, i) { return !i || b.x >= r.boards[i - 1].x + r.boards[i - 1].w; }), "boards left to right, no overlap");
    var nums = {}; (r.svg.match(/data-stripwire="\d+"/g) || []).forEach(function (t) { nums[t] = 1; });
    ok(Object.keys(nums).length === f.wires.length, "every wire drawn: " + Object.keys(nums).length + " of " + f.wires.length);
    ok((r.svg.match(/<svg [^>]*data-board="/g) || []).length === f.boards.length, "one nested drawing for each board");
    ok(r.w > 0 && r.h > 0 && /data-strip-view="1"/.test(r.svg), "sized and marked as the strip");
    var t = SBD.projectRender.strip(m, { scale: 1, rows: 2 }), n2 = {}; (t.svg.match(/data-stripwire="\d+"/g) || []).forEach(function (x) { n2[x] = 1; });
    var apart = t.boards.every(function (a, i) { return t.boards.every(function (b, j) { return i >= j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y; }); });
    ok(t.rows === 2 && t.w < r.w && t.h > r.h && apart, "two rows on a tall screen: narrower, taller, no board over another");
    ok(Object.keys(n2).length === f.wires.length, "two rows: every wire drawn");
    [r, t].forEach(function (q) {
      var b = (q.svg.match(/<g data-strip="[^"]*" transform="matrix\(0 1 1 0 [-\d.]+ [-\d.]+\)/g) || []).map(function (x) { var v = /data-strip="([^"]*)".* ([-\d.]+) ([-\d.]+)\)$/.exec(x); return { id: v[1], x: +v[2], y: +v[3] }; });
      ok(b.length === f.strips.length && b.every(function (a, i) { return b.every(function (c, j) { return i >= j || Math.abs(a.x - c.x) > 80 || Math.abs(a.y - c.y) > 60; }); }), "terminal strips in one gap sit apart: " + JSON.stringify(b));
    });
    ok(SBD.projectRender.strip(m, { scale: 1, rows: 1 }).svg.replace(/id="[^"]*"|url\([^)]*\)/g, "").length === r.svg.replace(/id="[^"]*"|url\([^)]*\)/g, "").length, "one row is as it was");
    var one = SBD.projectRender.board(m, 1, { scale: 1 });
    ok(/data-body="C1"/.test(one.svg), "a part body carries its ID");
    ok(/data-wire="1" data-wirepad="P1"/.test(one.svg), "a wire number carries its wire and pad");
    ok(one.rings && one.rings.P1 && one.vb && one.vb.length === 4, "the board reports its wire rings and view box");
  })();

  print("  project checks: " + pass + " passed, " + fail + " failed");
})();
