/* ============================================================================
   Stripboard Builder — Fault-finder bank (PLAN.md §4.1, Mode 3)
   ----------------------------------------------------------------------------
   Every item is a CORRECT reference board with one thing broken.  The board,
   the fault type and the places to ring are all derived by running the engine
   over the mutated board — there is no second answer key, so a Fault-finder
   item cannot drift from what Convert would say about the same board.  That is
   the same reasoning as `reference` being asserted against `target` (R4), and
   it is why this mode costs almost no new content (§13.4).

   Only `apply` and the four choices are authored.  Everything a pupil is
   marked against comes from `SBD.check()`.
   ============================================================================ */
(function (root) {
  "use strict";

  /* The pupil-facing catalogue: an engine code and the words for it.  Kept
     here rather than on the page so the tests read the same list. */
  const FAULT_NAMES = {
    "dil-uncut":        "The tracks under the chip have not been cut",
    "dil-along-tracks": "The chip lies along the tracks instead of across them",
    "split":            "Two things that should be joined are on different tracks",
    "merged":           "Two nets that should be separate have been joined",
    "self-short":       "Both legs of one part are in the same track",
    "floating":         "A pin is alone on its track",
    "input-floating":   "A gate input has been left joined to nothing",
    "input-no-pulldown": "A gate input has no pull-down resistor to 0 V",
    "unplaced":         "A component has been left in the bank",
    "no-testpoint":     "A test point is missing",
    "no-prediction":    "A test point has no expected reading",
    "wrong-prediction": "A test point's expected reading is wrong",
    "reversed":         "A polarised part is fitted the wrong way round",
    "diagonal-link":    "A link wire runs diagonally",
    "colour-reused":    "Two different signals share one wire colour",
    "red-not-supply":   "A red link wire is not on the +5 V rail",
    "black-not-supply": "A black link wire is not on the 0 V rail",
    "pointless-cut":    "A cut that separates nothing"
  };

  /* `choices` are authored, not generated: a distractor is only worth offering
     if it is a mistake a pupil could actually believe, and picking those is a
     judgement the code cannot make. */
  const FAULT_ITEMS = [
    /* The missing cut is F11, not H11: track H's right-hand half now carries
       spare pin 12, which is tied to 0 V, so joining the two halves would put
       the gate a -> gate b link on the 0 V rail and the link-colour rule would
       be the loudest fault on the board rather than the missing cut. */
    { id: "FF1", from: "lift-interlock",
      apply: a => { a.cuts = a.cuts.filter(c => c !== "F11"); },
      choices: ["dil-uncut", "dil-along-tracks", "split", "self-short"],
      why: "One track under the chip was never cut. The two pins facing each other across it are still joined by copper. Cut every track the chip crosses, between the two rows of pins.",
      not: {
        "dil-along-tracks": "The chip sits across the tracks. Each pin down one side is on its own track. Look at the cuts.",
        "split": "No join is missing here. Look for two pins that are joined and should not be.",
        "self-short": "Each resistor and LED has its legs in two different tracks. Look at the cuts." } },

    { id: "FF2", from: "lift-interlock",
      apply: a => { a.cuts = ["I7"]; a.placements.find(p => p.id === "IC1").rot = 90; },
      choices: ["dil-along-tracks", "dil-uncut", "merged", "floating"],
      why: "The chip lies ALONG the tracks. All seven pins down one side share one piece of copper, so they are shorted together. Turn the chip so it sits across the tracks.",
      not: {
        "dil-uncut": "Cuts go between the two rows of pins when a chip sits across the tracks. Look at which way this chip lies.",
        "merged": "Nets are joined here, but only because of how the chip lies. Name the cause.",
        "floating": "No chip pin is alone. Seven pins share one track on each side." } },

    { id: "FF3", from: "lift-interlock",
      apply: a => { a.links = a.links.filter(l => l.a !== "H9"); },
      choices: ["split", "merged", "floating", "unplaced"],
      why: "Gate a's output and gate b's input are on different tracks, and nothing joins them. Two pins side by side on a chip are NOT joined. Add a link wire.",
      not: {
        "merged": "Nothing extra is joined. Look for a join that is missing.",
        "floating": "Pins 3 and 4 are each alone, because the join between them is missing. Name the missing join.",
        "unplaced": "Every part is on the board. Look at the link wires." } },

    { id: "FF4", from: "lift-interlock",
      // straight, not diagonal: a diagonal link is its own (higher-ranked) fault,
      // and this item is about the short, not the routing
      apply: a => { a.links.push({ a: "F21", b: "O21", colour: "purple", num: 9 }); },
      choices: ["merged", "split", "self-short", "pointless-cut"],
      why: "A link wire joins the +5 V track to the 0 V rail. On a real board that is a short across the supply. Take the link out.",
      not: {
        "split": "No join is missing. Look for a link that should not be there.",
        "self-short": "Each resistor and LED has its legs in two different tracks. Look at the link wires.",
        "pointless-cut": "Every cut is under the chip, where it is needed. Look at the link wires." } },

    { id: "FF5", from: "lift-interlock",
      apply: a => { const r = a.placements.find(p => p.id === "R1");
                    r.rot = 0; r.at = "B3"; },
      choices: ["self-short", "split", "reversed", "floating"],
      why: "Both legs of the resistor are in the same track. The copper joins them, so no current flows through the resistor. Turn it to sit ACROSS the tracks, or cut the track between its legs.",
      not: {
        "split": "R1 is not joined to the chip or to LED1, but only because of how it sits. Look at R1's two legs.",
        "reversed": "A resistor works either way round, and LED1 is the right way round. Look at R1's two legs.",
        "floating": "LED1's anode is alone on its track, but only because of how R1 sits. Look at R1's two legs." } },

    { id: "FF6", from: "lift-interlock",
      /* An extra cut in the wrong place, isolating pin 7 while the rest of the
         0 V net stays joined — which is what "floating" means.  Moving a
         terminal instead only ever splits a two-pin net, and rank 5 reports
         that as "split". */
      apply: a => { a.cuts.push("L9"); },
      choices: ["floating", "split", "unplaced", "merged"],
      why: "There is a cut in the wrong place, at L9. It cuts the 0 V track between pin 7 and the rest of the 0 V net. Pin 7 is left alone on a short piece of copper. The rest of the 0 V net still works, so this fault is hard to see.",
      not: {
        "split": "Pin 7 and its 0 V link are on the same track, not different tracks. A cut leaves pin 7 on its own.",
        "unplaced": "Every part is on the board. Look at the cuts.",
        "merged": "Nothing extra is joined. Count the cuts: there is one too many." } },

    { id: "FF7", from: "two-inverters",
      apply: a => { a.placements = a.placements.filter(p => p.id !== "LED2"); },
      choices: ["unplaced", "split", "floating", "no-testpoint"],
      why: "One part was never put on the board. A layout diagram must show every part, or nobody can build from it.",
      not: {
        "split": "Every link wire is there. Each sensor needs its own LED. Count the LEDs.",
        "floating": "R2's far leg is alone on its track, but only because a part is missing. Name the cause.",
        "no-testpoint": "Both outputs have a test point: TP1 for pin 2 and TP2 for pin 4." } },

    { id: "FF8", from: "greenhouse-irrigation",
      apply: a => { a.testpoints = []; },
      choices: ["no-testpoint", "no-prediction", "unplaced", "floating"],
      why: "There is no test point on the output of the process sub-system. Qualifications Scotland asks for a test point on each sub-system input and output. Plan them on the layout before you build.",
      not: {
        "no-prediction": "A reading needs a test point first. There is no test point on this board.",
        "unplaced": "Every part is on the board. A test point is not a part.",
        "floating": "Every pin this circuit uses is joined to its net. Look for something the layout should show for testing." } },

    { id: "FF9", from: "lift-interlock",
      apply: a => { a.links = a.links.map(l =>
                      l.a === "H9" ? { a: "H9", b: "I8", colour: l.colour, num: l.num } : l); },
      choices: ["diagonal-link", "split", "merged", "self-short"],
      why: "One link wire is at an angle. Run every link wire straight: along a track, or straight down between tracks. Then the wiring schedule can describe it and anyone can build it.",
      not: {
        "split": "The link still joins pin 3 to pin 4. Look at how it runs.",
        "merged": "The link joins only the two pins that should be joined. Look at how it runs.",
        "self-short": "Each resistor and LED has its legs in two different tracks. Look at the link wires." } },

    /* Two SIGNAL links share a colour. It has to be two signal links: recolouring
       a supply link is a different fault now (a link on a rail must carry that
       rail's colour), and lift-interlock has only one non-supply link, so this
       item moved to the comparator, which has two. */
    { id: "FF10", from: "frost-comparator",
      apply: a => { a.links = a.links.map(l =>
                      l.a === "K7" ? Object.assign({}, l, { colour: "blue" }) : l); },
      choices: ["colour-reused", "red-not-supply", "split", "merged"],
      why: "Two link wires are the same colour but carry different signals. Use a different colour for each signal. Colour AND number every wire.",
      not: {
        "red-not-supply": "Every red link is on the +5 V rail. Look at the other colours.",
        "split": "No join is missing. Look at the link colours.",
        "merged": "The two signals are not joined. Look at the link colours." } }
  ];

  /* Build one item: mutate, run the engine, and take its own top diagnostic as
     the answer.  `refs` is what gets ringed on reveal. */
  function buildFault(item, questions, SBD) {
    const q = questions.find(x => x.id === item.from);
    if (!q) throw new Error(item.id + ": no question " + item.from);
    const attempt = JSON.parse(JSON.stringify(q.reference));
    item.apply(attempt);
    const res = SBD.check(q, attempt);
    const top = res.faults[0] || res.warnings[0] || null;
    return { item: item, q: q, attempt: attempt, res: res,
             code: top && top.code, refs: (top && top.refs) || [],
             msg: top && top.msg };
  }

  root.FAULT_NAMES = FAULT_NAMES;
  root.FAULT_ITEMS = FAULT_ITEMS;
  root.buildFault = buildFault;

})(typeof globalThis !== "undefined" ? globalThis : this);
