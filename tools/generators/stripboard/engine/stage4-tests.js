/* The stage 4 acceptance run (SPEC-ELEC-APPS 12): every test project through the
   real engine, compared with its expect file and its reference nets.
   Loaded by run-stage4.sh after the engine files and the fixture (var STAGE4).

   Per copy:
     pins   every pin is on the same net as the tab's own approved net model (ref-nets)
     names  good copies only: each expected net has the same name (expect file)
     wires  good copies only: the same wire numbers on each net
     place  the engine finds no placement error the board should not have
     msgs   the messages equal the expect file exactly: code, level, label, text, tab, order
            ("-" until SBD.project.check exists) */
(function () {
  var P = SBD.project, rows = [], notes = [], pass = 0;
  var canon = function (groups) { return groups.map(function (g) { return g.slice().sort().join(" "); }).sort(); };

  STAGE4.forEach(function (t) {
    var row = { copy: t.copy, pins: "FAIL", names: "", wires: "", place: "ok", msgs: "-" }, m;
    try { m = P.build(t.project); }
    catch (e) { row.pins = "ERROR"; notes.push(t.copy + ": build threw " + e.message); rows.push(row); return; }

    var got = canon(m.nets.map(function (n) { return n.pins; })), want = canon(t.ref.groups);
    if (JSON.stringify(got) === JSON.stringify(want)) row.pins = "ok";
    else {
      want.filter(function (g) { return got.indexOf(g) < 0; }).forEach(function (g) { notes.push(t.copy + " pins: expected net [" + g + "]"); });
      got.filter(function (g) { return want.indexOf(g) < 0; }).forEach(function (g) { notes.push(t.copy + " pins: engine net   [" + g + "]"); });
    }

    if (m.errors.length) {
      row.place = "FAIL";
      m.errors.forEach(function (e) { notes.push(t.copy + " place: board " + e.board + " " + e.code + ": " + e.msg); });
    }

    if (Array.isArray(t.expect.nets)) {
      row.names = "ok"; row.wires = "ok";
      t.expect.nets.forEach(function (en) {
        var key = en.pins.slice().sort().join(" ");
        var gn = m.nets.filter(function (n) { return n.pins.slice().sort().join(" ") === key; })[0];
        if (!gn) return;                                   // already reported under pins
        if (gn.name !== en.name) { row.names = "FAIL"; notes.push(t.copy + " names: expected \"" + en.name + "\", engine \"" + gn.name + "\""); }
        if (JSON.stringify(gn.wires) !== JSON.stringify(en.wires.slice().sort(function (a, b) { return a - b; }))) {
          row.wires = "FAIL"; notes.push(t.copy + " wires: " + en.name + " expected " + JSON.stringify(en.wires) + ", engine " + JSON.stringify(gn.wires));
        }
      });
    }

    if (typeof P.check === "function") {
      var out = P.check(m), msgs = out.messages || out;
      var g = msgs.map(function (x) { return [x.code, x.level, x.label, x.text, x.tab]; });
      var w = t.expect.messages.map(function (x) { return [x.code, x.level, x.label, x.text, x.tab]; });
      row.msgs = JSON.stringify(g) === JSON.stringify(w) ? "ok" : "FAIL";
      if (row.msgs === "FAIL") {
        for (var i = 0; i < Math.max(g.length, w.length); i++) {
          if (JSON.stringify(g[i]) === JSON.stringify(w[i])) continue;
          notes.push(t.copy + " msgs " + (i + 1) + ": expected " + (w[i] ? JSON.stringify(w[i]) : "(none)"));
          notes.push(t.copy + " msgs " + (i + 1) + ": engine   " + (g[i] ? JSON.stringify(g[i]) : "(none)"));
        }
      }
      if (out.summary !== undefined && out.summary !== t.expect.checks) {
        row.msgs = "FAIL"; notes.push(t.copy + " summary: expected \"" + t.expect.checks + "\", engine \"" + out.summary + "\"");
      }
    }
    row.all = ["pins", "names", "wires", "place", "msgs"].every(function (k) { return row[k] === "ok" || row[k] === ""; });
    if (row.all) pass++;
    rows.push(row);
  });

  var pad = function (s, n) { s = String(s); while (s.length < n) s += " "; return s; };
  print("  copy  pins   names  wires  place  msgs");
  rows.forEach(function (r) {
    print("  " + pad(r.copy, 6) + pad(r.pins, 7) + pad(r.names || ".", 7) + pad(r.wires || ".", 7) + pad(r.place, 7) + r.msgs);
  });
  if (notes.length) { print(""); notes.forEach(function (n) { print("  " + n); }); }
  print("");
  print("  stage 4: " + pass + " of " + rows.length + " copies pass" +
        (typeof P.check === "function" ? "" : "  (messages not compared: SBD.project.check is not built yet)"));
})();
