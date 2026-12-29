/* ============================================================================
   Breadboard Builder — Reverse bank (added 15 Sep 2026)
   ----------------------------------------------------------------------------
   The breadboard sibling of reverse-questions.js — same three types (probe,
   rail, signal), same derivation (`buildReverse` from reverse-questions.js is
   reused unchanged): every answer is read out of `target` or the engine's own
   connectivity, never authored twice. See reverse-questions.js's own header.
   ============================================================================ */
(function (root) {
  "use strict";

  const REVERSE_ITEMS = [
    { id: "bb-RV1", type: "probe", from: "led-resistor-bb", part: "R1",
      why: "R1's two legs are in two different nets. Put one probe on each net, so each goes in a different column. Two probes in one column read 0 V, because one column is one net." },

    { id: "bb-RV2", type: "probe", from: "led-resistor-bb", part: "LED1",
      why: "Put one probe on the anode's column and one on the cathode's. A lit red LED reads about 2 V. The resistor takes the rest of the supply." },

    { id: "bb-RV3", type: "rail", from: "led-resistor-bb", rail: "0V",
      why: "Follow the board from the 0 V terminal. Everything on its rail, or joined to that rail by a jumper, is joined to 0 V." },

    { id: "bb-RV4", type: "signal", from: "lift-interlock-bb", term: "A",
      why: "Input A's column runs straight to the chip. Follow the column to the pin it meets." },

    { id: "bb-RV5", type: "probe", from: "lift-interlock-bb", part: "R1",
      why: "R1 is between the chip's output and LED1. A voltage across R1 shows that current is flowing from the gate output to LED1." },

    { id: "bb-RV6", type: "rail", from: "lift-interlock-bb", rail: "0V",
      why: "The 0 V net on this board reaches several parts, and one of them is the chip. Every chip needs 0 V. Follow the black jumpers as well as the rail." },

    { id: "bb-RV7", type: "signal", from: "lift-interlock-bb", term: "C",
      why: "Input C does not go to the first gate. It goes to the SECOND one. That makes a 3-input AND from two 2-input gates." },

    { id: "bb-RV8", type: "rail", from: "lift-interlock-bb", rail: "+5V",
      why: "The +5 V net on this board has one job: it feeds the chip's supply pin. Nothing else is joined to it." },

    { id: "bb-RV9", type: "probe", from: "transistor-buzzer-bb", part: "R1",
      why: "R1 is the transistor's base resistor. The reading shows how much of the switch's voltage R1 takes. The base gets the rest." },

    { id: "bb-RV10", type: "signal", from: "lift-interlock-bb", term: "B",
      why: "Input B goes to gate a's SECOND input, the same gate as input A. Inputs A and B share gate a. Input C goes to gate b." }
  ];

  /* ------------------------------------------------------------------ derive
     Identical to reverse-questions.js's own — board-agnostic, so reused
     unchanged rather than copied with a find-and-replace that could drift. */

  function holeOfPin(attempt, pinId, SBD) {
    const bits = pinId.split("."), comp = bits[0], pin = bits[1];
    const pl = (attempt.placements || []).find(p => p.id === comp);
    if (!pl) return null;
    const cells = SBD.cellsOf(SBD.FOOTPRINTS[pl.footprint], SBD.parseRef(pl.at), pl.rot || 0);
    const z = cells.pins.find(x => x.pin === pin);
    return z ? SBD.ref(z.hole) : null;
  }

  const netWith = (q, pinId) => (q.target || []).find(net => net.indexOf(pinId) >= 0) || [];

  function buildReverse(item, questions, SBD) {
    const q = questions.find(x => x.id === item.from);
    if (!q) throw new Error(item.id + ": no question " + item.from);
    const attempt = q.reference, board = SBD.BOARDS[q.board];
    const out = { item: item, q: q, attempt: attempt, type: item.type };

    if (item.type === "probe") {
      const fp = SBD.FOOTPRINTS[(q.components.find(c => c.id === item.part) || {}).footprint];
      if (!fp || fp.pins.length !== 2)
        throw new Error(item.id + ": " + item.part + " is not a two-pin part");
      out.pins = fp.pins.map(p => item.part + "." + p.pin);
      out.nets = out.pins.map(pid => {
        const h = holeOfPin(attempt, pid, SBD);
        if (!h) throw new Error(item.id + ": " + pid + " is not on the board");
        return SBD.netOf(board, attempt, h) || [];
      });
      if (!out.nets[0].length || !out.nets[1].length)
        throw new Error(item.id + ": a leg of " + item.part + " is in no net");
      if (out.nets[0].indexOf(out.nets[1][0]) >= 0)
        throw new Error(item.id + ": both legs of " + item.part + " are in one net");
      out.prompt = "Where would you put the two meter probes to measure the p.d. across " +
                   item.part + "?";

    } else if (item.type === "rail") {
      const railNet = netWith(q, item.rail + ".1");
      out.answer = [];
      for (const pin of railNet) {
        const comp = pin.split(".")[0];
        if (comp !== item.rail && out.answer.indexOf(comp) < 0) out.answer.push(comp);
      }
      out.options = q.components.map(c => c.id).filter(id => id !== item.rail);
      out.prompt = "Which of these are connected to the " +
                   (item.rail === "+5V" ? "+5 V" : "0 V") + " rail on this board?";

    } else if (item.type === "signal") {
      const net = netWith(q, item.term + ".1");
      const pin = net.find(p => /^IC\d+\./.test(p));
      if (!pin) throw new Error(item.id + ": " + item.term + " reaches no chip pin");
      out.answer = pin;
      const chip = pin.split(".")[0];
      const supply = new Set();
      for (const c of q.components || []) {
        if (!c.pos && !c.neg) continue;
        for (const p of netWith(q, c.id + ".1")) supply.add(p);
      }
      const pool = [];
      for (const net of q.target) for (const p of net) {
        if (p.split(".")[0] !== chip) continue;
        if (p === pin || supply.has(p) || pool.indexOf(p) >= 0) continue;
        pool.push(p);
      }
      out.options = [pin].concat(pool.slice(0, 3))
        .sort((a, b) => (+a.split(".")[1]) - (+b.split(".")[1]));
      out.prompt = "Follow the board: which pin of " + chip + " does input " +
                   item.term + " reach?";
    } else {
      throw new Error(item.id + ": unknown type " + item.type);
    }
    return out;
  }

  root.REVERSE_ITEMS = REVERSE_ITEMS;
  root.buildReverse = buildReverse;

})(typeof globalThis !== "undefined" ? globalThis : this);
