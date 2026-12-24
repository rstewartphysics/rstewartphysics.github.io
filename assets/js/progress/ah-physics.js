/* ============================================================
   Advanced Higher Physics — progress config for the shared engine.
   Supplies the badge registry, storage namespace and rank ladder
   to assets/js/progress.js (window.Progress).
   Loaded AFTER progress.js:
     <script src="/assets/js/progress.js" defer></script>
     <script src="/assets/js/progress/ah-physics.js" defer></script>
   First entries are the Simple Harmonic Motion practice-test pair.
   Practice tests are scored, not page-completed, so they carry no
   unlock:"page" — the page calls Progress.record() and the badge
   unlocks at 80%. Topic-page badges join them as those pages are
   built, using the deck letter as the id (ah-d-shm, ah-o-polar…),
   so hub, decks, slides index and badges all line up.
   ============================================================ */
(function () {
  "use strict";
  if (!window.Progress) {
    if (window.console && console.warn) { console.warn("progress/ah-physics.js: load progress.js first"); }
    return;
  }

  var TOPIC = [
    { id: "ah-shm-test-a", name: "Simple Harmonic Motion Practice Test A: 80% or more", emoji: "📝", section: "Quanta & Waves",
      href: "/classes/adv/practice-tests/shm-simple-harmonic-motion-a.html",
      cond: "Score 80% or more on Simple Harmonic Motion Practice Test A" },
    { id: "ah-shm-test-b", name: "Simple Harmonic Motion Practice Test B: 80% or more", emoji: "🌀", section: "Quanta & Waves",
      href: "/classes/adv/practice-tests/shm-simple-harmonic-motion-b.html",
      cond: "Score 80% or more on Simple Harmonic Motion Practice Test B" },
    { id: "ah-stellar-test-a", name: "Stellar Physics Practice Test A: 80% or more", emoji: "🔭", section: "Rotational Motion & Astrophysics",
      href: "/classes/adv/practice-tests/stellar-physics-a.html",
      cond: "Score 80% or more on Stellar Physics Practice Test A" },
    { id: "ah-stellar-test-b", name: "Stellar Physics Practice Test B: 80% or more", emoji: "🌟", section: "Rotational Motion & Astrophysics",
      href: "/classes/adv/practice-tests/stellar-physics-b.html",
      cond: "Score 80% or more on Stellar Physics Practice Test B" },
    // Practice pages (rule 99): AH has no multiple choice, so the gap-fill earns the badge
    { id: "ah-mf1p", name: "j Magnetism and field patterns: practice done", emoji: "🧲", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/magnetic-fields-practice-1.html",
      cond: "Finish the gap-fill on Magnetism and field patterns practice" },
    { id: "ah-mf2p", name: "j Wires in a magnetic field: practice done", emoji: "⚡", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/magnetic-fields-practice-2.html",
      cond: "Finish the gap-fill on Wires in a magnetic field practice" },
    { id: "ah-mf3p", name: "j Charged particles in a magnetic field: practice done", emoji: "🌀", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/magnetic-fields-practice-3.html",
      cond: "Finish the gap-fill on Charged particles in a magnetic field practice" },
    { id: "ah-pfsp", name: "k Particles from space: practice done", emoji: "🌌", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/particles-from-space-practice.html",
      cond: "Finish the gap-fill on Particles from space practice" },
    { id: "ah-wv1p", name: "m Travelling waves: practice done", emoji: "🌊", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/waves-practice-1.html",
      cond: "Finish the gap-fill on Travelling waves practice" },
    { id: "ah-wv2p", name: "m Stationary waves: practice done", emoji: "🎸", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/waves-practice-2.html",
      cond: "Finish the gap-fill on Stationary waves practice" },
    { id: "ah-qt1p", name: "p Light and atoms: practice done", emoji: "💡", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/quantum-practice-1.html",
      cond: "Finish the gap-fill on Light and atoms practice" },
    { id: "ah-qt2p", name: "p Waves and particles: practice done", emoji: "🔬", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/quantum-practice-2.html",
      cond: "Finish the gap-fill on Waves and particles practice" },
    { id: "ah-qt3p", name: "p Uncertainty and tunnelling: practice done", emoji: "🎲", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/quantum-practice-3.html",
      cond: "Finish the gap-fill on Uncertainty and tunnelling practice" },
    { id: "ah-cir1p", name: "l Capacitors: practice done", emoji: "🔋", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/circuits-practice-1.html",
      cond: "Finish the gap-fill on Capacitors practice" },
    { id: "ah-cir2p", name: "l Inductors: practice done", emoji: "🔁", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/circuits-practice-2.html",
      cond: "Finish the gap-fill on Inductors practice" },
    { id: "ah-kinp", name: "Kinematic relationships: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/kinematic-relationships-practice.html",
      cond: "Finish the gap-fill on Kinematic relationships practice" },
    { id: "ah-am1p", name: "Angular motion 1: rotation and centripetal force: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/angular-motion-practice-1.html",
      cond: "Finish the gap-fill on Angular motion 1: rotation and centripetal force practice" },
    { id: "ah-am2p", name: "Angular motion 2: conical pendulums and vertical circles: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/angular-motion-practice-2.html",
      cond: "Finish the gap-fill on Angular motion 2: conical pendulums and vertical circles practice" },
    { id: "ah-rd1p", name: "Rotational dynamics 1: torque and moment of inertia: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/rotational-dynamics-practice-1.html",
      cond: "Finish the gap-fill on Rotational dynamics 1: torque and moment of inertia practice" },
    { id: "ah-rd2p", name: "Rotational dynamics 2: angular momentum and rotational kinetic energy: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/rotational-dynamics-practice-2.html",
      cond: "Finish the gap-fill on Rotational dynamics 2: angular momentum and rotational kinetic energy practice" },
    { id: "ah-grav1p", name: "Gravitation 1: orbits and satellites: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/gravitation-practice-1.html",
      cond: "Finish the gap-fill on Gravitation 1: orbits and satellites practice" },
    { id: "ah-grav2p", name: "Gravitation 2: gravitational potential and escape velocity: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/gravitation-practice-2.html",
      cond: "Finish the gap-fill on Gravitation 2: gravitational potential and escape velocity practice" },
    { id: "ah-grp", name: "General relativity: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/general-relativity-practice.html",
      cond: "Finish the gap-fill on General relativity practice" },
    { id: "ah-sp1p", name: "Stellar physics 1: properties of stars: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/stellar-physics-practice-1.html",
      cond: "Finish the gap-fill on Stellar physics 1: properties of stars practice" },
    { id: "ah-sp2p", name: "Stellar physics 2: stellar evolution and the H-R diagram: practice done", section: "Rotational Motion & Astrophysics", unlock: "page",
      href: "/classes/adv/rotational-astrophysics/stellar-physics-practice-2.html",
      cond: "Finish the gap-fill on Stellar physics 2: stellar evolution and the H-R diagram practice" },
    { id: "ah-shm1p", name: "SHM 1: the equations of SHM: practice done", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/simple-harmonic-motion-practice-1.html",
      cond: "Finish the gap-fill on SHM 1: the equations of SHM practice" },
    { id: "ah-shm2p", name: "SHM 2: energy and damping: practice done", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/simple-harmonic-motion-practice-2.html",
      cond: "Finish the gap-fill on SHM 2: energy and damping practice" },
    { id: "ah-int1p", name: "Interference 1: division of wavefront: practice done", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/interference-practice-1.html",
      cond: "Finish the gap-fill on Interference 1: division of wavefront practice" },
    { id: "ah-int2p", name: "Interference 2: division of amplitude: practice done", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/interference-practice-2.html",
      cond: "Finish the gap-fill on Interference 2: division of amplitude practice" },
    { id: "ah-polp", name: "Polarisation: practice done", section: "Quanta & Waves", unlock: "page",
      href: "/classes/adv/quanta-waves/polarisation-practice.html",
      cond: "Finish the gap-fill on Polarisation practice" },
    { id: "ah-ef1p", name: "Electric fields 1: point charges: practice done", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/electric-fields-practice-1.html",
      cond: "Finish the gap-fill on Electric fields 1: point charges practice" },
    { id: "ah-ef2p", name: "Electric fields 2: uniform fields: practice done", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/electric-fields-practice-2.html",
      cond: "Finish the gap-fill on Electric fields 2: uniform fields practice" },
    { id: "ah-emrp", name: "Electromagnetic radiation: practice done", section: "Electromagnetism", unlock: "page",
      href: "/classes/adv/electromagnetism/electromagnetic-radiation-practice.html",
      cond: "Finish the gap-fill on Electromagnetic radiation practice" },
    { id: "ah-skuncp", name: "Uncertainties: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/uncertainties-practice.html",
      cond: "Finish the gap-fill on Uncertainties practice" },
    { id: "ah-skexpp", name: "Experiments, data and graphs: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/experiments-data-graphs-practice.html",
      cond: "Finish the gap-fill on Experiments, data and graphs practice" },
    { id: "ah-skopen1p", name: "Open-ended questions 1: rotational motion and astrophysics: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/open-ended-practice-1.html",
      cond: "Finish the gap-fill on Open-ended questions 1: rotational motion and astrophysics practice" },
    { id: "ah-skopen2p", name: "Open-ended questions 2: quanta, waves and electromagnetism: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/open-ended-practice-2.html",
      cond: "Finish the gap-fill on Open-ended questions 2: quanta, waves and electromagnetism practice" },
    { id: "ah-skopen3p", name: "Open-ended questions 3: experimental physics: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/open-ended-practice-3.html",
      cond: "Finish the gap-fill on Open-ended questions 3: experimental physics practice" },
    { id: "ah-skshow1p", name: "\"Show that\" questions 1: rotational motion and astrophysics: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/show-that-practice-1.html",
      cond: "Finish the gap-fill on \"Show that\" questions 1: rotational motion and astrophysics practice" },
    { id: "ah-skshow2p", name: "\"Show that\" questions 2: quanta and waves: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/show-that-practice-2.html",
      cond: "Finish the gap-fill on \"Show that\" questions 2: quanta and waves practice" },
    { id: "ah-skshow3p", name: "\"Show that\" questions 3: electromagnetism: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/show-that-practice-3.html",
      cond: "Finish the gap-fill on \"Show that\" questions 3: electromagnetism practice" },
    { id: "ah-skexpl1p", name: "\"Explain\" questions 1: rotational motion and astrophysics: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/explain-practice-1.html",
      cond: "Finish the gap-fill on \"Explain\" questions 1: rotational motion and astrophysics practice" },
    { id: "ah-skexpl2p", name: "\"Explain\" questions 2: quanta and waves: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/explain-practice-2.html",
      cond: "Finish the gap-fill on \"Explain\" questions 2: quanta and waves practice" },
    { id: "ah-skexpl3p", name: "\"Explain\" questions 3: electromagnetism: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/explain-practice-3.html",
      cond: "Finish the gap-fill on \"Explain\" questions 3: electromagnetism practice" },
    { id: "ah-skjust1p", name: "\"Must justify\" questions 1: rotational motion and astrophysics: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/must-justify-practice-1.html",
      cond: "Finish the gap-fill on \"Must justify\" questions 1: rotational motion and astrophysics practice" },
    { id: "ah-skjust2p", name: "\"Must justify\" questions 2: quanta and waves: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/must-justify-practice-2.html",
      cond: "Finish the gap-fill on \"Must justify\" questions 2: quanta and waves practice" },
    { id: "ah-skjust3p", name: "\"Must justify\" questions 3: electromagnetism: practice done", section: "Skills", unlock: "page",
      href: "/classes/adv/skills/must-justify-practice-3.html",
      cond: "Finish the gap-fill on \"Must justify\" questions 3: electromagnetism practice" },
    { id: "ah-qtool", name: "Question practice: a set finished", section: "Skills", thr: 1,
      href: "/classes/adv/question-practice.html",
      cond: "Finish a set of questions in Advanced Higher question practice" }
  ];

  var SHM_IDS = ["ah-shm-test-a", "ah-shm-test-b"];
  var STELLAR_IDS = ["ah-stellar-test-a", "ah-stellar-test-b"];
  function allUnlocked(b, ids) {
    return ids.every(function (id) { return b[id] && b[id].unlocked; });
  }

  var ACH = [
    { id: "ach-shm", name: "Simple Harmonic Motion: both practice tests", emoji: "🏆",
      cond: "Earn both Simple Harmonic Motion practice-test badges",
      test: function (b) { return allUnlocked(b, SHM_IDS); } },
    { id: "ach-stellar", name: "Stellar Physics: both practice tests", emoji: "🏆",
      cond: "Earn both Stellar Physics practice-test badges",
      test: function (b) { return allUnlocked(b, STELLAR_IDS); } },
    { id: "ach-streak", name: "6 right in a row", emoji: "🔥",
      cond: "Reach a 6-challenge streak",
      test: function (b, data) { return !!data && (data.bestStreak || 0) >= 6; } }
  ];

  /* practice pages, skills pages and the question tool (Progress.practiceTrophies, progress.js); guarded
     because a device can hold an older progress.js in its cache */
  var TROPHIES = !window.Progress.practiceTrophies ? [] : window.Progress.practiceTrophies({
    course: "Advanced Higher Physics",
    units: [
      { id: "rot", name: "Rotational Motion and Astrophysics", badges: ["ah-kinp", "ah-am1p", "ah-am2p", "ah-rd1p", "ah-rd2p", "ah-grav1p", "ah-grav2p", "ah-grp", "ah-sp1p", "ah-sp2p"] },
      { id: "qw", name: "Quanta and Waves", badges: ["ah-pfsp", "ah-wv1p", "ah-wv2p", "ah-qt1p", "ah-qt2p", "ah-qt3p", "ah-shm1p", "ah-shm2p", "ah-int1p", "ah-int2p", "ah-polp"] },
      { id: "em", name: "Electromagnetism", badges: ["ah-mf1p", "ah-mf2p", "ah-mf3p", "ah-cir1p", "ah-cir2p", "ah-ef1p", "ah-ef2p", "ah-emrp"] }
    ],
    skills: [
      { id: "skunc", name: "Uncertainties", badge: "ah-skuncp" },
      { id: "skexp", name: "Experiments, data and graphs", badge: "ah-skexpp" },
      { id: "skopen1", name: "Open-ended questions 1: rotational motion and astrophysics", badge: "ah-skopen1p" },
      { id: "skopen2", name: "Open-ended questions 2: quanta, waves and electromagnetism", badge: "ah-skopen2p" },
      { id: "skopen3", name: "Open-ended questions 3: experimental physics", badge: "ah-skopen3p" },
      { id: "skshow1", name: "\"Show that\" questions 1: rotational motion and astrophysics", badge: "ah-skshow1p" },
      { id: "skshow2", name: "\"Show that\" questions 2: quanta and waves", badge: "ah-skshow2p" },
      { id: "skshow3", name: "\"Show that\" questions 3: electromagnetism", badge: "ah-skshow3p" },
      { id: "skexpl1", name: "\"Explain\" questions 1: rotational motion and astrophysics", badge: "ah-skexpl1p" },
      { id: "skexpl2", name: "\"Explain\" questions 2: quanta and waves", badge: "ah-skexpl2p" },
      { id: "skexpl3", name: "\"Explain\" questions 3: electromagnetism", badge: "ah-skexpl3p" },
      { id: "skjust1", name: "\"Must justify\" questions 1: rotational motion and astrophysics", badge: "ah-skjust1p" },
      { id: "skjust2", name: "\"Must justify\" questions 2: quanta and waves", badge: "ah-skjust2p" },
      { id: "skjust3", name: "\"Must justify\" questions 3: electromagnetism", badge: "ah-skjust3p" }
    ],
    tool: "ah-qtool",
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
    ns: "ah-physics",
    hubTitle: "Advanced Higher Physics badges",
    plain: true,   /* site audit 2027, AH batch (D35, D37): text, no emoji. Ids and saved keys unchanged. DRAFT names: drafts/BADGE-NAMES-AH.md */
    threshold: 0.8,
    topic: TOPIC,
    ach: ACH.concat(TROPHIES),
    ranks: RANKS,
    points: { challenge: 10, badge: 25 }
  });
})();
