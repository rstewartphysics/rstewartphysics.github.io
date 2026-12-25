/* ============================================================================
   Breadboard Builder — Fault-finder bank (added 15 Sep 2026)
   ----------------------------------------------------------------------------
   The breadboard sibling of fault-questions.js — same idea, same mechanism
   (`buildFault` from questions.js is reused unchanged): a correct reference
   board with one thing broken, and the engine's own top diagnostic is the
   answer, so this bank cannot drift from what Convert would say about the
   same board. See fault-questions.js's own header.
   ============================================================================ */
(function (root) {
  "use strict";

  const FAULT_NAMES = {
    "dil-not-straddling": "The chip is not straddling the centre channel",
    "dil-along-net":      "The chip lies along a column instead of across the channel",
    "split":              "Two things that should be joined are on different nets",
    "merged":              "Two nets that should be separate have been joined",
    "self-short":          "Both legs of one part are in the same column",
    "floating":            "A pin is alone on its net",
    "input-floating":      "A gate input has been left joined to nothing",
    "input-no-pulldown":   "A gate input has no pull-down resistor to 0 V",
    "unplaced":            "A component has been left in the bank",
    "no-testpoint":        "A test point is missing",
    "no-prediction":       "A test point has no expected reading",
    "wrong-prediction":    "A test point's expected reading is wrong",
    "reversed":            "A polarised part is fitted the wrong way round",
    "diagonal-link":       "A link wire runs diagonally",
    "colour-reused":       "Two different signals share one wire colour",
    "red-not-supply":      "A red link wire is not on the +5 V rail",
    "black-not-supply":    "A black link wire is not on the 0 V rail",
    "link-over-chip":      "A jumper runs straight across the top of a chip"
  };

  const FAULT_ITEMS = [
    { id: "BF1", from: "lift-interlock-bb",
      // moved to a clear column so the mutation does not collide with the
      // board's own wiring — the fault under test is the band, not the column
      apply: a => { const ic = a.placements.find(p => p.id === "IC1"); ic.at = "C45"; ic.rot = 0; },
      choices: ["dil-not-straddling", "dil-along-net", "split", "self-short"],
      why: "The chip is not on the centre channel. Both rows of pins are in the same half of the board. Each pin is shorted to the pin opposite it. Move the chip so one row is in a–e and the other is in f–j.",
      not: {
        "dil-along-net": "Each pin down one side is in its own column. Look at which half of the board each row of pins is in.",
        "split": "The wiring no longer reaches the chip, but only because of where the chip sits. Name the cause.",
        "self-short": "Every resistor and LED has its legs on two different nets. Look at the chip." } },

    { id: "BF3", from: "lift-interlock-bb",
      apply: a => { a.links = a.links.filter(l => l.a !== "I22"); },
      choices: ["split", "merged", "floating", "unplaced"],
      why: "Gate a's output and gate b's input are in different columns, and nothing joins them. Two pins side by side on a chip are NOT joined. Add a jumper wire.",
      not: {
        "merged": "Nothing extra is joined. Look for a join that is missing.",
        "floating": "Pins 3 and 4 are each alone, because the join between them is missing. Name the missing join.",
        "unplaced": "Every part is on the board. Look at the jumper wires." } },

    { id: "BF4", from: "lift-interlock-bb",
      apply: a => { a.links.push({ a: "A30", b: "B30", colour: "purple", num: 20 }); },
      choices: ["merged", "split", "self-short", "colour-reused"],
      why: "A jumper wire joins the +5 V rail to the 0 V rail. On a real board that is a short across the supply. Take the jumper out.",
      not: {
        "split": "No join is missing. Look for a jumper that should not be there.",
        "self-short": "Every resistor and LED has its legs on two different nets. Look at the jumper wires.",
        "colour-reused": "The purple wire is the only purple one. Look at where its two ends go." } },

    { id: "BF5", from: "lift-interlock-bb",
      apply: a => { const r = a.placements.find(p => p.id === "R1"); r.rot = 90; },
      choices: ["self-short", "split", "reversed", "floating"],
      why: "Both legs of the resistor are in the same five-hole column. The board joins them, so no current flows through the resistor. Lay it along a row, with each leg in its own column.",
      not: {
        "split": "R1 is not joined to LED1, but only because of how it sits. Look at R1's two legs.",
        "reversed": "A resistor works either way round, and LED1 is the right way round. Look at R1's two legs.",
        "floating": "LED1's anode is alone in its column, but only because of how R1 sits. Look at R1's two legs." } },

    { id: "BF6", from: "lift-interlock-bb",
      // an extra jumper laid straight across the chip in a column nothing
      // else uses — the wiring is otherwise untouched
      apply: a => { a.links.push({ a: "C23", b: "K23", colour: "grey", num: 21 }); },
      choices: ["link-over-chip", "diagonal-link", "self-short", "split"],
      why: "A jumper runs straight across the top of the chip. A real jumper cannot lie flat through a chip. This circuit does not need it, so take it out.",
      not: {
        "diagonal-link": "Every jumper runs straight. Look at what the grey jumper goes over.",
        "self-short": "Every resistor and LED has its legs on two different nets. Look at the jumper wires.",
        "split": "No join is missing. Look for a jumper that should not be there." } },

    { id: "BF7", from: "transistor-buzzer-bb",
      apply: a => { a.placements = a.placements.filter(p => p.id !== "R1"); },
      choices: ["unplaced", "split", "floating", "no-testpoint"],
      why: "One part was never put on the board. A layout diagram must show every part, or nobody can build from it.",
      not: {
        "split": "Every jumper is there. Look for a gap between two jumpers where a part should be.",
        "floating": "Q1's base is joined to no other part, but only because a part is missing. Name the cause.",
        "no-testpoint": "This circuit does not ask for a test point. Count the parts." } },

    { id: "BF8", from: "lift-interlock-bb",
      apply: a => { a.links = a.links.map(l =>
                      l.a === "I22" ? { a: "I22", b: "J23", colour: l.colour, num: l.num } : l); },
      choices: ["diagonal-link", "split", "merged", "self-short"],
      why: "One jumper is at an angle. Run every jumper straight: along a row, or straight up and down a column. Then the wiring schedule can describe it and anyone can build it.",
      not: {
        "split": "The orange jumper still joins pin 3 to pin 4. Look at how it runs.",
        "merged": "The orange jumper joins only pins that should be joined. Look at how it runs.",
        "self-short": "Every resistor and LED has its legs on two different nets. Look at the jumper wires." } }
  ];

  root.FAULT_NAMES = FAULT_NAMES;
  root.FAULT_ITEMS = FAULT_ITEMS;
  root.buildFault = function (item, questions, SBD) {
    const q = questions.find(x => x.id === item.from);
    if (!q) throw new Error(item.id + ": no question " + item.from);
    const attempt = JSON.parse(JSON.stringify(q.reference));
    item.apply(attempt);
    const res = SBD.check(q, attempt);
    const top = res.faults[0] || res.warnings[0] || null;
    return { item: item, q: q, attempt: attempt, res: res,
             code: top && top.code, refs: (top && top.refs) || [],
             msg: top && top.msg };
  };

})(typeof globalThis !== "undefined" ? globalThis : this);
