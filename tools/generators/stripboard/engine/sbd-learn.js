/* sbd-learn.js: "is it the right circuit?" for Learn Stripboard.

   Loaded after sbd-engine.js, sbd-project.js and the question files.  It changes nothing the planner uses.
   SBD.project.check() says whether a board is safe and joined up; it cannot know which circuit was wanted.

     SBD.learn.question(q, layout) -> the question with the layout's `add` in it: use this one for the rest
     SBD.learn.project(q, layout)  -> a planner project of the worked layout
     SBD.learn.match(q, layout, m) -> { ok, unplaced: [ids], apart: [[pin, pin]], joined: [[pin, pin]], unused, spare, order }
                                      m is SBD.project.build()'s model of the pupil's board.
                                      apart  = should be one connection, and is not
                                      joined = should be separate, and is not
                                      unused = a chip pin the diagram does not use, and what it is joined to
                                      spare  = an input of a gate that is not used, and is not on 0 V or +5 V
                                      order  = [id, id] when the only fault is two parts in series the other way about
     SBD.learn.swapped(q, layout, project) -> are the two supply leads the wrong way about?

   A layout with board: "breadboard" (learn-boards-bb.js) makes a breadboard project, and is marked and described as one. */
(function (root) {
  "use strict";
  var SBD = root.SBD;

  /* R1 is 33 k\u03a9 in Frost warning, so LED1 lights near 0 \u00b0C.  With 10 k\u03a9 it would light near 25 \u00b0C.  Only this page changes. */
  var VALUES = { "frost-comparator": { R1: "33 k\u03a9" } };

  /* The exam papers and the planner call a transistor TR1.  questions.js says Q1, and the older pages still use it. */
  function named(q) {
    var out = {}, fix = function (x) { return JSON.parse(JSON.stringify(x).replace(/\bQ(\d)\b(?=["'. ])/g, "TR$1")); };
    Object.keys(q).forEach(function (k) { out[k] = q[k]; });
    out.components = fix(q.components); out.target = fix(q.target); if (q.dontcare) out.dontcare = fix(q.dontcare);
    out.circuit = function (C, o) { var D = Object.create(C); D.npn = function (x, y, z) { var w = {}; Object.keys(z || {}).forEach(function (k) { w[k] = z[k]; }); if (w.label) w.label = w.label.replace(/^Q(?=\d)/, "TR"); return C.npn(x, y, w); };
      var v = VALUES[q.id] || {}; D.res = function (x, y, z) { var w = {}; Object.keys(z || {}).forEach(function (k) { w[k] = z[k]; }); if (v[w.label]) w.value = v[w.label]; return C.res(x, y, w); }; return q.circuit(D, o); };
    return out;
  }
  function question(q, y) {
    var a = y.add, out = named(q); if (!a) return out;
    out.components = out.components.concat(a.components);
    out.target = out.target.map(function (net) { return net.reduce(function (o, id) { return o.concat(a.joins[id] || []); }, net.slice()); });
    var base = out.circuit; out.circuit = function (C, o) { var d = base(C, o); return { w: d.w, h: d.h, body: d.body + a.circuit(C, o) }; };
    return out;
  }

  function onBread(y) { return y.board === "breadboard"; }
  function project(q, y) {
    var b = { name: "Board 1", size: { tracks: y.size[0], holes: y.size[1] }, parts: [], links: [], cuts: y.cuts.slice(), offBoard: [], testpoints: [] };
    y.parts.forEach(function (s) {
      var w = s.split(" "), x = { id: w[0], footprint: w[1], at: w[2], rot: Number(w[3]), value: w.slice(4).join(" ") };
      if (/^led-/.test(x.footprint)) x.type = "5 mm";
      if (/^ldr-/.test(x.footprint)) x.type = "small 5 mm";
      if (/^dip-/.test(x.footprint) && !onBread(y)) x.socket = true;
      b.parts.push(x);
    });
    y.pads.forEach(function (s) { var w = s.split(" "); b.parts.push({ id: w[0], footprint: "term-1", at: w[1], rot: 0, value: "", colour: "blue" }); });
    y.links.forEach(function (s) { var w = s.split(" "), h = w[0].split("-"); b.links.push({ a: h[0], b: h[1], colour: w[1] }); });
    y.tps.forEach(function (h, i) { b.testpoints.push({ id: "TP" + (i + 1), at: h, desc: "" }); });
    b.offBoard.push({ id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V",
                      leads: [{ pin: "+", colour: "red", at: y.psu[0] }, { pin: "-", colour: "black", at: y.psu[1] }] });
    (y.off || []).forEach(function (o) { b.offBoard.push(JSON.parse(JSON.stringify(o))); });
    return { app: "board-planner", v: 1, title: q.title, name: "", boardType: onBread(y) ? "breadboard" : "stripboard", supply: 5, boards: [b], strips: [], wires: [], netNames: {} };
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
  /* The gates of one chip are all the same, and so are the two inputs of a gate.  The diagram does not say which to use,
     so every choice is tried.  Each is a map from the pin the question names to the pin it could be instead. */
  var TWO = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
  var GATES = { "7400": TWO, "7408": TWO, "7432": TWO, "7486": TWO, "7402": [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]],
                "7404": [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]] };
  function choices(y, want) {
    var out = [{}];
    y.parts.forEach(function (s) {
      var w = s.split(" "), id = w[0], all = GATES[w[4]]; if (!all) return;
      var used = all.filter(function (g) { return g.some(function (p) { return want[id + "." + p] !== undefined; }); }), maps = [];
      (function next(i, map, taken) {
        if (i === used.length) { maps.push(map); return; }
        [used[i]].concat(all.filter(function (g) { return g !== used[i]; })).forEach(function (g) {
          if (taken.indexOf(g) >= 0) return;
          (g.length === 3 ? [[0, 1, 2], [1, 0, 2]] : [[0, 1]]).forEach(function (o) {
            var n = {}; Object.keys(map).forEach(function (k) { n[k] = map[k]; });
            used[i].forEach(function (p, j) { n[id + "." + p] = id + "." + g[o[j]]; });
            next(i + 1, n, taken.concat([g]));
          });
        });
      })(0, {}, []);
      out = maps;      // one gate chip on a board
    });
    return out;
  }
  /* Two inputs that are only swapped with each other on one gate: the circuit works the same, so it needs its own words. */
  function sameGate(q, y, m, want) {
    var maps = choices(y, want), nets = q.target.map(function (net) { return net.map(function (id) { return pinHere(y, id); }); }), found = null;
    var pad = function (pin) { var net = nets.filter(function (n) { return n.indexOf(pin) >= 0; })[0] || []; return net.filter(function (p) { return m.parts[p.slice(0, -2)] && m.parts[p.slice(0, -2)].kind === "pad"; })[0]; };
    y.parts.forEach(function (s) {
      var w = s.split(" ");
      (GATES[w[4]] || []).forEach(function (g) {
        var a = pad(w[0] + "." + g[0]), b = pad(w[0] + "." + g[1]); if (g.length < 3 || found || !a || !b) return;
        if (maps.some(function (map) { var r = read(q, y, m, map, [a, b]); return !r.apart.length && !r.joined.length; })) found = { pins: [a, b], chip: w[0] };
      });
    });
    return found;
  }
  function match(q, y, m) {
    var want = {}, best = null; q.target.forEach(function (net) { net.forEach(function (id) { if ((q.dontcare || []).indexOf(id) < 0) want[pinHere(y, id)] = 1; }); });
    choices(y, want).some(function (map) {
      var r = read(q, y, m, map); r.n = (r.apart.length + r.joined.length) * 100 + r.unused.length + r.spare.length;
      if (!best || r.n < best.n) best = r;
      return !best.n;
    });
    if (best.n && !best.unplaced.length && !best.order) best.swap = sameGate(q, y, m, want);
    return best;
  }
  function read(q, y, m, map, sw) {
    var skip = {}, want = {}, pins = [], unplaced = {};
    (q.dontcare || []).forEach(function (id) { skip[pinHere(y, id)] = 1; });
    q.target.forEach(function (net, i) {
      net.forEach(function (id) {
        var p = pinHere(y, id); if (skip[p]) return;
        p = map[p] || p;
        want[p] = i;
        if (m.pins[p]) pins.push(p); else unplaced[p.slice(0, p.lastIndexOf("."))] = 1;
      });
    });
    var two = {};      // legs that can be swapped.  A changeover switch works either way round
    pins.forEach(function (p) {
      var c = p.slice(0, p.lastIndexOf(".")), part = m.parts[c];
      var fp = part && SBD.FOOTPRINTS[part.footprint];
      if (part && ((fp && fp.symmetric) || part.kind === "button" || part.kind === "motor" || (part.kind === "switch" && /\.[12]$/.test(p)))) (two[c] = two[c] || []).push(p);
    });
    var at = {}, real = {}; pins.forEach(function (p) { at[p] = m.pins[p].net; real[p] = p; });      // real = the leg on the board that is read as this one
    if (sw) { var held = at[sw[0]]; at[sw[0]] = at[sw[1]]; at[sw[1]] = held; }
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
    var gone = Object.keys(unplaced), order = best.n && !gone.length ? otherWay() : null;
    /* Two parts in series the other way about: the leg that faced one side now faces the middle.  It is one mistake. */
    function otherWay() {
      var legs = {}, found = null; pins.forEach(function (p) { var c = p.slice(0, p.lastIndexOf(".")), k = m.parts[c].kind; if (/^(resistor|led|ldr|thermistor|ecap|diode)$/.test(k)) (legs[c] = legs[c] || []).push(p); });
      var two2 = Object.keys(legs).filter(function (c) { return legs[c].length === 2; });
      two2.forEach(function (a, i) { two2.slice(i + 1).forEach(function (b) {
        var am = legs[a].filter(function (p) { return legs[b].some(function (z) { return want[z] === want[p]; }); })[0], bm = am && legs[b].filter(function (z) { return want[z] === want[am]; })[0]; if (found || !am) return;
        var ae = legs[a][legs[a][0] === am ? 1 : 0], be = legs[b][legs[b][0] === bm ? 1 : 0], was = [at[ae], at[am], at[be], at[bm]];
        [0, 1, 2, 3].some(function (k) {                          // each may also be turned round, if its legs are alike
          if ((k & 1 && !two[a]) || (k & 2 && !two[b])) return false;
          at[k & 2 ? be : bm] = was[k & 1 ? 1 : 0]; at[k & 2 ? bm : be] = was[k & 1 ? 0 : 1]; at[ae] = was[3]; at[am] = was[2];
          if (!faults().n) { found = [a, b]; return true; }
          at[ae] = was[0]; at[am] = was[1]; at[be] = was[2]; at[bm] = was[3]; return false;
        });
      }); });
      return found;
    }
    /* The chip pins the diagram does not use.  Pin 8 of a 741 is joined to nothing inside, so it can go anywhere. */
    var unused = [], spare = [];
    Object.keys(m.parts).forEach(function (id) {
      var part = m.parts[id], gates = GATES[part.chip], free = function (n) { return want[id + "." + n] === undefined; }; if (part.kind !== "chip") return;
      var on = function (n) { var p = m.netOf(id + "." + n); return p ? p.pins.filter(function (x) { return x !== id + "." + n; }) : []; };
      if (!gates) { (q.dontcare || []).forEach(function (x) { x = pinHere(y, x); if (x === id + ".8" && part.chip === "741") return; var n = x.slice(id.length + 1), o = on(n); if (x.indexOf(id + ".") === 0 && o.length) unused.push({ pin: x, to: o[0], rail: m.isPos(x) ? "+" : m.isNeg(x) ? "-" : "" }); }); return; }
      var ins = {}, outs = {}; gates.forEach(function (g) { if (!g.every(free)) return; g.forEach(function (n, i) { (i < g.length - 1 ? ins : outs)[id + "." + n] = 1; }); });
      Object.keys(ins).forEach(function (x) { if (m.isPos(x) || m.isNeg(x)) return; var o = on(x.slice(id.length + 1)), rail = [want["PSU1.+"], want["PSU1.-"]];
        if (o.some(function (z) { return want[z] !== undefined && rail.indexOf(want[z]) >= 0; })) return;      // with legs that belong on a rail: that is the fault to name
        spare.push({ pin: x, to: o.filter(function (z) { return outs[z]; })[0] || null }); });
      Object.keys(outs).forEach(function (x) { var o = on(x.slice(id.length + 1)).filter(function (z) { return !ins[z]; }); if (o.length) unused.push({ pin: x, to: o.filter(function (z) { return !outs[z]; })[0] || o[0], rail: m.isPos(x) ? "+" : m.isNeg(x) ? "-" : "", out: true }); });
    });
    return { ok: !best.n && !gone.length && !unused.length && !spare.length, unplaced: gone, apart: best.apart, joined: best.joined, unused: unused, spare: spare, order: order, want: want, at: at };
  }
  /* Are the supply leads the wrong way about?  Judged by the leads and by what can only go one way round: a breadboard's
     marked rails, the chips, LEDs and transistors on each lead's track, and red and black links.  Parts that work either
     way round say nothing, so an LED before its resistor is not taken for a swapped supply. */
  function sided(r, m) {
    var plus = m.pins["PSU1.+"], minus = m.pins["PSU1.-"], score = 0; if (!plus || !minus || plus.net === minus.net) return 0;
    var b = m.proj.boards[0], real = m.boards[0].board;
    if (real.real) {
      var pol = [plus, minus].map(function (p) { var x = p.hole && real.rails.filter(function (q) { return q.r === p.hole.r; })[0]; return x ? (x.pol === "+" ? 1 : -1) : 0; });
      if (pol[0] && pol[1] && pol[0] !== pol[1]) return pol[0] > 0 ? -1 : 1;
    }
    Object.keys(r.want).forEach(function (p) {
      var c = p.slice(0, p.lastIndexOf(".")), part = m.parts[c]; if (!m.pins[p] || c === "PSU1" || !/^(chip|led|ecap|diode|npn|buzzer|motor)$/.test(part.kind)) return;
      var w = r.want[p] === r.want["PSU1.+"] ? 1 : r.want[p] === r.want["PSU1.-"] ? -1 : 0, is = m.pins[p].net === plus.net ? 1 : m.pins[p].net === minus.net ? -1 : 0;
      if (w && is) score += w === is ? -1 : 1;
    });
    b.links.forEach(function (l) { var n = (l.colour === "red" || l.colour === "black") && (m.netAt(1, l.a) || m.netAt(1, l.b)), is = n ? n.i === plus.net ? "red" : n.i === minus.net ? "black" : "" : ""; if (is) score += is === l.colour ? -1 : 1; });
    return score;
  }
  function swapPsu(p) { var x = copy(p); x.boards[0].offBoard.forEach(function (o) { if (o.id === "PSU1" && o.leads.length === 2) { var t = o.leads[0].at; o.leads[0].at = o.leads[1].at; o.leads[1].at = t; } }); return x; }
  /* Two parts that work either way round, such as an LDR and a resistor, do not settle it.  Then + below 0 V is the
     sign, as + goes at the top, but only if turning the leads round makes the whole board right. */
  function upside(m, z) { var a = m.pins["PSU1.+"], b = m.pins["PSU1.-"]; return !!(z.ok && a && b && a.hole && b.hole && a.hole.r > b.hole.r && !m.boards[0].board.real); }
  function swapped(q, y, p) {
    var m = SBD.project.build(copy(p)), r = match(q, y, m), z = match(q, y, SBD.project.build(swapPsu(p))), s = sided(r, m); if (r.ok) return false;
    return (s > 0 && (z.ok || r.apart.length + r.joined.length - z.apart.length - z.joined.length >= 2)) || (!s && upside(m, z));
  }

  /* Test yourself: the marks for a planned board (scheme agreed with the teacher, 25 Dec 2026).

       no chip   6 = supply 1, connections 4, safe 1
       a chip   10 = supply 1, chip across its tracks 1, cuts 1, connections 5, spare inputs and pull-downs 1, safe 1
                     (a chip with no gates has no spare inputs or pull-downs: that mark goes to connections)
     On a breadboard the chip goes across the centre channel, and "every rail in use is fed" takes the place of the cuts.

     One mistake is not marked twice.  So a swapped supply, a turned chip and a missing cut each lose their own mark, and
     the rest is marked as if they were right; and a mistake that loses the safe mark is not taken off connections too. */
  var DANGER = /^C(1|3|4|5|6|7|24|25|31|32|34|41)$/, copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  function lost(r, skip, turn) {
    var at = {}, by = {}, total = 0, pins = Object.keys(r.want).filter(function (p) { return !skip(p); });
    pins.forEach(function (p) { at[p] = r.at[p] === undefined ? "none " + p : "n" + r.at[p]; (by[r.want[p]] = by[r.want[p]] || []).push(p); });
    Object.keys(by).forEach(function (t) { total += by[t].length - 1; });
    function count() {
      var nets = {}, edge = 0, cells = [], used = {}, right = 0;
      Object.keys(by).forEach(function (t) { var n = {}; by[t].forEach(function (p) { n[at[p]] = (n[at[p]] || 0) + 1; (nets[at[p]] = nets[at[p]] || {})[t] = 1; });
        edge += Object.keys(n).length - 1; Object.keys(n).forEach(function (x) { cells.push([n[x], x, "t" + t]); }); });
      Object.keys(nets).forEach(function (x) { edge += Object.keys(nets[x]).length - 1; });
      cells.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (c) { if (used[c[1]] || used[c[2]]) return; used[c[1]] = used[c[2]] = 1; right += c[0]; });
      return Math.min(edge, pins.length - right, total);
    }
    var n = count(), turned = 0;
    turn.forEach(function (t) {                                  // a part turned round is one mistake, not two
      if (at[t[0]] === undefined || at[t[1]] === undefined) return;
      var x = at[t[0]], k; at[t[0]] = at[t[1]]; at[t[1]] = x; k = count();
      if (k <= n - 1) { n = k; turned++; } else { x = at[t[0]]; at[t[0]] = at[t[1]]; at[t[1]] = x; }
    });
    return { lost: Math.min(total, n + turned), total: total, at: at };
  }
  function across(c) {                    // one row of pins on each side of the channel, whichever way the notch points
    var pins = SBD.cellsOf(SBD.FOOTPRINTS[c.footprint], SBD.parseRef(c.at), c.rot || 0, SBD.project.boardFor("breadboard", 14, 63)).pins;
    return c.rot % 180 === 0 && pins.every(function (x) { return x.hole.r === 6 || x.hole.r === 7; });
  }
  /* The rails: both supply leads go in rails, and every rail with something in it is joined to one of them.
     Gives the links that would put it right, so the rest is marked as if they were there. */
  function rails(now, psu) {
    var real = now.m.boards[0].board, on = {}, add = [], used = {}, b = now.p.boards[0], sees = now.m;
    // a missing supply has lost its own mark: see whether the rails would be fed with one on the top pair
    if (!psu) { psu = { id: "PSU1", kind: "bench-supply", value: "Bench supply 5 V", leads: [{ pin: "+", colour: "red", at: "B1" }, { pin: "-", colour: "black", at: "A1" }] };
      psu.leads.forEach(function (l) { for (var k = 1; k <= real.cols; k++) { var h = SBD.ref({ r: SBD.parseRef(l.at).r, c: k }); if (SBD.isHole(real, { r: SBD.parseRef(h).r, c: k }) && !b.links.some(function (x) { return x.a === h || x.b === h; })) { l.at = h; return; } } });
      var t = copy(now.p); t.boards[0].offBoard.push(psu); sees = SBD.project.build(t); }
    psu.leads.forEach(function (l) { var h = l.at && SBD.parseRef(l.at), r = h && real.rails.filter(function (x) { return x.r === h.r; })[0]; if (r) on[l.pin] = r; });
    if (!on["+"] || !on["-"]) return { why: "off", add: add };
    var busy = function (pol) { return b.links.some(function (l) { return [l.a, l.b].some(function (h) { return real.rails.some(function (x) { return x.r === SBD.parseRef(h).r && x.pol === pol; }); }); }); };
    if (!busy("+") || !busy(on["-"].pol)) return { why: "empty", add: add };
    Object.keys(now.m.pins).forEach(function (p) { if (now.m.pins[p].ref) used[now.m.pins[p].ref] = 1; });
    b.links.forEach(function (l) { used[l.a] = used[l.b] = 1; }); b.testpoints.forEach(function (t) { used[t.at] = 1; });
    var dry = SBD.project.check(sees).messages.filter(function (x) { return x.code === "C37"; }).length;
    if (dry) real.rails.forEach(function (r) {
      var from = on["+"].pol === r.pol ? on["+"] : on["-"], a, z, c; if (r === from) return;
      for (c = 1; c <= real.cols; c++) { a = SBD.ref({ r: from.r, c: c }); z = SBD.ref({ r: r.r, c: c }); if (SBD.isHole(real, { r: r.r, c: c }) && !used[a] && !used[z] && now.m.netAt(1, a) !== now.m.netAt(1, z)) { add.push({ a: a, b: z, colour: r.pol === "+" ? "red" : "black" }); used[a] = used[z] = 1; return; } }
    });
    return { why: dry ? "unfed" : "right", add: add };
  }
  function mark(q, y, project0) {
    var p = copy(project0), b = p.boards[0], ids = {}, P = SBD.project, rows = [], none = function () { return false; };
    b.parts.concat(b.offBoard).forEach(function (x) { ids[x.id] = x; });
    var need = y.parts.concat(y.pads).map(function (s) { return s.split(" ")[0]; }).concat((y.off || []).map(function (o) { return o.id; }), "PSU1");
    var all = need.every(function (id) { return ids[id]; }), chip = y.parts.filter(function (s) { return / dip-/.test(s); })[0], logic = chip && GATES[chip.split(" ")[4]];
    var turn = y.parts.concat((y.off || []).map(function (o) { return o.id + " -"; })).map(function (s) { return s.split(" "); }).filter(function (w) { return /^(led|ecap|buzzer|diode)/.test(w[1]); })
      .map(function (w) { return Object.keys(SBD.FOOTPRINTS[w[1]].pins).length ? SBD.cellsOf(SBD.FOOTPRINTS[w[1]], { r: 1, c: 1 }, 0).pins.map(function (c) { return w[0] + "." + c.pin; }) : []; });
    var see = function (x) { var m = P.build(copy(x)), r = match(q, y, m); return { p: x, m: m, r: r, n: lost(r, none, turn).lost }; }, now = see(p);
    var alter = function (f) { var x = copy(now.p); f(x.boards[0]); return see(x); }, better, got;
    var row = function (key, got, of, why) { rows.push({ key: key, got: got, of: of, why: why }); };

    // the supply: swapped leads are put right for the rest of the marking
    var psu = ids.PSU1, sup = "right";
    if (!psu) sup = "none";
    else {
      var side = psu.leads.length === 2 && !now.r.ok ? sided(now.r, now.m) : -1;
      if (side >= 0) { better = see(swapPsu(now.p)); if (side ? better.n <= now.n - 2 || better.r.ok : upside(now.m, better.r)) { sup = "swapped"; now = better; } }
    }
    if (chip) {
      var c = ids.IC1, bread = onBread(y), way = !c ? "none" : (bread ? !across(c) : c.rot % 180) ? "along" : "right", cut = c && (bread || way === "right") ? "right" : "none";
      if (bread && c) { var fed = rails(now, psu); cut = fed.why; if (fed.add.length) now = alter(function (B) { B.links = B.links.concat(fed.add); }); }
      if (!bread && cut === "right" && P.check(now.m).messages.some(function (x) { return x.code === "C12"; })) cut = "uncut";
      if (cut === "uncut") now = alter(function (B) {
        var h = SBD.cellsOf(SBD.FOOTPRINTS[c.footprint], SBD.parseRef(c.at), c.rot).pins.map(function (x) { return x.hole; });
        h.forEach(function (x) { var o = h.filter(function (z) { return z.r === x.r && z.c > x.c; })[0], k; if (!o) return;
          for (k = x.c + 1; k < o.c; k++) if (B.cuts.indexOf(SBD.ref({ r: x.r, c: k })) >= 0) return;
          B.cuts.push(SBD.ref({ r: x.r, c: x.c + 1 })); }); });
      if (way === "right") {
        better = alter(function (B) { B.parts.forEach(function (x) { if (x.id === "IC1") x.rot = (x.rot + 180) % 360; }); });
        if (better.n <= now.n - 2) { way = "turned"; now = better; }
      }
      row("chip", way === "right" ? 1 : 0, 1, way); row(bread ? "rails" : "cuts", cut === "right" ? 1 : 0, 1, cut);
    }
    // is each supply lead on its own connection?  A lead whose components are not on the board yet cannot be on the wrong one
    var on = lost(now.r, none, turn).at, w = now.r.want;
    if (sup === "right" && !["PSU1.+", "PSU1.-"].every(function (s) {
      var mates = Object.keys(w).filter(function (x) { return x !== s && w[x] === w[s] && now.r.at[x] !== undefined; });
      return now.r.at[s] !== undefined && (!mates.length || mates.some(function (x) { return on[x] === on[s]; })); })) sup = "loose";
    rows.unshift({ key: "supply", got: sup === "right" ? 1 : 0, of: 1, why: sup });

    var msgs = P.check(now.m).messages, pull = {}, r = now.r;
    if (logic) y.parts.forEach(function (s) {                    // a pull-down: a resistor from an input wire to 0 V
      var id = s.split(" ")[0], ends = [r.want[id + ".1"], r.want[id + ".2"]], zero = r.want["PSU1.-"];
      if (!/ res-/.test(s) || ends.indexOf(zero) < 0) return;
      var o = ends[0] === zero ? ends[1] : ends[0]; if (y.pads.some(function (d) { return r.want[d.split(" ")[0] + ".1"] === o; })) pull[id] = 1;
    });
    // an output that is not used, joined to an input wire, can be damaged when that input changes
    var hurt = r.unused.some(function (u) { return u.out; });
    var of = function (id) { return id.split(".")[0]; }, bad = all && (msgs.filter(function (x) { return DANGER.test(x.code) || (x.code === "C45" && x.level === 1); })[0] || hurt);
    // two parts in series the other way about are one mistake, and so is a pin that should be joined to nothing
    var L = lost(r, function (id) { return pull[of(id)] || (sup !== "right" && of(id) === "PSU1"); }, turn), n = Math.max(0, Math.min(L.total, L.lost + (r.order ? 1 : 0) + (r.unused.length ? 1 : 0)) - (bad ? 1 : 0)), max = chip ? (logic ? 5 : 6) : 4;
    row("joins", !n ? max : Math.min(max - 1, Math.round(max * (L.total - n) / L.total)), max, [L.total - n, L.total]);
    if (logic) {                                                 // the last pin in a gate's list is its output
      var ok = Object.keys(r.want).filter(function (x) { return pull[of(x)]; }).every(function (x) { return r.at[x] !== undefined && Object.keys(r.want).some(function (z) { return !pull[of(z)] && r.want[z] === r.want[x] && r.at[z] === r.at[x]; }); });
      // a pull-down that never reaches 0 V holds nothing, even with other legs on its track
      if (msgs.some(function (x) { return x.code === "C10" && /pull-(down|up)|other end/.test(x.text); })) ok = false;
      var wrong = r.spare.some(function (x) { return x.to; }), spare = r.spare.length || msgs.some(function (x) { return x.code === "C21"; }); got = ids.IC1 && ok && !spare;
      row("inputs", got ? 1 : 0, 1, got ? "right" : !ids.IC1 ? "none" : !ok ? "pull" : wrong ? "output" : "spare");
    }
    row("safe", all && !bad ? 1 : 0, 1, !all ? "none" : bad ? "danger" : sup === "swapped" || (chip && (way !== "right" || cut !== "right")) ? "else" : "right");
    return { rows: rows, got: rows.reduce(function (a, x) { return a + x.got; }, 0), of: rows.reduce(function (a, x) { return a + x.of; }, 0) };
  }
  /* The diagram as the question papers draw it (2025 Q11 and its marking instructions): each rail starts at an open
     circle with the voltage beside it, and the output is a solid dot labelled V output, not a box.  Only this page:
     the older pages keep sbd-circuit.js as it is.  An input is an open circle, like a supply. */
  /* Wires that cross and do not join are straight lines with no dot; wires that join have a dot (British Standard; teacher, 25 Dec 2026). */
  function diagram(q) {
    var C = Object.create(SBD.circuit), t = function (x, y, a, cls, s) { return '<text class="' + cls + '" x="' + x + '" y="' + y + '" text-anchor="' + a + '">' + s + "</text>"; };
    var ring = function (x, y, cls) { return '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="3.92" style="fill:#fbfdfc"/>'; };
    C.rail = function (x1, x2, y, o) { var pos = o && o.pos;
      return C.wire([[x1, y], [x2, y]], pos ? "sbd-pos" : "sbd-wire") + ring(x1, y, pos ? "sbd-pos" : "sbd-wire") + t(x1 - 9, y + 4, "end", pos ? "sbd-poslab" : "sbd-clab", (o && o.label) || (pos ? "+5 V" : "0 V")); };
    C.term = function (x, y, o) { o = o || {};
      if (o.side === "r") return C.wire([[x - 7, y], [x, y]]) + '<circle class="sbd-node" cx="' + x + '" cy="' + y + '" r="3.92"/>' + t(x + 9, y + 4, "start", "sbd-clab", o.label === "OUT" ? 'V<tspan dy="0.3em" font-size="75%">output</tspan>' : o.label);
      return C.wire([[x, y], [x + 7, y]]) + ring(x, y, "sbd-wire") + t(x - 9, y + 4, "end", "sbd-clab", o.label || ""); };
    var B = SBD.circuit, ic = null, mid = function (nm) { var P = B.SYM[nm].pins; return [(P.a.o[0] + P.b.o[0]) / 2, (P.a.o[1] + P.b.o[1]) / 2]; };
    var word = function (x, y, o, side) { return (o.label ? t(x + side * 12, y + (o.value ? -3 : 4), side < 0 ? "end" : "start", "sbd-clab", o.label) : "") + (o.value ? t(x + side * 12, y + 12, side < 0 ? "end" : "start", "sbd-clab", o.value) : ""); };
    // upright, as the papers turn them: LDR arrows fall to the right (2024 Q9), thermistor foot at the bottom (2026 Q7), push bar on the left (2026 Q10)
    var up = function (nm, x, y, o, turn) { var h = (o.span || 56) / 2; return B.put(nm, { x: x, y: y, rot: turn, flipX: true, at: mid(nm) }, { a: [x, y - h], b: [x, y + h] }).svg; };
    C.ldr = function (x, y, o) { return o.dir === "v" ? up("ldr", x, y, o, 270) + word(x, y, o, 1) : B.ldr(x, y, o); };
    C.thermistor = function (x, y, o) { return o.dir === "v" ? up("ther", x, y, o, 90) + word(x - 8, y, o, -1) : B.thermistor(x, y, o); };
    C.push = function (x, y, o) { var h = (o.span || 56) / 2; return B.put("push", { x: x, y: y, at: mid("push") }, { a: [x, y - h], b: [x, y + h] }).svg + word(x - 9, y, o, -1); };
    // the 555: pins 4 and 8 meet at a dot above the box, then one wire to the supply
    C.icBlock = function (x, y) { ic = SBD.timer555(x, y); return ic; };
    C.wire = function (p, cls) { var a = ic && ic.at;
      if (!a || cls !== "sbd-pos" || p[0][0] !== a[8][0] || p[0][1] !== a[8][1]) return B.wire(p, cls);
      return B.wire([a[8], [a[8][0], a[8][1] - 22], [a[4][0], a[8][1] - 22]], cls) + B.node(a[4][0], a[8][1] - 22); };
    C.node = function (x, y) { return ic && (x === ic.at[8][0] && y < ic.at[8][1]) ? "" : B.node(x, y); };
    // the changeover switch sits a little left, so each way has its lead before the wire turns
    C.spdt = function (x, y) { var P = B.SYM.spdt.pins, K = B.K, dy = function (k) { return y + (P[k].o[1] - P.c.o[1]) * K; };
      return B.put("spdt", { x: x - 6, y: y, at: [P.c.o[0] + 20 / K, P.c.o[1]] }, { c: [x - 26, y], a: [x + 26, dy("a")], b: [x + 26, dy("b")] }).svg; };
    C.sw = C.push;                                                    // the one plain switch in questions.js is a push switch on the board
    var d = q.circuit(C, {}), body = d.body.replace(/<text\b[^>]*>(BUZ1|Q1)</g, function (s, id) { return s.replace(/ x="([\d.]+)"/, function (_, x) { return ' x="' + (+x + (id === "Q1" ? 6 : 14)) + '"'; }); });      // clear of their symbols
    return { x: -16, w: d.w + 20 + (/BUZ1/.test(body) ? 14 : 0), h: d.h, body: body };
  }
  /* Layout to circuit: the question and its answer, read off the board.  Nothing is typed in. */
  function reverse(it, m) {
    var list = function (a) { return a.length < 2 ? a.join() : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
    var net = function (id) { return m.netOf(id); }, chip = function (id) { return /^IC/.test(id); }, own = function (n) { return n.pins.map(function (p) { return p.split("."); }); };
    var P = SBD.project, B = m.boards[0].board, hole = function (r) { return B.real ? P.holeWords(B, r) : r; };
    if (it.type === "probe") {
      var legs = Object.keys(m.pins).filter(function (p) { return p.split(".")[0] === it.of; });
      return { ask: "Pick two holes to measure the voltage across " + it.of + ".", right: legs.map(function (p) { return m.pins[p].ref; }), nets: legs.map(function (p) { return net(p).i; }),
               why: "The legs of " + it.of + " are in holes " + list(legs.map(function (p) { return hole(m.pins[p].ref); })) + (B.real ? ". One probe goes in the column of each leg. Any hole joined to that leg is right." : ". One probe goes on the track of each leg. Any hole on that track is right.") };
    }
    if (it.type === "rail") {
      var seen = {}, all = Object.keys(m.parts).filter(function (id) { var p = m.parts[id]; return id !== "PSU1" && p.footprint !== "term-1"; });
      own(net("PSU1." + it.of)).forEach(function (p) { seen[p[0]] = p[1]; });
      var right = all.filter(function (id) { return seen[id]; }), v = it.of === "+" ? "+5 V" : "0 V";
      return { ask: "Which components are joined to " + v + "?", options: all, right: right, at: m.pins["PSU1." + it.of].ref,
               why: "Start at the " + (it.of === "+" ? "red" : "black") + " supply lead. Follow the " + (B.real ? "rail, the jumper wires and the columns" : "tracks and the link wires") + ". They go to " + list(right) + "." };
    }
    var home = own(net(it.of + ".1")).filter(function (p) { return chip(p[0]); })[0], skip = {};
    ["PSU1.+", "PSU1.-"].forEach(function (s) { own(net(s)).forEach(function (p) { skip[p.join(".")] = 1; }); });
    var pins = Object.keys(m.pins).filter(function (p) { return p.split(".")[0] === home[0] && !skip[p]; }).map(function (p) { return +p.split(".")[1]; }).sort(function (a, b) { return a - b; });
    var near = pins.filter(function (p) { return p !== +home[1]; }).slice(0, 3).concat([+home[1]]).sort(function (a, b) { return a - b; });
    return { ask: "Input " + it.of + " goes to which pin of " + home[0] + "?", options: near.map(function (p) { return "Pin " + p; }), right: ["Pin " + home[1]], at: m.pins[it.of + ".1"].ref,
             why: "Input " + it.of + (B.real ? " is in " + P.netWords(B, m.pins[it.of + ".1"].ref) + ". This column goes to pin " : " is on track " + m.pins[it.of + ".1"].ref.charAt(0) + ". This track goes to pin ") + home[1] + " of " + home[0] + "." };
  }
  SBD.learn = { mark: mark, reverse: reverse, diagram: diagram, question: question, project: project, match: match, swapped: swapped };
})(typeof globalThis !== "undefined" ? globalThis : this);
