/* Learn Breadboard: the questions for Trace, Fault-finder, Reverse and Test points, on the boards in learn-boards-bb.js.

   The twin of learn-items.js, with the same IDs, so ticks and tests line up.  Read that file's notes first.  Holes are the
   engine's own; the words use the names on the board.  test/learn-bb/items.mjs works every answer out from the board. */
(function (root) {
  "use strict";
  var part = function (b, id) { return b.parts.filter(function (p) { return p.id === id; })[0]; };
  var drop = function (list, x) { var i = list.indexOf(x); if (i < 0) throw new Error("not on the board: " + x); list.splice(i, 1); };
  var link = function (b, a) { var l = b.links.filter(function (x) { return x.a === a; })[0]; if (!l) throw new Error("no jumper wire at " + a); return l; };
  var offChannel = function (b) { part(b, "IC1").at = "D13"; drop(b.links, link(b, "D17")); };      // both rows of pins in the top half

  root.LEARN_TRACE_BB = [
    { id: "trace-1", on: "led-resistor", a: "D5", b: "F5", joined: true, title: "One column",
      why: "Both holes are in column 5, in rows f to j. The board joins these five holes inside." },
    { id: "trace-2", on: "led-resistor", a: "E5", b: "E8", joined: false, title: "Two legs of a resistor",
      why: "These are the two legs of R1. They are in different columns. The board does not join them, so the current goes through R1." },
    { id: "trace-3", on: "led-resistor", a: "A1", b: "G9", joined: true, title: "Supply lead to LED",
      why: "The \u2212 lead of the supply is in the top \u2212 rail. The black jumper wire joins this rail to column 9. The \u2212 leg of LED1 is in column 9." },
    { id: "trace-4", on: "led-resistor", a: "G8", b: "G9", joined: false, title: "Two legs of an LED",
      why: "These are the two legs of LED1. They are in different columns, so the current goes through LED1." },
    { id: "trace-5", on: "led-resistor", a: "A1", b: "B1", joined: false, title: "The two supply leads",
      why: "The \u2212 rail is 0 V and the + rail is +5 V. If a jumper wire joined them, it would be a short circuit." },
    { id: "trace-6", on: "lift-interlock", a: "A3", b: "A25", joined: true, title: "Along a rail",
      why: "Both holes are in the top \u2212 rail. The holes are in groups of five, but the whole rail is joined inside the board." },
    { id: "trace-7", on: "lift-interlock", a: "H13", b: "G13", joined: false, title: "Two sides of the channel",
      why: "These are pins 1 and 14 of IC1. They are both in column 13, but the centre channel is between them." },
    { id: "trace-8", on: "lift-interlock", a: "G13", b: "D13", joined: true, title: "A chip in the wrong place", edit: offChannel,
      why: "IC1 is not across the centre channel. Pin 1 is in the same five holes as pin 14, so they are joined. This is a fault." },
    { id: "trace-9", on: "lift-interlock", a: "H15", b: "H16", joined: true, title: "Through a jumper wire",
      why: "Pin 3 is in column 15 and pin 4 is in column 16. The orange jumper wire goes from d15 to d16, so it joins them." },
    { id: "trace-10", on: "lift-interlock", a: "L13", b: "L17", joined: false, title: "Two inputs",
      why: "Input A is in column 13 and input C is in column 17. No jumper wire joins these columns." }
  ];

  root.LEARN_KINDS_BB = {
    unfed:  ["A rail is not joined to the supply", "Look at each rail with a wire in it. Follow it back to a supply lead."],
    along:  ["IC1 is not across the centre channel", "Look at the two rows of pins of IC1. One row goes in row e and the other in row f."],
    over:   ["A jumper wire goes over IC1", "Look at each jumper wire near IC1. It goes round the chip, not over it."],
    apart:  ["A connection is missing", "Follow each line in the diagram and find its column or rail."],
    joined: ["Two separate connections are joined", "Look at each jumper wire. Check that the diagram joins its two ends."],
    self:   ["Both legs of a component are in one column", "Look at the two legs of each resistor and LED."],
    alone:  ["One leg is joined to nothing", "Look for a leg with nothing else in its five holes."],
    left:   ["A component is missing", "Count the components in the diagram. Then count them on the board."],
    nopoint:["A test point is missing", "Look for the letters TP on the board."],
    angle:  ["A jumper wire is at an angle", "Look at each jumper wire. It goes straight along or straight down the board."],
    colour: ["Two signals have the same wire colour", "Look at the colour of each jumper wire. Then follow where it goes."],
    turned: ["A component is the wrong way round", "Look at the + and \u2212 legs, and at the notch on IC1."]
  };

  root.LEARN_FAULTS_BB = [
    { id: "FF1", on: "lift-interlock", edit: function (b) { drop(b.links, link(b, "A28")); }, is: "unfed", not: ["along", "self", "angle"], at: ["M10", "M19", "M20", "M23"],
      why: "Four black jumper wires go to the bottom \u2212 rail, but nothing joins this rail to 0 V. Join it to the top \u2212 rail." },
    { id: "FF2", on: "lift-interlock", edit: offChannel, is: "along", not: ["left", "angle", "nopoint"], at: ["D13", "G13"],
      why: "Both rows of pins are in the top half of the board, so pin 1 is joined to pin 14. A chip goes across the centre channel." },
    { id: "FF3", on: "lift-interlock", edit: function (b) { drop(b.links, link(b, "I15")); }, is: "apart", not: ["joined", "self", "turned"], at: ["H15", "H16"],
      why: "The diagram joins pin 3 to pin 4. They are in columns 15 and 16, so they need a jumper wire." },
    { id: "FF4", on: "lift-interlock", edit: function (b) { b.links.push({ a: "E13", b: "E14", colour: "red" }); }, is: "joined", not: ["apart", "self", "angle"], at: ["E13", "E14"],
      why: "The jumper wire from h13 to h14 joins +5 V to 0 V. This is a short circuit." },
    { id: "FF5", on: "lift-interlock", edit: function (b) { var r = part(b, "R3"); r.rot = 90; r.at = "H8"; }, is: "self", not: ["left", "angle", "unfed"], at: ["H8", "L8"],
      why: "Both legs of R3 are in column 8, so no current goes through R3. Each leg goes in its own column." },
    { id: "FF6", on: "lift-interlock", edit: function (b) { drop(b.links, link(b, "L19")); }, is: "alone", not: ["left", "unfed", "angle"], at: ["H19"],
      why: "Nothing joins column 19 to 0 V. IC1 has no power, because pin 7 is its 0 V pin." },
    { id: "FF7", on: "two-inverters", edit: function (b) { drop(b.parts, part(b, "LED2")); }, is: "left", not: ["unfed", "angle", "joined"], at: ["I22", "I23"],
      why: "LED2 is in the diagram but not on the board. A layout shows every component." },
    { id: "FF8", on: "greenhouse-irrigation", edit: function (b) { b.testpoints = []; }, is: "nopoint", not: ["left", "apart", "turned"], at: ["H18"],
      why: "The output of the process sub-system (pin 6) needs a test point. Plan test points before you build." },
    { id: "FF9", on: "lift-interlock", edit: function (b) { var l = link(b, "L19"); l.a = "A19"; l.b = "I19"; }, is: "over", not: ["apart", "joined", "unfed"], at: ["A19", "I19"],
      why: "The black jumper wire to pin 7 goes over IC1. You cannot lift the chip out without moving the wire. Go to the bottom \u2212 rail instead." },
    { id: "FF10", on: "monostable-555", edit: function (b) { link(b, "I4").colour = "yellow"; }, is: "colour", not: ["apart", "joined", "left"], at: ["I4", "I14", "F15", "F22"],
      why: "The trigger and the timing part of the circuit both have yellow wires. Use a different colour for each signal." }
  ];

  root.LEARN_REVERSE_BB = [
    { id: "RV1", on: "led-resistor", type: "probe", of: "R1" },
    { id: "RV2", on: "led-resistor", type: "probe", of: "LED1" },
    { id: "RV3", on: "led-resistor", type: "rail", of: "-" },
    { id: "RV4", on: "lift-interlock", type: "pin", of: "A" },
    { id: "RV5", on: "lift-interlock", type: "probe", of: "R1" },
    { id: "RV6", on: "lift-interlock", type: "rail", of: "-" },
    { id: "RV7", on: "lift-interlock", type: "pin", of: "C" },
    { id: "RV8", on: "lift-interlock", type: "rail", of: "+" },
    { id: "RV9", on: "transistor-buzzer", type: "probe", of: "R1" },
    { id: "RV10", on: "two-inverters", type: "pin", of: "S2" }
  ];

  root.LEARN_POINTS_BB = {
    "transistor-buzzer": { ask: "Place a test point at the input (where SW1 joins R1) and at the output (where TR1 joins BUZ1).", given: "SW1 is pressed", read: { "SW1.2": 1, "TR1.c": 0 },
      where: { "SW1.2": "the input, where SW1 joins R1", "TR1.c": "the output, where TR1 joins BUZ1" }, hint: "Look at the diagram. Find what is joined to SW1 and to BUZ1.",
      why: "SW1 joins the input to +5 V, so it reads logic 1. TR1 is on and joins the output to 0 V, so it reads logic 0. BUZ1 sounds." },
    "lift-interlock": { ask: "Place a test point on the output of the process sub-system (IC1b).", given: "A = 1, B = 1 and C = 0", read: { "IC1.6": 0 },
      why: "IC1a gives 1 AND 1 = 1. IC1b gives 1 AND 0 = 0. The test point reads logic 0." },
    "two-inverters": { ask: "Place a test point on the output of each NOT gate.", given: "S1 = 0 and S2 = 1", read: { "IC1.2": 1, "IC1.4": 0 },
      why: "A NOT gate changes 0 to 1 and 1 to 0. Pin 2 reads logic 1 and pin 4 reads logic 0." },
    "greenhouse-irrigation": { ask: "Place a test point on the output of the process sub-system (IC1b).", given: "SD = 1, TK = 1 and EN = 1", read: { "IC1.6": 1 },
      why: "All three inputs are logic 1, so the output is logic 1. If the pump is still off, the fault is after this point." },
    "timer-555": { ask: "Place a test point on the output of IC1.", given: "the button has just been pressed", read: { "IC1.3": 1 },
      why: "Pressing the button makes pin 2 low. The output (pin 3) goes high for a set time." },
    "frost-comparator": { ask: "Place a test point on the output of IC1.", given: "TH1 is cold", read: { "IC1.6": 1 },
      why: "The + input is at a higher voltage than the \u2212 input, so the output (pin 6) is high." },
    "monostable-555": { ask: "Place a test point on pin 2 (trigger) and on pin 3 (output) of IC1.", given: "SW1 has just been moved to 0 V", read: { "IC1.2": 0, "IC1.3": 1 }, hint: "Find pins 2 and 3 on the data sheet.",
      why: "SW1 joins pin 2 to 0 V, so it reads logic 0. This starts the timer, so pin 3 reads logic 1." }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
