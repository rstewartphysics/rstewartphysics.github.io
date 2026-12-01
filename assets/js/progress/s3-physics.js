/* ============================================================
   S3 & N5 Physics — progress config for the shared engine.
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/s3-physics.js" defer></script>
   Topic badges use unlock:"page" (challenge-based pages, no scored flagship).
   Behind content: only LIVE, instrumented pages get a badge — pages are
   added here as they are migrated onto the engine (rolling out across S3
   Physics, starting with Electricity 1).
   ============================================================ */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/s3-physics.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "elec1a", name: "Symbols & Meters", emoji: "🔌", section: "Electricity", unlock: "page",
      href: "/classes/s3-physics/electricity1/circuits-symbols-meters.html",
      cond: "Finish every challenge in Electricity 1 · Part A" },
    { id: "elec1b", name: "Resistance & Ohm's Law", emoji: "🎚️", section: "Electricity", unlock: "page",
      href: "/classes/s3-physics/electricity1/resistance-ohms-law.html",
      cond: "Finish every challenge in Electricity 1 · Part B" },
    { id: "elec1c", name: "Combining Resistors", emoji: "🧮", section: "Electricity", unlock: "page",
      href: "/classes/s3-physics/electricity1/combining-resistors.html",
      cond: "Finish every challenge in Electricity 1 · Part C" },
    { id: "elec1-test-a", name: "Practice Test A", emoji: "📝", section: "Electricity",
      href: "/classes/s3-physics/electricity1/practice-test-a.html",
      cond: "Score 80% or more on Electricity 1 Practice Test A" },
    { id: "elec1-test-b", name: "Practice Test B", emoji: "📋", section: "Electricity",
      href: "/classes/s3-physics/electricity1/practice-test-b.html",
      cond: "Score 80% or more on Electricity 1 Practice Test B" },
    { id: "elec1-graphs", name: "Graph Plotter", emoji: "📈", section: "Electricity",
      unlock: "page",
      href: "/classes/s3-physics/electricity1/graphing-practice.html",
      cond: "Work through the Electricity 1 graphing practice" },
    /* earlier badges: the Part B and C pages were split into one learn page per lesson (1 Dec 2026) */
    { id: "space-b", name: "Space Exploration (earlier badge)", emoji: "🚀", section: "Space", unlock: "page", retired: true,
      href: "/classes/s3-physics/space/space-exploration.html",
      cond: "Finished every challenge on the old Space · Part B page" },
    { id: "space-c", name: "Cosmology (earlier badge)", emoji: "🔭", section: "Space", unlock: "page", retired: true,
      href: "/classes/s3-physics/space/cosmology.html",
      cond: "Finished every challenge on the old Space · Part C page" },
    { id: "space-learn-l1", name: "Star Mapper", emoji: "🌌", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l1-our-place-in-space.html",
      cond: "Finish every challenge on the L1 Our place in space learn page" },
    { id: "space-learn-l2", name: "Mass Master", emoji: "⚖️", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l2-mass-and-weight.html",
      cond: "Finish every challenge on the L2 Mass and weight learn page" },
    { id: "space-learn-l3", name: "Mission Planner", emoji: "👩‍🚀", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l3-space-exploration.html",
      cond: "Finish every challenge on the L3 Space exploration and the ISS learn page" },
    { id: "space-learn-l4", name: "Slingshot Pilot", emoji: "🪐", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l4-getting-around.html",
      cond: "Finish every challenge on the L4 Getting around in space learn page" },
    { id: "space-learn-l5", name: "Orbit Keeper", emoji: "🛰️", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l5-satellites.html",
      cond: "Finish every challenge on the L5 Satellites learn page" },
    { id: "space-learn-l6", name: "Rocket Scientist", emoji: "🔥", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l6-forces-on-rockets.html",
      cond: "Finish every challenge on the L6 Forces on rockets learn page" },
    { id: "space-learn-l7", name: "Origin Story", emoji: "🎆", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l7-big-bang.html",
      cond: "Finish every challenge on the L7 The Big Bang learn page" },
    { id: "space-learn-l8", name: "Line Spotter", emoji: "🔬", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l8-spectra.html",
      cond: "Finish every challenge on the L8 Spectra learn page" },
    { id: "space-learn-l9", name: "Distance Maker", emoji: "📏", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l9-light-years.html",
      cond: "Finish every challenge on the L9 Light years learn page" },
    { id: "space-learn-l10", name: "Sky Watcher", emoji: "📡", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l10-telescopes.html",
      cond: "Finish every challenge on the L10 Telescopes learn page" },
    { id: "space-l1", name: "Star Mapper", emoji: "🌌", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l1-our-place-in-space-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Our place in space practice" },
    { id: "space-l2", name: "Weigh-In", emoji: "⚖️", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l2-mass-and-weight-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Mass and weight practice" },
    { id: "space-l3", name: "Explorer", emoji: "🧑‍🚀", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l3-space-exploration-practice.html",
      cond: "Finish the gap-fill on Space exploration practice" },
    { id: "space-l4", name: "Slingshot", emoji: "🌀", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l4-getting-around-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Getting around in space practice" },
    { id: "space-l5", name: "In Orbit", emoji: "🛰️", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l5-satellites-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Satellites practice" },
    { id: "space-l6", name: "Lift-Off", emoji: "🚀", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l6-forces-on-rockets-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Forces on rockets practice" },
    { id: "space-l9", name: "Light Traveller", emoji: "✨", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l9-light-years-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Light-years practice" },
    { id: "space-l7", name: "Big Banger", emoji: "💥", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l7-big-bang-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on The Big Bang practice" },
    { id: "space-l8", name: "Barcode Reader", emoji: "🌈", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l8-spectra-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Spectra practice" },
    { id: "space-l10", name: "Stargazer", emoji: "🔭", section: "Space", unlock: "page",
      href: "/classes/s3-physics/space/l10-telescopes-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Telescopes practice" }
  ];

  var ALL_IDS = TOPIC.map(function (t) { return t.id; });
  function anyUnlocked(b, ids) {
    return ids.some(function (id) { return b[id] && b[id].unlocked; });
  }

  var ACH = [
    { id: "ach-start", name: "Getting Started", emoji: "🚀",
      cond: "Earn your first badge",
      test: function (b) { return anyUnlocked(b, ALL_IDS); } },
    { id: "ach-streak", name: "On a Roll", emoji: "🔥",
      cond: "Reach a 3-challenge streak",
      test: function (b, data) { return !!data && (data.bestStreak || 0) >= 3; } }
  ];

  /* points → rank ladder (S3 physics progression) */
  var RANKS = [
    { at: 0,   name: "Trainee" },
    { at: 60,  name: "Apprentice" },
    { at: 150, name: "Physicist" },
    { at: 300, name: "Master Physicist" }
  ];

  window.Progress.init({
    ns: "s3-physics",
    hubTitle: "S3 & N5 Physics badges",
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH,
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
