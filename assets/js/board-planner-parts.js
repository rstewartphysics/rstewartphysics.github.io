/* Plan Stripboard: the parts list (SPEC-ELEC-APPS 5.2).  Data only.

   Each Components row names one part.  A part has one or more TYPES (the Type menu):
     on the board:   { name, fp, rot, value, type, socket, lengths }   fp = the engine's hole pattern
     off the board:  { name, off: kind, value, leads: [[pin, colour, words]], volts }
   tip = which leg is which, said while the part is placed and in Details.
   big = a second hole pattern the value picks (a can of 220 µF or more).   pre = the letters its ID starts with.  lengths = the same part with its legs further apart. */
(function () {
  "use strict";
  var RES = ["res-4", "res-5", "res-6", "res-7"], LDR = ["ldr-2", "ldr-3", "ldr-4"], THER = ["ther-2", "ther-3", "ther-4"], LED = ["led-2", "led-3"];
  var PM = [["+", "red", "+ lead"], ["-", "black", "\u2212 lead"]], TWO = [["1", "blue", "lead 1"], ["2", "blue", "lead 2"]];
  var chip = function (n, fp) {
    return { pre: "IC", types: [{ name: "in a socket", fp: fp, rot: 0, value: n, socket: true, tip: "Pin 1 is at the top left. Cut every track under it." }, { name: "no socket", fp: fp, rot: 0, value: n, tip: "Pin 1 is at the top left. Cut every track under it." }] };
  };
  window.PL_PARTS = {
    "+V supply lead": { pre: "P", pad: "pos", types: [{ name: "wire pad", fp: "term-1", rot: 0, value: "+V", colour: "red" }] },
    "0 V supply lead": { pre: "P", pad: "neg", types: [{ name: "wire pad", fp: "term-1", rot: 0, value: "0 V", colour: "black" }] },
    "Battery": { pre: "B", supply: true, types: [
      { name: "PP3 9 V", off: "battery", value: "9 V", volts: 9, leads: PM },
      { name: "4 x AA holder, 6 V", off: "battery-4xaa", value: "6 V", volts: 6, leads: PM },
      { name: "3 x AA holder, 4.5 V", off: "battery-3xaa", value: "4.5 V", volts: 4.5, leads: PM }] },
    "Bench supply": { pre: "PSU", supply: true, types: [{ name: "bench supply", off: "bench-supply", value: "Bench supply", volts: 5, leads: PM }] },
    "Fuse": { pre: "F", types: [
      { name: "20 mm clips, on the board", fp: "fuse-clips", rot: 0, value: "1 A, 20 mm" },
      { name: "in-line holder, off the board", off: "fuse-inline", value: "1 A", leads: [["1", "red", "lead from the supply"], ["2", "red", "lead to the board"]] }] },

    "LDR": { pre: "LDR", types: [
      { name: "small 5 mm", fp: "ldr-3", rot: 90, value: "GL5528", type: "small 5 mm", lengths: LDR },
      { name: "large 12 mm", fp: "ldr-4", rot: 90, value: "GL12528", type: "large 12 mm" }] },
    "Thermistor": { pre: "TH", types: [{ name: "NTC disc", fp: "ther-3", rot: 90, value: "22 k\u03a9", lengths: THER }] },
    "Slide switch": { pre: "SW", types: [{ name: "PCB slide", fp: "spdt-3", rot: 90, value: "slide switch", type: "PCB slide 2.5 mm", tip: "The common leg is in the middle." }] },
    "Push switch, board": { pre: "SW", types: [{ name: "6 mm tactile", fp: "button-s4", rot: 0, value: "push switch" }] },
    "Toggle switch": { pre: "SW", types: [
      { name: "on/off", off: "toggle-switch", value: "on/off", leads: [["1", "blue", "lead 1"], ["2", "blue", "lead 2"]] },
      { name: "changeover", off: "toggle-switch", value: "changeover", leads: [["2", "blue", "common lead (2)"], ["1", "blue", "lead 1"], ["3", "blue", "lead 3"]] }] },
    "Push-to-make, panel": { pre: "SW", types: [{ name: "push-to-make", off: "push-to-make", value: "push-to-make", leads: TWO }] },
    "Push-to-break, panel": { pre: "SW", types: [{ name: "push-to-break", off: "push-to-break", value: "push-to-break", leads: TWO }] },

    "npn transistor": { pre: "TR", types: [
      { name: "BC547B (plastic)", fp: "npn-92", rot: 90, value: "BC547B", tip: "Flat face to the left, legs c, b, e from the top." },
      { name: "BFY51 (metal can)", fp: "npn-can", rot: 0, value: "BFY51", tip: "Legs c at the top, b on the right, e at the bottom." },
      { name: "BC108 (small metal can)", fp: "npn-can", rot: 0, value: "BC108", tip: "Legs c at the top, b on the right, e at the bottom." }] },
    "MOSFET": { pre: "TR", types: [
      { name: "2N7000", fp: "mosfet-92", rot: 90, value: "2N7000", tip: "Flat face to the left, legs s, g, d from the top." },
      { name: "IRF520", fp: "mosfet-3", rot: 90, value: "IRF520", tip: "Legs g, d, s from the top." },
      { name: "IRL540 or IRLZ44N (logic level)", fp: "mosfet-3", rot: 90, value: "IRL540", tip: "Legs g, d, s from the top." },
      { name: "other TO-220 (g, d, s)", fp: "mosfet-3", rot: 90, value: "MOSFET", tip: "Legs g, d, s from the top." }] },
    "7400 NAND": chip("7400", "dip-14"), "7402 NOR": chip("7402", "dip-14"), "7404 NOT": chip("7404", "dip-14"),
    "7408 AND": chip("7408", "dip-14"), "7432 OR": chip("7432", "dip-14"), "7486 XOR": chip("7486", "dip-14"),
    "555 timer": chip("555", "dip-8"), "741 op-amp": chip("741", "dip-8"),

    "LED": { pre: "LED", colours: ["red", "green", "yellow", "blue"], types: [
      { name: "5 mm", fp: "led-2", rot: 90, value: "red 5 mm", type: "5 mm", lengths: LED, tip: "Anode (+) is the long leg. Cathode (\u2212) is beside the flat." },
      { name: "3 mm", fp: "led-2", rot: 90, value: "red 3 mm", type: "3 mm", lengths: LED, tip: "Anode (+) is the long leg. Cathode (\u2212) is beside the flat." }] },
    "Multi-colour LED": { pre: "LED", types: [
      { name: "bi-colour, 2 legs", fp: "led-bi-2", rot: 90, value: "red/green" },
      { name: "bi-colour, 3 legs (common \u2212)", fp: "led-bi-3", rot: 90, value: "red/green" },
      { name: "RGB round (common \u2212)", fp: "led-rgb-rd", rot: 90, value: "RGB" },
      { name: "RGB square (common +)", fp: "led-rgb-sq", rot: 0, value: "RGB" }] },
    "Buzzer": { pre: "BZ", types: [
      { name: "on the board", fp: "buzzer-2", rot: 90, value: "buzzer" },
      { name: "flying leads, off the board", off: "buzzer-leads", value: "buzzer", leads: PM }] },
    "Lamp": { pre: "LP", types: [{ name: "MES bulb holder", off: "lamp", value: "6 V lamp", leads: TWO }] },
    "Motor": { pre: "M", types: [{ name: "small d.c. motor", off: "motor", value: "motor", leads: PM }] },
    "Solenoid": { pre: "SOL", types: [{ name: "solenoid", off: "solenoid", value: "6 V", leads: PM }] },
    "Relay": { pre: "RLY", types: [{ name: "PCB relay", fp: "relay-g5v1", rot: 0, value: "5 V relay (G5V-1)" }] },
    "Loudspeaker": { pre: "LS", types: [{ name: "round speaker", off: "loudspeaker", value: "8 \u03a9", leads: TWO }] },

    "Resistor": { pre: "R", types: [{ name: "0.25 W", fp: "res-4", rot: 90, value: "10 k\u03a9", lengths: RES }] },
    "Preset": { pre: "VR", types: [
      { name: "in-line 0.1 in", fp: "pot-3", rot: 90, value: "10 k\u03a9", type: "in-line 0.1 in (3306W)", tip: "The wiper is the middle leg." },
      { name: "triangle 0.1 in", fp: "pot-tri1", rot: 0, value: "10 k\u03a9", type: "triangle 0.1 in (3306P)" },
      { name: "triangle 0.2 in", fp: "pot-tri2", rot: 0, value: "10 k\u03a9", type: "triangle 0.2 in (PT-10)" },
      { name: "multi-turn", fp: "pot-3", rot: 90, value: "10 k\u03a9", type: "multi-turn (3296W)" }] },
    "Rotary potentiometer": { pre: "VR", types: [{ name: "panel potentiometer", off: "pot-panel", value: "10 k\u03a9",
      leads: [["3", "blue", "lead 3"], ["2", "yellow", "wiper lead (2)"], ["1", "blue", "lead 1"]] }] },
    "Diode 1N4001": { pre: "D", types: [{ name: "1N4001", fp: "diode-4", rot: 90, value: "1N4001", tip: "The band marks the cathode." }] },
    "Capacitor": { pre: "C", types: [{ name: "ceramic", fp: "cap-2", rot: 90, value: "100 nF" }] },
    "Electrolytic capacitor": { pre: "C", ecap: true, types: [{ name: "electrolytic", fp: "ecap-2", big: "ecap-3", rot: 90, value: "100 \u00b5F", tip: "The stripe marks the \u2212 leg." }] },

    "Screw terminal": { pre: "J", types: [
      { name: "2-way", fp: "term-2", rot: 90, value: "2-way" },
      { name: "3-way", fp: "term-3", rot: 90, value: "3-way" }] },
    "Wire pad": { pre: "P", pad: "wire", types: [{ name: "wire pad", fp: "term-1", rot: 0, value: "Wire", colour: "blue" }] },
    "Test point": { pre: "TP", tp: true, types: [{ name: "test point" }] },
    "Terminal strip": { pre: "TB", strip: true, types: [{ name: "white terminal strip", off: "terminal-strip", value: "2-way",
      leads: [["1", "blue", "way 1"], ["2", "blue", "way 2"]] }] }
  };

  /* On a breadboard the same parts, less the ones whose legs do not go in (SBD.project.breadPart), and each one turned so
     that no two of its legs share a column of five. */
  if (window.PL_BOARD === "breadboard") {
    var FP = window.SBD.FOOTPRINTS, bread = window.SBD.project.breadPart, B = window.PL_PARTS;
    var TIP = { "npn-92": "Flat face towards you, legs c, b, e from the left.", "npn-can": "Legs e on the left, b in the middle, c on the right.",
                "mosfet-92": "Flat face towards you, legs s, g, d from the left.", "mosfet-3": "Legs g, d, s from the left.",
                "button-4": "Put it across the centre channel. Legs 1 and 3 are joined inside, and so are 2 and 4.",
                "dip-8-bb": "Pin 1 is at the bottom left. Put it across the centre channel.", "dip-14-bb": "Pin 1 is at the bottom left. Put it across the centre channel." };
    Object.keys(B).forEach(function (name) {
      B[name].types = B[name].types.filter(function (t) {
        if (!t.fp) return true;
        t.fp = bread(t.fp); if (!t.fp || t.name === "in a socket") return false;
        var pins = FP[t.fp].pins, cols = {}; pins.forEach(function (p) { cols[p.dc] = 1; });
        t.rot = FP[t.fp].straddle || Object.keys(cols).length === pins.length ? 0 : 90;
        if (TIP[t.fp]) t.tip = TIP[t.fp];
        if (/^dip-/.test(t.fp)) t.name = "chip";
        return true;
      });
      if (!B[name].types.length) delete B[name];
    });
  }
})();
