/* ============================================================
   S3 & N5 Physics — progress config for the shared engine.
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/s3-n5-physics.js" defer></script>
   Topic badges use unlock:"page" (challenge-based pages, no scored flagship).
   Behind content: only LIVE, instrumented pages get a badge — pages are
   added here as they are migrated onto the engine (rolling out across S3
   Physics, starting with Electricity 1).
   ============================================================ */
/* DRAFT round 4: plain badge names (D37). Ids and saved keys unchanged. List: site-audit-2027/drafts/BADGE-NAMES.md */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/s3-n5-physics.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "elec1a", name: "Electricity 1 Part A, Symbols and meters: done", emoji: "🔌", section: "Electricity", unlock: "page",
      href: "/classes/s3-n5-physics/electricity-1/circuits-symbols-meters.html",
      cond: "Finish every challenge in Electricity 1 · Part A" },
    { id: "elec1b", name: "Electricity 1 Part B, Resistance and Ohm's law: done", emoji: "🎚️", section: "Electricity", unlock: "page",
      href: "/classes/s3-n5-physics/electricity-1/resistance-ohms-law.html",
      cond: "Finish every challenge in Electricity 1 · Part B" },
    { id: "elec1c", name: "Electricity 1 Part C, Combining resistors: done", emoji: "🧮", section: "Electricity", unlock: "page",
      href: "/classes/s3-n5-physics/electricity-1/combining-resistors.html",
      cond: "Finish every challenge in Electricity 1 · Part C" },
    { id: "elec1-test-a", name: "Electricity 1 Practice Test A: 80% or more", emoji: "📝", section: "Electricity",
      href: "/classes/s3-n5-physics/electricity-1/practice-test-a.html",
      cond: "Score 80% or more on Electricity 1 Practice Test A" },
    { id: "elec1-test-b", name: "Electricity 1 Practice Test B: 80% or more", emoji: "📋", section: "Electricity",
      href: "/classes/s3-n5-physics/electricity-1/practice-test-b.html",
      cond: "Score 80% or more on Electricity 1 Practice Test B" },
    { id: "elec1-graphs", name: "Electricity 1 graphing practice: done", emoji: "📈", section: "Electricity",
      unlock: "page",
      href: "/classes/s3-n5-physics/electricity-1/graphing-practice.html",
      cond: "Work through the Electricity 1 graphing practice" },
    /* earlier badges: the Part B and C pages were split into one learn page per lesson (1 Dec 2026) */
    { id: "space-b", name: "Space Part B, old page: done", emoji: "🚀", section: "Space", unlock: "page", retired: true,
      href: "/classes/s3-physics/space/space-exploration.html",
      cond: "Finished every challenge on the old Space · Part B page" },
    { id: "space-c", name: "Space Part C, old page: done", emoji: "🔭", section: "Space", unlock: "page", retired: true,
      href: "/classes/s3-physics/space/cosmology.html",
      cond: "Finished every challenge on the old Space · Part C page" },
    { id: "space-learn-l1", name: "L1 Our place in space: learn page done", emoji: "🌌", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l1-our-place-in-space.html",
      cond: "Finish every challenge on the L1 Our place in space learn page" },
    { id: "space-learn-l2", name: "L2 Mass and weight: learn page done", emoji: "⚖️", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l2-mass-and-weight.html",
      cond: "Finish every challenge on the L2 Mass and weight learn page" },
    { id: "space-learn-l3", name: "L3 Space exploration and the ISS: learn page done", emoji: "👩‍🚀", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l3-space-exploration.html",
      cond: "Finish every challenge on the L3 Space exploration and the ISS learn page" },
    { id: "space-learn-l4", name: "L4 Getting around in space: learn page done", emoji: "🪐", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l4-getting-around.html",
      cond: "Finish every challenge on the L4 Getting around in space learn page" },
    { id: "space-learn-l5", name: "L5 Satellites: learn page done", emoji: "🛰️", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l5-satellites.html",
      cond: "Finish every challenge on the L5 Satellites learn page" },
    { id: "space-learn-l6", name: "L6 Forces on rockets: learn page done", emoji: "🔥", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l6-forces-on-rockets.html",
      cond: "Finish every challenge on the L6 Forces on rockets learn page" },
    { id: "space-learn-l7", name: "L7 The Big Bang: learn page done", emoji: "🎆", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l7-big-bang.html",
      cond: "Finish every challenge on the L7 The Big Bang learn page" },
    { id: "space-learn-l8", name: "L8 Spectra: learn page done", emoji: "🔬", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l8-spectra.html",
      cond: "Finish every challenge on the L8 Spectra learn page" },
    { id: "space-learn-l9", name: "L9 Light-years: learn page done", emoji: "📏", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l9-light-years.html",
      cond: "Finish every challenge on the L9 Light years learn page" },
    { id: "space-learn-l10", name: "L10 Telescopes: learn page done", emoji: "📡", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l10-telescopes.html",
      cond: "Finish every challenge on the L10 Telescopes learn page" },
    { id: "space-l1", name: "L1 Our place in space: practice done", emoji: "🌌", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l1-our-place-in-space-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Our place in space practice" },
    { id: "space-l2", name: "L2 Mass and weight: practice done", emoji: "⚖️", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l2-mass-and-weight-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Mass and weight practice" },
    { id: "space-l3", name: "L3 Space exploration and the ISS: practice done", emoji: "🧑‍🚀", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l3-space-exploration-practice.html",
      cond: "Finish the gap-fill on Space exploration practice" },
    { id: "space-l4", name: "L4 Getting around in space: practice done", emoji: "🌀", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l4-getting-around-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Getting around in space practice" },
    { id: "space-l5", name: "L5 Satellites: practice done", emoji: "🛰️", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l5-satellites-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Satellites practice" },
    { id: "space-l6", name: "L6 Forces on rockets: practice done", emoji: "🚀", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l6-forces-on-rockets-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Forces on rockets practice" },
    { id: "space-l9", name: "L9 Light-years: practice done", emoji: "✨", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l9-light-years-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Light-years practice" },
    { id: "space-l7", name: "L7 The Big Bang: practice done", emoji: "💥", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l7-big-bang-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on The Big Bang practice" },
    { id: "space-l8", name: "L8 Spectra: practice done", emoji: "🌈", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l8-spectra-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Spectra practice" },
    { id: "space-l10", name: "L10 Telescopes: practice done", emoji: "🔭", section: "Space", unlock: "page",
      href: "/classes/s3-n5-physics/space/l10-telescopes-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Telescopes practice" }
  ];

  var ALL_IDS = TOPIC.map(function (t) { return t.id; });
  function anyUnlocked(b, ids) {
    return ids.some(function (id) { return b[id] && b[id].unlocked; });
  }

  var ACH = [
    { id: "ach-start", name: "First badge", emoji: "🚀",
      cond: "Earn your first badge",
      test: function (b) { return anyUnlocked(b, ALL_IDS); } },
    { id: "ach-streak", name: "3 right in a row", emoji: "🔥",
      cond: "Reach a 3-challenge streak",
      test: function (b, data) { return !!data && (data.bestStreak || 0) >= 3; } }
  ];

  /* points → rank ladder (S3 physics progression) */
  var RANKS = [
    { at: 0,   name: "Level 1" },
    { at: 60,  name: "Level 2" },
    { at: 150, name: "Level 3" },
    { at: 300, name: "Level 4" }
  ];

  window.Progress.init({
    ns: "s3-physics",
    /* the pages moved from /classes/s3-physics/ on 20 Dec 2026: saved ticks follow them */
    pathAliases: [
      ["/classes/s3-physics/electricity1", "/classes/s3-n5-physics/electricity-1"],
      ["/classes/s3-physics/", "/classes/s3-n5-physics/"]
    ],
    hubTitle: "S3 & N5 Physics badges",
    plain: true,   /* DRAFT round 4 (D35, D37): text, no emoji */
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH,
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
