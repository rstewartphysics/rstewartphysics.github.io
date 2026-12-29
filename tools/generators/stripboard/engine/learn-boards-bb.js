/* Learn Breadboard: the worked layout for each circuit in questions.js, on a half board (30 columns).

   The twin of learn-boards.js, in the same format, so read that file's notes first.  Only the layout and the words
   about the board are here.  The circuit, the diagram, the title, what is added to it and the names come from there.

   Holes are the engine's own: A = top minus rail, B = top plus, C to G = rows j to f, H to L = rows e to a,
   M = bottom minus rail, N = bottom plus.  The half board's rails have no hole in columns 6, 12, 18, 24 and 30. */
(function (root) {
  "use strict";
  var S = root.LEARN_BOARDS;
  var PLAN = "Plan the breadboard layout for this circuit diagram.";
  var CHIP = "IC1 also needs +5 V and 0 V. Join each spare input to 0 V.";
  var ACROSS = "IC1 goes across the centre channel, so its two rows of pins are separate.";
  var SPARE = "Each spare input of IC1 joins to 0 V. An input joined to nothing is not logic 0.";
  var RAILS = "A long black jumper wire joins the two \u2212 rails, so the bottom one is 0 V too.";
  var BOTH = "Two long jumper wires join the top rails to the bottom rails, so both sides have +5 V and 0 V.";
  var FEED = "A28-M28 black", FEED2 = "B29-N29 red", TOP_7408 = ["B13-C13 red", "A14-C14 black", "A15-C15 black", "A17-C17 black", "D17-D18 black"];
  function twoGates(chip, a, b, c, ra, rb, rc, does) {           // a 3-input gate made from two gates of one chip
    return {
      parts: ["IC1 dip-14-bb G13 0 " + chip, ra + " res-4 K10 0 10 k\u03a9", rb + " res-5 J10 0 10 k\u03a9", rc + " res-4 K17 0 10 k\u03a9",
              "R1 res-5 J18 0 270 \u03a9", "LED1 led-2 H22 0 red 5 mm"],
      pads: [a + " L13", b + " L14", c + " L17"],
      links: TOP_7408.concat(["L10-M10 black", "I15-I16 orange", "L19-M19 black", "L20-M20 black", "L23-M23 black", FEED]), tps: ["L18"],
      ask: [PLAN, a + ", " + b + " and " + c + " are wires from the input board. " + does, CHIP],
      why: ["One chip holds both gates. The jumper wire joins the output of the first gate to an input of the second.", ACROSS,
            ra + ", " + rb + " and " + rc + " are pull-down resistors. They hold the inputs at logic 0 when the switches are open.", SPARE, RAILS]
    };
  }
  var Y = {
    "led-resistor": {
      parts: ["R1 res-4 E5 0 270 \u03a9", "LED1 led-2 G8 0 red 5 mm"], pads: [], links: ["B5-C5 red", "A9-C9 black"], tps: [],
      ask: [PLAN, "Legs that are joined in the diagram go in the same column of five holes."],
      why: ["Legs are joined at three places in the diagram: +5 V, between R1 and LED1, and 0 V. So the board uses three columns.",
            "The two legs of each component go in different columns. If both legs are in one column, the current goes past the component."]
    },
    "ldr-divider": {
      parts: ["LDR1 ldr-3 E5 0 GL5528", "R1 res-4 F7 0 10 k\u03a9"], pads: ["Voutput G7"], links: ["B5-C5 red", "A10-C10 black"], tps: [],
      ask: [PLAN, "LDR1 and R1 are a voltage divider. Voutput is a wire to the next board.", "LDR1 can cover 2, 3 or 4 holes."],
      why: ["Legs are joined at three places in the diagram, so the board uses three columns.", "The middle column joins LDR1, R1 and Voutput.",
            "The five holes in one half of a column are joined inside the board. The channel separates them from the other half."]
    },
    "and-gate-led": {
      parts: ["IC1 dip-14-bb G13 0 7408", "R2 res-4 K10 0 10 k\u03a9", "R3 res-5 J10 0 10 k\u03a9", "R1 res-7 J15 0 270 \u03a9", "LED1 led-2 H21 0 red 5 mm"],
      pads: ["A L13", "B L14"], links: TOP_7408.concat(["L10-M10 black", "L16-M16 black", "L17-M17 black", "L19-M19 black", "L22-M22 black", FEED]), tps: [],
      ask: [PLAN, "A and B are wires from the input board. LED1 lights when A and B are both logic 1.", CHIP],
      why: [ACROSS, "R2 and R3 are pull-down resistors. They hold A and B at logic 0 when the switches are open.", SPARE, RAILS]
    },
    "not-gate-led": {
      parts: ["IC1 dip-14-bb G13 0 7404", "R2 res-4 K10 0 10 k\u03a9", "R1 res-7 K14 0 270 \u03a9", "LED1 led-2 I20 0 red 5 mm"], pads: ["IN L13"],
      links: ["B13-C13 red", "A14-C14 black", "A16-C16 black", "D16-D18 black", "L10-M10 black", "L15-M15 black", "L17-M17 black", "L19-M19 black", "L21-M21 black", FEED], tps: [],
      ask: [PLAN, "IN is a wire from a float switch. LED1 lights when the tank is empty (IN is logic 0).", CHIP],
      why: [ACROSS, "R2 is a pull-down resistor. It holds IN at logic 0 when the switch is open.", SPARE, RAILS]
    },
    "lift-interlock": twoGates("7408", "A", "B", "C", "R2", "R3", "R4", "LED1 lights when all three are logic 1."),
    "kiln-interlock": twoGates("7408", "D", "T", "H", "R2", "R3", "R4", "LED1 lights when all three are logic 1."),
    "carpark-full": twoGates("7432", "S1", "S2", "S3", "R4", "R5", "R6", "LED1 lights when one or more of them is logic 1."),
    "transistor-buzzer": {
      parts: ["SW1 button-4 G5 0 push switch", "R1 res-5 D7 0 1 k\u03a9", "TR1 npn-can F10 90 BC108", "BUZ1 buzzer-2 E19 0 buzzer"], pads: [],
      links: ["B5-C5 red", "A10-C10 black", "G12-G22 green", "B19-C19 red"], tps: ["F7", "C12"],
      names: { SW: "SW1", BUZ: "BUZ1", "BUZ.1": "BUZ1.+", "BUZ.2": "BUZ1.-" },
      ask: [PLAN, "SW1 switches on TR1. TR1 then switches on BUZ1.", "Use the letters on TR1: c is collector, b is base and e is emitter."],
      why: ["The three legs of TR1 go in three different columns.", "R1 is in series with the base. It keeps the base current small.",
            "SW1 goes across the centre channel. Its legs 1 and 3 are joined inside, and so are legs 2 and 4.",
            "The jumper wire joins BUZ1 to the collector of TR1, because BUZ1 is too big to go beside it."]
    },
    "greenhouse-irrigation": (function () {
      var y = twoGates("7408", "SD", "TK", "EN", "R2", "R3", "R4", "The pump runs when all three are logic 1.");
      y.parts = y.parts.slice(0, 3).concat(["R4 res-4 I17 0 10 k\u03a9", "R1 res-5 K18 0 1 k\u03a9", "TR1 npn-can H21 90 BC108", "D1 diode-4 K23 0 1N4001"]);
      y.links = y.links.filter(function (l) { return !/^L23/.test(l); }).concat(["L21-M21 black", "B26-H26 red"]);
      y.off = JSON.parse(JSON.stringify(S["greenhouse-irrigation"].off)); y.off[0].leads[0].at = "B27"; y.off[0].leads[1].at = "L23";
      y.why = ["A logic gate cannot supply enough current for the pump. TR1 switches the pump on.",
               "D1 protects TR1 from the voltage the motor makes when it switches off. The band of D1 goes to +5 V.",
               "The pump has its own wires. They go to a terminal strip off the board.", ACROSS, RAILS];
      return y;
    })(),
    "two-inverters": {
      parts: ["IC1 dip-14-bb G13 0 7404", "R3 res-4 K10 0 10 k\u03a9", "R1 res-7 J8 0 270 \u03a9", "LED1 led-2 H7 180 red 5 mm",
              "R4 res-6 I10 0 10 k\u03a9", "R2 res-7 K16 0 270 \u03a9", "LED2 led-2 I22 0 red 5 mm"], pads: ["S1 L13", "S2 L15"],
      links: ["B13-C13 red", "A14-C14 black", "A16-C16 black", "D16-D18 black", "L7-M7 black", "L10-M10 black", "L17-M17 black", "L19-M19 black", "L23-M23 black", FEED], tps: ["L14", "L16"],
      ask: [PLAN, "S1 and S2 come from active-low sensors. Each one gives logic 0 when it is on, and its LED lights.", CHIP],
      why: ["One 7404 has six NOT gates, so both signals use the same chip.", ACROSS,
            "R3 and R4 are pull-down resistors. They hold S1 and S2 at logic 0 when the sensors are not joined to +5 V.", SPARE, RAILS]
    },
    "timer-555": {
      parts: ["IC1 dip-8-bb G13 0 555", "R1 res-5 E15 0 100 k\u03a9", "R2 res-5 J15 0 270 \u03a9", "LED1 led-2 H19 0 red 5 mm", "C1 ecap-2 E22 0 10 \u00b5F"], pads: ["TRIG L14"],
      links: ["B13-C13 red", "D14-D15 blue", "B19-C19 red", "F15-F22 blue", "A23-C23 black", "L13-M13 black", "L16-N16 red", "L20-M20 black", FEED, FEED2], tps: ["L15"],
      ask: [PLAN, "TRIG is a wire from a push button and its pull-up resistor. LED1 lights for a set time, then goes off.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 6 and 7 and the + leg of C1 are all joined. R1 and C1 set the time.",
            "Pin 4 (reset) is joined to +5 V, so the timer does not reset by itself.", "Pin 5 is not used.", ACROSS, BOTH]
    },
    "frost-comparator": {
      parts: ["IC1 dip-8-bb G13 0 741", "R1 res-6 J15 0 33 k\u03a9", "TH1 ther-3 K15 0 10 k\u03a9", "R2 res-5 J10 0 10 k\u03a9", "R3 res-4 K11 0 10 k\u03a9",
              "R4 res-5 E15 0 270 \u03a9", "LED1 led-2 G19 0 red 5 mm"], pads: [],
      links: ["B14-C14 red", "A20-C20 black", "L10-N10 red", "L11-M11 black", "L16-M16 black", "L17-M17 black", "L20-N20 red", FEED, FEED2], tps: ["C15"],
      ask: [PLAN, "LED1 lights when the temperature is low.", "The diagram shows the + and \u2212 inputs of IC1. Use the data sheet to find their pins."],
      why: ["The output is high when the + input is at a higher voltage than the \u2212 input.", "TH1 has a higher resistance when it is cold. The voltage at the + input goes up.",
            "At 0 \u00b0C, TH1 is about 33 k\u03a9. This is the same as R1, so LED1 lights when it is close to freezing.", "R2 and R3 hold the \u2212 input at 2.5 V.", ACROSS, BOTH]
    },
    "astable-555": {
      parts: ["IC1 dip-8-bb G13 0 555", "R1 res-4 E11 0 1 k\u03a9", "R2 res-7 D14 0 10 k\u03a9", "C1 ecap-2 F25 0 100 \u00b5F",
              "R3 res-7 J9 0 270 \u03a9", "LED1 led-2 H8 180 red 5 mm", "R4 res-4 J23 0 270 \u03a9", "LED2 led-2 H22 180 green 5 mm"], pads: [],
      links: ["B11-C11 red", "B13-C13 red", "F15-F20 yellow", "G20-H20 yellow", "I14-I20 yellow", "C20-C25 yellow", "K15-K22 blue", "L26-N26 red", "A26-C26 black", "L8-M8 black", "L13-M13 black", "L16-N16 red", FEED, FEED2], tps: ["L15"],
      ask: [PLAN, "LED1 and LED2 flash in turn.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 2 and 6 and the + leg of C1 are all joined. R1, R2 and C1 set how fast the LEDs flash.", "Pin 3 is the output. LED1 lights when it is high. LED2 lights when it is low.",
            "The yellow jumper wires go round the end of IC1. A jumper wire over a chip gets in the way.", "Pin 4 (reset) is joined to +5 V. Pin 5 is not used.", ACROSS, BOTH]
    },
    "monostable-555": {
      parts: ["IC1 dip-8-bb G13 0 555", "R1 res-5 K10 0 10 k\u03a9", "SW1 spdt-3 J3 0 slide switch", "R3 res-7 J15 0 270 \u03a9", "LED1 led-2 H21 0 red 5 mm",
              "R2 res-5 E15 0 100 k\u03a9", "C1 ecap-2 E22 0 100 \u00b5F"], pads: [],
      links: ["B13-C13 red", "D14-D15 yellow", "B19-C19 red", "F15-F22 yellow", "A23-C23 black", "L3-N3 red", "L5-M5 black", "I4-I14 green", "L10-N10 red", "L13-M13 black", "L16-N16 red", "L22-M22 black", FEED, FEED2], tps: ["L14", "L15"],
      ask: [PLAN, "Slide SW1 to 0 V and back. LED1 lights for about 11 seconds, then goes off.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 6 and 7 and the + leg of C1 are all joined. R2 and C1 set the time.", "R1 is a pull-up resistor. It holds pin 2 high until SW1 joins it to 0 V.",
            "Pin 4 (reset) is joined to +5 V. Pin 5 is not used.", ACROSS, BOTH]
    }
  };
  Object.keys(Y).forEach(function (id) {
    var y = Y[id], s = S[id]; y.board = "breadboard"; y.size = [14, 30]; y.psu = ["B1", "A1"]; y.cuts = [];
    ["title", "add", "names"].forEach(function (k) { if (!y[k] && s[k]) y[k] = s[k]; });
  });
  root.LEARN_BOARDS_BB = Y;
})(typeof globalThis !== "undefined" ? globalThis : this);
