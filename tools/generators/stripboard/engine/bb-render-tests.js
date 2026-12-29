/* bb-render-tests.js: the breadboard drawings (SBD.projectRender with boardType "breadboard").
   Every part the breadboard allows, at every hole and turn on both boards: each leg is drawn in the hole the engine
   gives it.  Each part is then drawn on a board at every turn, with no exception.  Run: run-bb-project.sh */
(function () {
  "use strict";
  var SBD = globalThis.SBD, P = SBD.project, pass = 0, fail = 0;
  function ok(name, c, extra) { if (c) pass++; else { fail++; if (fail < 20) print("FAIL " + name + (extra ? ": " + extra : "")); } }
  var MM = 24, fps = Object.keys(SBD.FOOTPRINTS).filter(function (f) { return P.breadPart(f) === f && !/^pnp/.test(f); });      // no PNP parts in this course
  ok("there are parts to draw", fps.length > 25, fps.length);

  [30, 63].forEach(function (cols) {
    var b = P.boardFor("breadboard", 14, cols), places = 0;
    fps.forEach(function (f) {
      var fp = SBD.FOOTPRINTS[f], bad = "", fits = 0;
      [0, 90, 180, 270].forEach(function (rot) {
        for (var r = 0; r < 14; r++) for (var c = 1; c <= cols; c++) {
          var cells = SBD.cellsOf(fp, { r: r, c: c }, rot, b).pins;
          if (cells.some(function (q) { return q.hole.r < 0; })) continue;
          fits++;
          var legs = SBD.projectRender.legsAt(b, { footprint: f, at: SBD.ref({ r: r, c: c }), rot: rot });
          cells.forEach(function (q) {
            var p = legs[q.pin];
            if (Math.abs(p.x - (q.hole.c - 1) * MM) > 0.01 || Math.abs(p.y - b.rowY[q.hole.r] * MM) > 0.01) bad = f + " " + rot + " at " + SBD.ref({ r: r, c: c }) + " pin " + q.pin;
          });
        }
      });
      places += fits;
      ok(f + " has a place on the " + cols + " column board", fits > 0);
      ok(f + " is drawn in its holes, " + cols + " columns", !bad, bad);
      [0, 90, 180, 270].forEach(function (rot) {
        var err = "", svg = "", size = { tracks: 14, holes: cols };
        for (var r = 2, at = null; r < 12 && !at; r++) for (var c = 5; c < 20 && !at; c++)
          if (SBD.cellsOf(fp, { r: r, c: c }, rot, b).pins.every(function (q) { return q.hole.r > 1 && q.hole.r < 12; })) at = SBD.ref({ r: r, c: c });
        if (!at) return;
        try {
          var m = P.build({ app: "board-planner", v: 1, title: "t", boardType: "breadboard", supply: 5, strips: [], wires: [], netNames: {},
            boards: [{ name: "B", size: size, parts: [{ id: "X1", footprint: f, at: at, rot: rot, value: /^dip-14/.test(f) ? "7408" : /^dip-8/.test(f) ? "555" : "" }], links: [], cuts: [], offBoard: [], testpoints: [] }] });
          svg = SBD.projectRender.board(m, 1, {}).svg;
        } catch (e) { err = e.message; }
        ok(f + " drawn at " + rot + ", " + cols + " columns", !err && !/NaN|undefined/.test(svg), err || "NaN in the drawing");
        ok(f + " has every pin dot", fp.pins.every(function (q) { return svg.indexOf('data-pin="X1.' + q.pin + '"') > 0; }) || f === "term-1");
        ok(f + " has a drawing of its own", SBD.projectRender.hasDrawing(f));
      });
    });
    print("  " + cols + " columns: " + places + " places checked");
  });

  /* the board itself */
  var svg = SBD.projectRender.board(P.build({ app: "board-planner", v: 1, title: "t", boardType: "breadboard", supply: 5, strips: [], wires: [], netNames: {},
    boards: [{ name: "B", size: { tracks: 14, holes: 30 }, parts: [], links: [], cuts: [], offBoard: [], testpoints: [] }] }), 1, {}).svg;
  ok("one slab and one channel", svg.split("data-slab").length === 2 && svg.split("data-channel").length === 2);
  ok("four printed rail lines, two red and two blue", svg.split('data-rail="+"').length === 3 && svg.split('data-rail="\u2212"').length === 3);
  ok("400 holes on the half board", svg.split('stroke-width="0.9"/>').length - 1 === 400, svg.split('stroke-width="0.9"/>').length - 1);

  print("  breadboard drawings: " + pass + " passed, " + fail + " failed");
  if (fail) quit(1);
})();
