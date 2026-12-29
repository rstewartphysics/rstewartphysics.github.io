/* ============================================================================
   Stripboard Builder — Trace mode bank  (PLAN.md §4.1, Mode 1)
   ----------------------------------------------------------------------------
   "Are these two holes connected?" — the single idea the other three modes
   rest on: a node on the circuit diagram is a copper track on the board, and a
   cut splits it in two.

   Every `given` layout below is the REAL reference layout of a Convert
   question (led-resistor, lift-interlock), reused verbatim rather than
   re-authored — a second hand-drawn copy of the same board is exactly the kind
   of thing that drifts.  Item 8 is the one deliberate exception: it clones
   lift-interlock's layout with one cut removed, to show the fault that cut
   prevents.

   `connected` is the claim; the golden test in tests.js asserts it against
   `SBD.sameNet()` for every item, so a wrong answer here fails the harness
   before it ever reaches a pupil (R4's rule, applied to this bank too).
   ============================================================================ */
(function (root) {
  "use strict";

  const clone = o => JSON.parse(JSON.stringify(o));

  const smallBoard = clone(root.QUESTIONS.find(q => q.id === "led-resistor").reference);
  const liftBoard  = clone(root.QUESTIONS.find(q => q.id === "lift-interlock").reference);

  // same board, minus the one cut that keeps IC1 pin 1 apart from pin 14 —
  // item 8's whole point is that removing it shorts the two together
  const liftUncutRow = clone(liftBoard);
  liftUncutRow.cuts = liftUncutRow.cuts.filter(c => c !== "F11");

  // `source` names the Convert question whose `components` the page borrows
  // for drawing (item IDs, part numbers) — never copied, only looked up, so a
  // renamed footprint or relabelled component cannot go stale here.
  function item(id, title, board, given, source, a, b, connected, why) {
    return { id, title, board, given, source, a, b, connected, why };
  }

  root.TRACE_QUESTIONS = [
    item("trace-1", "Same track", "34-0410", smallBoard, "led-resistor", "A2", "A5", true,
      "A2 and A5 are both on track A. Nothing cuts the track between them. Every hole on an unbroken track is one net."),

    item("trace-2", "A resistor's own two legs", "34-0410", smallBoard, "led-resistor", "A5", "D5", false,
      "R1's legs are in tracks A and D. The copper does not join two different tracks. A part never counts as a join: its two legs are two different nets."),

    item("trace-3", "Same track, further along", "34-0410", smallBoard, "led-resistor", "E2", "E8", true,
      "E2 and E8 are both on track E, with no cut between them. The 0 V track runs from the supply terminal to LED1's cathode as one piece of copper."),

    item("trace-4", "An LED's own two legs", "34-0410", smallBoard, "led-resistor", "D8", "E8", false,
      "LED1's anode is in track D and its cathode is in track E. Current can flow through the LED, but the copper does not join the two tracks."),

    item("trace-5", "The two supply rails", "34-0410", smallBoard, "led-resistor", "A2", "E2", false,
      "+5 V is track A and 0 V is track E. Nothing links them, and nothing should. Joined, they would short the supply."),

    item("trace-6", "One cut, one column", "34-0411", liftBoard, "lift-interlock", "K3", "K10", true,
      "Track K has one cut, at column 11. Columns 1 to 10 are still one piece of copper. K3 and K10 are both in that piece, so they are one net. It joins IC1 pin 6 to R1."),

    item("trace-7", "Either side of the chip's cut", "34-0411", liftBoard, "lift-interlock", "F10", "F13", false,
      "IC1 pin 1 (F10) and pin 14 (F13) are on the same track. The cut at F11 is between them, so they are not joined. Without the cut they would short together."),

    item("trace-8", "The same chip, before it's cut", "34-0411", liftUncutRow, "lift-interlock", "F10", "F13", true,
      "The cut at F11 is missing, so pin 1 and pin 14 are one net. Input A is shorted to +5 V. One missing cut is enough to cause this fault."),

    item("trace-9", "Through a link wire", "34-0411", liftBoard, "lift-interlock", "H10", "I10", true,
      "H10 (gate a's pin 3) and I10 (gate b's pin 4) are on different tracks. Follow the copper. H10 joins H9 along track H. Link wire ① joins H9 to I9. I9 joins I10 along track I."),

    item("trace-10", "Two separate inputs", "34-0411", liftBoard, "lift-interlock", "F2", "J2", false,
      "Input A (F2) and input C (J2) are on different tracks with no link between them. They are two separate signals, so they must stay apart.")
  ];

})(typeof globalThis !== "undefined" ? globalThis : this);
