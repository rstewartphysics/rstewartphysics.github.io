/* ============================================================
   S3 and N4 Engineering Science — progress config for the shared engine.
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/eng-s3.js" defer></script>
   Topic badges use unlock:"page" (challenge-based pages, no scored flagship).
   Behind content: only LIVE, instrumented pages get a badge — coming-soon
   topics are added here as those pages are built and wired.
   ============================================================ */
/* Plain badge names (D37, teacher 13 Dec 2026). Ids and saved keys unchanged. List: site-audit-2027/drafts/BADGE-NAMES-ENG.md */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/eng-s3.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "eng-what-engineer", name: "Contexts and Energy: every quick check done", emoji: "🧭", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/contexts-and-energy.html",
      cond: "Complete every quick check on Contexts and Energy" },
    { id: "eng-t1-test-a", name: "Contexts and Energy Practice Test A: 80% or more", emoji: "📝", section: "S3 and N4 Engineering",
      href: "/classes/s3-engineering/practice-test-a.html",
      cond: "Score 80% or more on Contexts and Energy Practice Test A" },
    { id: "eng-t1-test-b", name: "Contexts and Energy Practice Test B: 80% or more", emoji: "📋", section: "S3 and N4 Engineering",
      href: "/classes/s3-engineering/practice-test-b.html",
      cond: "Score 80% or more on Contexts and Energy Practice Test B" },
    { id: "eng-pneu-l1", name: "Pneumatics L1 practical: done", emoji: "💨", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/pneumatics/practical-1.html",
      cond: "Reach the Look back step of the Lesson 1 practical" },
    { id: "eng-pneu-l2", name: "Pneumatics L2 Port Patrol: 4 out of 5 or more", emoji: "📐", section: "S3 and N4 Engineering",
      href: "/classes/s3-engineering/pneumatics/lesson-2.html",
      cond: "Score 4 out of 5 in Port Patrol on Pneumatics Lesson 2" },
    { id: "eng-s3-contexts-pr", name: "Contexts and Energy: practice done", emoji: "⚡", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/contexts-and-energy-practice.html",
      cond: "Finish the gap-fill on Contexts and Energy practice" },
    { id: "eng-s3-pneu-pr", name: "Pneumatics: practice done", emoji: "🎯", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/pneumatics-practice.html",
      cond: "Finish the gap-fill on Pneumatics practice" },
    { id: "eng-s3-mech-pr", name: "Mechanisms: practice done", emoji: "⚙️", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/mechanisms-practice.html",
      cond: "Finish the gap-fill on Mechanisms practice" },
    { id: "eng-s3-elec-pr", name: "Electronics: practice done", emoji: "💡", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/electronics-practice.html",
      cond: "Finish the gap-fill on Electronics practice" },
    { id: "eng-s3-logic-pr", name: "Logic: practice done", emoji: "🔀", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/logic-practice.html",
      cond: "Finish the gap-fill on Logic practice" },
    { id: "eng-s3-control-pr", name: "Programmable Control: practice done", emoji: "🤖", section: "S3 and N4 Engineering", unlock: "page",
      href: "/classes/s3-engineering/computer-control-practice.html",
      cond: "Finish the gap-fill on Programmable Control practice" }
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
    ns: "eng-s3",
    hubTitle: "S3 and N4 Engineering badges",
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH,
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
