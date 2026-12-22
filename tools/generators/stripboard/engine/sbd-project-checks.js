/* sbd-project-checks.js: "Check my board" for a project (SPEC-ELEC-APPS 4, 4.3).

   Loaded after sbd-engine.js and sbd-project.js.  It adds one function and
   changes nothing the one-board apps use:

     SBD.project.check(model) -> { summary, messages: [{ code, level, label, text, tab,
                                                          board, part }] }

   `model` is what SBD.project.build() returns (a project file is built first).
   `tab` is the name of the board the message belongs to; `board` its number;
   `part` the item to light.  Messages come level 1 first, then in board and
   part order, then dead-end legs, wires to nowhere and lead colours.

   Built here: C1-C11, C15, C16, C20, C21, C22.  Placement, link and cut checks
   (C12, C14, C17-C19) stay with the one-board engine until stage 5.

   Every word a pupil reads is in WORDS, and nowhere else. */

(function (root) {
  "use strict";
  var SBD = root.SBD, P = SBD.project;

  var LEVEL = { C1: 1, C2: 1, C3: 1, C4: 1, C5: 1, C6: 1, C7: 1, C16: 1,
                C8: 2, C9: 2, C10: 2, C11: 2, C15: 2, C22: 2, C20: 3, C21: 3 };

  /* ---------------------------------------------------------------- words
     One table.  {V} is the supply as the pupil typed it ("+5 V").  Where the
     three stage 4 projects worded one check differently the fullest wording
     is here; stage4/STATUS-checks.md lists each clash under "For merge". */
  var WORDS = {
    summary: { none: "Checks: no problems found", one: "Checks: 1 problem found", many: "Checks: {n} problems found" },

    C1: { link:  "{V} and 0 V are joined by the link {link} (board {b}). This is a short circuit. Move or take out that link.",
          wire:  "{V} and 0 V are joined through wire {n}. It goes from {from} on board {fb} to {to} on board {tb}. This is a short circuit. Check where wire {n} ends.",
          plain: "{V} and 0 V are joined. This is a short circuit. Find the link or leg that joins them." },

    // a turned 74-series chip puts pin 14 and pin 7 on the wrong rails; a turned 555 does not (pins 4 and 5 land there)
    C2: { logic: "{id} is the wrong way round. Pin {vcc} is on 0 V and pin {gnd} is on {V}. Turn it round: the notch goes the other way.",
          other: "{id} is the wrong way round. Turn it round so the notch is at the other end. Pin {vcc} goes to {V} and pin {gnd} goes to 0 V." },

    C3: { plus:  "{id} is the wrong way round. Its + leg is on 0 V. Turn it round: the stripe (\u2212 leg) goes to 0 V.",
          minus: "{id} is the wrong way round. Its \u2212 leg is on {V}. Turn it round: the stripe (\u2212 leg) goes to 0 V." },

    C4: { led:    "{id} has no resistor in series. Too much current will flow and it will burn out.",
          colour: "{id}'s {colour} leg has no resistor in series. Too much current will flow and the {colour} part will burn out." },

    C5: { relay: "{id} has no diode across its coil. When the relay switches off, the coil can damage the transistor. Fit a diode across the coil, with the band to {V}.",
          load:  "{id} has no diode across it. When {id} switches off, it can damage the transistor. Fit a diode across {id}, with the band to {V}." },

    C6: { all: "{id} is across the {load} the wrong way round. When the transistor turns on, it shorts the supply. Turn {id} round: the band goes to {V}." },

    C7: { base: "{id}'s base has no resistor. Too much current can flow into the base. Add a resistor in series with it.",
          gate: "{id}'s gate has no resistor. Put one between the gate and the signal that drives it. It stops a rush of current each time the MOSFET switches." },

    C8: { vcc:  "{id} has no power. Pin {pin} (+V) is not joined to {V}.",
          gnd:  "{id} has no power. Pin {pin} (0 V) is not joined to 0 V.",
          wire: " Check the wire that brings {rail} from board {b}." },

    C9: { track: "{leg} is on track {t} (board {b}), but nothing else is joined to it. Check the cuts and links on track {t}.",
          lead:  "{leg} is joined to nothing." },

    C10: { loose:    "{id} pin {pin} is a gate input joined to nothing. It can switch on its own. Join it to 0 V or to an output.",
           button:   "{id} pin {pin} is joined to a push button ({sw}), but nothing pulls it down. When the button is up, the input can switch on its own. Join a pull-down resistor from this track to 0 V.",
           pulldown: "{id} pin {pin} has no pull-down resistor. The input can switch on its own. Join a pull-down resistor from this track to 0 V." },

    C11: { all: "{id} pin {pin} is an output, but it is not joined to anything. Its signal goes nowhere." },

    C15: { all: "Wire {n} goes to {pad} (board {b}), but nothing else is joined to {pad}. The signal stops there." },

    C16: { all: "{id} is a 74-series chip on {volts} V. These chips need 5 V." },

    C20: { redOff:    "The red {what} is not on {V}. Red is only for {V}.",
           blackOff:  "The black {what} is not on 0 V. Black is only for 0 V.",
           needRed:   "The {colour} {what} is on {V}, so it has to be red.",
           needBlack: "The {colour} {what} is on 0 V, so it has to be black.",
           note:      " A part's own leads into a terminal strip can keep their colours.",
           pad: "lead on pad {id} (board {b})", lead: "lead of {id} in {hole} (board {b})",
           link: "link {link} (board {b})", wire: "wire {n}" },

    C21: { many:   "{id} has spare gates with loose inputs (pins {pins}). Join each of these pins to 0 V.",
           one:    "{id} has a spare gate with loose inputs (pins {pins}). Join each of these pins to 0 V.",
           single: "{id} has a spare gate with a loose input (pin {pins}). Join this pin to 0 V." },

    C22: { all: "{id} is an IRF520. It needs about 10 V on its gate, but this circuit has {volts} V. Use a logic-level MOSFET." },

    legs: { top: "top leg", bottom: "bottom leg", left: "left leg", right: "right leg", middle: "middle leg",
            plus: "+ leg", minus: "\u2212 leg", anode: "anode (+)", cathode: "cathode (\u2212)", band: "cathode (band)",
            diodeAnode: "anode", b: "base", c: "collector", e: "emitter", g: "gate", d: "drain", s: "source",
            wiper: "pin 2 (wiper)", pin: "pin {pin}", clip: "clip {pin}", way: "way {pin}",
            plusLead: "+ lead", minusLead: "\u2212 lead", colourLead: "{colour} lead", lead: "lead {pin}" },
    loads: { relay: "coil", motor: "motor", solenoid: "solenoid" }
  };

  function fill(text, v) {
    return text.replace(/\{(\w+)\}/g, function (_, k) { return v[k] === undefined ? "{" + k + "}" : String(v[k]); });
  }

  /* --------------------------------------------------------------- chips */
  var SUPPLY_PINS = { "555": { vcc: "8", gnd: "1" }, "741": { vcc: "7", gnd: "4" } };
  function chipInfo(part) {
    if (!part || part.kind !== "chip" || !part.chip) return null;
    var gates = SBD.GATES[part.chip] || null;
    if (!gates && !SUPPLY_PINS[part.chip]) return null;
    var n = part.pins.length, sp = SUPPLY_PINS[part.chip] || { vcc: "14", gnd: "7" };
    var outs = gates ? gates.map(function (g) { return g.out; }) : (SBD.DRIVER_PINS[part.chip] || []);
    return { logic: !!gates, gates: gates || [], vcc: sp.vcc, gnd: sp.gnd, outs: outs,
             // the pin that sits in x's hole when the chip is turned round
             turned: function (x) { return String((Number(x) - 1 + n / 2) % n + 1); } };
  }

  /* The project file again, from the normalised copy the model holds: the
     short-circuit search (C1) takes one link or wire out and builds again. */
  function toFile(proj) {
    var s = proj.supply;
    return {
      app: proj.app, v: proj.v, title: proj.title, name: proj.name, boardType: proj.boardType,
      supply: (s.part || s.switch) ? { volts: s.volts, part: s.part, switch: s.switch } : s.volts,
      boards: proj.boards.map(function (b) {
        return { name: b.name, size: { tracks: b.rows, holes: b.cols },
                 parts: b.parts.map(function (p) {
                   return { id: p.id, footprint: p.footprint, at: p.at, rot: p.rot, value: p.value, type: p.type,
                            socket: p.socket, colour: p.colour, stub: p.stub };
                 }),
                 links: b.links.slice(), cuts: b.cuts.slice(),
                 offBoard: b.offBoard.map(function (o) {
                   return { id: o.id, kind: o.kindName, value: o.value, leads: o.leads.slice() };
                 }) };
      }),
      strips: proj.strips.slice(), wires: proj.wires.slice(), netNames: proj.netNames
    };
  }

  /* ---------------------------------------------------------------- check */
  function check(model) {
    if (!model || !model.nets) model = P.build(model);
    var parts = model.parts, pins = model.pins, sup = model.supply, V = sup.label;
    var out = [], seq = 0;
    var boardName = function (n) { var B = model.boards[n - 1]; return B ? B.name : null; };
    function add(code, phase, board, part, text) {
      out.push({ code: code, level: LEVEL[code], label: P.LEVELS[LEVEL[code]], text: text,
                 tab: boardName(board), board: board, part: part || null, phase: phase, seq: seq++ });
    }
    function done() {
      out.sort(function (a, b) { return a.level - b.level || a.phase - b.phase || a.seq - b.seq; });
      out.forEach(function (m) { delete m.phase; delete m.seq; });
      var n = out.length, S = WORDS.summary;
      return { summary: n === 0 ? S.none : n === 1 ? S.one : fill(S.many, { n: n }), messages: out };
    }

    var netPins = function (id) { var n = model.netOf(id); return n ? n.pins : []; };
    var alone = function (id) { return netPins(id).length < 2; };
    var partOf = function (pinId) { return parts[pins[pinId].comp]; };
    var supplyBoard = sup.part && parts[sup.part] ? parts[sup.part].board : 1;

    /* C1: reported alone (SPEC 4.3 rule 5).  Nothing else means anything on a shorted supply. */
    if (sup.pos !== null && sup.pos === sup.neg) {
      var c1 = shortCulprit(model);
      if (c1 && c1.link) add("C1", 0, c1.board, null, fill(WORDS.C1.link, { V: V, link: c1.link.a + "-" + c1.link.b, b: c1.board }));
      else if (c1) add("C1", 0, pins[c1.wire.from].board, null, fill(WORDS.C1.wire, {
        V: V, n: c1.wire.n, from: pins[c1.wire.from].comp, fb: pins[c1.wire.from].board,
        to: pins[c1.wire.to].comp, tb: pins[c1.wire.to].board }));
      else add("C1", 0, supplyBoard, sup.part, fill(WORDS.C1.plain, { V: V }));
      return done();
    }

    /* Chips the wrong way round (rule 4): found by where the turned supply pins land. */
    var back = {};
    Object.keys(parts).forEach(function (id) {
      var ci = chipInfo(parts[id]);
      if (!ci) return;
      var vcc = id + "." + ci.vcc, gnd = id + "." + ci.gnd;
      if (!(model.isPos(vcc) && model.isNeg(gnd)) &&
          model.isPos(id + "." + ci.turned(ci.vcc)) && model.isNeg(id + "." + ci.turned(ci.gnd))) back[id] = true;
    });
    var isOutput = function (pinId) {
      var p = pins[pinId], ci = chipInfo(parts[p.comp]);
      return !!ci && !back[p.comp] && ci.outs.indexOf(p.pin) >= 0;
    };
    var fedFromBack = function (pinId) { return netPins(pinId).some(function (q) { return back[pins[q].comp]; }); };

    /* A net that is meant to be a supply rail but is cut off from the supply (a wire left out).
       C8 reports the chip; C10 and C20 stand down on it (rule 8). */
    function meantSupply(pinId) {
      if (model.isPos(pinId) || model.isNeg(pinId)) return false;
      return netPins(pinId).some(function (q) {
        var p = partOf(q), ci = chipInfo(p);
        if (p.kind === "pad" && /^(\+|0 V)/.test(String(p.value || ""))) return true;
        return !!ci && (pins[q].pin === ci.vcc || pins[q].pin === ci.gnd);
      });
    }

    /* C4 and C7 (SPEC 4.1): a leg is unprotected when its net goes straight to a source: +V, 0 V,
       a chip output, a lead from another board, or the switched side of a transistor. */
    function straightToSource(pinId) {
      if (model.isPos(pinId) || model.isNeg(pinId)) return true;
      var own = pins[pinId].comp;
      return netPins(pinId).some(function (q) {
        if (pins[q].comp === own) return false;
        var k = partOf(q).kind, pn = pins[q].pin;
        if (k === "pad" || isOutput(q)) return true;
        if ((k === "npn" || k === "pnp") && (pn === "c" || pn === "e")) return true;
        return k === "mosfet" && (pn === "d" || pn === "s");
      });
    }

    /* C10: what holds a gate input at a level when nothing drives it. */
    var RESISTIVE = { resistor: 1, preset: 1, ldr: 1, thermistor: 1 };
    function held(pinId) {
      return netPins(pinId).some(function (q) {
        var p = partOf(q), others = p.pins.filter(function (x) { return x !== q; });
        if (RESISTIVE[p.kind]) {
          if (others.some(model.isNeg)) return true;                         // a pull-down
          return p.kind === "resistor" && others.some(model.isPos);          // a fixed pull-up
        }
        // a changeover switch between the two rails always gives a level
        return p.kind === "switch" && !p.offBoard && others.some(model.isPos) && others.some(model.isNeg);
      });
    }

    function chipChecks(id, p, ci) {
      var vcc = id + "." + ci.vcc, gnd = id + "." + ci.gnd, b = p.board, powered = false;
      if (back[id]) {
        add("C2", 1, b, id, fill(ci.logic ? WORDS.C2.logic : WORDS.C2.other, { id: id, vcc: ci.vcc, gnd: ci.gnd, V: V }));
      } else {
        var far = function (rail) { return supplyBoard !== b ? fill(WORDS.C8.wire, { rail: rail, b: supplyBoard }) : ""; };
        // one line per chip (rule 6)
        if (!model.isPos(vcc)) add("C8", 1, b, id, fill(WORDS.C8.vcc, { id: id, pin: ci.vcc, V: V }) + far(V));
        else if (!model.isNeg(gnd)) add("C8", 1, b, id, fill(WORDS.C8.gnd, { id: id, pin: ci.gnd }) + far("0 V"));
        else powered = true;
      }
      if (ci.logic && sup.volts !== null && sup.volts > 5)
        add("C16", 1, b, id, fill(WORDS.C16.all, { id: id, volts: String(sup.volts) }));
      // C2 says it all: no C10, C11 or C21 (rule 4).  A chip with no power gets its C8 line and
      // nothing else: its gate messages would only repeat the same fault.
      if (back[id] || !powered) return;

      if (!ci.logic) {
        // the 555: timing pins wired, output joined to nothing (rule 2).  The 741 is left out.
        if (p.chip === "555" && alone(id + ".3") &&
            ["2", "6", "7"].every(function (x) { return !alone(id + "." + x); }))
          add("C11", 1, b, id, fill(WORDS.C11.all, { id: id, pin: "3" }));
        return;
      }
      var loose = [];
      ci.gates.forEach(function (g) {
        var ins = g.in.map(function (x) { return id + "." + x; }), o = id + "." + g.out;
        if (ins.every(alone) && alone(o)) { loose = loose.concat(g.in); return; }   // spare: C21 only (rule 1)
        ins.forEach(function (pin, i) {
          if (fedFromBack(pin)) return;
          if (alone(pin)) { add("C10", 1, b, id, fill(WORDS.C10.loose, { id: id, pin: g.in[i] })); return; }
          if (model.isPos(pin) || model.isNeg(pin) || meantSupply(pin)) return;
          if (netPins(pin).some(function (q) { return q !== pin && isOutput(q); })) return;
          if (held(pin)) return;
          var sw = netPins(pin).filter(function (q) { return partOf(q).kind === "button"; })[0];
          if (sw) add("C10", 1, b, id, fill(WORDS.C10.button, { id: id, pin: g.in[i], sw: pins[sw].comp }));
          else add("C10", 1, b, id, fill(WORDS.C10.pulldown, { id: id, pin: g.in[i] }));
        });
        // a tied spare gate (inputs on 0 V, output open) is quiet (rule 1).  Tied through a resistor of
        // its own counts too: the net holds only this gate's inputs and resistors that go to 0 V.
        var tied = function (pin) {
          if (model.isNeg(pin)) return true;
          var rest = netPins(pin).filter(function (q) { return ins.indexOf(q) < 0; });
          return rest.length > 0 && rest.every(function (q) {
            var r = partOf(q);
            return r.kind === "resistor" && r.pins.some(function (x) { return x !== q && model.isNeg(x); });
          });
        };
        if (alone(o) && !ins.some(alone) && !ins.every(tied))
          add("C11", 1, b, id, fill(WORDS.C11.all, { id: id, pin: g.out }));
      });
      if (loose.length) {
        loose.sort(function (x, y) { return x - y; });
        add("C21", 1, b, id, fill(loose.length === 1 ? WORDS.C21.single : ci.gates[0].in.length === loose.length ? WORDS.C21.one : WORDS.C21.many,
                                  { id: id, pins: loose.join(", ") }));
      }
    }

    /* The common leg and the colour legs of each multi-colour LED, as its data sheet numbers them. */
    var MULTI_LED = {
      "led-rgb-sq": { common: "1", colours: [["4", "red"], ["3", "green"], ["2", "blue"]] },
      "led-rgb-rd": { common: "2", colours: [["1", "red"], ["3", "blue"], ["4", "green"]] },
      "led-bi-3":   { common: "2", colours: [["1", "red"], ["3", "green"]] }
    };
    var diodes = Object.keys(parts).filter(function (id) { return parts[id].kind === "diode"; });
    function loadChecks(id, p, a, k) {
      var across = diodes.filter(function (d) {
        return (model.sameNet(d + ".a", a) && model.sameNet(d + ".k", k)) || (model.sameNet(d + ".a", k) && model.sameNet(d + ".k", a));
      });
      if (!across.length) add("C5", 1, p.board, id, fill(p.kind === "relay" ? WORDS.C5.relay : WORDS.C5.load, { id: id, V: V }));
      across.forEach(function (d) {
        if (model.isPos(d + ".a") || model.isNeg(d + ".k"))
          add("C6", 1, parts[d].board, d, fill(WORDS.C6.all, { id: d, load: WORDS.loads[p.kind], V: V }));
      });
    }

    function partChecks(id) {
      var p = parts[id], b = p.board, ci = chipInfo(p), pin = function (x) { return id + "." + x; };
      if (ci) { chipChecks(id, p, ci); return; }
      switch (p.kind) {
        case "ecap":
          if (model.isNeg(pin("+"))) add("C3", 1, b, id, fill(WORDS.C3.plus, { id: id }));
          else if (model.isPos(pin("-"))) add("C3", 1, b, id, fill(WORDS.C3.minus, { id: id, V: V }));
          break;
        case "led":
          if (straightToSource(pin("a")) && straightToSource(pin("k"))) add("C4", 1, b, id, fill(WORDS.C4.led, { id: id }));
          break;
        case "led-bi":         // two legs, red and green back to back: one check, as a plain LED
          if (straightToSource(pin("1")) && straightToSource(pin("2"))) add("C4", 1, b, id, fill(WORDS.C4.led, { id: id }));
          break;
        case "led-rgb":        // every colour leg is checked against the common leg (C4)
          var legs = MULTI_LED[p.footprint] || MULTI_LED["led-rgb-sq"];
          legs.colours.forEach(function (c) {
            if (straightToSource(pin(c[0])) && straightToSource(pin(legs.common)))
              add("C4", 1, b, id, fill(WORDS.C4.colour, { id: id, colour: c[1] }));
          });
          break;
        case "relay":
          loadChecks(id, p, pin("2"), pin("9"));
          break;
        case "motor": case "solenoid":
          if (p.pins.length === 2) loadChecks(id, p, p.pins[0], p.pins[1]);
          break;
        case "npn": case "pnp":
          if (straightToSource(pin("b"))) add("C7", 1, b, id, fill(WORDS.C7.base, { id: id }));
          break;
        case "mosfet":
          if (straightToSource(pin("g"))) add("C7", 1, b, id, fill(WORDS.C7.gate, { id: id }));
          if (/IRF520/i.test(String(p.value || "")) && sup.volts !== null && sup.volts < 10)
            add("C22", 1, b, id, fill(WORDS.C22.all, { id: id, volts: String(sup.volts) }));
          break;
      }
    }
    model.proj.boards.forEach(function (b) {
      b.parts.forEach(function (p) { partChecks(p.id); });
      b.offBoard.forEach(function (o) { partChecks(o.id); });
    });

    /* C9: a leg alone on its net.  Never on chip pins (C11 covers outputs), a relay's unused
       contact, a pad, or the end of a wire (C15 covers those) (rule 3). */
    var wireEnd = {};
    model.wires.forEach(function (w) { if (w.from) wireEnd[w.from] = w; if (w.to) wireEnd[w.to] = w; });
    Object.keys(pins).forEach(function (id) {
      var q = pins[id], p = parts[q.comp];
      if (!alone(id) || wireEnd[id] || p.kind === "chip" || p.kind === "pad") return;
      if (p.kind === "relay" && (q.pin === "1" || q.pin === "10")) return;
      var leg = q.comp + "'s " + legWords(model, id);
      if (q.ref) add("C9", 2, q.board, q.comp, fill(WORDS.C9.track, { leg: leg, t: /^[A-Z]+/.exec(q.ref)[0], b: q.board }));
      else add("C9", 2, q.board, q.comp, fill(WORDS.C9.lead, { leg: leg }));
    });

    /* C15: a wire that ends on a pad with nothing else on its track (rule 7). */
    function localAlone(id) {
      var q = pins[id], B = model.boards[q.board - 1];
      if (!q.hole || !B) return false;
      var cu = B.copper(q.hole);
      return !Object.keys(pins).some(function (x) {
        var o = pins[x];
        return x !== id && o.board === q.board && o.hole && B.copper(o.hole) === cu;
      });
    }
    model.wires.forEach(function (w) {
      [w.to, w.from].forEach(function (end) {
        if (end && pins[end] && localAlone(end))
          add("C15", 3, pins[end].board, pins[end].comp, fill(WORDS.C15.all, { n: w.n, pad: pins[end].comp, b: pins[end].board }));
      });
    });

    /* C20: anything soldered to a board is red only on +V and black only on 0 V (rule 8).
       A part's own leads into a terminal strip (`to`) are not looked at. */
    var OWN_LEADS = { buzzer: 1, motor: 1, solenoid: 1 };   // made with a red and a black lead; driven from a signal, not a rail
    function colourRule(pinId, colour, what, board, part, note) {
      if (!colour || meantSupply(pinId)) return;
      var pos = model.isPos(pinId), neg = model.isNeg(pinId), v = { what: what, colour: colour, V: V }, t = null;
      if (colour === "red" && !pos) t = WORDS.C20.redOff;
      else if (colour === "black" && !neg) t = WORDS.C20.blackOff;
      else if (pos && colour !== "red") t = WORDS.C20.needRed;
      else if (neg && colour !== "black") t = WORDS.C20.needBlack;
      if (t) add("C20", 4, board, part, fill(t, v) + (note ? WORDS.C20.note : ""));
    }
    model.proj.boards.forEach(function (b) {
      b.parts.forEach(function (p) {
        if (p.kind === "pad") colourRule(p.id + ".1", p.colour, fill(WORDS.C20.pad, { id: p.id, b: b.index }), b.index, p.id, true);
      });
      b.offBoard.forEach(function (o) {
        o.leads.forEach(function (l) {
          if (OWN_LEADS[o.kind] && (l.pin === "+" || l.pin === "-")) return;
          if (l.at) colourRule(o.id + "." + l.pin, l.colour, fill(WORDS.C20.lead, { id: o.id, hole: l.at, b: b.index }), b.index, o.id, true);
        });
      });
      b.links.forEach(function (l) {
        var net = model.netAt(b.index, l.a) || model.netAt(b.index, l.b);
        if (net) colourRule(net.pins[0], l.colour, fill(WORDS.C20.link, { link: l.a + "-" + l.b, b: b.index }), b.index, null, false);
      });
    });
    model.wires.forEach(function (w) {
      var end = pins[w.from] ? w.from : pins[w.to] ? w.to : null;
      if (end) colourRule(end, w.colour, fill(WORDS.C20.wire, { n: w.n }), pins[end].board, pins[end].comp, false);
    });

    return done();
  }

  /* The one link or wire whose removal clears the short (rule 5).  A short through a wire can be
     cleared by either wire of the pair, so a wire whose two pads are labelled for different
     rails is taken first: that is the one in the wrong place. */
  function shortCulprit(model) {
    var file = toFile(model.proj), parts = model.parts, pins = model.pins;
    var clears = function (edit) {
      var f = toFile(model.proj);
      edit(f);
      var m = P.build(f);
      return !(m.supply.pos !== null && m.supply.pos === m.supply.neg);
    };
    var rail = function (pinId) {
      var p = pins[pinId] && parts[pins[pinId].comp], v = p ? String(p.value || "") : "";
      return /^\+/.test(v) ? "pos" : /^0 V/.test(v) ? "neg" : null;
    };
    var wires = file.wires.map(function (w, i) { return { wire: w, i: i }; });
    var crossed = wires.filter(function (c) {
      var a = rail(c.wire.from), b = rail(c.wire.to);
      return a && b && a !== b;
    });
    var found = null;
    var tryWire = function (c) {
      if (!found && clears(function (f) { f.wires.splice(c.i, 1); })) found = { wire: c.wire };
    };
    crossed.forEach(tryWire);
    file.boards.forEach(function (b, bi) {
      b.links.forEach(function (l, li) {
        if (!found && clears(function (f) { f.boards[bi].links.splice(li, 1); })) found = { link: l, board: bi + 1 };
      });
    });
    wires.forEach(tryWire);
    return found;
  }

  /* How a message names one leg: "R1's bottom leg", "TR1's base", "VR1's pin 2 (wiper)". */
  function legWords(model, pinId) {
    var L = WORDS.legs, q = model.pins[pinId], p = model.parts[q.comp], pn = q.pin;
    var where = function () {
      var hs = p.pins.map(function (x) { return model.pins[x].hole; }), h = q.hole;
      if (!h || hs.some(function (x) { return !x; })) return fill(L.pin, { pin: pn });
      var col = hs.every(function (x) { return x.c === h.c; });
      var key = function (x) { return col ? x.r : x.c; };
      var lo = Math.min.apply(null, hs.map(key)), hi = Math.max.apply(null, hs.map(key));
      return key(h) === lo ? (col ? L.top : L.left) : key(h) === hi ? (col ? L.bottom : L.right) : L.middle;
    };
    if (p.offBoard) {
      if (p.kind === "strip") return fill(L.way, { pin: pn });
      if (pn === "+") return L.plusLead;
      if (pn === "-" || pn === "\u2212") return L.minusLead;
      return q.colour ? fill(L.colourLead, { colour: q.colour }) : fill(L.lead, { pin: pn });
    }
    switch (p.kind) {
      case "resistor": case "capacitor": case "ldr": case "thermistor": case "switch": return where();
      case "ecap": case "buzzer": return pn === "+" ? L.plus : L.minus;
      case "led": return pn === "a" ? L.anode : L.cathode;
      case "diode": return pn === "a" ? L.diodeAnode : L.band;
      case "npn": case "pnp": case "mosfet": return L[pn] || fill(L.pin, { pin: pn });
      case "preset": return pn === "w" ? L.wiper : fill(L.pin, { pin: pn === "2" ? "3" : pn });   // rule 12
      case "fuse": return fill(L.clip, { pin: pn.charAt(0).toUpperCase() });
    }
    return fill(L.pin, { pin: pn });
  }

  P.check = check;
  P.legWords = legWords;      // the page names a leg the way a message does
  P.CHECK_WORDS = WORDS;
  P.CHECK_LEVELS = LEVEL;
})(typeof globalThis !== "undefined" ? globalThis : this);
