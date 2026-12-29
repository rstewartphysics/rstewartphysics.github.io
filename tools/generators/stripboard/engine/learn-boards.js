/* Learn Stripboard: the worked layout for each circuit in questions.js, as Stripboard Planner projects.

   questions.js stays the source of the circuit (components, target, dontcare, the diagram).  Only the
   layout is here, because the planner's parts are real size and each board is trimmed to its circuit.

   size   [tracks, holes]
   psu    [hole of the +5 V lead, hole of the 0 V lead]
   parts  "id footprint hole rot value"      pads "id hole"     (hole = the top or left one, however it is turned)
   off    parts off the board.  A part with its own wires goes to a terminal strip by flying leads, never to a
          screw terminal on the board (teacher, 25 Dec 2026)
   links  "hole-hole colour"
   add    what this page adds to the circuit in questions.js, which the older pages still use as it is
   title  the name this page gives the circuit, if not the one in questions.js
   ask    what the Task panel says under the diagram      why  what it says once the board is right
   names  a question's component id or pin -> the id or pin here, where they differ. */
(function (root) {
  "use strict";
  var RIGHT_7408 = ["E18-F18 black", "F19-H19 black", "H20-I20 black", "I21-K21 black"];
  var PLAN = "Plan the stripboard layout for this circuit diagram.";
  var CHIP = "IC1 also needs +5 V and 0 V. Join each spare input to 0 V.";
  var CUTS = "IC1 sits across the tracks. Each track under it is cut, so the two rows of pins are separate.";
  var SPARE = "Each spare input of IC1 joins to 0 V. An input joined to nothing is not logic 0.";
  function twoGates(chip, a, b, c, ra, rb, rc, does) {           // a 3-input gate made from two gates of one chip
    return {
      size: [13, 25], psu: ["D23", "K1"],
      parts: ["IC1 dip-14 D13 0 " + chip, ra + " res-4 A5 90 10 k\u03a9", rb + " res-5 A8 90 10 k\u03a9", rc + " res-4 H5 90 10 k\u03a9",
              "R1 res-4 I8 90 270 \u03a9", "LED1 led-2 K11 270 red 5 mm"],
      pads: [a + " D2", b + " E2", c + " H2"],
      links: ["A3-K3 black", "F11-G11 orange", "J6-K6 black"].concat(RIGHT_7408),
      cuts: ["D14", "E14", "F14", "G14", "H14", "I14", "J14"], tps: ["I10"],
      ask: [PLAN, a + ", " + b + " and " + c + " are wires from the input board. " + does, CHIP],
      why: ["One chip holds both gates. The link wire joins the output of the first gate to an input of the second.", CUTS,
            ra + ", " + rb + " and " + rc + " are pull-down resistors. They hold the inputs at logic 0 when the switches are open.", SPARE]
    };
  }
  root.LEARN_BOARDS = {
    "led-resistor": {
      size: [8, 16], psu: ["B2", "F2"],
      parts: ["R1 res-4 B6 90 270 \u03a9", "LED1 led-2 E10 90 red 5 mm"], pads: [], links: [], cuts: [], tps: [],
      ask: [PLAN, "Legs that are joined in the diagram go on the same track."],
      why: ["Legs are joined at three places in the diagram: +5 V, between R1 and LED1, and 0 V. So the board uses three tracks.",
            "The two legs of each component go in different tracks. If both legs are on one track, the current goes past the component."]
    },
    "ldr-divider": {
      size: [9, 18], psu: ["B2", "G2"],
      parts: ["LDR1 ldr-3 B6 90 GL5528", "R1 res-4 D10 90 10 k\u03a9"], pads: ["Voutput D15"], links: [], cuts: [], tps: [],
      ask: [PLAN, "LDR1 and R1 are a voltage divider. Voutput is a wire to the next board.",
            "LDR1 can cover 2, 3 or 4 holes."],
      why: ["Legs are joined at three places in the diagram, so the board uses three tracks.",
            "The middle track joins LDR1, R1 and Voutput.",
            "No track is cut. A track is only cut when two different connections have to share it."],
      title: "Light sensor",
      names: { LDR: "LDR1", OUT: "Voutput" }
    },
    "and-gate-led": {
      size: [13, 23], psu: ["D21", "K1"],
      parts: ["IC1 dip-14 D11 0 7408", "R2 res-4 A5 90 10 k\u03a9", "R3 res-5 A8 90 10 k\u03a9", "R1 res-7 F5 90 270 \u03a9", "LED1 led-2 K7 270 red 5 mm"],
      pads: ["A D2", "B E2"],
      links: ["A3-K3 black", "G9-H9 black", "H8-J8 black", "J9-K9 black", "E16-F16 black", "F17-H17 black", "H18-I18 black", "I19-K19 black"],
      cuts: ["D12", "E12", "F12", "G12", "H12", "I12", "J12"], tps: [],
      ask: [PLAN, "A and B are wires from the input board. LED1 lights when A and B are both logic 1.", CHIP],
      why: [CUTS,
            "R2 and R3 are pull-down resistors. They hold A and B at logic 0 when the switches are open.",
            SPARE]
    },
    "not-gate-led": {
      size: [13, 23], psu: ["E21", "L1"],
      parts: ["IC1 dip-14 E11 0 7404", "R2 res-4 B5 90 10 k\u03a9", "R1 res-4 C8 90 270 \u03a9", "LED1 led-2 B11 270 red 5 mm"],
      pads: ["IN E2"],
      links: ["B3-L3 black", "G9-I9 black", "I8-K8 black", "K9-L9 black", "F16-H16 black", "H17-J17 black", "J18-L18 black"],
      cuts: ["E12", "F12", "G12", "H12", "I12", "J12", "K12"], tps: [],
      ask: [PLAN, "IN is a wire from a float switch. LED1 lights when the tank is empty (IN is logic 0).", CHIP],
      why: [CUTS,
            "R2 is a pull-down resistor. It holds IN at logic 0 when the switch is open.",
            "R2 goes above the chip. Three tracks below pin 1 is pin 4, which is an output.",
            SPARE]
    },
    "lift-interlock": twoGates("7408", "A", "B", "C", "R2", "R3", "R4", "LED1 lights when all three are logic 1."),
    "kiln-interlock": twoGates("7408", "D", "T", "H", "R2", "R3", "R4", "LED1 lights when all three are logic 1."),
    "carpark-full": twoGates("7432", "S1", "S2", "S3", "R4", "R5", "R6", "LED1 lights when one or more of them is logic 1."),
    "transistor-buzzer": {
      size: [10, 25], psu: ["B2", "I2"],
      parts: ["SW1 button-s4 B5 0 push switch", "R1 res-5 D11 90 1 k\u03a9", "TR1 npn-can G14 0 BC108", "BUZ1 buzzer-2 B19 90 buzzer"],
      pads: [], links: ["E22-G22 green"], cuts: [], tps: ["D14", "G18"],
      title: "Transistor and buzzer",
      names: { SW: "SW1", "SW.2": "SW1.3", BUZ: "BUZ1", "BUZ.1": "BUZ1.+", "BUZ.2": "BUZ1.-" },
      ask: [PLAN, "SW1 switches on TR1. TR1 then switches on BUZ1.", "Use the letters on TR1: c is collector, b is base and e is emitter."],
      why: ["The three legs of TR1 go in three different tracks.",
            "R1 is in series with the base. It keeps the base current small.",
            "The link wire joins BUZ1 to the collector of TR1. Their tracks are too far apart to meet."]
    },
    "greenhouse-irrigation": {
      size: [15, 26], psu: ["D24", "K1"],
      parts: ["IC1 dip-14 D13 0 7408", "R2 res-4 A5 90 10 k\u03a9", "R3 res-5 A8 90 10 k\u03a9", "R4 res-4 H5 90 10 k\u03a9",
              "R1 res-5 I8 90 1 k\u03a9", "TR1 npn-can L12 0 BC108", "D1 diode-4 L21 90 1N4001"],
      pads: ["SD D2", "TK E2", "EN H2"],
      links: ["A3-K3 black", "F11-G11 orange", "J10-K10 black", "K6-N6 black", "D23-O23 red"].concat(RIGHT_7408),
      cuts: ["D14", "E14", "F14", "G14", "H14", "I14", "J14"], tps: ["I6"],
      off: [{ id: "TB1", kind: "terminal-strip", value: "2-way", leads: [{ pin: "1", colour: "red", at: "D25" }, { pin: "2", colour: "green", at: "L25" }] },
            { id: "PUMP", kind: "motor", value: "motor", leads: [{ pin: "+", colour: "red", to: "TB1.1" }, { pin: "-", colour: "green", to: "TB1.2" }] }],
      /* The old page's circuit has no diode across the pump, which can damage the transistor (check C5). */
      add: { components: [{ id: "D1", footprint: "diode-4", name: "D1 (1N4001)" }],
             joins: { "+5V.1": ["D1.k"], "TR1.c": ["D1.a"] },
             circuit: function (C) {
               return C.node(336, 138) + C.node(336, 194) + C.wire([[336, 138], [312, 138], [312, 142]]) + C.diode(312, 166, { dir: "u", span: 48 }) +
                 C.wire([[312, 190], [312, 194], [336, 194]]) + C.text(312, 130, "D1");
             } },
      names: { "PUMP.1": "PUMP.+", "PUMP.2": "PUMP.-" },
      ask: [PLAN, "SD, TK and EN are wires from the input board. The pump runs when all three are logic 1.", CHIP],
      why: ["A logic gate cannot supply enough current for the pump. TR1 switches the pump on.",
            "D1 protects TR1 from the voltage the motor makes when it switches off. The band of D1 goes to +5 V.",
            "The pump has its own wires. They go to a terminal strip off the board.",
            CUTS]
    },
    "two-inverters": {
      size: [14, 25], psu: ["E23", "L1"],
      parts: ["IC1 dip-14 E14 0 7404", "R3 res-4 B5 90 10 k\u03a9", "R1 res-4 C8 90 270 \u03a9", "LED1 led-2 B11 270 red 5 mm",
              "R4 res-6 G5 90 10 k\u03a9", "R2 res-6 H8 90 270 \u03a9", "LED2 led-2 L11 270 red 5 mm"],
      pads: ["S1 E2", "S2 G2"],
      links: ["B3-L3 black", "I12-K12 black", "K4-L4 black", "F19-H19 black", "H20-J20 black", "J21-L21 black"],
      cuts: ["E15", "F15", "G15", "H15", "I15", "J15", "K15"], tps: ["F6", "H6"],
      ask: [PLAN, "S1 and S2 come from active-low sensors. Each one gives logic 0 when it is on, and its LED lights.", CHIP],
      why: ["One 7404 has six NOT gates, so both signals use the same chip.",
            CUTS,
            "R3 and R4 are pull-down resistors. They hold S1 and S2 at logic 0 when the sensors are not joined to +5 V.",
            SPARE]
    },
    "timer-555": {
      size: [13, 26], psu: ["A2", "K1"],
      parts: ["IC1 dip-8 D12 0 555", "R1 res-5 A20 90 100 k\u03a9", "R2 res-7 F6 90 270 \u03a9", "LED1 led-2 K9 270 red 5 mm", "C1 ecap-2 J19 90 10 \u00b5F"],
      pads: ["TRIG E2"],
      links: ["D4-K4 black", "A10-G10 red", "A17-D17 red", "E22-F22 blue", "F23-J23 blue"],
      cuts: ["D13", "E13", "F13", "G13"], tps: ["F8"],
      ask: [PLAN, "TRIG is a wire from a push button and its pull-up resistor. LED1 lights for a set time, then goes off.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 6 and 7 and the + leg of C1 are all joined. R1 and C1 set the time.",
            "Pin 4 (reset) is joined to +5 V, so the timer does not reset by itself.",
            "Pin 5 is not used.",
            CUTS]
    },
    "frost-comparator": {
      size: [13, 26], psu: ["A2", "K1"],
      parts: ["IC1 dip-8 D14 0 741", "R1 res-6 A4 90 33 k\u03a9", "TH1 ther-3 F7 90 10 k\u03a9", "R2 res-5 A9 90 10 k\u03a9", "R3 res-7 E11 90 10 k\u03a9",
              "R4 res-7 F21 90 270 \u03a9", "LED1 led-2 K24 270 red 5 mm"],
      pads: [], links: ["H5-K5 black", "G12-K12 black", "A19-E19 red"],
      cuts: ["D15", "E15", "F15", "G15"], tps: ["F23"],
      ask: [PLAN, "LED1 lights when the temperature is low.", "The diagram shows the + and \u2212 inputs of IC1. Use the data sheet to find their pins."],
      why: ["The output is high when the + input is at a higher voltage than the \u2212 input.",
            "TH1 has a higher resistance when it is cold. The voltage at the + input goes up.",
            "At 0 \u00b0C, TH1 is about 33 k\u03a9. This is the same as R1, so LED1 lights when it is close to freezing.",
            "R2 and R3 hold the \u2212 input at 2.5 V.",
            CUTS]
    },
    "astable-555": {
      size: [12, 27], psu: ["A2", "J1"],
      parts: ["IC1 dip-8 C16 0 555", "R1 res-4 A23 90 1 k\u03a9", "R2 res-6 D25 90 10 k\u03a9", "C1 ecap-2 I23 90 100 \u00b5F",
              "R4 res-7 A5 90 270 \u03a9", "LED2 led-2 G8 90 green 5 mm", "R3 res-7 E11 90 270 \u03a9", "LED1 led-2 J13 270 red 5 mm"],
      pads: [], links: ["C3-J3 black", "A13-F13 red", "D14-I14 yellow", "E10-H10 blue", "A21-C21 red", "E21-I21 yellow"],
      cuts: ["C17", "D17", "E17", "F17"], tps: ["E7"],
      ask: [PLAN, "LED1 and LED2 flash in turn.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 2 and 6 and the + leg of C1 are all joined. R1, R2 and C1 set how fast the LEDs flash.",
            "Pin 3 is the output. LED1 lights when it is high. LED2 lights when it is low.",
            "Pin 4 (reset) is joined to +5 V. Pin 5 is not used.",
            CUTS]
    },
    "monostable-555": {
      size: [13, 26], psu: ["A2", "K1"],
      parts: ["IC1 dip-8 D15 0 555", "R1 res-5 A5 90 10 k\u03a9", "SW1 spdt-3 G7 90 slide switch", "R3 res-7 F11 90 270 \u03a9", "LED1 led-2 K8 270 red 5 mm",
              "R2 res-5 A22 90 100 k\u03a9", "C1 ecap-2 J21 90 100 \u00b5F"],
      pads: [], links: ["D2-K2 black", "A13-G13 red", "E9-H9 green", "I5-K5 black", "A20-D20 red", "E20-F20 yellow", "F24-J24 yellow"],
      cuts: ["D16", "E16", "F16", "G16"], tps: ["E7", "F12"],
      ask: [PLAN, "Slide SW1 to 0 V and back. LED1 lights for about 11 seconds, then goes off.", "A wire that crosses with no dot is not joined."],
      why: ["Pins 6 and 7 and the + leg of C1 are all joined. R2 and C1 set the time.",
            "R1 is a pull-up resistor. It holds pin 2 high until SW1 joins it to 0 V.",
            "Pin 4 (reset) is joined to +5 V. Pin 5 is not used.",
            CUTS]
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
