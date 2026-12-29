/* ============================================================
   Higher Physics — progress config for the shared engine.
   Supplies the badge registry, storage namespace and rank ladder
   to assets/js/progress.js (window.Progress).
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/higher-physics.js" defer></script>
   Topic badges use unlock:"page" — they earn themselves when every
   challenge on their page is complete (Higher pages have many small
   pass/fail challenges, not one scored flagship). Fresh start: no
   migrateFrom (the old per-page hp-*-beta- keys are left as-is).
   Electricity topic pages, plus the first Particles & Waves practice-test
   pair. Practice tests are scored, not page-completed, so they carry no
   unlock:"page" — the page calls Progress.record() and the badge unlocks at
   80%. The rest of the Dynamic Universe and Particles & Waves badges drop in
   here as those pages are built.
   ============================================================ */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/higher-physics.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "hp-cpr", name: "Current, p.d., power and resistance: topic page done", emoji: "⚡", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/current-pd-power-resistance.html",
      cond: "Finish every challenge on Current, p.d., power & resistance" },
    { id: "hp-emf", name: "Electrical sources and internal resistance: topic page done", emoji: "🔋", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/electrical-sources-internal-resistance.html",
      cond: "Finish every challenge on Electrical sources & internal resistance" },
    { id: "hp-cap", name: "Capacitors: topic page done", emoji: "🔌", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/capacitors.html",
      cond: "Finish every challenge on Capacitors" },
    { id: "hp-ac", name: "Monitoring and measuring a.c.: topic page done", emoji: "📈", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/monitoring-measuring-ac.html",
      cond: "Finish every challenge on Monitoring & measuring a.c." },
    { id: "hp-semi", name: "Conductors, semiconductors and p-n junctions: topic page done", emoji: "💎", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/semiconductors-pn-junctions.html",
      cond: "Finish every challenge on Conductors, semiconductors & p–n junctions" },
    { id: "hp-rel", name: "Relativity simulation: done", emoji: "⏳", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/relativity-simulation.html",
      cond: "Finish every challenge in the relativity simulation" },
    { id: "hp-srel", name: "Special relativity: topic page done", emoji: "🚀", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/special-relativity.html",
      cond: "Finish every challenge on the Special relativity topic page" },
    { id: "hp-hub", name: "Hubble simulation: done", emoji: "🌌", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/hubble-simulation.html",
      cond: "Finish every challenge in the Hubble simulation" },
    { id: "hp-eu1p", name: "Doppler effect: practice done", emoji: "🔊", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/expanding-universe-practice-1.html",
      cond: "Finish the gap-fill and get every multiple choice right on Doppler effect practice" },
    { id: "hp-eu2p", name: "Redshift and Hubble's law: practice done", emoji: "🔭", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/expanding-universe-practice-2.html",
      cond: "Finish the gap-fill and get every multiple choice right on Redshift and Hubble's law practice" },
    { id: "hp-eu3p", name: "Dark matter and dark energy: practice done", emoji: "🌑", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/expanding-universe-practice-3.html",
      cond: "Finish the gap-fill and get every multiple choice right on Dark matter and dark energy practice" },
    { id: "hp-eu4p", name: "Stellar temperature and the Big Bang: practice done", emoji: "⭐", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/expanding-universe-practice-4.html",
      cond: "Finish the gap-fill and get every multiple choice right on Stellar temperature and the Big Bang practice" },
    { id: "hp-mot1p", name: "Motion: equations, graphs and projectiles: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/motion-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Motion: equations, graphs and projectiles practice" },
    { id: "hp-for1p", name: "Forces: Newton's laws, lifts and slopes: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/forces-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Forces: Newton's laws, lifts and slopes practice" },
    { id: "hp-enp1p", name: "Energy and power: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/energy-power-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Energy and power practice" },
    { id: "hp-mom1p", name: "Collisions, explosions and impulse: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/momentum-impulse-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Collisions, explosions and impulse practice" },
    { id: "hp-grav1p", name: "Projectiles and satellites in free fall: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/gravitation-practice-1.html",
      cond: "Finish the gap-fill and get every multiple choice right on Projectiles and satellites in free fall practice" },
    { id: "hp-grav2p", name: "Newton's law of universal gravitation: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/gravitation-practice-2.html",
      cond: "Finish the gap-fill and get every multiple choice right on Newton's law of universal gravitation practice" },
    { id: "hp-grav3p", name: "Gravitation, field strength and exam questions: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/gravitation-practice-3.html",
      cond: "Finish the gap-fill and get every multiple choice right on Gravitation, field strength and exam questions practice" },
    { id: "hp-sr1p", name: "Frames and the speed of light: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/special-relativity-practice-1.html",
      cond: "Finish the gap-fill and get every multiple choice right on Frames and the speed of light practice" },
    { id: "hp-sr2p", name: "Time dilation: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/special-relativity-practice-2.html",
      cond: "Finish the gap-fill and get every multiple choice right on Time dilation practice" },
    { id: "hp-sr3p", name: "Length contraction and the exam: practice done", section: "Our Dynamic Universe", unlock: "page",
      href: "/classes/higher/dynamic-universe/special-relativity-practice-3.html",
      cond: "Finish the gap-fill and get every multiple choice right on Length contraction and the exam practice" },
    { id: "hp-focp-test-a", name: "Forces on Charged Particles Practice Test A: 80% or more", emoji: "📝", section: "Particles & Waves",
      href: "/classes/higher/practice-tests/pw6-forces-on-charged-particles-a.html",
      cond: "Score 80% or more on Forces on Charged Particles Practice Test A" },
    { id: "hp-focp-test-b", name: "Forces on Charged Particles Practice Test B: 80% or more", emoji: "🧲", section: "Particles & Waves",
      href: "/classes/higher/practice-tests/pw6-forces-on-charged-particles-b.html",
      cond: "Score 80% or more on Forces on Charged Particles Practice Test B" },
    { id: "hp-isl1p", name: "Irradiance and the inverse square law: practice done", emoji: "💡", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/inverse-square-law-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Irradiance and the inverse square law practice" },
    { id: "hp-ref1p", name: "Snell's law and refraction: practice done", emoji: "🔦", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/snells-law-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Snell's law and refraction practice" },
    { id: "hp-ref2p", name: "Critical angle and total internal reflection: practice done", emoji: "💎", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/critical-angle-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Critical angle and total internal reflection practice" },
    { id: "hp-ref3p", name: "Colour and dispersion: practice done", emoji: "🌈", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/dispersion-practice.html",
      cond: "Finish the gap-fill on Colour and dispersion practice" },
    { id: "hp-int1p", name: "Interference: practice done", emoji: "🌊", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/interference-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Interference practice" },
    { id: "hp-int2p", name: "Gratings: practice done", emoji: "🔴", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/gratings-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Gratings practice" },
    { id: "hp-focp1p", name: "Forces on charged particles: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/forces-on-charged-particles-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Forces on charged particles practice" },
    { id: "hp-spec1p", name: "Energy levels: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/energy-levels-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Energy levels practice" },
    { id: "hp-spec2p", name: "Spectra: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/spectra-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Spectra practice" },
    { id: "hp-phot1p", name: "Photoelectric effect: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/photoelectric-effect-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Photoelectric effect practice" },
    { id: "hp-phot2p", name: "Photoelectron energy: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/photoelectron-energy-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Photoelectron energy practice" },
    { id: "hp-nuc1p", name: "Nuclear reactions: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/nuclear-reactions-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Nuclear reactions practice" },
    { id: "hp-sm1p", name: "Matter particles: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/matter-particles-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Matter particles practice" },
    { id: "hp-sm2p", name: "Forces and antimatter: practice done", section: "Particles & Waves", unlock: "page",
      href: "/classes/higher/particles-waves/forces-antimatter-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Forces and antimatter practice" },
    { id: "hpskunc1p", name: "Uncertainties: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/uncertainties-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Uncertainties practice" },
    { id: "hpskexp1p", name: "Experiments, data and graphs 1: graphs and unfamiliar relationships: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/graphs-relationships-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Experiments, data and graphs 1: graphs and unfamiliar relationships practice" },
    { id: "hpskexp2p", name: "Experiments, data and graphs 2: describing and evaluating experiments: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/describing-experiments-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Experiments, data and graphs 2: describing and evaluating experiments practice" },
    { id: "hpskopen1p", name: "Open-ended questions: Our Dynamic Universe: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/open-ended-dynamic-universe-practice.html",
      cond: "Finish the gap-fill on Open-ended questions: Our Dynamic Universe practice" },
    { id: "hpskopen2p", name: "Open-ended questions: Particles and Waves, and Electricity: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/open-ended-particles-waves-electricity-practice.html",
      cond: "Finish the gap-fill on Open-ended questions: Particles and Waves, and Electricity practice" },
    { id: "hpskshow1p", name: "\"Show that\" questions: Our Dynamic Universe: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/show-that-dynamic-universe-practice.html",
      cond: "Finish the gap-fill on \"Show that\" questions: Our Dynamic Universe practice" },
    { id: "hpskshow2p", name: "\"Show that\" questions: Particles and Waves, and Electricity: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/show-that-particles-waves-electricity-practice.html",
      cond: "Finish the gap-fill on \"Show that\" questions: Particles and Waves, and Electricity practice" },
    { id: "hpskexpl1p", name: "\"Explain\" questions: Our Dynamic Universe: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/explain-dynamic-universe-practice.html",
      cond: "Finish the gap-fill on \"Explain\" questions: Our Dynamic Universe practice" },
    { id: "hpskexpl2p", name: "\"Explain\" questions: Particles and Waves: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/explain-particles-waves-practice.html",
      cond: "Finish the gap-fill on \"Explain\" questions: Particles and Waves practice" },
    { id: "hpskexpl3p", name: "\"Explain\" questions: Electricity: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/explain-electricity-practice.html",
      cond: "Finish the gap-fill on \"Explain\" questions: Electricity practice" },
    { id: "hpskjust1p", name: "\"Must justify\" questions: Our Dynamic Universe: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/must-justify-dynamic-universe-practice.html",
      cond: "Finish the gap-fill on \"Must justify\" questions: Our Dynamic Universe practice" },
    { id: "hpskjust2p", name: "\"Must justify\" questions: Particles and Waves: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/must-justify-particles-waves-practice.html",
      cond: "Finish the gap-fill on \"Must justify\" questions: Particles and Waves practice" },
    { id: "hpskjust3p", name: "\"Must justify\" questions: Electricity: practice done", section: "Skills", unlock: "page",
      href: "/classes/higher/skills/must-justify-electricity-practice.html",
      cond: "Finish the gap-fill on \"Must justify\" questions: Electricity practice" },
    { id: "hp-qtool", name: "Question practice: a set finished", section: "Skills", thr: 1,
      href: "/classes/higher/question-practice.html",
      cond: "Finish a set of questions in Higher question practice" },
    { id: "hp-ac1p", name: "Monitoring and measuring a.c.: practice done", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/monitoring-measuring-ac-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Monitoring and measuring a.c. practice" },
    { id: "hp-cpr1p", name: "Current, p.d., power and resistance: practice done", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/current-pd-power-resistance-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Current, p.d., power and resistance practice" },
    { id: "hp-emf1p", name: "Electrical sources and internal resistance: practice done", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/electrical-sources-internal-resistance-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Electrical sources and internal resistance practice" },
    { id: "hp-cap1p", name: "Capacitors: practice done", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/capacitors-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Capacitors practice" },
    { id: "hp-semi1p", name: "Conductors, semiconductors and p-n junctions: practice done", section: "Electricity", unlock: "page",
      href: "/classes/higher/electricity/semiconductors-pn-junctions-practice.html",
      cond: "Finish the gap-fill and get every multiple choice right on Conductors, semiconductors and p-n junctions practice" },
    { id: "hp-elec-test-a", name: "Electricity Practice Test A: 80% or more", emoji: "🧪", section: "Electricity",
      href: "/classes/higher/practice-tests/electricity-a.html",
      cond: "Score 80% or more on Electricity Practice Test A" },
    { id: "hp-elec-test-b", name: "Electricity Practice Test B: 80% or more", emoji: "🎯", section: "Electricity",
      href: "/classes/higher/practice-tests/electricity-b.html",
      cond: "Score 80% or more on Electricity Practice Test B" }
  ];

  /* topic pages only: the practice-page (…1p) and practice-test badges sit in the Electricity section
     but do not change what Electricity Expert and Curious Mind ask for */
  var ELEC_IDS = TOPIC.filter(function (t) { return t.section === "Electricity" && t.unlock === "page" && !/\dp$/.test(t.id); })
    .map(function (t) { return t.id; });
  function allUnlocked(b, ids) {
    return ids.every(function (id) { return b[id] && b[id].unlocked; });
  }
  function allSeen(b, ids) {
    return ids.every(function (id) { return b[id] && b[id].seen; });
  }

  var ACH = [
    { id: "ach-elec", name: "Electricity: every topic page done", emoji: "🏆",
      cond: "Earn every Electricity badge",
      test: function (b) { return allUnlocked(b, ELEC_IDS); } },
    { id: "ach-curious", name: "Electricity: every topic page opened", emoji: "🧭",
      cond: "Open every Electricity page",
      test: function (b) { return allSeen(b, ELEC_IDS); } },
    { id: "ach-streak", name: "6 right in a row", emoji: "🔥",
      cond: "Reach a 6-challenge streak",
      test: function (b, data) { return !!data && (data.bestStreak || 0) >= 6; } }
  ];

  /* practice pages, skills pages and the question tool (Progress.practiceTrophies, progress.js); guarded
     because a device can hold an older progress.js in its cache */
  var TROPHIES = !window.Progress.practiceTrophies ? [] : window.Progress.practiceTrophies({
    course: "Higher Physics",
    units: [
      { id: "odu", name: "Our Dynamic Universe", badges: ["hp-eu1p", "hp-eu2p", "hp-eu3p", "hp-eu4p", "hp-mot1p", "hp-for1p", "hp-enp1p", "hp-mom1p", "hp-grav1p", "hp-grav2p", "hp-grav3p", "hp-sr1p", "hp-sr2p", "hp-sr3p"] },
      { id: "pw", name: "Particles and Waves", badges: ["hp-isl1p", "hp-ref1p", "hp-ref2p", "hp-ref3p", "hp-int1p", "hp-int2p", "hp-focp1p", "hp-std1p", "hp-nuc1p", "hp-dual1p", "hp-spec1p"] },
      { id: "elec", name: "Electricity", badges: ["hp-ac1p", "hp-cpr1p", "hp-emf1p", "hp-cap1p", "hp-semi1p"] }
    ],
    skills: [
      { id: "unc1", name: "Uncertainties", badge: "hpskunc1p" },
      { id: "exp1", name: "Experiments, data and graphs 1: graphs and unfamiliar relationships", badge: "hpskexp1p" },
      { id: "exp2", name: "Experiments, data and graphs 2: describing and evaluating experiments", badge: "hpskexp2p" },
      { id: "open1", name: "Open-ended questions: Our Dynamic Universe", badge: "hpskopen1p" },
      { id: "open2", name: "Open-ended questions: Particles and Waves, and Electricity", badge: "hpskopen2p" },
      { id: "show1", name: "\"Show that\" questions: Our Dynamic Universe", badge: "hpskshow1p" },
      { id: "show2", name: "\"Show that\" questions: Particles and Waves, and Electricity", badge: "hpskshow2p" },
      { id: "expl1", name: "\"Explain\" questions: Our Dynamic Universe", badge: "hpskexpl1p" },
      { id: "expl2", name: "\"Explain\" questions: Particles and Waves", badge: "hpskexpl2p" },
      { id: "expl3", name: "\"Explain\" questions: Electricity", badge: "hpskexpl3p" },
      { id: "just1", name: "\"Must justify\" questions: Our Dynamic Universe", badge: "hpskjust1p" },
      { id: "just2", name: "\"Must justify\" questions: Particles and Waves", badge: "hpskjust2p" },
      { id: "just3", name: "\"Must justify\" questions: Electricity", badge: "hpskjust3p" }
    ],
    tool: "hp-qtool",
    milestones: [50, 200, 500, 1000],
    hasAType: true
  });

  /* points → rank ladder (academic progression) */
  var RANKS = [
    { at: 0,   name: "Level 1" },
    { at: 60,  name: "Level 2" },
    { at: 150, name: "Level 3" },
    { at: 260, name: "Level 4" },
    { at: 360, name: "Level 5" }
  ];

  window.Progress.init({
    ns: "higher-physics",
    hubTitle: "Higher Physics badges",
    plain: true,   /* site audit 2027, Higher batch (D35, D37): text, no emoji. Ids and saved keys unchanged. DRAFT names: drafts/BADGE-NAMES-HIGHER.md */
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH.concat(TROPHIES),
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
