/* Learn Stripboard: the questions for Trace, Fault-finder, Reverse and Test points, on the boards in learn-boards.js.

   Same questions and IDs as trace-, fault- and reverse-questions.js, which the older pages still use, with the holes
   of the new layouts.  test/learn/items.mjs works every answer out from the board, and fails if one here is wrong.

   LEARN_TRACE    a, b = the two holes     joined = the claim the test checks     edit = a change to the worked board
   LEARN_FAULTS   edit = the mistake       is = its kind     not = the other choices, none of them true of the board
                  at = the holes to ring in the answer
   LEARN_KINDS    kind -> [the choice, what to look at if it was picked and is wrong]
   LEARN_REVERSE  probe: voltage across a part     rail: what is joined to a supply     pin: which pin a wire goes to
   LEARN_POINTS   circuit -> what to test, the inputs, the reading at each pin, and why */
(function (root) {
  "use strict";
  var part = function (b, id) { return b.parts.filter(function (p) { return p.id === id; })[0]; };
  var drop = function (list, x) { var i = list.indexOf(x); if (i < 0) throw new Error("not on the board: " + x); list.splice(i, 1); };
  var link = function (b, a) { var l = b.links.filter(function (x) { return x.a === a; })[0]; if (!l) throw new Error("no link at " + a); return l; };

  root.LEARN_TRACE = [
    { id: "trace-1", on: "led-resistor", a: "B3", b: "B12", joined: true, title: "One track",
      why: "Both holes are on track B. There is no cut between them, so one strip of copper joins them." },
    { id: "trace-2", on: "led-resistor", a: "B6", b: "E6", joined: false, title: "Two legs of a resistor",
      why: "These are the two legs of R1. They are on different tracks. No copper joins them, so the current goes through R1." },
    { id: "trace-3", on: "led-resistor", a: "F2", b: "F10", joined: true, title: "Supply lead to LED",
      why: "Both holes are on track F. This track joins the \u2212 lead of the supply to LED1." },
    { id: "trace-4", on: "led-resistor", a: "E10", b: "F10", joined: false, title: "Two legs of an LED",
      why: "These are the two legs of LED1. They are on different tracks, so the current goes through LED1." },
    { id: "trace-5", on: "led-resistor", a: "B2", b: "F2", joined: false, title: "The two supply leads",
      why: "Track B is +5 V and track F is 0 V. If a track or a link joined them, it would be a short circuit." },
    { id: "trace-6", on: "lift-interlock", a: "I3", b: "I12", joined: true, title: "One side of a cut",
      why: "Track I is cut at hole 14. Both holes are to the left of the cut, so they are joined." },
    { id: "trace-7", on: "lift-interlock", a: "D13", b: "D16", joined: false, title: "Two sides of a cut",
      why: "These are pins 1 and 14 of IC1. They are both on track D, but the cut at D14 is between them." },
    { id: "trace-8", on: "lift-interlock", a: "D13", b: "D16", joined: true, title: "A cut left out", edit: function (b) { drop(b.cuts, "D14"); },
      why: "Track D is not cut under IC1. Pin 1 is joined to pin 14, so input A is joined to +5 V. This is a fault." },
    { id: "trace-9", on: "lift-interlock", a: "F13", b: "G13", joined: true, title: "Through a link wire",
      why: "Follow the link wire. Track F joins pin 3 to hole F11. The link goes to G11. Track G joins G11 to pin 4." },
    { id: "trace-10", on: "lift-interlock", a: "D2", b: "H2", joined: false, title: "Two inputs",
      why: "Input A is on track D and input C is on track H. No link wire joins these tracks." }
  ];

  root.LEARN_KINDS = {
    uncut:  ["A track under IC1 is not cut", "Look at the tracks under IC1. Count the cuts and the pairs of pins."],
    along:  ["IC1 lies along the tracks", "Look at the pins of IC1. Each pin needs its own piece of track."],
    apart:  ["A connection is missing", "Follow each line in the diagram and find its track."],
    joined: ["Two separate connections are joined", "Look at each link wire. Check that the diagram joins its two tracks."],
    self:   ["Both legs of a component are on one track", "Look at the two legs of each resistor and LED."],
    alone:  ["One leg is joined to nothing", "Look for a leg with nothing else on its piece of track."],
    left:   ["A component is missing", "Count the components in the diagram. Then count them on the board."],
    nopoint:["A test point is missing", "Look for the letters TP on the board."],
    angle:  ["A link wire is at an angle", "Look at each link wire. It goes straight along or straight down the board."],
    colour: ["Two signals have the same wire colour", "Look at the colour of each link wire. Then follow where it goes."],
    turned: ["A component is the wrong way round", "Look at the + and \u2212 legs, and at the notch on IC1."]
  };

  root.LEARN_FAULTS = [
    { id: "FF1", on: "lift-interlock", edit: function (b) { drop(b.cuts, "F14"); }, is: "uncut", not: ["along", "apart", "self"], at: ["F13", "F16"],
      why: "Track F is not cut under IC1, so it joins pin 3 to pin 12. Cut every track that a chip crosses." },
    { id: "FF2", on: "lift-interlock", is: "along", not: ["left", "angle", "nopoint"], at: ["D13", "D14", "D15", "D16", "D17", "D18", "D19"],
      edit: function (b) { var c = part(b, "IC1"); c.rot = 90; c.at = "D13"; b.cuts = []; drop(b.links, link(b, "E18")); drop(b.links, link(b, "F19")); },
      why: "IC1 lies along the tracks. All seven pins on one side are on the same track. A chip goes across the tracks." },
    { id: "FF3", on: "lift-interlock", edit: function (b) { drop(b.links, link(b, "F11")); }, is: "apart", not: ["joined", "self", "turned"], at: ["F13", "G13"],
      why: "The diagram joins pin 3 to pin 4. They are on tracks F and G, so they need a link wire." },
    { id: "FF4", on: "lift-interlock", edit: function (b) { b.links.push({ a: "D22", b: "K22", colour: "red" }); }, is: "joined", not: ["apart", "self", "angle"], at: ["D22", "K22"],
      why: "The link wire from D22 to K22 joins +5 V to 0 V. This is a short circuit." },
    { id: "FF5", on: "lift-interlock", edit: function (b) { var r = part(b, "R1"); r.rot = 0; r.at = "I7"; b.testpoints[0].at = "I11"; }, is: "self", not: ["left", "angle", "uncut"], at: ["I7", "I10"],
      why: "Both legs of R1 are on track I, so no current goes through R1. Each leg goes on its own track." },
    { id: "FF6", on: "lift-interlock", edit: function (b) { b.cuts.push("J10"); }, is: "alone", not: ["left", "uncut", "angle"], at: ["J10", "J13"],
      why: "The cut at J10 separates pin 7 from 0 V. IC1 has no power, because pin 7 is its 0 V pin." },
    { id: "FF7", on: "two-inverters", edit: function (b) { drop(b.parts, part(b, "LED2")); }, is: "left", not: ["uncut", "angle", "joined"], at: ["M8", "L11"],
      why: "LED2 is in the diagram but not on the board. A layout shows every component." },
    { id: "FF8", on: "greenhouse-irrigation", edit: function (b) { b.testpoints = []; }, is: "nopoint", not: ["left", "apart", "turned"], at: ["I6"],
      why: "The output of the process sub-system (pin 6) needs a test point. Plan test points before you build." },
    { id: "FF9", on: "lift-interlock", edit: function (b) { link(b, "F11").b = "G9"; }, is: "angle", not: ["apart", "joined", "uncut"], at: ["F11", "G9"],
      why: "The link from F11 to G9 is at an angle. Link wires go straight along or straight down the board." },
    { id: "FF10", on: "monostable-555", edit: function (b) { link(b, "E9").colour = "yellow"; }, is: "colour", not: ["apart", "joined", "left"], at: ["E9", "H9", "E20", "F20"],
      why: "The trigger and the timing part of the circuit both have yellow wires. Use a different colour for each signal." }
  ];

  root.LEARN_REVERSE = [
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

  root.LEARN_POINTS = {
    "transistor-buzzer": { ask: "Place a test point at the input (where SW1 joins R1) and at the output (where TR1 joins BUZ1).", given: "SW1 is pressed", read: { "SW1.3": 1, "TR1.c": 0 },
      where: { "SW1.3": "the input, where SW1 joins R1", "TR1.c": "the output, where TR1 joins BUZ1" }, hint: "Look at the diagram. Find what is joined to SW1 and to BUZ1.",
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
