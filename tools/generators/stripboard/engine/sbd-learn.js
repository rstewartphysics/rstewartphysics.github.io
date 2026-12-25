/* sbd-learn.js: "is it the right circuit?" for Learn Stripboard.

   Loaded after sbd-engine.js, sbd-project.js and the question files.  It changes nothing the planner uses.
   SBD.project.check() says whether a board is safe and joined up; it cannot know which circuit was wanted.

     SBD.learn.question(q, layout) -> the question with the layout's `add` in it: use this one for the rest
     SBD.learn.project(q, layout)  -> a planner project of the worked layout
     SBD.learn.match(q, layout, m) -> { ok, unplaced: [ids], apart: [[pin, pin]], joined: [[pin, pin]] }
                                      m is SBD.project.build()'s model of the pupil's board.
                                      apart  = should be one connection, and is not
                                      joined = should be separate, and is not */
(function (root) {
  "use strict";
  var SBD = root.SBD;

  function question(q, y) {
    var a = y.add; if (!a) return q;
    var out = {}; Object.keys(q).forEach(function (k) { out[k] = q[k]; });
    out.components = q.components.concat(a.components);
    out.target = q.target.map(function (net) { return net.reduce(function (o, id) { return o.concat(a.joins[id] || []); }, net.slice()); });
    out.circuit = function (C, o) { var d = q.circuit(C, o); return { w: d.w, h: d.h, body: d.body + a.circuit(C, o) }; };
    return out;
  }

  function project(q, y) {
    var b = { name: "Board 1", size: { tracks: y.size[0], holes: y.size[1] }, parts: [], links: [], cuts: y.cuts.slice(), offBoard: [], testpoints: [] };
    y.parts.forEach(function (s) {
      var w = s.split(" "), x = { id: w[0], footprint: w[1], at: w[2], rot: Number(w[3]), value: w.slice(4).join(" ") };
      if (/^led-/.test(x.footprint)) x.type = "5 mm";
      if (/^ldr-/.test(x.footprint)) x.type = "small 5 mm";
      if (/^dip-/.test(x.footprint)) x.socket = true;
      b.parts.push(x);
    });
    y.pads.forEach(function (s) { var w = s.split(" "); b.parts.push({ id: w[0], footprint: "term-1", at: w[1], rot: 0, value: "", colour: "blue" }); });
    y.links.forEach(function (s) { var w = s.split(" "), h = w[0].split("-"); b.links.push({ a: h[0], b: h[1], colour: w[1] }); });
    y.tps.forEach(function (h, i) { b.testpoints.push({ id: "TP" + (i + 1), at: h, desc: "" }); });
    b.offBoard.push({ id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V",
                      leads: [{ pin: "+", colour: "red", at: y.psu[0] }, { pin: "-", colour: "black", at: y.psu[1] }] });
    (y.off || []).forEach(function (o) { b.offBoard.push(JSON.parse(JSON.stringify(o))); });
    return { app: "board-planner", v: 1, title: q.title, name: "", boardType: "stripboard", supply: 5, boards: [b], strips: [], wires: [], netNames: {} };
  }

  function pinHere(y, id) {
    var n = y.names || {}, dot = id.lastIndexOf("."), comp = id.slice(0, dot);
    if (comp === "+5V") return "PSU1.+";
    if (comp === "0V") return "PSU1.-";
    return n[id] || (n[comp] || comp) + id.slice(dot);
  }

  /* Legs that can be fitted either way round: which leg is which carries no information, so the board is
     read both ways and the better reading is kept.  Flips are tried one part at a time until none helps;
     each part joins the comparison only through its own two legs. */
  function match(q, y, m) {
    var skip = {}, want = {}, pins = [], unplaced = {};
    (q.dontcare || []).forEach(function (id) { skip[pinHere(y, id)] = 1; });
    q.target.forEach(function (net, i) {
      net.forEach(function (id) {
        var p = pinHere(y, id); if (skip[p]) return;
        want[p] = i;
        if (m.pins[p]) pins.push(p); else unplaced[p.slice(0, p.lastIndexOf("."))] = 1;
      });
    });
    var two = {};
    pins.forEach(function (p) {
      var c = p.slice(0, p.lastIndexOf(".")), part = m.parts[c];
      var fp = part && SBD.FOOTPRINTS[part.footprint];
      if (part && ((fp && fp.symmetric) || part.kind === "button" || part.kind === "motor")) (two[c] = two[c] || []).push(p);
    });
    var at = {}, real = {}; pins.forEach(function (p) { at[p] = m.pins[p].net; real[p] = p; });      // real = the leg on the board that is read as this one
    function faults() {
      var apart = [], joined = [];
      for (var i = 0; i < pins.length; i++) for (var j = i + 1; j < pins.length; j++) {
        var w = want[pins[i]] === want[pins[j]], g = at[pins[i]] === at[pins[j]];
        if (w && !g) apart.push([real[pins[i]], real[pins[j]]]);
        if (!w && g) joined.push([real[pins[i]], real[pins[j]]]);
      }
      return { apart: apart, joined: joined, n: apart.length + joined.length };
    }
    function flip(c) { var t = two[c], x = at[t[0]]; at[t[0]] = at[t[1]]; at[t[1]] = x; x = real[t[0]]; real[t[0]] = real[t[1]]; real[t[1]] = x; }
    var best = faults(), ids = Object.keys(two).filter(function (c) { return two[c].length === 2; }), better = best.n > 0;
    while (better) {
      better = false;
      ids.forEach(function (c) { flip(c); var f = faults(); if (f.n < best.n) { best = f; better = true; } else flip(c); });
    }
    // two parts in series between the same two connections can need both turned at once
    if (best.n) ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) {
      flip(a); flip(b); var f = faults(); if (f.n < best.n) best = f; else { flip(a); flip(b); }
    }); });
    var gone = Object.keys(unplaced);
    return { ok: !best.n && !gone.length, unplaced: gone, apart: best.apart, joined: best.joined };
  }
  /* The diagram as the question papers draw it (2025 Q11 and its marking instructions): each rail starts at an open
     circle with the voltage beside it, and the output is a solid dot labelled V output, not a box.  Only this page:
     the older pages keep sbd-circuit.js as it is.  An input is an open circle, like a supply. */
  function diagram(q) {
    var C = Object.create(SBD.circuit), t = function (x, y, a, cls, s) { return '<text class="' + cls + '" x="' + x + '" y="' + y + '" text-anchor="' + a + '">' + s + "</text>"; };
    var ring = function (x, y, cls) { return '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="4" style="fill:#fbfdfc"/>'; };
    C.rail = function (x1, x2, y, o) { var pos = o && o.pos;
      return C.wire([[x1, y], [x2, y]], pos ? "sbd-pos" : "sbd-wire") + ring(x1, y, pos ? "sbd-pos" : "sbd-wire") + t(x1 - 9, y + 4, "end", pos ? "sbd-poslab" : "sbd-clab", (o && o.label) || (pos ? "+5 V" : "0 V")); };
    C.term = function (x, y, o) { o = o || {};
      if (o.side === "r") return C.wire([[x - 7, y], [x, y]]) + '<circle cx="' + x + '" cy="' + y + '" r="4.5" fill="#10223a"/>' + t(x + 9, y + 4, "start", "sbd-clab", o.label === "OUT" ? 'V<tspan dy="3" font-size="75%">output</tspan>' : o.label);
      return C.wire([[x, y], [x + 7, y]]) + ring(x, y, "sbd-wire") + t(x - 9, y + 4, "end", "sbd-clab", o.label || ""); };
    var d = q.circuit(C, {});
    return { x: -16, w: d.w + 20, h: d.h, body: d.body };
  }
  SBD.learn = { diagram: diagram, question: question, project: project, match: match };
})(typeof globalThis !== "undefined" ? globalThis : this);
