/* ============================================================================
   Breadboard Builder — Trace mode bank (added 15 Sep 2026)
   ----------------------------------------------------------------------------
   The breadboard sibling of trace-questions.js. Same idea, reframed for a
   breadboard: "are these two holes connected?" now turns on whether two holes
   share a five-hole column (or a whole rail row), not an unbroken track.

   Every `given` layout is the REAL reference layout of a bb-questions.js
   Convert question, reused verbatim — see that file's own header for why.
   `connected` is asserted against `SBD.sameNet()` for every item (R4's rule).
   ============================================================================ */
(function (root) {
  "use strict";

  const clone = o => JSON.parse(JSON.stringify(o));

  const ledBoard  = clone(root.QUESTIONS.find(q => q.id === "led-resistor-bb").reference);
  const liftBoard = clone(root.QUESTIONS.find(q => q.id === "lift-interlock-bb").reference);

  function item(id, title, board, given, source, a, b, connected, why) {
    return { id, title, board, given, source, a, b, connected, why };
  }

  root.TRACE_QUESTIONS = [
    item("bb-trace-1", "Same column", "bb-400", ledBoard, "led-resistor-bb", "C5", "D5", true,
      "Both holes are in column 5, in the a–e half. The five holes down a column in one half are always joined. R1's leg is in one, and the red jumper from the + rail is in the other."),

    item("bb-trace-2", "A resistor's own two legs", "bb-400", ledBoard, "led-resistor-bb", "C5", "C8", false,
      "R1's legs are in columns 5 and 8. The board does not join two different columns. A part never counts as a join: its two legs are two different nets."),

    item("bb-trace-3", "Through a jumper", "bb-400", ledBoard, "led-resistor-bb", "C8", "C12", true,
      "R1's far leg is in column 8 and LED1's anode is in column 12. Jumper ② joins column 8 to column 12. Both holes are now on one net."),

    item("bb-trace-4", "The two supply rails", "bb-400", ledBoard, "led-resistor-bb", "A2", "B2", false,
      "The + rail is +5 V and the − rail is 0 V. They are two separate strips with nothing linking them, and nothing should. Joined, they would short the supply."),

    item("bb-trace-5", "The chip's own pin, through a jumper", "bb-830", liftBoard, "lift-interlock-bb", "G20", "D20", true,
      "IC1 pin 14 is in column 20, in the a–e half. The other hole is in the same column and the same half, so the board joins them. Jumper ① then takes that net to the + rail."),

    item("bb-trace-6", "Either side of the channel", "bb-830", liftBoard, "lift-interlock-bb", "G20", "H20", false,
      "IC1 pin 14 and pin 1 are both in column 20, on opposite sides of the centre channel. The board never joins the two halves. That is why a chip sits across the channel: its two rows of pins stay apart."),

    item("bb-trace-7", "Two separate inputs", "bb-830", liftBoard, "lift-interlock-bb", "I20", "I24", false,
      "Input A is in column 20 and input C is in column 24. Nothing joins the two columns. They are two separate signals, so they must stay apart."),

    item("bb-trace-8", "Through a jumper, between two pins", "bb-830", liftBoard, "lift-interlock-bb", "H22", "H23", true,
      "Gate a's output (pin 3) is in column 22 and gate b's input (pin 4) is in column 23. Jumper ③ joins column 22 to column 23. Both pins are now on one net.")
  ];

})(typeof globalThis !== "undefined" ? globalThis : this);
