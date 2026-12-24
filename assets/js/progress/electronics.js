/* ============================================================
   National 5 Electronics — progress config for the shared engine.
   Supplies the badge registry, storage namespace, rank ladder and
   migration source to assets/js/progress.js (window.Progress).
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/electronics.js" defer></script>
   Reproduces the exact registry of the legacy electronics-progress.js
   (10 topic + 7 achievement badges) so existing students see no change.
   ============================================================ */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/electronics.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "thy-qc", name: "Number Cruncher", emoji: "🧮", section: "Theory",
      href: "/classes/electronics/quantities.html",
      cond: "Score 8/10 in the prefix & Ohm's-law challenge" },
    { id: "thy-rc", name: "Network Navigator", emoji: "🔗", section: "Theory",
      href: "/classes/electronics/resistor-networks.html",
      cond: "Get 8/10 resistor totals right" },
    { id: "thy-ts", name: "Bright Spark", emoji: "💡", section: "Theory", thr: 1,
      href: "/classes/electronics/transistor-switching.html",
      cond: "Pass every transistor-switch scenario" },
    { id: "thy-sc", name: "Wave Reader", emoji: "🌊", section: "Theory",
      href: "/classes/electronics/signals-and-capacitors.html",
      cond: "Score 8/10 reading traces & RC curves" },
    { id: "thy-cd", name: "Component Collector", emoji: "🔌", section: "Theory",
      href: "/classes/electronics/symbols.html",
      cond: "Match 80% of the component symbols" },
    { id: "thy-li", name: "Logic Lord", emoji: "🚦", section: "Theory", thr: 1,
      href: "/classes/electronics/logic-gates.html",
      cond: "Complete the target truth tables" },
    /* retired 17 Dec 2026 (Toolbox step 4: the game left the page); kept for pupils who earned it */
    { id: "sim-io", name: "The Operator", emoji: "🎛️", section: "Simulation", thr: 1, retired: true,
      href: "/classes/electronics/simulation.html",
      cond: "Satisfy the input → process → output brief" },
    /* retired 17 Dec 2026 (Toolbox step 4: the game left the page); kept for pupils who earned it */
    { id: "pln-st", name: "Master Planner", emoji: "🗂️", section: "Planning", thr: 1, retired: true,
      href: "/classes/electronics/planning.html",
      cond: "Sequence the five marked stages correctly" },
    { id: "blk-bd", name: "System Sketcher", emoji: "\u{1F9F1}", section: "Planning",
      href: "/classes/electronics/block-diagram-builder.html",
      cond: "Solve 10 of the twelve system questions" },
    /* The two stripboard pages. `sbd-lp` is scored out of the four marked
       tasks — one right answer in each — because they are four ways of reading
       the same board and doing only one of them is not reading it. `sbd-bp` is
       a single pass: a board of the pupil's own design that checks clean. */
    { id: "sbd-lp", name: "Layout Reader", emoji: "📐", section: "Planning",
      href: "/classes/electronics/stripboard-builder.html",
      cond: "Get one right in each of the five stripboard tasks" },
    { id: "sbd-bp", name: "Board Planner", emoji: "🧰", section: "Planning", thr: 1,
      href: "/classes/electronics/stripboard-planner.html",
      cond: "Design a board of your own that checks clean" },
    /* The breadboard workbench: the same single-pass test as `sbd-bp`, on the
       prototype board pupils actually build the practical on. */
    { id: "sbd-bb", name: "Breadboarder", emoji: "🔌", section: "Planning", thr: 1,
      href: "/classes/electronics/breadboard-planner.html",
      cond: "Build a breadboard circuit of your own that checks clean" },
    /* Breadboard's own Learn suite (added 15 Sep 2026) — the same five-task
       test as `sbd-lp`, on the breadboard version of the same tool. */
    { id: "sbd-bl", name: "Board Reader", emoji: "🧭", section: "Planning",
      href: "/classes/electronics/breadboard-builder.html",
      cond: "Get one right in each of the five breadboard tasks" },
    { id: "con-cc", name: "Solder Master", emoji: "🪛", section: "Construction",
      href: "/classes/electronics/resistor-codes.html",
      cond: "Read 8/10 resistor colour codes" },
    /* Learn to Test (Block 6 bench, Phase 4): a task passes on any try with
       no safety error, so thr 1 means all nine passed. */
    { id: "tst-lt", name: "Bench Tester", emoji: "🧰", section: "Testing", thr: 1,
      href: "/classes/electronics/learn-to-test.html",
      cond: "Pass all nine Learn to Test tasks with no safety errors" },
    { id: "tst-ff", name: "Probe Detective", emoji: "🔬", section: "Testing",
      href: "/classes/electronics/practise-testing.html",
      cond: "Find 8 of 10 faults first try in Practise Testing, with no safety errors" },
    { id: "cmp-th", name: "Threshold Hunter", emoji: "🌡️", section: "Comparators",
      href: "/classes/electronics/op-amp-comparator.html",
      cond: "Set VR1 for 4 of 5 target temperatures on your first try" },
    { id: "mono-ps", name: "Pulse Setter", emoji: "⏱️", section: "555 timers",
      href: "/classes/electronics/555-monostable.html",
      cond: "Pick stock R2 and C1 for 4 of 5 target pulse times on your first try" },
    /* Lesson 4 replaced the old page-unlock "Timer Tamer" (thy-555, 13 Oct 2026);
       pupils who earned it keep it in their saved progress, unlisted. */
    { id: "ast-tt", name: "Timer Tuner", emoji: "⏱️", section: "555 timers",
      href: "/classes/electronics/555-astable.html",
      cond: "Pick stock R1, R2 and C1 for 4 of 5 target flash rates on your first try" }
  ];

  /* Site audit 2027 (PLAN-ELEC): pages moved, so ticked challenges and finished pages, which are saved by page
     address, are copied to the new address before the engine loads. Copies only, never deletes, so undoing the
     release is safe. Each entry: old path -> new path, and the challenge ids that moved (null = all of them).
     A split page also carries its share of the theory self-check (RAG), which is saved by row number. */
  var MOVES = [
    { from: "/classes/electronics/theory/transistor-switching-circuits.html",
      to: "/classes/electronics/transistor-switching.html", ids: null },
    { from: "/classes/electronics/theory/resistor-circuits.html",
      to: "/classes/electronics/voltage-dividers.html", ids: ["fillin-2", "cloze-2", "quiz"] },
    { from: "/classes/electronics/theory/resistor-circuits.html",
      to: "/classes/electronics/resistor-networks.html", ids: ["fillin-1", "cloze-1", "quiz"] },
    { from: "/classes/electronics/theory/quantities-and-calculations.html",
      to: "/classes/electronics/quantities.html", ids: null },
    { from: "/classes/electronics/theory/components-and-devices.html",
      to: "/classes/electronics/magnetism-and-relays.html", ids: ["cloze-1"] },
    /* 5b, 17 Dec 2026: the page itself is gone; its symbols, quiz and check are on Symbols and pin-outs */
    { from: "/classes/electronics/theory/components-and-devices.html",
      to: "/classes/electronics/symbols.html", ids: null },
    { from: "/classes/electronics/theory/signals-and-capacitors.html",
      to: "/classes/electronics/signals-and-capacitors.html", ids: null },
    { from: "/classes/electronics/theory/logic-and-ics.html",
      to: "/classes/electronics/logic-gates.html", ids: ["cloze-1"] },
    /* final steps, 18 Dec 2026: colour codes moved from the Toolbox page into Unit 1; boards went to Wiring and soldering */
    { from: "/classes/electronics/construction.html",
      to: "/classes/electronics/resistor-codes.html", ids: ["fillin-1", "cloze-1", "quiz"] }
  ];
  var RAG_MOVES = [ { from: "el-thy-rc-rag", row: 1, to: "el-thy-dv-rag", newRow: 0 },
                    { from: "el-thy-rc-rag", row: 0, to: "el-thy-rn-rag", newRow: 0 },
                    { from: "el-thy-cd-rag", row: 0, to: "el-thy-mr-rag", newRow: 2 },
                    { from: "el-thy-cd-rag", row: 1, to: "el-thy-cs-rag", newRow: 0 },
                    { from: "el-thy-li-rag", row: 0, to: "el-thy-lg-rag", newRow: 0 },
                    { from: "el-thy-li-rag", row: 1, to: "el-thy-ic-rag", newRow: 0 },
                    { from: "el-thy-li-rag", row: 2, to: "el-thy-ic-rag", newRow: 1 },
                    /* unit 5: theory/logic-and-ics removed; Lessons 3 and 4 split into Learn + Build and test */
                    { from: "el-thy-ic-rag", row: 0, to: "el-cmp2-rag", newRow: 3 },
                    { from: "el-thy-ic-rag", row: 0, to: "el-mono3-rag", newRow: 2 },
                    { from: "el-thy-ic-rag", row: 0, to: "el-ast4-rag", newRow: 2 },
                    { from: "el-thy-ic-rag", row: 1, to: "el-mono3-rag", newRow: 1 },
                    { from: "el-thy-ic-rag", row: 1, to: "el-ast4-rag", newRow: 1 },
                    { from: "el-mono3-rag", row: 4, to: "el-mono3b-rag", newRow: 0 },
                    { from: "el-mono3-rag", row: 5, to: "el-mono3b-rag", newRow: 1 },
                    { from: "el-mono3-rag", row: 6, to: "el-mono3b-rag", newRow: 2 },
                    { from: "el-mono3-rag", row: 7, to: "el-mono3b-rag", newRow: 3 },
                    { from: "el-ast4-rag", row: 4, to: "el-ast4b-rag", newRow: 0 },
                    { from: "el-ast4-rag", row: 5, to: "el-ast4b-rag", newRow: 1 },
                    { from: "el-ast4-rag", row: 6, to: "el-ast4b-rag", newRow: 2 },
                    /* Toolbox 4b: construction.html split; it keeps rows 0-3 under its own key */
                    { from: "el-con-rag", row: 4, to: "el-wire-rag", newRow: 0 },
                    { from: "el-con-rag", row: 5, to: "el-wire-rag", newRow: 1 },
                    { from: "el-con-rag", row: 6, to: "el-lay-rag", newRow: 0 },
                    /* final steps: the boards row (3) moved to Wiring and soldering */
                    { from: "el-con-rag", row: 3, to: "el-wire-rag", newRow: 3 } ];
  (function migrateMoves() {
    var KEY = "progress-electronics-v1", raw, data, changed = false;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { return; }
    if (raw) {
      try { data = JSON.parse(raw); } catch (e) { data = null; }
    }
    if (data && typeof data === "object") {
      data.challenges = data.challenges || {};
      data.pageDone = data.pageDone || {};
      MOVES.forEach(function (m) {
        var moved = 0, wanted = m.ids ? m.ids.length : 0;
        Object.keys(data.challenges).forEach(function (k) {
          if (k.indexOf(m.from + "::") !== 0 || !data.challenges[k]) { return; }
          var id = k.slice(m.from.length + 2);
          if (m.ids && m.ids.indexOf(id) < 0) { return; }
          moved++;
          var nk = m.to + "::" + id;
          if (!data.challenges[nk]) { data.challenges[nk] = true; changed = true; }
        });
        var done = m.ids ? moved >= wanted : !!data.pageDone[m.from];
        if (done && !data.pageDone[m.to]) { data.pageDone[m.to] = true; changed = true; }
      });
      if (changed) { try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
    }
    RAG_MOVES.forEach(function (r) {
      try {
        var old = JSON.parse(window.localStorage.getItem(r.from) || "null");
        var cur = JSON.parse(window.localStorage.getItem(r.to) || "null") || {};
        if (old && old[r.row] && !cur[r.newRow]) {
          cur[r.newRow] = old[r.row];
          window.localStorage.setItem(r.to, JSON.stringify(cur));
        }
      } catch (e) {}
    });
  })();

  var ALL_TOPIC_IDS = TOPIC.filter(function (t) { return !t.retired; }).map(function (t) { return t.id; });
  var THEORY_IDS = TOPIC.filter(function (t) { return t.section === "Theory"; })
    .map(function (t) { return t.id; });

  function normPath(p) {
    try { p = decodeURIComponent(p); } catch (e) {}
    return p.replace(/\/+$/, "") || p;
  }
  var CHALLENGE_PAGES = TOPIC.map(function (t) { return normPath(t.href); });
  function allUnlocked(b, ids) {
    return ids.every(function (id) { return b[id] && b[id].unlocked; });
  }

  var ACH = [
    { id: "ach-theory", name: "Theory Triumph", emoji: "🎓",
      cond: "Master all six Theory topics",
      test: function (b) { return allUnlocked(b, THEORY_IDS); } },
    { id: "ach-practical", name: "Workshop Ready", emoji: "🛠️",
      cond: "Earn Solder Master, Bench Tester and Probe Detective",
      test: function (b) { return allUnlocked(b, ["con-cc", "tst-lt", "tst-ff"]); } },
    { id: "ach-full", name: "Circuit Master", emoji: "🏆",
      cond: "Unlock every topic badge",
      test: function (b) { return allUnlocked(b, ALL_TOPIC_IDS); } },
    { id: "ach-perfect", name: "Flawless", emoji: "⚡",
      cond: "Get full marks on any interactive",
      test: function (b) {
        return TOPIC.some(function (t) {
          var s = b[t.id]; return s && s.max > 0 && s.best >= s.max;
        });
      } },
    { id: "ach-explorer", name: "Tinkerer", emoji: "🧪",
      cond: "Open every interactive at least once",
      test: function (b) {
        return TOPIC.every(function (t) { var s = b[t.id]; return s && s.seen; });
      } },
    { id: "ach-curious", name: "Page Perfect", emoji: "🧩",
      cond: "Finish every challenge on a page",
      test: function (b, data) {
        return !!data && !!data.pageDone && Object.keys(data.pageDone).length >= 1;
      } },
    { id: "ach-scholar", name: "Completionist", emoji: "📚",
      cond: "Finish every challenge on every page",
      test: function (b, data) {
        return !!data && !!data.pageDone &&
          CHALLENGE_PAGES.every(function (pk) { return data.pageDone[pk]; });
      } }
  ];

  /* The past-paper practice pages and the question tool (December 2026). Kept apart from TOPIC so the older
     achievements ("Unlock every topic badge", "Open every interactive") ask for the same pages as before. */
  var PRACTICE = [
    { id: "elx-rn-p", name: "Resistor networks and power: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/resistor-networks-practice.html",
      cond: "Finish the gap-fill on Resistor networks and power practice" },
    { id: "elx-ds-p", name: "Voltage dividers and transistor switching: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/dividers-and-switching-practice.html",
      cond: "Finish the gap-fill on Voltage dividers and transistor switching practice" },
    { id: "elx-sig-p", name: "Oscilloscope traces and signals: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/signals-practice.html",
      cond: "Finish the gap-fill on Oscilloscope traces and signals practice" },
    { id: "elx-lg-p", name: "Logic gates and truth tables: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/logic-practice.html",
      cond: "Finish the gap-fill on Logic gates and truth tables practice" },
    { id: "elx-bd-p", name: "Block diagrams: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/block-diagrams-practice.html",
      cond: "Finish the gap-fill on Block diagrams practice" },
    { id: "elx-cmp-p", name: "The comparator: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/op-amp-comparator-practice.html",
      cond: "Finish the gap-fill on The comparator practice" },
    { id: "elx-sym-p", name: "Component symbols and functions: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/symbols-practice.html",
      cond: "Finish the gap-fill on Component symbols and functions practice" },
    { id: "elx-rc-p", name: "Resistor colour codes and tolerance: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/resistor-codes-practice.html",
      cond: "Finish the gap-fill on Resistor colour codes and tolerance practice" },
    { id: "elx-sim-p", name: "Simulation, faults and pre-power-up checks: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/simulation-practice.html",
      cond: "Finish the gap-fill on Simulation, faults and pre-power-up checks practice" },
    { id: "elx-te-p", name: "Multimeter, logic probe and continuity: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/test-equipment-practice.html",
      cond: "Finish the gap-fill on Multimeter, logic probe and continuity practice" },
    { id: "elx-ws-p", name: "Wiring, cables and soldering safety: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/wiring-and-soldering-practice.html",
      cond: "Finish the gap-fill on Wiring, cables and soldering safety practice" },
    { id: "elx-ld-p", name: "Layout diagrams and circuit diagrams: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/layout-diagrams-practice.html",
      cond: "Finish the gap-fill on Layout diagrams and circuit diagrams practice" },
    { id: "elx-cost-p", name: "Costing a circuit: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/costing-practice.html",
      cond: "Finish the gap-fill on Costing a circuit practice" },
    { id: "elx-skc-p", name: "Calculations: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/skills-calculations-practice.html",
      cond: "Finish the gap-fill on Calculations practice" },
    { id: "elx-skd-p", name: "Describe and explain: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/skills-describe-explain-practice.html",
      cond: "Finish the gap-fill on Describe and explain practice" },
    { id: "elx-skf-p", name: "Fault finding and testing: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/skills-fault-finding-practice.html",
      cond: "Finish the gap-fill on Fault finding and testing practice" },
    { id: "elx-skg-p", name: "Graphs, tables and the data sheet: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/skills-data-practice.html",
      cond: "Finish the gap-fill on Graphs, tables and the data sheet practice" },
    { id: "elx-skdg-p", name: "Drawing and completing diagrams: practice done", section: "Practice pages", unlock: "page",
      href: "/classes/electronics/skills-diagrams-practice.html",
      cond: "Finish the gap-fill on Drawing and completing diagrams practice" },
    { id: "elec-qtool", name: "Question practice: a set finished", section: "Practice pages", thr: 1,
      href: "/classes/electronics/question-practice.html",
      cond: "Finish a set of questions in Electronics question practice" }
  ];

  /* practice pages, skills pages and the question tool (Progress.practiceTrophies, progress.js); guarded
     because a device can hold an older progress.js in its cache */
  var TROPHIES = !window.Progress.practiceTrophies ? [] : window.Progress.practiceTrophies({
    course: "National 5 Electronics",
    units: [
      { id: "design", name: "Circuit design", badges: ["elx-rn-p", "elx-ds-p", "elx-sig-p", "elx-cmp-p"] },
      { id: "simulation", name: "Circuit simulation", badges: ["elx-lg-p", "elx-bd-p", "elx-sim-p"] },
      { id: "construction", name: "Circuit construction", badges: ["elx-sym-p", "elx-rc-p", "elx-te-p", "elx-ws-p", "elx-ld-p", "elx-cost-p"] }
    ],
    skills: [
      { id: "calculations", name: "Calculations", badge: "elx-skc-p" },
      { id: "describe-explain", name: "Describe and explain", badge: "elx-skd-p" },
      { id: "fault-finding", name: "Fault finding and testing", badge: "elx-skf-p" },
      { id: "data", name: "Graphs, tables and the data sheet", badge: "elx-skg-p" },
      { id: "diagrams", name: "Drawing and completing diagrams", badge: "elx-skdg-p" }
    ],
    tool: "elec-qtool",
    milestones: [50, 200, 400],
    hasAType: true
  });

  /* points → rank ladder (workshop progression) */
  var RANKS = [
    { at: 0,   name: "Trainee" },
    { at: 60,  name: "Apprentice" },
    { at: 160, name: "Technician" },
    { at: 300, name: "Engineer" },
    { at: 480, name: "Chief Engineer" }
  ];

  window.Progress.init({
    ns: "electronics",
    hubTitle: "Electronics badges",
    plain: true,
    threshold: 0.8,
    /* one-time, lossless copy of the legacy key on first load (Phase 1 shim) */
    migrateFrom: "el-progress-v1",
    topic: TOPIC.concat(PRACTICE),
    ach: ACH.concat(TROPHIES),
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
