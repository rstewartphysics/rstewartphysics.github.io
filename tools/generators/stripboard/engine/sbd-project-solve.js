/* sbd-project-solve.js: the steady voltages and currents of a project's circuit, for "Check my board".

   Loaded after sbd-project.js and before sbd-project-checks.js.  It adds one function:

     SBD.project.solve(model) -> null, or { states: [state] }

   There is one state for each setting of the switches, sensors, presets and 555 outputs (a sample of them on a big circuit).
     state.v(pinId)      the voltage on a leg, 0 V being the supply's
     state.fixed(pinId)  false when nothing holds that leg at a voltage, so v() means nothing there
     state.i[key]        a current in amps.  key is the part's id; "LED1:red" for one colour of an LED;
                         "TR1.b" into a base; "IC1.3" out of a chip's pin
   Capacitors pass no steady current.  null: the circuit holds something with no model here (a loose pad, a terminal
   strip, a chip the planner does not know), so nothing can be said.

   Parts are simple models with class values.  A diode is a fixed drop and a small resistance; a transistor is off, passing
   its gain times the base current, or full on.  It is good enough to tell on from off, which way round a voltage is, and a
   safe current from an unsafe one.  It is not good enough to quote a current to a pupil to better than one figure. */

(function (root) {
  "use strict";
  var SBD = root.SBD, P = SBD.project;

  var LED_LEGS = {      // [from, to, colour]
    "led-rgb-sq": [["1", "4", "red"], ["1", "3", "green"], ["1", "2", "blue"]],
    "led-rgb-rd": [["1", "2", "red"], ["3", "2", "blue"], ["4", "2", "green"]],
    "led-bi-3": [["1", "2", "red"], ["3", "2", "green"]]
  };
  /* The bright and dark resistance of an ORP12-type LDR (its data sheet: about 400 ohms at 1000 lux, 1 megohm in the dark).
     A thermistor is taken from a tenth of its marked value when hot to four times it when cold. */
  var LDR = [400, 1e6], THERM = [0.1, 4], GAIN = 250;
  var LOAD = { lamp: 60, motor: 30, solenoid: 50, relay: 150, loudspeaker: 8 };

  function solve(model) {
    var parts = model.parts, pins = model.pins, sup = model.supply, V = sup.volts === null ? 5 : sup.volts;
    if (sup.pos === null || sup.neg === null || sup.pos === sup.neg || !(V > 0)) return null;
    var ids = Object.keys(parts), root = {}, N = 0, at = {}, known = true;
    Object.keys(pins).forEach(function (id) { var r = model.closedOf(id); if (at[r] === undefined) at[r] = N++; root[id] = at[r]; });
    var pos = at[sup.pos], neg = at[sup.neg], wired = function (w) { return model.wires.some(function (x) { return x.from === w || x.to === w; }); };
    var els = [], chips = [], joins = [], vary = [], coils = {};
    ids.forEach(function (id) {
      var p = parts[id], x = function (a) { return root[id + "." + a]; }, k = p.kind, two = p.pins.map(function (q) { return root[q]; }), r;
      var res = function (a, b, ohm, key) { els.push({ t: "r", a: a, b: b, g: 1 / Math.max(ohm, 0.01), id: key || id }); };
      var dio = function (a, b, v, rs, key) { els.push({ t: "d", a: a, b: b, v: v, g: 1 / rs, id: key || id }); };
      switch (k) {
        case "supply": case "fuse": case "capacitor": case "ecap": return;
        case "resistor": r = P.ohms(p.value); res(two[0], two[1], isNaN(r) ? 1000 : r); return;
        case "ldr": case "thermistor": r = P.ohms(p.value); if (!(r > 0)) r = 1e4; vary.push([id, 2]);
          els.push({ t: "s", a: two[0], b: two[1], id: id, g: k === "ldr" ? [1 / LDR[1], 1 / LDR[0]] : [1 / (r * THERM[1]), 1 / (r * THERM[0])] }); return;
        case "preset": r = P.ohms(p.value); if (!(r > 0)) r = 1e4; vary.push([id, 3]);
          var w = p.offBoard ? "2" : "w"; els.push({ t: "p", a: x("1"), w: x(w), b: x(p.offBoard ? "3" : "2"), r: r, id: id }); return;
        case "lamp": case "motor": case "solenoid": case "loudspeaker": res(two[0], two[1], LOAD[k]); return;
        case "relay": res(x("2"), x("9"), LOAD.relay); coils[id] = [x("2"), x("9")]; joins.push({ id: id, a: x("5"), to: [x("1"), x("10")] }); return;
        case "buzzer": dio(x("+"), x("-"), 1, 300); return;
        case "led": dio(x("a"), x("k"), /blue|white/i.test(String(p.value || "")) ? 3 : 2, 10); return;
        case "diode": dio(x("a"), x("k"), 0.7, 0.5); return;
        case "led-bi": dio(two[0], two[1], 2, 10, id + ":red"); dio(two[1], two[0], 2, 10, id + ":green"); return;
        case "led-rgb": (LED_LEGS[p.footprint] || LED_LEGS["led-rgb-sq"]).forEach(function (l) { dio(x(l[0]), x(l[1]), l[2] === "blue" ? 3 : 2, 10, id + ":" + l[2]); }); return;
        case "npn": els.push({ t: "q", c: x("c"), b: x("b"), e: x("e"), id: id }); return;
        case "mosfet": els.push({ t: "m", d: x("d"), g: x("g"), s: x("s"), id: id }); return;
        case "button": vary.push([id, 2]); r = /break/i.test(p.kindName || "");
          var q = p.footprint === "button-4" ? [x("1"), x("2")] : p.offBoard ? two : [x("1"), x("3")]; joins.push({ id: id, a: q[0], to: r ? [q[1], null] : [null, q[1]] }); return;
        case "switch":
          if (p.pins.length === 3) { vary.push([id, 2]); joins.push(p.offBoard ? { id: id, a: x("2"), to: [x("1"), x("3")] } : { id: id, a: x("c"), to: [x("1"), x("2")] }); }
          else if (p.signal) { vary.push([id, 2]); joins.push({ id: id, a: two[0], to: [null, two[1]] }); }
          return;
        case "pad": if (!wired(id + ".1") && !(sup.pads && sup.pads.indexOf(id + ".1") >= 0)) known = false; return;
        case "chip":
          if (p.chip === "555") { vary.push([id, 2]); chips.push({ id: id, x: x, type: "555", up: "8", dn: "1", outs: ["3", "7"] }); return; }
          if (p.chip === "741") { chips.push({ id: id, x: x, type: "741", up: "7", dn: "4", outs: ["6"] }); return; }
          if (SBD.GATES[p.chip]) { chips.push({ id: id, x: x, type: p.chip.slice(-2), up: "14", dn: "7", gates: SBD.GATES[p.chip], outs: SBD.GATES[p.chip].map(function (g) { return g.out; }) }); return; }
          known = false; return;
        default: known = false;
      }
    });
    if (!known) return null;

    /* The settings to try: all of them on a small circuit.  On a big one, every setting with one thing changed from rest or from
       the opposite of rest, and a fixed spread of the others. */
    var LIMIT = 64, total = vary.reduce(function (n, q) { return n * q[1]; }, 1), sets = [], n, i, j;
    var unpack = function (k) { var o = {}; vary.forEach(function (q) { o[q[0]] = k % q[1]; k = Math.floor(k / q[1]); }); return o; };
    if (total <= LIMIT) for (n = 0; n < total; n++) sets.push(unpack(n));
    else {
      var rest = unpack(0), all = {}; vary.forEach(function (q) { all[q[0]] = q[1] - 1; });
      [rest, all].forEach(function (base) { sets.push(base); vary.forEach(function (q) { for (j = 0; j < q[1]; j++) if (j !== base[q[0]]) { var o = Object.assign({}, base); o[q[0]] = j; sets.push(o); } }); });
      for (n = 0, i = 1; n < LIMIT / 2; n++) { i = (i * 7919 + 104729) % total; sets.push(unpack(i)); }
    }

    /* memory: 0 or 1, what the relays and chip outputs are taken to be before the first pass.  A latch settles both ways. */
    function one(set, memory) {
      var on = {}, out = {}, flips = {}, k, leak = 0, A, I, node, M;
      ids.forEach(function (id) { if (coils[id]) on[id] = !!memory; });
      chips.forEach(function (c) { c.outs.forEach(function (o) { out[c.id + "." + o] = c.type === "555" ? (o === "3" ? set[c.id] : set[c.id] ? null : 0) : memory; }); });
      var mode = {};
      function merge() {      // the nets that closed switches make one
        var d = []; for (var z = 0; z < N; z++) d[z] = z;
        var find = function (q) { while (d[q] !== q) q = d[q]; return q; };
        joins.forEach(function (s) { var t = s.to[coils[s.id] ? (on[s.id] ? 1 : 0) : set[s.id]]; if (t === null || t === undefined || s.a === undefined) return; d[find(s.a)] = find(t); });
        var name = {}; M = 0; node = [];
        if (find(pos) === find(neg)) return false;
        for (z = 0; z < N; z++) { var f = find(z); node[z] = f === find(pos) ? -1 : f === find(neg) ? -2 : (name[f] === undefined ? (name[f] = M++) : name[f]); }
        return true;
      }
      var volt = function (q, x) { var z = node[q]; return z === -1 ? V : z === -2 ? 0 : x[z]; };
      var g = function (a, b, y) { a = node[a]; b = node[b]; if (a === b) return;
        if (a >= 0) { A[a][a] += y; if (b >= 0) A[a][b] -= y; else if (b === -1) I[a] += y * V; }
        if (b >= 0) { A[b][b] += y; if (a >= 0) A[b][a] -= y; else if (a === -1) I[b] += y * V; } };
      var flow = function (a, b, i) { a = node[a]; b = node[b]; if (a >= 0) I[a] -= i; if (b >= 0) I[b] += i; };      // a current from a to b
      var gain = function (a, b, c, d, y) { [[a, -1], [b, 1]].forEach(function (s) { var r = node[s[0]]; if (r < 0) return; [[c, 1], [d, -1]].forEach(function (t) { var z = node[t[0]], w = s[1] * t[1] * y; if (z >= 0) A[r][z] -= w; else if (z === -1) I[r] += w * V; }); }); };
      var push = function (q, lev, y) { var z = node[q]; if (z >= 0) { A[z][z] += y; I[z] += y * lev; } };
      function outLevel(c, o) { var l = out[c.id + "." + o]; return l === null ? null : c.type === "555" ? (o === "7" ? 0 : l ? Math.max(V - 1.4, 0) : 0.1) : c.type === "741" ? (l === 2 ? 2 : l === 1 ? Math.max(V - 1.5, 0) : 0.5) : l ? V : 0; }
      var OHM = { "555": 10, "741": 75 };
      function pass() {
        var x = new Float64Array(M), z; A = []; I = new Float64Array(M);
        for (z = 0; z < M; z++) { A.push(new Float64Array(M)); A[z][z] = 1e-9; I[z] = leak * 1e-9; }
        els.forEach(function (e) {
          var m = mode[e.id];
          if (e.t === "r") g(e.a, e.b, e.g);
          else if (e.t === "s") g(e.a, e.b, e.g[set[e.id]]);
          else if (e.t === "p") { var f = set[e.id] / 2; if (e.a !== undefined) g(e.a, e.w, 1 / Math.max(e.r * f, 1)); if (e.b !== undefined) g(e.w, e.b, 1 / Math.max(e.r * (1 - f), 1)); }
          else if (e.t === "d") { if (m) { g(e.a, e.b, e.g); flow(e.a, e.b, -e.v * e.g); } }
          else if (e.t === "q") { if (!m) return;
            g(e.b, e.e, 0.5); flow(e.b, e.e, -0.7 * 0.5);
            if (m === 2) { g(e.c, e.e, 2); flow(e.c, e.e, -0.1 * 2); }
            else { gain(e.c, e.e, e.b, e.e, GAIN * 0.5); flow(e.c, e.e, -GAIN * 0.7 * 0.5); } }
          else if (e.t === "m") { if (m) g(e.d, e.s, 10); }
        });
        chips.forEach(function (c) { if (!live(c)) return;
          if (c.type === "741" && out[c.id + ".6"] === 2) { push(c.x("6"), 0, 1 / OHM["741"]); gain(neg, c.x("6"), c.x("3"), c.x("2"), 1000 / OHM["741"]); return; }
          c.outs.forEach(function (o) { var l = outLevel(c, o); if (l !== null && c.x(o) !== undefined) push(c.x(o), l, 1 / (OHM[c.type] || 30)); });
          if (c.type === "555" && c.x("5") !== undefined) push(c.x("5"), V * 2 / 3, 1 / 3300); });
        for (var i1 = 0; i1 < M; i1++) {
          var b = i1, r; for (r = i1 + 1; r < M; r++) if (Math.abs(A[r][i1]) > Math.abs(A[b][i1])) b = r;
          if (!A[b][i1]) return null;
          var t = A[i1]; A[i1] = A[b]; A[b] = t; t = I[i1]; I[i1] = I[b]; I[b] = t;
          for (r = i1 + 1; r < M; r++) { var f1 = A[r][i1] / A[i1][i1]; if (!f1) continue; for (z = i1; z < M; z++) A[r][z] -= f1 * A[i1][z]; I[r] -= f1 * I[i1]; }
        }
        for (i1 = M - 1; i1 >= 0; i1--) { var s1 = I[i1]; for (z = i1 + 1; z < M; z++) s1 -= A[i1][z] * x[z]; x[i1] = s1 / A[i1][i1]; }
        return x;
      }
      function live(c) { return node[c.x(c.up)] === -1 && node[c.x(c.dn)] === -2; }
      /* one change of state for each part that is not in the state its voltages call for.  slow: only the first found, which settles
         circuits that swing between two answers when everything changes at once */
      function next(x, slow) {
        var ch = 0, set1 = function (o, k, w) { if (o[k] === w || (slow && ch)) return; o[k] = w; ch++; }, at1 = function (q) { return volt(q, x); };
        els.forEach(function (e) {
          var m = mode[e.id] || 0, u;
          if (e.t === "d") set1(mode, e.id, at1(e.a) - at1(e.b) > e.v + (m ? -1e-6 : 1e-6) ? 1 : 0);
          else if (e.t === "q") { u = at1(e.b) - at1(e.e); var ib = (u - 0.7) * 0.5, ce = at1(e.c) - at1(e.e);
            if (u <= 0.7 + (m ? -1e-6 : 1e-6)) set1(mode, e.id, 0);
            else if (m === 0) set1(mode, e.id, 1);
            else if (m === 1) { if (ce < 0.1 - 1e-6) set1(mode, e.id, 2); }
            else if ((ce - 0.1) * 2 > GAIN * ib + 1e-9) set1(mode, e.id, 1); }
          else if (e.t === "m") set1(mode, e.id, at1(e.g) - at1(e.s) > 2.5 ? 1 : 0);
        });
        if (ch) return ch;
        chips.forEach(function (c) { if (!live(c)) return;
          if (c.type === "741") { var df = at1(c.x("3")) - at1(c.x("2")); var o6 = c.id + ".6", v6 = at1(c.x("6"));
            /* a third change of mind means the output feeds pin 2, so it sits between its two ends (a follower or an amplifier) */
            if (out[o6] === 2) { if (v6 > V - 1.5 || v6 < 0.4) set1(out, o6, v6 > V / 2 ? 1 : 0); }
            else if (Math.abs(df) > 1e-4 && out[o6] !== (df > 0 ? 1 : 0)) { flips[o6] = (flips[o6] || 0) + 1; set1(out, o6, flips[o6] > 2 && flips[o6] < 9 ? 2 : df > 0 ? 1 : 0); } }
          else if (c.gates) c.gates.forEach(function (y) { var h = y.in.map(function (q) { return at1(c.x(q)) > V / 2; }), n1 = h.filter(Boolean).length, w = c.type === "04" ? !h[0] : c.type === "08" ? n1 === 2 : c.type === "00" ? n1 < 2 : c.type === "32" ? n1 > 0 : c.type === "02" ? n1 === 0 : n1 === 1; set1(out, c.id + "." + y.out, w ? 1 : 0); }); });
        Object.keys(coils).forEach(function (id) { set1(on, id, Math.abs(at1(coils[id][0]) - at1(coils[id][1])) > V * 0.5); });
        return ch;
      }
      function settle() {
        if (!merge()) return null; var x, held = {}; ids.forEach(function (id) { if (coils[id]) held[id] = on[id]; });
        for (k = 0; k < 90; k++) { x = pass(); if (!x) return null; if (!next(x, k > 30)) return x;
          if (Object.keys(held).some(function (id) { return held[id] !== on[id]; })) { ids.forEach(function (id) { if (coils[id]) held[id] = on[id]; }); if (!merge()) return null; } }
        return null;
      }
      var x0 = settle(); if (!x0) return null;
      leak = V; var x1 = pass(); if (!x1) return null; leak = 0;      // the same again with the leak to the other rail: a leg nothing holds follows it
      var cur = {};
      els.forEach(function (e) { var a = function (q) { return volt(q, x0); }, m = mode[e.id];
        if (e.t === "r") cur[e.id] = (a(e.a) - a(e.b)) * e.g;
        else if (e.t === "s") cur[e.id] = (a(e.a) - a(e.b)) * e.g[set[e.id]];
        else if (e.t === "d") cur[e.id] = m ? (a(e.a) - a(e.b) - e.v) * e.g : 0;
        else if (e.t === "q") { cur[e.id + ".b"] = m ? (a(e.b) - a(e.e) - 0.7) * 0.5 : 0; cur[e.id] = !m ? 0 : m === 2 ? (a(e.c) - a(e.e) - 0.1) * 2 : GAIN * cur[e.id + ".b"]; }
        else if (e.t === "m") cur[e.id] = m ? (a(e.d) - a(e.s)) * 10 : 0;
        else if (e.t === "p") { var f = set[e.id] / 2; cur[e.id] = Math.max(e.a === undefined ? 0 : Math.abs(a(e.a) - a(e.w)) / Math.max(e.r * f, 1), e.b === undefined ? 0 : Math.abs(a(e.w) - a(e.b)) / Math.max(e.r * (1 - f), 1)); } });
      chips.forEach(function (c) { if (live(c)) c.outs.forEach(function (o) { var l = outLevel(c, o); if (l !== null && c.x(o) !== undefined) cur[c.id + "." + o] = l === 2 ? 0 : (l - volt(c.x(o), x0)) / (OHM[c.type] || 30); }); });
      return { set: set, i: cur, out: out, relay: on, v: function (id) { return volt(root[id], x0); }, fixed: function (id) { var z = node[root[id]]; return z < 0 || Math.abs(x0[z] - x1[z]) < 0.05 * V; } };
    }
    var twice = Object.keys(coils).length || chips.some(function (c) { return c.type !== "555"; }), states = [];
    sets.forEach(function (s) { (twice ? [0, 1] : [0]).forEach(function (m) { var r = one(s, m); if (r) states.push(r); }); });
    return { states: states, tried: sets.length * (twice ? 2 : 1), volts: V };
  }

  P.solve = solve;
})(typeof globalThis !== "undefined" ? globalThis : this);
