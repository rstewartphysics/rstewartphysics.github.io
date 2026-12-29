/* ============================================================================
   Circuit pairs for the N5 Electronics learn pages (PLAN-ELEC E15-E18).

   One record per practical circuit: the board layout (a Planner question
   record, checked by the stripboard engine) and the circuit diagram, drawn
   with the engine's own symbols.  build.mjs turns each record into
   assets/boards/elec-<id>.json, which board-figure.js draws and elec-pair.js
   links up.  Every part and net in the diagram sits in a <g data-part> or
   <g data-net> so a tap lights the same thing on both drawings.

   Values are the course's own circuits (the Yenka switching circuits:
   VR 20 kΩ, LED resistor 270 Ω, base resistor 680 Ω).
   ============================================================================ */
(function (root) {
  "use strict";

  const RAIL_L = 26;
  const part = (id, s) => `<g data-part="${id}">${s}</g>`;
  const net = (id, s) => `<g data-net="${id}">${s}</g>`;

  // The course's variable resistor: the engine's, copied from 2026 Q7.
  const vres = (C, x, y, o) => C.vres(x, y, o || {});

  /* ---------------------------------------------------------- LDR divider
     The engine's ldr-divider layout (questions.js), placements unchanged.
     The fixed resistor is called R2 here because it is the bottom resistor,
     R2 in the page's formula. */
  function ldrDivider(Q) {
    const src = Q.find(q => q.id === "ldr-divider");
    const ren = id => (id === "R1" ? "R2" : id);
    const renPin = p => p.replace(/^R1\./, "R2.");
    return {
      id: "ldr-divider",
      title: "Light sensor divider",
      board: src.board,
      crop: "A1:F13",
      components: src.components.map(c => Object.assign({}, c,
        { id: ren(c.id), name: c.id === "R1" ? "R2 (10 kΩ)" : c.name })),
      nets: [
        { id: "pos", pins: ["+5V.1", "LDR.1"] },
        { id: "out", pins: ["LDR.2", "R2.1", "OUT.1"] },
        { id: "neg", pins: ["R2.2", "0V.1"] }
      ].map(n => Object.assign(n, { pins: n.pins.map(renPin) })),
      dontcare: [],
      reference: Object.assign({}, src.reference, {
        placements: src.reference.placements.map(p => Object.assign({}, p, { id: ren(p.id) }))
      }),
      termNet: { "+5V": "pos", "0V": "neg", OUT: "out" },
      names: {
        LDR: "LDR, light-dependent resistor. More light, less resistance.",
        R2: "R2, fixed resistor, 10 kΩ. The bottom resistor.",
        pos: "+5 V supply",
        out: "OUT, the output: the voltage across R2",
        neg: "0 V"
      },
      keys: ["LDR", "R2", "pos", "out", "neg"],
      short: { pos: "+5 V", out: "OUT", neg: "0 V" },
      circuit: C => {
        const X = 120, TOP = 30, BOT = 228;
        return {
          w: 258, h: 256,
          body:
            net("pos", C.rail(RAIL_L, 236, TOP, { pos: true }) + C.node(X, TOP) +
                       C.wire([[X, TOP], [X, 56]], "sbd-pos")) +
            part("LDR", C.ldr(X, 86, { dir: "v", span: 60, label: "LDR" })) +
            net("out", C.wire([[X, 116], [X, 140]]) + C.node(X, 128) +
                       C.wire([[X, 128], [192, 128]]) + C.term(199, 128, { side: "r", label: "OUT" })) +
            part("R2", C.res(X, 170, { dir: "v", span: 60, label: "R2", value: "10 kΩ", labelLeft: true })) +
            net("neg", C.wire([[X, 200], [X, BOT]]) + C.rail(RAIL_L, 236, BOT) + C.node(X, BOT))
        };
      }
    };
  }

  /* ---------------------------------------------------- thermistor divider
     Thermistor on top, variable resistor below: the 2026 Q7 arrangement.
     The preset has three legs; the wiper and one end are used, so the
     third leg sits alone on track E (dontcare). */
  const thermistorDivider = () => ({
    id: "thermistor-divider",
    title: "Temperature sensor divider",
    board: "34-0410",
    crop: "A1:F13",
    components: [
      { id: "+5V", footprint: "term-1", name: "+5 V supply", pos: true },
      { id: "0V",  footprint: "term-1", name: "0 V supply", neg: true },
      { id: "TH1", footprint: "ther-3", name: "TH1", symmetric: true },
      { id: "VR1", footprint: "pot-3",  name: "VR1 (20 kΩ)" },
      { id: "OUT", footprint: "term-1", name: "output" }
    ],
    nets: [
      { id: "pos", pins: ["+5V.1", "TH1.1"] },
      { id: "out", pins: ["TH1.2", "VR1.1", "OUT.1"] },
      { id: "neg", pins: ["VR1.w", "0V.1"] }
    ],
    dontcare: ["VR1.2"],
    reference: {
      cuts: [],
      placements: [
        { id: "+5V", footprint: "term-1", at: "A2" },
        { id: "TH1", footprint: "ther-3", at: "A5", rot: 90 },  // A5 and C5
        { id: "VR1", footprint: "pot-3",  at: "C8", rot: 90 },  // 1 C8, wiper D8, 2 E8
        { id: "OUT", footprint: "term-1", at: "C12" },
        { id: "0V",  footprint: "term-1", at: "D2" }
      ],
      links: [],
      testpoints: []
    },
    termNet: { "+5V": "pos", "0V": "neg", OUT: "out" },
    names: {
      TH1: "TH1, thermistor. Hotter, less resistance.",
      VR1: "VR1, variable resistor, 20 kΩ. Sets the temperature that switches.",
      pos: "+5 V supply",
      out: "OUT, the output: the voltage across VR1",
      neg: "0 V"
    },
    keys: ["TH1", "VR1", "pos", "out", "neg"],
    short: { pos: "+5 V", out: "OUT", neg: "0 V" },
    circuit: C => {
      const X = 120, TOP = 30, BOT = 228;
      return {
        w: 258, h: 256,
        body:
          net("pos", C.rail(RAIL_L, 236, TOP, { pos: true }) + C.node(X, TOP) +
                     C.wire([[X, TOP], [X, 56]], "sbd-pos")) +
          part("TH1", C.thermistor(X, 86, { dir: "v", span: 60 }) +
                      C.text(X + 34, 90, "TH1", { anchor: "start" })) +
          net("out", C.wire([[X, 116], [X, 140]]) + C.node(X, 128) +
                     C.wire([[X, 128], [192, 128]]) + C.term(199, 128, { side: "r", label: "OUT" })) +
          part("VR1", vres(C, X, 170, { span: 60, label: "VR1", value: "20 kΩ" })) +
          net("neg", C.wire([[X, 200], [X, BOT]]) + C.rail(RAIL_L, 236, BOT) + C.node(X, BOT))
      };
    }
  });

  /* ------------------------------------------------- sensor switches
     Low-light switch (LED on in the dark): VR1 on top, LDR below, so the
     divider's output rises as the light falls.  One board for both
     transistors: the bipolar is a metal can (teacher, 14 Dec: cans on
     stripboard), c, b, e down three tracks with the base one hole right; the
     2N7000 MOSFET reads s, g, d, so it is turned to put its source on track I.

       A +5 V     B divider     C VR1's spare leg    D -    E LDR's foot
       F LED anode    G collector or drain    H base or gate    I 0 V   */
  function sensorSwitch(kind) {
    const fet = kind === "mosfet";
    const q = fet ? { fp: "mosfet-92", hi: "d", ctl: "g", lo: "s", rot: 270 }
                  : { fp: "npn-can",   hi: "c", ctl: "b", lo: "e", rot: 0 };
    const ctlWord = fet ? "gate" : "base";
    const hiWord = fet ? "drain" : "collector";
    return {
      id: fet ? "mosfet-switch" : "bipolar-switch",
      title: fet ? "MOSFET switch, on in the dark" : "Transistor switch, on in the dark",
      board: "34-0410",
      crop: "A1:I19",
      components: [
        { id: "+5V",  footprint: "term-1", name: "+5 V supply", pos: true },
        { id: "0V",   footprint: "term-1", name: "0 V supply", neg: true },
        { id: "VR1",  footprint: "pot-3",  name: "VR1 (20 kΩ)" },
        { id: "LDR",  footprint: "ldr-4",  name: "LDR", symmetric: true },
        { id: "R1",   footprint: "res-7",  name: "R1 (680 Ω)" },
        { id: "Q1",   footprint: q.fp,     name: fet ? "Q1 (2N7000 MOSFET)" : "Q1 (npn, metal can)" },
        { id: "LED1", footprint: "led-2",  name: "LED1" },
        { id: "R2",   footprint: "res-6",  name: "R2 (270 Ω)" }
      ],
      nets: [
        { id: "pos",  pins: ["+5V.1", "VR1.1", "R2.1"] },
        { id: "div",  pins: ["VR1.w", "LDR.1", "R1.1"] },
        { id: "ctl",  pins: ["R1.2", "Q1." + q.ctl] },
        { id: "led",  pins: ["R2.2", "LED1.a"] },
        { id: "hi",   pins: ["LED1.k", "Q1." + q.hi] },
        { id: "neg",  pins: ["LDR.2", "Q1." + q.lo, "0V.1"] }
      ],
      dontcare: ["VR1.2"],
      reference: {
        cuts: [],
        placements: [
          { id: "+5V",  footprint: "term-1", at: "A2" },
          { id: "0V",   footprint: "term-1", at: "I2" },
          { id: "VR1",  footprint: "pot-3",  at: "A4", rot: 90 },   // 1 A4, wiper B4, 2 C4
          { id: "LDR",  footprint: "ldr-4",  at: "B6", rot: 90 },   // B6 and E6
          { id: "R1",   footprint: "res-7",  at: "B9", rot: 90 },   // B9 and H9
          { id: "Q1",   footprint: q.fp,     at: "G11", rot: q.rot }, // can: c G11, b H12, e I11; 2N7000: G11, H11, I11
          { id: "LED1", footprint: "led-2",  at: "F15", rot: 90 },  // anode F15, cathode G15 (clear of the can)
          { id: "R2",   footprint: "res-6",  at: "A17", rot: 90 }   // A17 and F17
        ],
        links: [
          { a: "E7", b: "I7", colour: "black", num: 1 }              // the LDR's foot to 0 V
        ],
        testpoints: []
      },
      termNet: { "+5V": "pos", "0V": "neg" },
      names: {
        VR1: "VR1, variable resistor, 20 kΩ. Sets the light level that switches.",
        LDR: "LDR, light-dependent resistor. Darker, more resistance.",
        R1: `R1, ${ctlWord} resistor, 680 Ω`,
        Q1: fet ? "Q1, n-channel MOSFET (2N7000)" : "Q1, npn transistor (metal can)",
        R2: "R2, 270 Ω. Limits the LED current.",
        LED1: "LED1, the output device",
        pos: "+5 V supply",
        div: "The divider's output: the voltage across the LDR",
        ctl: `R1 to the ${ctlWord}`,
        led: "R2 to the LED",
        hi: `The LED to the ${hiWord}`,
        neg: "0 V"
      },
      keys: ["VR1", "LDR", "R1", "Q1", "R2", "LED1", "pos", "div", "ctl", "led", "hi", "neg"],
      short: { pos: "+5 V", div: "divider", ctl: ctlWord, led: "LED anode", hi: hiWord, neg: "0 V" },
      circuit: C => {
        const TOP = 26, BOT = 300, XD = 90, XQ = 250, YS = 180;
        let qsvg, qc, qe, qb;
        if (fet) {
          const x = XQ - 12;
          qsvg = C.mosfet(x, YS, { label: "Q1" });
          qb = [x - 36, YS]; qc = [XQ, YS - 27]; qe = [XQ, YS + 27];
        } else {
          const t = C.npn(XQ - 10, YS, { label: "Q1" });
          qsvg = t.svg; qb = t.b; qc = t.c; qe = t.e;
        }
        return {
          w: 320, h: 326,
          body:
            net("pos", C.rail(RAIL_L, XQ, TOP, { pos: true }) + C.node(XD, TOP) +
                       C.wire([[XD, TOP], [XD, 60]], "sbd-pos") + C.wire([[XQ, TOP], [XQ, 38]], "sbd-pos")) +
            part("VR1", vres(C, XD, 90, { span: 60, label: "VR1", value: "20 kΩ" })) +
            net("div", C.wire([[XD, 120], [XD, 212]]) + C.node(XD, YS) + C.wire([[XD, YS], [118, YS]])) +
            part("LDR", C.ldr(XD, 242, { dir: "v", span: 60, label: "LDR" })) +
            part("R1", C.res(150, YS, { span: 64, label: "R1", value: "680 Ω" })) +
            net("ctl", C.wire([[182, YS], [qb[0], qb[1]]])) +
            part("R2", C.res(XQ, 62, { dir: "v", span: 48, label: "R2", value: "270 Ω" })) +
            net("led", C.wire([[XQ, 86], [XQ, 96]])) +
            part("LED1", C.led(XQ, 120, { dir: "d", span: 48, label: "LED1", labelSide: "r" })) +
            net("hi", C.wire([[XQ, 144], [qc[0], qc[1]]])) +
            part("Q1", qsvg) +
            net("neg", C.wire([[XD, 272], [XD, BOT]]) + C.wire([[qe[0], qe[1]], [XQ, BOT]]) +
                       C.rail(RAIL_L, XQ, BOT) + C.node(XD, BOT))
        };
      }
    };
  }

  /* ------------------------------------------------------- unit 5 helpers */
  const ic555 = C => C.icBlock(220, 160, { w: 70, h: 110, name: "555",
    left: [{ num: "7", at: 0.12 }, { num: "6", at: 0.62 }, { num: "2", at: 0.86 }],
    top: [{ num: "4", at: 0.35 }, { num: "8", at: 0.78 }],
    right: [{ num: "3", at: 0.5 }],
    bottom: [{ num: "1", at: 0.35 }, { num: "5", at: 0.78 }] });
  const netsOf = (target, ids) => target.map((pins, i) => ({ id: ids[i], pins }));

  /* --------------------------------------------------- the comparator (Lesson 2)
     The lesson's own circuit on 9 V: TH1 over VR1 (10 kΩ) gives V_in on the
     + input; R2 (10 kΩ) over R3 (2.2 kΩ) gives V_ref on the − input; R4
     (680 Ω) and LED1 on the output.  The layout is the engine's
     frost-comparator board (34-0411, IC1 at P10) with the sensing divider
     changed: TH1 A4-C4, VR1 C6 (wiper D6 linked to 0 V, third leg alone on
     E6), and the + input link from track C. */
  const comparator = () => ({
    id: "comparator",
    title: "Comparator, LED on when hot",
    board: "34-0411",
    crop: "A1:X33",
    components: [
      { id: "+9V",  footprint: "term-1", name: "+9 V supply", pos: true },
      { id: "0V",   footprint: "term-1", name: "0 V supply", neg: true },
      { id: "IC1",  footprint: "dip-8",  part: "741", name: "IC1 (741 op-amp)" },
      { id: "TH1",  footprint: "ther-3", name: "TH1", symmetric: true },
      { id: "VR1",  footprint: "pot-3",  name: "VR1 (10 kΩ)" },
      { id: "R2",   footprint: "res-4",  name: "R2 (10 kΩ)" },
      { id: "R3",   footprint: "res-4",  name: "R3 (2.2 kΩ)" },
      { id: "R4",   footprint: "res-4",  name: "R4 (680 Ω)" },
      { id: "LED1", footprint: "led-2",  name: "LED1" }
    ],
    nets: [
      { id: "pos",  pins: ["+9V.1", "TH1.1", "R2.1", "IC1.7"] },
      { id: "neg",  pins: ["0V.1", "VR1.w", "R3.2", "IC1.4", "LED1.k"] },
      { id: "vin",  pins: ["TH1.2", "VR1.1", "IC1.3"] },
      { id: "vref", pins: ["R2.2", "R3.1", "IC1.2"] },
      { id: "out",  pins: ["IC1.6", "R4.1"] },
      { id: "led",  pins: ["R4.2", "LED1.a"] }
    ],
    dontcare: ["IC1.1", "IC1.5", "IC1.8", "VR1.2"],
    reference: {
      cuts: ["P11", "Q11", "R11", "S11"],
      placements: [
        { id: "IC1",  footprint: "dip-8",  at: "P10", rot: 0 },
        { id: "+9V",  footprint: "term-1", at: "A2" },
        { id: "0V",   footprint: "term-1", at: "X2" },
        { id: "TH1",  footprint: "ther-3", at: "A4",  rot: 90 },   // A4 and C4
        { id: "VR1",  footprint: "pot-3",  at: "C6",  rot: 90 },   // 1 C6, wiper D6, 2 E6
        { id: "R2",   footprint: "res-4",  at: "H16", rot: 90 },   // H16 and K16
        { id: "R3",   footprint: "res-4",  at: "K18", rot: 90 },   // K18 and N18
        { id: "R4",   footprint: "res-4",  at: "R28", rot: 90 },   // R28 and U28
        { id: "LED1", footprint: "led-2",  at: "W30", rot: 90 }
      ],
      links: [
        { a: "A18", b: "H18", colour: "red",    num: 1 },  // rail down to R2's top
        { a: "A26", b: "Q26", colour: "red",    num: 2 },  // rail across to pin 7
        { a: "C9",  b: "R9",  colour: "blue",   num: 3 },  // V_in to the + input, pin 3
        { a: "K7",  b: "Q7",  colour: "orange", num: 4 },  // V_ref to the − input, pin 2
        { a: "D8",  b: "X8",  colour: "black",  num: 5 },  // VR1's wiper to 0 V
        { a: "N20", b: "X20", colour: "black",  num: 6 },  // R3's low end to 0 V
        { a: "S6",  b: "X6",  colour: "black",  num: 7 },  // pin 4 to 0 V
        { a: "U32", b: "W32", colour: "green",  num: 8 }   // R4 across to the LED
      ],
      testpoints: []
    },
    termNet: { "+9V": "pos", "0V": "neg" },
    names: {
      TH1: "TH1, thermistor. Hotter, less resistance.",
      VR1: "VR1, variable resistor, 10 kΩ. Sets the temperature that switches.",
      R2: "R2, 10 kΩ. The top of the reference divider.",
      R3: "R3, 2.2 kΩ. The bottom of the reference divider.",
      IC1: "IC1, 741 op-amp used as a comparator",
      R4: "R4, 680 Ω. Limits the LED current.",
      LED1: "LED1, the output device",
      pos: "+9 V supply, and pin 7",
      neg: "0 V, and pin 4",
      vin: "V_in: TH1 and VR1 to the + input, pin 3",
      vref: "V_ref: R2 and R3 to the − input, pin 2",
      out: "The output, pin 6, to R4",
      led: "R4 to the LED"
    },
    keys: ["TH1", "VR1", "R2", "R3", "IC1", "R4", "LED1", "pos", "neg", "vin", "vref", "out", "led"],
    short: { pos: "+9 V", neg: "0 V", vin: "V in", vref: "V ref", out: "output", led: "LED anode" },
    circuit: C => {
      const TOP = 24, BOT = 300, XREF = 70, XSEN = 160, XO = 340;
      const A = C.opamp(250, 176, {});
      const M = A.minus[1], P = A.plus[1];
      return {
        w: 390, h: 324,
        body:
          net("pos", C.rail(RAIL_L, 370, TOP, { pos: true, label: "+9 V" }) +
                     C.node(XREF, TOP) + C.wire([[XREF, TOP], [XREF, 70]], "sbd-pos") +
                     C.node(XSEN, TOP) + C.wire([[XSEN, TOP], [XSEN, 70]], "sbd-pos") +
                     C.wire([A.vplus, [A.vplus[0], TOP]], "sbd-pos") + C.node(A.vplus[0], TOP)) +
          part("R2", C.res(XREF, 98, { dir: "v", span: 56, label: "R2", value: "10 kΩ", labelLeft: true })) +
          net("vref", C.wire([[XREF, 126], [XREF, 192]]) + C.node(XREF, M) + C.wire([[XREF, M], A.minus]) +
                      C.text(XREF + 8, M - 8, "Vref", { anchor: "start" })) +
          part("R3", C.res(XREF, 220, { dir: "v", span: 56, label: "R3", value: "2.2 kΩ", labelLeft: true })) +
          part("TH1", C.thermistor(XSEN, 98, { dir: "v", span: 56 }) + C.text(XSEN - 30, 102, "TH1", { anchor: "end" })) +
          net("vin", C.wire([[XSEN, 126], [XSEN, 192]]) + C.node(XSEN, P) + C.wire([[XSEN, P], A.plus]) +
                     C.text(XSEN + 8, P - 8, "Vin", { anchor: "start" })) +
          part("VR1", vres(C, XSEN, 220, { span: 56, label: "VR1", value: "10 kΩ" })) +
          part("IC1", A.svg + C.text(A.minus[0] + 16, 246, "IC1 741")) +
          net("out", C.wire([A.out, [XO, A.out[1]], [XO, 190]])) +
          part("R4", C.res(XO, 214, { dir: "v", span: 48, label: "R4", value: "680 Ω", labelLeft: true })) +
          net("led", C.wire([[XO, 238], [XO, 250]])) +
          part("LED1", C.led(XO, 266, { dir: "d", span: 32, label: "LED1" })) +
          net("neg", C.rail(RAIL_L, 370, BOT) +
                     C.wire([[XREF, 248], [XREF, BOT]]) + C.node(XREF, BOT) +
                     C.wire([[XSEN, 248], [XSEN, BOT]]) + C.node(XSEN, BOT) +
                     C.wire([A.vminus, [A.vminus[0], BOT]]) + C.node(A.vminus[0], BOT) +
                     C.wire([[XO, 282], [XO, BOT]]) + C.node(XO, BOT))
      };
    }
  });

  /* ------------------------------------------------ the 555 astable (Lesson 4)
     The engine's astable-555 board, placements unchanged (the build guide's
     stripboard); the circuit drawn as the engine and the booklet draw it. */
  function astable(Q) {
    const src = Q.find(q => q.id === "astable-555");
    return {
      id: "astable",
      title: "555 astable, two LEDs in turn",
      board: src.board,
      crop: "A1:V22",
      components: src.components.map(c => Object.assign({}, c, { name: c.name.replace(" — ", ", ") })),
      nets: netsOf(src.target, ["pos", "neg", "p7", "tim", "out", "led1", "led2"]),
      dontcare: src.dontcare,
      reference: Object.assign({}, src.reference, { testpoints: [] }),
      termNet: { "+5V": "pos", "0V": "neg" },
      names: {
        IC1: "IC1, 555 timer",
        R1: "R1, 1 kΩ. Timing: charging only.",
        R2: "R2, 10 kΩ. Timing: charging and discharging.",
        C1: "C1, 100 µF. The timing capacitor. + leg up.",
        R3: "R3, 270 Ω. Limits LED1's current.",
        R4: "R4, 270 Ω. Limits LED2's current.",
        LED1: "LED1, red. On while pin 3 is high.",
        LED2: "LED2, green. On while pin 3 is low.",
        pos: "+5 V supply, pins 8 and 4",
        neg: "0 V, pin 1",
        p7: "R1 and R2 to pin 7, discharge",
        tim: "R2 and C1 to pins 6 and 2",
        out: "The output, pin 3",
        led1: "R3 to LED1",
        led2: "R4 to LED2"
      },
      keys: ["IC1", "R1", "R2", "C1", "R3", "R4", "LED1", "LED2", "pos", "neg", "p7", "tim", "out", "led1", "led2"],
      short: { pos: "+5 V", neg: "0 V", p7: "pin 7", tim: "pins 6 and 2", out: "pin 3", led1: "LED1 anode", led2: "LED2 anode" },
      circuit: C => {
        const TOP = 24, BOT = 300, XT = 110, XO = 330;
        const ic = ic555(C), P = ic.at;
        return {
          w: 380, h: 324,
          body:
            net("pos", C.rail(RAIL_L, 360, TOP, { pos: true }) +
                       C.wire([P["8"], [P["8"][0], TOP]], "sbd-pos") + C.node(P["8"][0], TOP) +
                       C.wire([P["4"], [P["4"][0], TOP]], "sbd-pos") + C.node(P["4"][0], TOP) +
                       C.node(XT, TOP) + C.wire([[XT, TOP], [XT, 40]], "sbd-pos") +
                       C.node(XO, TOP) + C.wire([[XO, TOP], [XO, 36]], "sbd-pos")) +
            part("IC1", ic.svg) +
            part("R1", C.res(XT, 68, { dir: "v", span: 56, label: "R1", value: "1 kΩ", labelLeft: true })) +
            net("p7", C.wire([[XT, 96], [XT, P["7"][1]]]) + C.node(XT, P["7"][1]) + C.wire([[XT, P["7"][1]], P["7"]])) +
            part("R2", C.res(XT, 146, { dir: "v", span: 54, label: "R2", value: "10 kΩ", labelLeft: true })) +
            net("tim", C.wire([P["6"], [P["6"][0] - 27, P["6"][1]], [P["6"][0] - 27, P["2"][1]]]) + C.node(P["6"][0] - 27, P["2"][1]) +
                       C.wire([[XT, 173], [XT, 212]]) + C.node(XT, P["2"][1]) + C.wire([[XT, P["2"][1]], P["2"]])) +
            part("C1", C.ecap(XT, 240, { span: 56, label: "C1", value: "100 µF" })) +
            net("out", C.wire([P["3"], [XO, P["3"][1]]]) + C.node(XO, P["3"][1]) + C.wire([[XO, 128], [XO, 176]])) +
            part("R4", C.res(XO, 60, { dir: "v", span: 48, label: "R4", value: "270 Ω", labelLeft: true })) +
            net("led2", C.wire([[XO, 84], [XO, 96]])) +
            part("LED2", C.led(XO, 112, { dir: "d", span: 32, label: "LED2" })) +
            part("R3", C.res(XO, 200, { dir: "v", span: 48, label: "R3", value: "270 Ω", labelLeft: true })) +
            net("led1", C.wire([[XO, 224], [XO, 236]])) +
            part("LED1", C.led(XO, 252, { dir: "d", span: 32, label: "LED1" })) +
            net("neg", C.rail(RAIL_L, 360, BOT) +
                       C.wire([P["1"], [P["1"][0], BOT]]) + C.node(P["1"][0], BOT) +
                       C.wire([[XT, 268], [XT, BOT]]) + C.node(XT, BOT) +
                       C.wire([[XO, 268], [XO, BOT]]) + C.node(XO, BOT))
        };
      }
    };
  }

  /* --------------------------------------------- the 555 monostable (Lesson 3)
     The engine's monostable-555 board, placements unchanged.  The booklet
     builds this one on breadboard; the page says so beside the pair. */
  function monostable(Q) {
    const src = Q.find(q => q.id === "monostable-555");
    return {
      id: "monostable",
      title: "555 monostable, one timed pulse",
      board: src.board,
      crop: "A1:V27",
      components: src.components.map(c => Object.assign({}, c, { name: c.name.replace(" — ", ", ") })),
      nets: netsOf(src.target, ["pos", "neg", "trig", "tim", "out", "led"]),
      dontcare: src.dontcare,
      reference: Object.assign({}, src.reference, { testpoints: [] }),
      termNet: { "+5V": "pos", "0V": "neg" },
      names: {
        IC1: "IC1, 555 timer",
        SW1: "SW1, slide switch. Middle leg to pin 2.",
        R1: "R1, 10 kΩ pull-up. Holds pin 2 high.",
        R2: "R2, 100 kΩ. Timing.",
        C1: "C1, 100 µF. The timing capacitor. + leg up.",
        R3: "R3, 270 Ω. Limits the LED current.",
        LED1: "LED1, on during the pulse",
        pos: "+5 V supply, pins 8 and 4",
        neg: "0 V, pin 1",
        trig: "SW1 and R1 to pin 2, trigger",
        tim: "R2 and C1 to pins 7 and 6",
        out: "The output, pin 3",
        led: "R3 to the LED"
      },
      keys: ["IC1", "SW1", "R1", "R2", "C1", "R3", "LED1", "pos", "neg", "trig", "tim", "out", "led"],
      short: { pos: "+5 V", neg: "0 V", trig: "pin 2", tim: "pins 7 and 6", out: "pin 3", led: "LED anode" },
      circuit: C => {
        const TOP = 24, BOT = 300, XS = 76, XT = 160, XO = 360;
        const ic = C.icBlock(260, 160, { w: 70, h: 110, name: "555",
          left: [{ num: "7", at: 0.12 }, { num: "6", at: 0.62 }, { num: "2", at: 0.86 }],
          top: [{ num: "4", at: 0.35 }, { num: "8", at: 0.78 }],
          right: [{ num: "3", at: 0.5 }],
          bottom: [{ num: "1", at: 0.35 }, { num: "5", at: 0.78 }] });
        const P = ic.at;
        return {
          w: 420, h: 324,
          body:
            net("pos", C.rail(RAIL_L, 400, TOP, { pos: true }) +
                       C.wire([P["8"], [P["8"][0], TOP]], "sbd-pos") + C.node(P["8"][0], TOP) +
                       C.wire([P["4"], [P["4"][0], TOP]], "sbd-pos") + C.node(P["4"][0], TOP) +
                       C.node(XT, TOP) + C.wire([[XT, TOP], [XT, 40]], "sbd-pos") +
                       C.node(XS, TOP) + C.wire([[XS, TOP], [XS, 40]], "sbd-pos") +
                       C.wire([[XS + 52, 237], [XS + 52, TOP]], "sbd-pos") + C.node(XS + 52, TOP)) +
            part("IC1", ic.svg) +
            part("R2", C.res(XT, 68, { dir: "v", span: 56, label: "R2", value: "100 kΩ" })) +
            net("tim", C.wire([[XT, 96], [XT, 222]]) +
                       C.node(XT, P["7"][1]) + C.wire([[XT, P["7"][1]], P["7"]]) +
                       C.node(XT, P["6"][1]) + C.wire([[XT, P["6"][1]], P["6"]])) +
            part("C1", C.ecap(XT, 250, { span: 56, label: "C1", value: "100 µF" })) +
            part("R1", C.res(XS, 68, { dir: "v", span: 56, label: "R1", value: "10 kΩ", labelLeft: true })) +
            net("trig", C.wire([[XS, 96], [XS, 250], [XS + 15, 250]]) + C.node(XS, P["2"][1]) +
                        C.wire([[XS, P["2"][1]], P["2"]])) +
            part("SW1", C.spdt(XS + 26, 250, {}) + C.text(XS + 20, 284, "SW1")) +
            net("out", C.wire([P["3"], [XO, P["3"][1]], [XO, 190]])) +
            part("R3", C.res(XO, 214, { dir: "v", span: 48, label: "R3", value: "270 Ω", labelLeft: true })) +
            net("led", C.wire([[XO, 238], [XO, 250]])) +
            part("LED1", C.led(XO, 266, { dir: "d", span: 32, label: "LED1" })) +
            net("neg", C.rail(RAIL_L, 400, BOT) +
                       C.wire([P["1"], [P["1"][0], BOT]]) + C.node(P["1"][0], BOT) +
                       C.wire([[XT, 278], [XT, BOT]]) + C.node(XT, BOT) +
                       C.wire([[XS + 52, 263], [XS + 52, BOT]]) + C.node(XS + 52, BOT) +
                       C.wire([[XO, 282], [XO, BOT]]) + C.node(XO, BOT))
        };
      }
    };
  }

  root.ELEC_PAIRS = Q => [ldrDivider(Q), thermistorDivider(), sensorSwitch("bipolar"), sensorSwitch("mosfet"),
                          comparator(), monostable(Q), astable(Q)];
})(typeof globalThis !== "undefined" ? globalThis : this);
