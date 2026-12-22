/* ============================================================
   National 5 Engineering Science — progress config for the shared engine.
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/eng-n5.js" defer></script>
   Topic badges use unlock:"page" (challenge-based pages, no scored flagship).
   Behind content: only LIVE, instrumented pages get a badge — coming-soon
   topics are added here as those pages are built and wired.
   ============================================================ */
/* Plain badge names (D37, teacher 13 Dec 2026). Ids and saved keys unchanged. List: site-audit-2027/drafts/BADGE-NAMES-ENG.md */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/eng-n5.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "eng-contexts", name: "1 The systems approach: questions done", emoji: "⚙️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/systems-questions.html",
      cond: "Finish the gap-fill on The systems approach questions" },
    { id: "eng-roles", name: "1 Engineering roles: questions done", emoji: "👷", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/engineering-roles-questions.html",
      cond: "Finish the gap-fill on Engineering roles and disciplines questions" },
    { id: "eng-impacts", name: "1 Impacts of engineering: questions done", emoji: "🌍", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/engineering-impacts-questions.html",
      cond: "Finish the gap-fill on Impacts of engineering questions" },
    { id: "eng-energy", name: "2 Energy and efficiency: questions done", emoji: "⚡", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/energy-questions.html",
      cond: "Finish the gap-fill on Energy and efficiency questions" },
    { id: "eng-d1p", name: "D1 Motion and mechanisms: practice done", emoji: "🔄", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/drive-systems/d1-motion-and-mechanisms-practice.html",
      cond: "Finish the gap-fill on D1 Motion and Mechanisms practice" },
    { id: "eng-d2p", name: "D2 Simple gear trains and idler gears: practice done", emoji: "⚙️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/drive-systems/d2-simple-gear-trains-and-idler-gears-practice.html",
      cond: "Finish the gap-fill on D2 Simple Gear Trains and Idler Gears practice" },
    { id: "eng-d3p", name: "D3 Output speed of gear trains: practice done", emoji: "🧮", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/drive-systems/d3-output-speed-of-gear-trains-practice.html",
      cond: "Finish the gap-fill on D3 Output Speed of Gear Trains practice" },
    { id: "eng-d4p", name: "D4 Compound gear trains, working backwards: practice done", emoji: "🔍", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/drive-systems/d4-compound-gear-trains-working-backwards-practice.html",
      cond: "Finish the gap-fill on D4 Compound Gear Trains: Working Backwards practice" },
    { id: "eng-d5p", name: "D5 Friction and efficiency in drive systems: practice done", emoji: "🛢️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/drive-systems/d5-friction-and-efficiency-in-drive-systems-practice.html",
      cond: "Finish the gap-fill on D5 Friction and Efficiency in Drive Systems practice" },
    { id: "eng-s1p", name: "S1 Forces and free body diagrams: practice done", emoji: "↕️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/structures/s1-forces-and-free-body-diagrams-practice.html",
      cond: "Finish the gap-fill on S1 Forces and Free Body Diagrams practice" },
    { id: "eng-s2p", name: "S2 The triangle of forces: practice done", emoji: "📐", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/structures/s2-the-triangle-of-forces-practice.html",
      cond: "Finish the gap-fill on S2 The Triangle of Forces practice" },
    { id: "eng-s3p", name: "S3 The principle of moments: practice done", emoji: "⚖️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/structures/s3-the-principle-of-moments-practice.html",
      cond: "Finish the gap-fill on S3 The Principle of Moments practice" },
    { id: "eng-s4p", name: "S4 Reaction forces on beams: practice done", emoji: "🌉", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/structures/s4-reaction-forces-on-beams-practice.html",
      cond: "Finish the gap-fill on S4 Reaction Forces on Beams practice" },
    { id: "eng-electronics", name: "3 Analogue electronics: questions done", emoji: "🔌", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/analogue-questions.html",
      cond: "Finish the gap-fill on Analogue electronics questions" },
    { id: "eng-control", name: "4 Digital electronics and control: questions done", emoji: "🤖", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/digital-questions.html",
      cond: "Finish the gap-fill on Digital electronics and control questions" },
    { id: "eng-pneumatics", name: "6 Pneumatics: questions done", emoji: "💨", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/pneumatics-questions.html",
      cond: "Finish the gap-fill on Pneumatics questions" },
    { id: "eng-structures", name: "7 Materials: questions done", emoji: "🏗️", section: "N5 Engineering", unlock: "page",
      href: "/classes/n5-engineering/materials-questions.html",
      cond: "Finish the gap-fill on Materials questions" },
    /* retired 22 Dec 2026 (pare-back: their tasks left the site); kept for pupils who earned them */
    { id: "eng-programmable", name: "4b Programmable control: every challenge done", emoji: "🤖", section: "N5 Engineering", unlock: "page", retired: true,
      href: "/classes/n5-engineering/digital-questions.html#b4b-l1",
      cond: "Earned on the old Programmable Control page" },
    { id: "eng-assignment", name: "8 Assignment: every challenge done", emoji: "📋", section: "N5 Engineering", unlock: "page", retired: true,
      href: "/classes/n5-engineering-assignment-prep.html",
      cond: "Earned on the old assignment page" }
  ];

  var ALL_IDS = TOPIC.map(function (t) { return t.id; });
  function anyUnlocked(b, ids) {
    return ids.some(function (id) { return b[id] && b[id].unlocked; });
  }

  var ACH = [
    { id: "ach-start", name: "First badge", emoji: "🚀",
      cond: "Earn your first badge",
      test: function (b) { return anyUnlocked(b, ALL_IDS); } },
    { id: "ach-streak", name: "4 right in a row", emoji: "🔥",
      cond: "Reach a 4-challenge streak",
      test: function (b, data) { return !!data && (data.bestStreak || 0) >= 4; } }
  ];

  /* points → rank ladder (engineering progression) */
  var RANKS = [
    { at: 0,   name: "Level 1" },
    { at: 30,  name: "Level 2" },
    { at: 90,  name: "Level 3" },
    { at: 180, name: "Level 4" }
  ];

  window.Progress.init({
    plain: true,   /* Engineering batch A (D35, D37): text, no emoji. Ids and saved keys unchanged. */
    ns: "eng-n5",
    hubTitle: "N5 Engineering badges",
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH,
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
