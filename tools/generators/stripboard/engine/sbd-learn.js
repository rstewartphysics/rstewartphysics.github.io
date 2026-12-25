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
  function match(q, y, m) {
    var want = {}, best = null; q.target.forEach(function (net) { net.forEach(function (id) { if ((q.dontcare || []).indexOf(id) < 0) want[pinHere(y, id)] = 1; }); });
    choices(y, want).some(function (map) {
      var r = read(q, y, m, map); r.n = r.apart.length + r.joined.length;
      if (!best || r.n < best.n) best = r;
      return !best.n;
    });
    return best;
  }
  function read(q, y, m, map) {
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
  /* Wires that cross and do not join: the one going down hops over the other with the papers' angled jog
     (2026 Q4(b), the "cross" symbol).  Only a crossing gets one: a wire that stops on another is a junction. */
  function hops(body) {
    var re = /<polyline class="(sbd-wire|sbd-pos)" points="([^"]+)"\/>/g, J = 4.42, flat = [], m;
    var pts = function (s) { return s.split(" ").map(function (p) { return p.split(",").map(Number); }); };
    while ((m = re.exec(body))) pts(m[2]).forEach(function (p, i, a) { var q = a[i + 1]; if (q && p[1] === q[1]) flat.push([Math.min(p[0], q[0]), Math.max(p[0], q[0]), p[1]]); });
    flat.sort(function (a, b) { return a[2] - b[2] || a[0] - b[0]; });
    flat = flat.reduce(function (o, f) { var l = o[o.length - 1]; if (l && l[2] === f[2] && f[0] <= l[1] + 0.5) l[1] = Math.max(l[1], f[1]); else o.push(f.slice()); return o; }, []);
    return body.replace(re, function (all, cls, s) {
      var out = [];
      pts(s).forEach(function (p, i, a) {
        var q = a[i + 1]; out.push(p); if (!q || p[0] !== q[0]) return;
        var d = q[1] > p[1] ? 1 : -1;
        flat.filter(function (f) { return f[0] < p[0] - 1 && f[1] > p[0] + 1 && (f[2] - p[1]) * d > J && (q[1] - f[2]) * d > J; })
          .sort(function (a, b) { return (a[2] - b[2]) * d; })
          .forEach(function (f) { out.push([p[0], f[2] - J * d], [p[0] + J, f[2]], [p[0], f[2] + J * d]); });
      });
      return '<polyline class="' + cls + '" points="' + out.map(function (p) { return p.join(","); }).join(" ") + '"/>';
    });
  }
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
    C.wire = function (p, cls) { var a = ic && ic.at, six = a && q.id === "astable-555" && a[6];
      if (six && p.length === 2 && p[1] === six) return B.wire([six, [six[0] - 27, six[1]], [six[0] - 27, a[2][1]]]) + B.node(six[0] - 27, a[2][1]);      // pins 6 and 2 meet beside the box (2018 Q9)
      if (six && p[0][1] === six[1] && p[0][0] === p[1][0]) return B.wire([[p[0][0], 173], p[1]]);      // starts below R2, not inside it
      if (!a || cls !== "sbd-pos" || p[0][0] !== a[8][0] || p[0][1] !== a[8][1]) return B.wire(p, cls);
      return B.wire([a[8], [a[8][0], a[8][1] - 22], [a[4][0], a[8][1] - 22]], cls) + B.node(a[4][0], a[8][1] - 22); };
    C.node = function (x, y) { return ic && (x === ic.at[8][0] && y < ic.at[8][1] || q.id === "astable-555" && y === ic.at[6][1]) ? "" : B.node(x, y); };
    // the changeover switch sits a little left, so each way has its lead before the wire turns
    C.spdt = function (x, y) { var P = B.SYM.spdt.pins, K = B.K, dy = function (k) { return y + (P[k].o[1] - P.c.o[1]) * K; };
      return B.put("spdt", { x: x - 6, y: y, at: [P.c.o[0] + 20 / K, P.c.o[1]] }, { c: [x - 26, y], a: [x + 26, dy("a")], b: [x + 26, dy("b")] }).svg; };
    C.sw = C.push;                                                    // the one plain switch in questions.js is a push switch on the board
    var d = q.circuit(C, {}), body = d.body.replace(/<text\b[^>]*>(BUZ1|Q1)</g, function (s, id) { return s.replace(/ x="([\d.]+)"/, function (_, x) { return ' x="' + (+x + (id === "Q1" ? 6 : 14)) + '"'; }); });      // clear of their symbols
    body = hops(body);
    return { x: -16, w: d.w + 20 + (/BUZ1/.test(body) ? 14 : 0), h: d.h, body: body };
  }
  /* Layout to circuit: the question and its answer, read off the board.  Nothing is typed in. */
  function reverse(it, m) {
    var list = function (a) { return a.length < 2 ? a.join() : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
    var net = function (id) { return m.netOf(id); }, chip = function (id) { return /^IC/.test(id); }, own = function (n) { return n.pins.map(function (p) { return p.split("."); }); };
    if (it.type === "probe") {
      var legs = Object.keys(m.pins).filter(function (p) { return p.split(".")[0] === it.of; });
      return { ask: "Pick two holes to measure the voltage across " + it.of + ".", right: legs.map(function (p) { return m.pins[p].ref; }), nets: legs.map(function (p) { return net(p).i; }),
               why: "The legs of " + it.of + " are in holes " + list(legs.map(function (p) { return m.pins[p].ref; })) + ". One probe goes on the track of each leg. Any hole on that track is right." };
    }
    if (it.type === "rail") {
      var seen = {}, all = Object.keys(m.parts).filter(function (id) { var p = m.parts[id]; return id !== "PSU1" && p.footprint !== "term-1"; });
      own(net("PSU1." + it.of)).forEach(function (p) { seen[p[0]] = p[1]; });
      var right = all.filter(function (id) { return seen[id]; }), v = it.of === "+" ? "+5 V" : "0 V";
      return { ask: "Which components are joined to " + v + "?", options: all, right: right, at: m.pins["PSU1." + it.of].ref,
               why: "Start at the " + (it.of === "+" ? "red" : "black") + " supply lead. Follow the tracks and the link wires. They go to " + list(right) + "." };
    }
    var home = own(net(it.of + ".1")).filter(function (p) { return chip(p[0]); })[0], skip = {};
    ["PSU1.+", "PSU1.-"].forEach(function (s) { own(net(s)).forEach(function (p) { skip[p.join(".")] = 1; }); });
    var pins = Object.keys(m.pins).filter(function (p) { return p.split(".")[0] === home[0] && !skip[p]; }).map(function (p) { return +p.split(".")[1]; }).sort(function (a, b) { return a - b; });
    var near = pins.filter(function (p) { return p !== +home[1]; }).slice(0, 3).concat([+home[1]]).sort(function (a, b) { return a - b; });
    return { ask: "Input " + it.of + " goes to which pin of " + home[0] + "?", options: near.map(function (p) { return "Pin " + p; }), right: ["Pin " + home[1]], at: m.pins[it.of + ".1"].ref,
             why: "Input " + it.of + " is on track " + m.pins[it.of + ".1"].ref.charAt(0) + ". This track goes to pin " + home[1] + " of " + home[0] + "." };
  }
  SBD.learn = { reverse: reverse, diagram: diagram, question: question, project: project, match: match };
})(typeof globalThis !== "undefined" ? globalThis : this);
