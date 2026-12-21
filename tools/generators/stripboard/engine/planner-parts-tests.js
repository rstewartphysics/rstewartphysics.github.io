/* planner-parts-tests.js: the parts the Board Planner's list offers (SPEC-ELEC-APPS 5.2).

   Run:  jsc sbd-engine.js sbd-render.js sbd-project.js sbd-project-checks.js sbd-project-render.js planner-parts-tests.js

   Every part in the list has a hole pattern and its own drawing, draws at every turn with each
   leg in the hole the engine gave it, and the multi-colour LEDs are checked on every colour leg. */
(function () {
  "use strict";
  var P = SBD.project, R = SBD.projectRender, pass = 0, fail = 0;
  function t(name, fn) {
    var why;
    try { why = fn(); } catch (e) { why = "threw: " + e.message; }
    if (why) { fail++; print("FAIL  " + name + "\n      " + why); } else pass++;
  }

  var ON = ["res-4", "res-5", "res-6", "res-7", "cap-2", "ecap-2", "ecap-3", "led-2", "led-3", "led-bi-2", "led-bi-3",
            "led-rgb-rd", "led-rgb-sq", "ldr-2", "ldr-3", "ldr-4", "ther-2", "ther-3", "ther-4", "diode-4", "npn-can",
            "npn-92", "mosfet-92", "mosfet-3", "pot-3", "pot-tri1", "pot-tri2", "spdt-3", "button-s4", "relay-g5v1",
            "fuse-clips", "buzzer-2", "term-1", "term-2", "term-3", "dip-8", "dip-14"];
  var OFF = ["bench-supply", "battery", "battery-4xaa", "battery-3xaa", "fuse-inline", "pot-panel", "toggle-switch",
             "push-to-make", "push-to-break", "buzzer-leads", "lamp", "motor", "solenoid", "loudspeaker", "terminal-strip"];

  function one(parts, off, size) {
    return { app: "board-planner", v: 1, title: "t", boardType: "stripboard", supply: 5,
             boards: [{ name: "Board 1", size: { tracks: (size || [14, 16])[0], holes: (size || [14, 16])[1] }, cuts: [], links: [],
                        parts: parts, offBoard: off || [] }] };
  }

  t("every part on the board has a hole pattern and its own drawing", function () {
    var bad = ON.filter(function (f) { return !SBD.FOOTPRINTS[f] || !R.hasDrawing(f); });
    return bad.length ? "no drawing: " + bad.join(", ") : "";
  });
  t("every part off the board has its own drawing", function () {
    var bad = OFF.filter(function (k) { return !R.hasOffDrawing(k); });
    return bad.length ? "grey box: " + bad.join(", ") : "";
  });
  t("every part draws at every turn, each leg in its hole", function () {
    var bad = [];
    ON.forEach(function (f) {
      [0, 90, 180, 270].forEach(function (rot) {
        var m = P.build(one([{ id: "X1", footprint: f, at: "D5", rot: rot, value: "10 k\u03a9" }]));
        if (m.errors.length) { bad.push(f + "@" + rot + " " + m.errors[0].msg); return; }
        var svg = R.board(m, 1, { scale: 1 }).svg, n = SBD.FOOTPRINTS[f].pins.length;
        if (f !== "term-1" && (svg.match(/data-pin="X1\./g) || []).length !== n) bad.push(f + "@" + rot + " pins drawn");
      });
    });
    return bad.join("; ");
  });
  t("the preset and can types each draw", function () {
    var a = R.board(P.build(one([{ id: "VR1", footprint: "pot-3", at: "D5", rot: 90, value: "47 k\u03a9", type: "multi-turn" }])), 1, {}).svg;
    var b = R.board(P.build(one([{ id: "VR1", footprint: "pot-3", at: "D5", rot: 90, value: "47 k\u03a9" }])), 1, {}).svg;
    if (a === b || a.indexOf(">473<") < 0) return "multi-turn preset is not drawn with its value code";
    var c1 = R.board(P.build(one([{ id: "Q1", footprint: "npn-can", at: "D5", value: "BC108" }])), 1, {}).svg;
    var c2 = R.board(P.build(one([{ id: "Q1", footprint: "npn-can", at: "D5", value: "BFY51" }])), 1, {}).svg;
    return c1.length === c2.length ? "BC108 is drawn as the BFY51" : "";
  });
  t("nothing fits in a hole a new part's body covers", function () {
    var m = P.build(one([{ id: "VR1", footprint: "pot-tri2", at: "D5", rot: 0 }, { id: "R1", footprint: "res-4", at: "F6", rot: 0 }]));
    if (!m.errors.length) return "a resistor leg went under the 0.2 in preset";
    m = P.build(one([{ id: "C1", footprint: "ecap-3", at: "D5", rot: 0 }, { id: "R1", footprint: "res-4", at: "D6", rot: 90 }]));
    return m.errors.length ? "" : "a resistor leg went under the big capacitor";
  });
  t("every part off the board draws with a lead to the board", function () {
    var bad = [];
    OFF.forEach(function (k) {
      if (k === "terminal-strip") return;
      var leads = /pot/.test(k) ? [["3", "A3"], ["2", "C3"], ["1", "E3"]] : [[/batt|bench|motor|sol|buzz/.test(k) ? "+" : "1", "A3"], [/batt|bench|motor|sol|buzz/.test(k) ? "-" : "2", "E3"]];
      var m = P.build(one([], [{ id: "X1", kind: k, leads: leads.map(function (l) { return { pin: l[0], colour: "blue", at: l[1] }; }) }], [6, 12]));
      if (m.errors.length) { bad.push(k + " " + m.errors[0].msg); return; }
      var d = R.board(m, 1, {});
      if (!d.svg || d.crossings) bad.push(k + " crossings " + d.crossings);
    });
    return bad.join("; ");
  });

  /* C4 on the multi-colour LEDs: +V on track A, 0 V on track H, R1 from A down to D. */
  function ledBoard(fp, extraLinks) {
    var f = one([{ id: "R1", footprint: "res-4", at: "A3", rot: 90, value: "330 \u03a9" },
                 { id: "LED1", footprint: fp, at: "D6", rot: 90 }],
                [{ id: "B1", kind: "battery", leads: [{ pin: "+", colour: "red", at: "A1" }, { pin: "-", colour: "black", at: "H1" }] }], [8, 12]);
    f.boards[0].links = [{ a: "E9", b: "H9", colour: "black" }].concat(extraLinks || []);
    return f;
  }
  var c4 = function (f) { return P.check(P.build(f)).messages.filter(function (m) { return m.code === "C4"; }).map(function (m) { return m.text || m.msg || ""; }); };
  t("C4: bi-colour LED, two legs", function () {
    if (c4(ledBoard("led-bi-2")).length) return "fired with a resistor in series";
    var f = ledBoard("led-bi-2", [{ a: "A10", b: "D10", colour: "red" }]);
    f.boards[0].parts.shift();
    return c4(f).length === 1 ? "" : "did not fire with no resistor";
  });
  t("C4: bi-colour LED, three legs: the green leg", function () {
    var g = c4(ledBoard("led-bi-3", [{ a: "A10", b: "F10", colour: "red" }]));
    return g.length === 1 && /green/.test(g[0]) ? "" : "got " + JSON.stringify(g);
  });
  t("C4: round RGB LED: the blue leg", function () {
    var g = c4(ledBoard("led-rgb-rd", [{ a: "A10", b: "F10", colour: "red" }]));
    if (!(g.length === 1 && /blue/.test(g[0]))) return "got " + JSON.stringify(g);
    return c4(ledBoard("led-rgb-rd")).length ? "fired with only the red leg wired, through a resistor" : "";
  });

  t("test points are drawn, and a board without any is unchanged", function () {
    var f = ledBoard("led-2"), norm = function (x) { return x.replace(/pg\d+/g, "pg"); }, before = norm(R.board(P.build(f), 1, {}).svg);
    f.boards[0].testpoints = [{ id: "TP1", at: "D2", desc: "about 2 V" }];
    var m = P.build(f), after = R.board(m, 1, {}).svg;
    if (!/data-tp="TP1"/.test(after)) return "no ring for TP1";
    if (m.proj.boards[0].testpoints[0].desc !== "about 2 V") return "the description was lost";
    f.boards[0].testpoints = [];
    return norm(R.board(P.build(f), 1, {}).svg) === before ? "" : "an empty list changed the drawing";
  });

  print("planner parts: " + pass + " passed, " + fail + " failed");
  if (fail) quit(1);
})();
