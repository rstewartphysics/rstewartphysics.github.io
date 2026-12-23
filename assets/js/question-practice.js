/* ============================================================
   Question practice: the question tool, one page per course
   (tools/build-guides/practice-pages-job.md, sections 5 and 5a).

   The page is a shell written by tools/generators/practice-pages/tool_page.py. This file reads
   the course's data file (/assets/data/question-practice/<course>.json, written by the
   practice-page generator from the same specs as the practice pages) and draws everything:
   random question, sets sized by marks, marking, results, review my mistakes, practise similar,
   the ask-my-teacher list, the strengths map, the sheets panel, backup and restore.

   Two records, both on this device only:
     qp-<course>-v1        the tool's own detailed record (every question tried, the ask list)
     progress-<ns>-v1      the site's progress engine (window.Progress): points, streak, the
                           course's scored badge and the counters its trophies read

   Points count attempts, not marks (RS, 23 Dec 2026): a multiple choice question earns by being
   right, a written question earns for being attempted and self-marked whatever marks are given,
   and a question earns once. Self-given marks only feed the results and the strengths map: no trophy
   reads them either (facts(), below).
   ============================================================ */
(function () {
  "use strict";

  var app = document.getElementById("qpApp");
  if (!app) { return; }

  var COURSE = app.getAttribute("data-qp-course") || "course";
  var NAME = app.getAttribute("data-qp-name") || "";
  var DATA_URL = app.getAttribute("data-qp-data");
  var KEY = "qp-" + COURSE + "-v1";
  var PTS = {
    mc: Number(app.getAttribute("data-qp-points-mc")) || 2,
    written: Number(app.getAttribute("data-qp-points-written")) || 2
  };
  var LETTERS = ["A", "B", "C", "D", "E"];
  var SIZES = [10, 20, 40];
  var BANDS = [                       /* the pupil's own percentage, in grade bands */
    { at: 70, id: "top", label: "70% or more" },
    { at: 60, id: "mid", label: "60 to 69%" },
    { at: 50, id: "low", label: "50 to 59%" },
    { at: 0, id: "under", label: "under 50%" }
  ];
  var BAND_MIN_MARKS = 4;             /* a key area shows a band, or is "in the lowest band", only on this many marks tried */
  var APP_ID = "mrstewartphysics question practice";

  var live = document.getElementById("qpLive");
  var D = null, byId = {}, kaById = {}, unitById = {};
  var reportHref = "";
  var OFF_TEXT = "Saving is off in this browser, so your record will not be kept.";
  var rec = null, saveOff = false;
  var filt = { unit: "", ka: "", skill: "", type: "", a: false };
  var run = null;
  var sheetsOpen = false, sheetTab = 0;

  /* ---------- small helpers ---------- */
  function el(tag, props, kids) {
    var n = document.createElement(tag), k;
    if (props) {
      for (k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k) || props[k] == null || props[k] === false) { continue; }
        if (k === "class") { n.className = props[k]; }
        else if (k === "text") { n.textContent = props[k]; }
        else if (k === "html") { n.innerHTML = props[k]; }     /* only ever the generator's own HTML (feedback, lead, mi_note) */
        else if (k === "on") { for (var ev in props.on) { n.addEventListener(ev, props.on[ev]); } }
        else { n.setAttribute(k, props[k] === true ? "" : props[k]); }
      }
    }
    (kids || []).forEach(function (c) {
      if (c == null || c === false) { return; }
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }
  function btn(label, fn, cls, props) {
    var p = props || {};
    p.type = "button";
    p["class"] = "qp-btn" + (cls ? " " + cls : "");
    p.on = { click: fn };
    return el("button", p, [label]);
  }
  function today() { return new Date().toISOString().slice(0, 10); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function pct(got, max) { return max ? Math.round(got / max * 100) : 0; }
  function say(msg) { if (live) { live.textContent = ""; window.setTimeout(function () { live.textContent = msg; }, 30); } }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function P() { return window.Progress || null; }
  function wide() { return window.matchMedia("(min-width: 961px)").matches; }

  /* ---------- the tool's own record (private-mode safe) ---------- */
  function blank() { return { v: 1, q: {}, ask: [], deck: [], ka: {}, hadMistakes: false, cur: null }; }
  function tidy(r) {
    if (!r || typeof r !== "object" || !r.q || typeof r.q !== "object") { return blank(); }
    if (!Array.isArray(r.ask)) { r.ask = []; }
    if (!Array.isArray(r.deck)) { r.deck = []; }
    if (!r.ka || typeof r.ka !== "object" || Array.isArray(r.ka)) { r.ka = {}; }
    /* a damaged or hand-edited entry is dropped, never trusted */
    var num = function (v) { return typeof v === "number" && isFinite(v) && v >= 0; };
    Object.keys(r.q).forEach(function (id) {
      var e = r.q[id];
      if (!e || typeof e !== "object" || Array.isArray(e) || !num(e.n) || (e.n && (!num(e.got) || !num(e.max)))) { delete r.q[id]; }
    });
    Object.keys(r.ka).forEach(function (id) {
      if (!r.ka[id] || typeof r.ka[id] !== "object" || Array.isArray(r.ka[id])) { delete r.ka[id]; }
    });
    r.ask = r.ask.filter(function (id) { return typeof id === "string"; });
    r.deck = r.deck.filter(function (id) { return typeof id === "string"; });
    r.v = 1;
    return r;
  }
  /* the unfinished run, checked against the questions as they are now (ids, key areas and parts can change
     between visits); anything that does not fit is forgotten */
  function tidyRun(c) {
    if (!c || typeof c !== "object" || !Array.isArray(c.ids) || !c.ids.length) { return null; }
    if (!c.ids.every(function (id) { return typeof id === "string" && byId[id]; })) { return null; }
    if (typeof c.i !== "number" || c.i % 1 !== 0 || c.i < 0 || c.i >= c.ids.length) { return null; }
    if (!c.ans || typeof c.ans !== "object" || Array.isArray(c.ans)) { return null; }
    if (c.mode === "random") {
      if (!c.filt || typeof c.filt !== "object" || !pool(c.filt).length) { return null; }
    }
    var ok = Object.keys(c.ans).every(function (id) {
      var a = c.ans[id], it = byId[id];
      if (!a || typeof a !== "object" || Array.isArray(a) || !it) { return false; }
      if (it.type === "mc") { return a.first == null || LETTERS.indexOf(a.first) >= 0; }
      if (a.parts == null) { return true; }
      return Array.isArray(a.parts) && a.parts.length === partsOf(it).length &&
        a.parts.every(function (v, k) { return v === null || (typeof v === "number" && v % 1 === 0 && v >= 0 && v <= partsOf(it)[k].marks); });
    });
    c.review = false; c.over = false;
    return ok ? c : null;
  }
  function partsOf(it) { return it.parts && it.parts.length ? it.parts : [{ label: "whole question", marks: it.marks }]; }
  function loadRec() {
    try {
      var raw = window.localStorage.getItem(KEY);
      return raw ? tidy(JSON.parse(raw)) : blank();
    } catch (e) { saveOff = true; return blank(); }
  }
  function saveRec() {
    try { window.localStorage.setItem(KEY, JSON.stringify(rec)); }
    catch (e) { saveOff = true; warnOff(); }
  }
  /* saving can fail part-way (the device is full): say so on the question, not only on the start screen */
  function warnOff() {
    var box = document.getElementById("qpStatus");
    if (!saveOff || !box || app.querySelector(".qp-warn")) { return; }
    box.parentNode.insertBefore(el("p", { "class": "qp-warn", role: "status", text: OFF_TEXT }), box);
  }

  /* ---------- the pool ---------- */
  function tried(id) { return !!(rec.q[id] && rec.q[id].n); }
  /* a question whose key area has no page is filed under OTHER_NAME */
  var OTHER = "_other", OTHER_NAME = "Uncertainties and experiments";
  function kaOf(it) { return kaById[it.ka] ? it.ka : OTHER; }
  function matches(it, f) {
    if (f.unit && it.unit !== f.unit) { return false; }
    if (f.ka && kaOf(it) !== f.ka) { return false; }
    if (f.skill && (it.skills || []).indexOf(f.skill) < 0) { return false; }
    if (f.type && it.type !== f.type) { return false; }
    if (f.a && !it.a) { return false; }
    return true;
  }
  function pool(f) { return D.items.filter(function (it) { return matches(it, f || filt); }); }
  function marksOf(items) { return items.reduce(function (s, it) { return s + it.marks; }, 0); }
  function kaName(id) { return kaById[id] ? kaById[id].name : OTHER_NAME; }
  function mistakes() {
    return D.items.filter(function (it) { var r = rec.q[it.id]; return r && r.n && r.got < r.max; });
  }
  function askItems() { return rec.ask.map(function (id) { return byId[id]; }).filter(Boolean); }
  function kaStats(id, type) {
    var got = 0, max = 0, n = 0, total = 0;
    D.items.forEach(function (it) {
      if (kaOf(it) !== id || (type && it.type !== type)) { return; }
      total++;
      var r = rec.q[it.id];
      if (r && r.n) { got += r.got; max += r.max; n++; }
    });
    return { got: got, max: max, tried: n, total: total, pct: pct(got, max) };
  }
  function bandOf(p) {
    for (var i = 0; i < BANDS.length; i++) { if (p >= BANDS[i].at) { return BANDS[i]; } }
    return BANDS[BANDS.length - 1];
  }
  /* key areas that hold questions, in the data file's order, with any untagged questions last */
  function kaList() {
    var out = (D.key_areas || []).filter(function (k) { return kaStats(k.id).total > 0; });
    if (D.items.some(function (it) { return !kaById[it.ka]; })) { out.push({ id: OTHER, unit: "", name: OTHER_NAME }); }
    return out;
  }

  /* a set sized by marks: untried questions first, filled to the nearest whole question */
  function buildSet(items, target) {
    var fresh = shuffle(items.filter(function (it) { return !tried(it.id); }));
    var old = shuffle(items.filter(function (it) { return tried(it.id); }));
    var out = [], total = 0;
    fresh.concat(old).forEach(function (it) {
      if (total >= target) { return; }
      var over = total + it.marks - target;
      if (over <= 0 || over < target - total) { out.push(it); total += it.marks; }
    });
    if (!out.length && items.length) { out.push(fresh.concat(old)[0]); }
    /* multiple choice first, then written, as a paper runs */
    out.sort(function (a, b) { return (a.type === "mc" ? 0 : 1) - (b.type === "mc" ? 0 : 1); });
    return out.map(function (it) { return it.id; });
  }
  /* one random question: no repeat until every question that matches has been shown */
  function nextRandom(items) {
    var left = items.filter(function (it) { return rec.deck.indexOf(it.id) < 0; });
    var again = false;
    if (!left.length) {
      var ids = items.map(function (it) { return it.id; });
      rec.deck = rec.deck.filter(function (id) { return ids.indexOf(id) < 0; });
      left = items; again = true;
      /* not the one just shown, where there is a choice */
      if (run && left.length > 1) {
        var last = run.ids[run.ids.length - 1];
        left = left.filter(function (it) { return it.id !== last; });
      }
    }
    if (!left.length) { return null; }
    var it = left[Math.floor(Math.random() * left.length)];
    rec.deck.push(it.id);
    return { id: it.id, again: again };
  }

  /* ---------- the facts the trophies read (never "trophy earned": the config's tests decide) ----------
     No fact here depends on the size of a self-given mark (brief 5a: self-given marks never earn points,
     badges or trophies, so there is no reason to over-mark):
       - mistakes cleared: a multiple choice mistake clears by being got right; a written one is open from the
         attempt that dropped marks until it is tried and marked again, whatever marks are given then, and
         changing the marks inside one attempt never closes it (the list the pupil sees keeps the real marks);
       - band climb: read from the multiple choice questions of a key area only. */
  function openMistakes() {
    return D.items.filter(function (it) {
      var r = rec.q[it.id];
      return !!r && !!r.n && (it.type === "mc" ? r.got < r.max : !!r.open);
    });
  }
  function facts() {
    var p = P();
    if (openMistakes().length) { rec.hadMistakes = true; }
    else if (rec.hadMistakes && p && p.count) { p.count("qp-mistakes-cleared", 1, { to: true }); }
    var kas = kaList(), all = kas.length > 0;
    kas.forEach(function (k) {
      if (!kaStats(k.id).tried) { all = false; return; }
      var s = kaStats(k.id, "mc");
      if (!s.tried) { return; }
      var st = rec.ka[k.id] || (rec.ka[k.id] = {});
      if (s.max >= BAND_MIN_MARKS && s.pct < 50) { st.low = true; }
      if (st.low && s.pct >= 70 && p && p.count) { p.count("qp-band-climb", 1, { to: true }); }
    });
    if (all && p && p.count) { p.count("qp-ka-all", 1, { to: true }); }
  }

  /* an answer is in: update the record; points and counters once per question */
  function commit(it, a) {
    var p = P();
    var r = rec.q[it.id] || (rec.q[it.id] = { n: 0 });
    var firstEver = !r.n;
    if (!a.counted) {
      /* a written question tried again after marks were dropped: off the trophy's mistakes list, whatever is given now */
      if (it.type !== "mc" && r.open) { r.open = false; a.redo = true; }
      r.n += 1; a.counted = true;
    }
    if (it.type !== "mc" && !a.redo && a.got < it.marks) { r.open = true; }
    r.got = a.got; r.max = it.marks; r.at = today();
    if (it.type === "mc") { r.pick = a.first; } else { r.parts = a.parts.slice(); }
    if (firstEver && p && p.count) { p.count("qp-marks", it.marks); }
    if (it.type === "mc") {
      if (!a.pointed) {
        a.pointed = true;
        if (a.got === it.marks) {
          if (!r.pts && p) { r.pts = true; p.addPoints(PTS.mc, { streak: true }); }
        } else if (p) { p.miss(); }
      }
    } else if (!r.pts && p) {
      r.pts = true; p.addPoints(PTS.written, { streak: true });
    }
    facts();
    saveRun();
  }
  function saveRun() {
    rec.cur = run && !run.review && !run.over ? run : null;
    saveRec();
  }

  /* ---------- views ---------- */
  /* a report sent from a question says which question it is about */
  function reportAbout(ref) {
    var a = document.querySelector(".feedback-btn");
    if (!a) { return; }
    if (!reportHref) { reportHref = a.getAttribute("href"); }
    a.setAttribute("href", reportHref + (ref ? encodeURIComponent(": " + ref) : ""));
  }
  /* a long question looks complete when it ends at the edge of its box: say there is more, and go to it.
     On a phone the box is wider than the screen instead, so the cue is about swiping sideways. */
  function scrollCue(frame) {
    var more = btn("More below ↓", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      frame.scrollBy({ top: frame.clientHeight * 0.8, behavior: reduce ? "auto" : "smooth" });
    }, "qp-small", { id: "qpMore", tabindex: "-1", "aria-hidden": "true" });
    var hold = el("div", { "class": "qp-more", hidden: true }, [more]);
    var side = el("p", { "class": "qp-sideways", id: "qpSideways", hidden: true, text: "Swipe sideways to see the full width →" });
    frame.appendChild(hold);
    frame.insertBefore(side, frame.firstChild);
    function paint() {
      hold.hidden = !wide() || frame.scrollHeight - frame.clientHeight - frame.scrollTop < 24;
      if (frame.scrollLeft > 30) { frame.setAttribute("data-swiped", "1"); }
      var w = !wide() && frame.scrollWidth - frame.clientWidth > 24 && !frame.hasAttribute("data-swiped");
      if (side.hidden === w) { side.hidden = !w; }
    }
    frame.addEventListener("scroll", paint, { passive: true });
    if (window.ResizeObserver) {
      var ro = new window.ResizeObserver(paint);
      ro.observe(frame);
      [].forEach.call(frame.children, function (c) { if (c !== hold && c !== side) { ro.observe(c); } });
    }
    paint();
  }

  function clear() {
    reportAbout("");
    document.body.classList.remove("qp-running");
    sheetsOpen = false;
    while (app.firstChild) { app.removeChild(app.firstChild); }
  }
  function heading(text, id) {
    return el("h2", { "class": "qp-h", id: id || "qpHead", tabindex: "-1", text: text });
  }
  function focusHead() {
    var h = document.getElementById("qpHead");
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
  }
  function subview(title, body, backTo) {
    clear();
    app.appendChild(el("div", { "class": "qp-sub" }, [
      el("div", { "class": "qp-subhead" }, [
        btn("Back", backTo || home, "qp-quiet", { "aria-label": "Back to the start" }),
        heading(title)
      ])
    ].concat(body)));
    window.scrollTo(0, 0);
    focusHead();
  }

  /* ----- start screen ----- */
  function select(label, value, opts, onChange) {
    var id = "qpSel" + label.replace(/\W+/g, "");
    var s = el("select", { id: id, "class": "qp-select", on: { change: function () { onChange(s.value); } } },
      opts.map(function (o) { return el("option", { value: o.id, selected: o.id === value, text: o.name }); }));
    return el("div", { "class": "qp-field" }, [el("label", { "for": id, text: label }), s]);
  }
  function home(e) {
    clear();
    run = null;
    var all = D.items;
    var hasMc = all.some(function (it) { return it.type === "mc"; });
    var hasWr = all.some(function (it) { return it.type === "written"; });
    var hasA = all.some(function (it) { return it.a; });
    var units = (D.units || []).filter(function (u) { return all.some(function (it) { return it.unit === u.id; }); });
    var skills = (D.skills || []).filter(function (s) { return all.some(function (it) { return (it.skills || []).indexOf(s.id) >= 0; }); });
    var kas = kaList().filter(function (k) { return !filt.unit || k.unit === filt.unit; });
    if (filt.ka && !kas.some(function (k) { return k.id === filt.ka; })) { filt.ka = ""; }

    var fields = [];
    if (units.length > 1) {
      fields.push(select("Unit", filt.unit, [{ id: "", name: "Every unit" }].concat(units),
        function (v) { filt.unit = v; filt.ka = ""; home(); focusSel("qpSelUnit"); }));
    }
    if (kas.length > 1 || filt.ka) {
      fields.push(select("Key area", filt.ka, [{ id: "", name: "Every key area" }].concat(kas),
        function (v) { filt.ka = v; home(); focusSel("qpSelKeyarea"); }));
    }
    if (skills.length) {
      fields.push(select("Skill", filt.skill, [{ id: "", name: "Every skill" }].concat(skills),
        function (v) { filt.skill = v; home(); focusSel("qpSelSkill"); }));
    }
    if (hasA) {
      var cb = el("input", { type: "checkbox", id: "qpA", checked: filt.a, on: { change: function () { filt.a = cb.checked; home(); focusSel("qpA"); } } });
      fields.push(el("label", { "class": "qp-check", "for": "qpA" }, [cb, el("span", { text: "A-type questions only" })]));
    } else { filt.a = false; }

    if (hasMc && hasWr) {
      var types = [["", "Both"], ["mc", "Multiple choice"], ["written", "Written"]];
      fields.push(el("div", { "class": "qp-field qp-wide" }, [
        el("span", { id: "qpTypeLab", "class": "qp-lab", text: "Question type" }),
        el("div", { "class": "qp-seg", role: "group", "aria-labelledby": "qpTypeLab" }, types.map(function (t) {
          return el("button", { type: "button", "class": "qp-segbtn", "data-type": t[0], "aria-pressed": filt.type === t[0] ? "true" : "false",
            on: { click: function () { filt.type = t[0]; home(); var b = app.querySelector('.qp-segbtn[data-type="' + t[0] + '"]'); if (b) { b.focus(); } } } }, [t[1]]);
        }))
      ]));
    } else { filt.type = ""; }
    var items = pool();
    var m = marksOf(items);
    var none = !items.length;
    var go = el("div", { "class": "qp-go" }, [
      btn("One random question", function () { startRandom(items); }, "primary", { disabled: none, id: "qpRandom" }),
      el("p", { "class": "qp-lab", id: "qpSetLab", text: "A set, with results at the end" }),
      el("div", { "class": "qp-sizes", role: "group", "aria-labelledby": "qpSetLab" }, SIZES.map(function (n) {
        return btn("About " + n + " marks", function () { startSet(items, n, "set", "About " + n + " marks"); }, "", { disabled: none, "data-size": n });
      }))
    ]);
    var choose = el("section", { "class": "qp-card", "aria-labelledby": "qpHead" }, [
      heading("Choose your questions"),
      el("div", { "class": "qp-fields" }, fields),
      el("p", { "class": "qp-match", id: "qpMatch", text: none ? "No questions match. Change a choice above."
        : plural(items.length, "question") + ", " + plural(m, "mark") + "." }),
      go
    ]);
    if (rec.cur) {
      var c = rec.cur;
      choose.appendChild(el("div", { "class": "qp-resume" }, [
        btn("Carry on: question " + (c.i + 1) + (c.mode === "random" ? "" : " of " + c.ids.length), function () { run = c; question(); }, "", { id: "qpResume" })
      ]));
    }

    var triedN = all.filter(function (it) { return tried(it.id); }).length;
    var got = 0, max = 0;
    all.forEach(function (it) { var r = rec.q[it.id]; if (r && r.n) { got += r.got; max += r.max; } });
    var ms = mistakes(), asks = askItems();
    var mine = el("section", { "class": "qp-card", "aria-labelledby": "qpMineHead" }, [
      el("h2", { "class": "qp-h", id: "qpMineHead", text: "My record" }),
      el("p", { "class": "qp-stat", id: "qpStat", text: triedN
        ? "Tried " + triedN + " of " + plural(all.length, "question") + ". Latest marks: " + got + " of " + max + " (" + pct(got, max) + "%)."
        : "Nothing tried yet. " + plural(all.length, "question") + " to go." }),
      saveOff ? el("p", { "class": "qp-warn", text: OFF_TEXT }) : null,
      el("div", { "class": "qp-links" }, [
        ms.length ? btn("Review my mistakes (" + ms.length + ")", startMistakes, "", { id: "qpMistakes" }) : null,
        btn("Strengths map", strengths, "", { id: "qpMap" }),
        btn("Ask my teacher list (" + asks.length + ")", askList, "", { id: "qpAsk" }),
        btn("Backup and restore", backup, "", { id: "qpBackup" })
      ])
    ]);
    app.appendChild(el("div", { "class": "qp-home" }, [choose, mine]));
    if (e && e.type === "click") { window.scrollTo(0, 0); focusHead(); }   /* back from another view */
  }
  function focusSel(id) { var s = document.getElementById(id); if (s) { s.focus(); } }

  /* ----- starting a run ----- */
  function begin(r, at) {
    run = r; run.i = at || 0; run.ans = {};
    saveRun();
    question();
  }
  function startSet(items, target, mode, label) {
    if (!items.length) { return; }
    begin({ mode: mode || "set", label: label, target: target, ids: buildSet(items, target),
      atype: items.every(function (it) { return it.a; }) });
  }
  function startRandom(items) {
    if (!items.length) { return; }
    var f = JSON.parse(JSON.stringify(filt));
    run = null;
    var n = nextRandom(items);
    begin({ mode: "random", label: "Random questions", ids: [n.id], filt: f });
  }
  function startMistakes() {
    var ms = mistakes().sort(function (a, b) { return (rec.q[b.id].at || "") < (rec.q[a.id].at || "") ? -1 : 1; });
    if (!ms.length) { return home(); }
    begin({ mode: "mistakes", label: "My mistakes", ids: ms.map(function (it) { return it.id; }) });
  }
  function startAsk(at) {
    var ids = askItems().map(function (it) { return it.id; });
    if (!ids.length) { return; }
    begin({ mode: "ask", label: "Ask my teacher list", ids: ids }, at);
  }

  /* ----- the question ----- */
  function crop(c) {
    var pieces = c.pieces && c.pieces.length ? c.pieces : [c];
    return el("div", { "class": "qp-pan" }, pieces.map(function (p, k) {
      return el("img", { "class": "qp-img" + (pieces.length > 1 ? " qp-piece" : ""), src: p.img, width: p.w, height: p.h,
        style: "--minw:" + (c.minw || 550) + "px", alt: k === 0 ? (c.alt || "") : "" });
    }));
  }
  function fitStage() {
    var st = app.querySelector(".qp-stage");
    if (!st) { return; }
    if (!wide()) { st.style.height = ""; return; }
    var top = st.getBoundingClientRect().top + window.pageYOffset;
    st.style.height = Math.max(360, window.innerHeight - top - 10) + "px";
  }
  function isLast() { return run.i >= run.ids.length - 1; }
  function doneCount() { return run.ids.filter(function (id) { return run.ans[id] && run.ans[id].done; }).length; }

  function question() {
    clear();
    document.body.classList.add("qp-running");
    var it = byId[run.ids[run.i]];
    var a = run.ans[it.id] || (run.ans[it.id] = {});
    var review = !!run.review;
    var isSet = run.mode !== "random";

    /* left: the question in its own scrolling frame; the marking joins it when shown */
    var frame = el("div", { "class": "qp-frame", id: "qpFrame", tabindex: "0", role: "region", "aria-label": "The question. Scroll to see all of it." });
    if (it.lead) { frame.appendChild(el("p", { "class": "qp-lead", html: it.lead })); }
    frame.appendChild(crop(it.q));
    var miBox = el("div", { "class": "qp-mi", id: "qpMi", hidden: true });
    frame.appendChild(miBox);

    /* right: everything the pupil presses, always in view */
    var where = isSet ? "Question " + (run.i + 1) + " of " + run.ids.length : "Question " + (run.i + 1);
    var head = el("div", { "class": "qp-qhead" }, [
      el("p", { "class": "qp-where", text: (review ? "Review: " : "") + where }),
      el("h2", { "class": "qp-ref", id: "qpHead", tabindex: "-1" }, [it.ref + " ", el("span", { "class": "qp-marks", text: "(" + plural(it.marks, "mark") + ")" })]),
      el("p", { "class": "qp-ka" }, [kaName(it.ka) + ". ",
        el("a", { href: it.page, target: "_blank", rel: "noopener", "aria-label": "This question on its practice page (opens in a new tab)" }, ["On its practice page"])])
    ]);
    var askBtn = el("button", { type: "button", "class": "qp-btn qp-small", id: "qpAskBtn" });
    function paintAsk() {
      var on = rec.ask.indexOf(it.id) >= 0;
      askBtn.setAttribute("aria-pressed", on ? "true" : "false");
      askBtn.textContent = on ? "On my ask list ✓" : "Ask my teacher";
    }
    askBtn.addEventListener("click", function () {
      var k = rec.ask.indexOf(it.id);
      if (k >= 0) { rec.ask.splice(k, 1); say("Taken off your ask-my-teacher list."); }
      else { rec.ask.push(it.id); say("Added to your ask-my-teacher list."); }
      saveRec(); paintAsk();
    });
    paintAsk();
    /* sheets with a picture open in the panel beside the question; a sheet that is only a file (a PDF) is a
       plain link in a new tab, with no panel to open first */
    var hasSheets = D.sheets && D.sheets.some(function (s) { return s.img || s.pieces; });
    var sheetLinks = (D.sheets || []).filter(function (s) { return !hasSheets && s.href; }).map(function (s) {
      return el("a", { "class": "qp-btn qp-small qp-sheetlinkbtn", href: s.href, target: "_blank", rel: "noopener",
        "aria-label": s.title + " (opens in a new tab)" }, [s.title]);
    });
    var sheetBtn = hasSheets ? el("button", { type: "button", "class": "qp-btn qp-small", id: "qpSheetBtn", "aria-expanded": "false", "aria-controls": "qpSheets",
      on: { click: function () { toggleSheets(!sheetsOpen); } } }, [sheetLabel()]) : null;
    var tools = el("div", { "class": "qp-tools" }, [sheetBtn].concat(sheetLinks, [askBtn]));

    var answer = el("div", { "class": "qp-answer" });
    var status = el("p", { "class": "qp-status", id: "qpStatus", "aria-live": "polite" });
    if (it.type === "mc") { mcUI(it, a, answer, status, review); }
    else { writtenUI(it, a, answer, status, miBox, frame, review); }

    var foot = el("div", { "class": "qp-foot" });
    var nextBtn;
    function paintNext() {
      if (review) { return; }
      var last = isSet && isLast();
      nextBtn.textContent = last ? "See my results" : (a.done ? "Next question" : "Skip this question");
      nextBtn.classList.toggle("primary", !!a.done);
    }
    if (review) {
      foot.appendChild(btn("Back to my results", results, "primary", { id: "qpBackResults" }));
      if (run.i > 0) { foot.appendChild(btn("Previous", function () { run.i--; question(); }, "qp-small")); }
      if (!isLast()) { foot.appendChild(btn("Next", function () { run.i++; question(); }, "qp-small")); }
    } else {
      nextBtn = btn("", function () {
        if (isSet && isLast()) { return finish(); }
        if (!isSet && isLast()) {
          var n = nextRandom(pool(run.filt));
          if (!n) { rec.cur = null; saveRec(); return home(); }
          run.ids.push(n.id);
          if (n.again) { say("You have now seen every question that matches. Starting again."); }
        }
        run.i++; saveRun(); question();
      }, "", { id: "qpNext" });
      foot.appendChild(nextBtn);
      if (run.i > 0) { foot.appendChild(btn("Previous", function () { run.i--; saveRun(); question(); }, "qp-small", { id: "qpPrev" })); }
      if (!(isSet && isLast())) {
        foot.appendChild(btn(isSet ? "End the set" : "Finish", finish, "qp-small", { id: "qpEnd" }));
      }
      paintNext();
    }
    run.paintNext = paintNext;

    var side = el("div", { "class": "qp-side" }, [
      /* the answer first, the sheet and ask buttons under it: a question of six parts keeps every mark row in view */
      el("div", { "class": "qp-sidebody" }, [head, answer, status, tools]),
      foot
    ]);
    var sheets = hasSheets ? sheetsPanel() : null;
    app.appendChild(el("div", { "class": "qp-stage", "data-qp-item": it.id, "data-qp-type": it.type }, [frame, side, sheets]));
    warnOff();
    window.scrollTo(0, 0);
    fitStage();
    scrollCue(frame);
    reportAbout(it.ref);
    focusHead();
  }

  function mcUI(it, a, box, status, review) {
    var fb = el("div", { "class": "qp-fb", id: "qpFb", "aria-live": "polite", hidden: true });
    var btns = LETTERS.map(function (L, k) {
      return el("button", { type: "button", "class": "qp-opt", "data-l": L, "aria-label": "Answer " + L,
        on: { click: function () { pick(L, k); } } }, [L]);
    });
    function paint(shown) {
      btns.forEach(function (b, k) {
        var L = LETTERS[k];
        b.classList.remove("is-right", "is-wrong");
        b.removeAttribute("aria-pressed");
        if (L === shown) {
          b.classList.add(L === it.key ? "is-right" : "is-wrong");
          b.setAttribute("aria-pressed", "true");
          b.setAttribute("aria-label", "Answer " + L + (L === it.key ? ", right" : ", not right"));
        }
      });
    }
    function show(L, k) {
      paint(L);
      fb.hidden = false;
      fb.className = "qp-fb" + (L === it.key ? " is-right" : "");
      fb.innerHTML = "";
      fb.appendChild(el("p", { html: (it.fb && it.fb[k]) || (L === it.key ? "<strong>Right.</strong>" : "Not this one.") }));
      if (review && L !== it.key) {
        var kk = LETTERS.indexOf(it.key);
        btns[kk].classList.add("is-right");
        fb.appendChild(el("p", { "class": "qp-fbkey", html: "The answer is " + it.key + ". " + ((it.fb && it.fb[kk]) || "") }));
      }
    }
    function pick(L, k) {
      if (!review && !a.first) {
        a.first = L; a.got = L === it.key ? it.marks : 0; a.max = it.marks; a.done = true;
        commit(it, a);
        if (run.paintNext) { run.paintNext(); }
      }
      show(L, k);
      paintStatus();
    }
    function paintStatus() {
      if (!a.first) { status.textContent = ""; return; }
      status.textContent = (review ? "Your first pick was " + a.first + ": " : "Marked on your first pick: ") + a.got + " of " + it.marks + ".";
    }
    box.appendChild(el("div", { "class": "qp-opts", role: "group", "aria-label": "Choose A to E" }, btns));
    box.appendChild(fb);
    if (a.first) { show(a.first, LETTERS.indexOf(a.first)); }
    if (review && !a.first) { status.textContent = "Not answered."; } else { paintStatus(); }
    box.setAttribute("data-kind", "mc");
  }

  function writtenUI(it, a, box, status, miBox, frame, review) {
    var parts = partsOf(it);
    if (!Array.isArray(a.parts) || a.parts.length !== parts.length) { a.parts = parts.map(function () { return null; }); }
    var marksBox = el("div", { "class": "qp-parts", id: "qpParts", hidden: true });
    var showBtn = btn("Show the marking", reveal, "primary", { id: "qpShow", "aria-expanded": "false", "aria-controls": "qpMi" });

    function reveal(quiet) {
      a.shown = true;
      showBtn.hidden = true;
      showBtn.setAttribute("aria-expanded", "true");
      if (miBox.hidden) {
        miBox.hidden = false;
        miBox.appendChild(el("h3", { "class": "qp-mihead", id: "qpMiHead", tabindex: "-1", text: "Marking instructions" }));
        if (it.mi) { miBox.appendChild(crop(it.mi)); }
        if (it.mi_note) { miBox.appendChild(el("p", { "class": "qp-minote", html: it.mi_note })); }
        if (!it.mi && !it.mi_note) { miBox.appendChild(el("p", { "class": "qp-minote", text: "The marking for this question is on its practice page." })); }
      }
      marksBox.hidden = false;
      if (quiet !== true) {
        var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (wide()) { frame.scrollTo({ top: miBox.offsetTop - 6, behavior: reduce ? "auto" : "smooth" }); }
        else { miBox.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }); }
        say("Marking instructions shown under the question. Tap the marks you earned for each part.");
        /* the button just pressed is now hidden: focus goes on to the first mark, not back to the top of the page */
        var first = marksBox.querySelector(".qp-mk:not([disabled])");
        if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
      }
    }
    function total() { return a.parts.reduce(function (s, v) { return s + (v || 0); }, 0); }
    function paintStatus() {
      var all = a.parts.every(function (v) { return v !== null; });
      if (!a.shown) { status.textContent = review ? "Not answered." : ""; return; }
      status.textContent = all ? (review ? "Your marks: " : "Saved: ") + total() + " of " + it.marks + "."
        : "Tap the marks you earned for each part.";
    }
    parts.forEach(function (p, k) {
      var labId = "qpPart" + k;
      var row = el("div", { "class": "qp-part" }, [
        el("span", { "class": "qp-partlab", id: labId, text: (p.label === "whole question" ? "Whole question" : "Part " + p.label) + ": " + plural(p.marks, "mark") })
      ]);
      var group = el("div", { "class": "qp-mks", role: "group", "aria-labelledby": labId });
      for (var n = 0; n <= p.marks; n++) {
        (function (n) {
          group.appendChild(el("button", { type: "button", "class": "qp-mk", "data-part": k, "data-mark": n, disabled: review,
            "aria-pressed": a.parts[k] === n ? "true" : "false", "aria-label": n + " of " + p.marks,
            on: { click: function () {
              a.parts[k] = n;
              [].forEach.call(group.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-mark") === String(n) ? "true" : "false"); });
              if (a.parts.every(function (v) { return v !== null; })) {
                a.got = total(); a.max = it.marks; a.done = true;
                commit(it, a);
                if (run.paintNext) { run.paintNext(); }
              } else { saveRun(); }
              paintStatus();
              /* the saved line sits under the last part: bring it into the panel's view, never the page's */
              if (a.done && wide() && status.scrollIntoView) { status.scrollIntoView({ block: "nearest" }); }
            } } }, [String(n)]));
        })(n);
      }
      row.appendChild(group);
      marksBox.appendChild(row);
    });
    box.appendChild(showBtn);
    box.appendChild(marksBox);
    if (review && !a.done) { showBtn.hidden = true; }
    if (a.shown) { reveal(true); }
    paintStatus();
    box.setAttribute("data-kind", "written");
  }

  /* ----- the sheets panel, beside the question ----- */
  function sheetLabel() {
    return D.sheets.length === 1 ? D.sheets[0].title : "Relationships and data";
  }
  function sheetsPanel() {
    var body = el("div", { "class": "qp-sheetbody", tabindex: "0", role: "region", "aria-label": "Sheet. Scroll to see all of it." });
    function draw() {
      var s = D.sheets[sheetTab] || D.sheets[0];
      body.innerHTML = "";
      if (s.img || s.pieces) {
        body.appendChild(el("div", { "class": "qp-pan" }, (s.pieces || [s]).map(function (p, k) {
          return el("img", { "class": "qp-sheetimg", src: p.img, width: p.w, height: p.h, style: "--minw:" + (s.minw || 480) + "px", alt: k === 0 ? (s.alt || s.title) : "" });
        })));
      } else if (s.href) {
        body.appendChild(el("p", { "class": "qp-sheetlink" }, [
          el("a", { "class": "qp-btn", href: s.href, target: "_blank", rel: "noopener" }, ["Open the " + s.title + " (opens in a new tab)"])
        ]));
      }
      [].forEach.call(tabs.children, function (b, k) { b.setAttribute("aria-pressed", k === sheetTab ? "true" : "false"); });
    }
    var tabs = el("div", { "class": "qp-sheettabs", role: "group", "aria-label": "Choose a sheet" }, D.sheets.length > 1 ? D.sheets.map(function (s, k) {
      return el("button", { type: "button", "class": "qp-segbtn", on: { click: function () { sheetTab = k; draw(); } } }, [s.title]);
    }) : []);
    var close = btn("Close", function () { toggleSheets(false); }, "qp-small", { id: "qpSheetClose", "aria-label": "Close the sheet" });
    var panel = el("aside", { "class": "qp-sheets", id: "qpSheets", hidden: true, "aria-label": sheetLabel() }, [
      el("div", { "class": "qp-sheethead" }, [
        D.sheets.length > 1 ? tabs : el("p", { "class": "qp-sheettitle", text: D.sheets[0].title }),
        close
      ]),
      body
    ]);
    panel.draw = draw;
    return panel;
  }
  function toggleSheets(open) {
    var panel = document.getElementById("qpSheets"), b = document.getElementById("qpSheetBtn");
    var stage = app.querySelector(".qp-stage");
    if (!panel || !stage) { return; }
    sheetsOpen = open;
    panel.hidden = !open;
    /* one column: the panel covers the screen, so it is a dialog and holds the focus (keydown, below) */
    if (open && !wide()) { panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); }
    else { panel.removeAttribute("role"); panel.removeAttribute("aria-modal"); }
    stage.classList.toggle("has-sheets", open);
    if (b) { b.setAttribute("aria-expanded", open ? "true" : "false"); }
    if (open) { panel.draw(); document.getElementById("qpSheetClose").focus(); }
    else if (b) { b.focus(); }
  }

  /* ----- end of a run ----- */
  function finish() {
    var answered = doneCount();
    if (!answered) { rec.cur = null; saveRec(); return home(); }
    var p = P();
    run.over = true;
    /* the scored badge is "a set finished": yes or no for this set, never one set's count against another's length */
    if (run.target && p && D.badge) { p.record(D.badge, answered === run.ids.length ? 1 : 0, 1); }
    if (run.target && run.atype && answered === run.ids.length && p && p.count) { p.count("qp-atype-set", 1, { to: true }); }
    rec.cur = null;
    saveRec();
    results(true);
  }
  function runTotals() {
    var got = 0, max = 0, skipped = 0, byKa = {}, order = [];
    run.ids.forEach(function (id) {
      var it = byId[id], a = run.ans[id];
      if (!a || !a.done) { skipped++; return; }
      got += a.got; max += it.marks;
      var k = kaOf(it);
      if (!byKa[k]) { byKa[k] = { got: 0, max: 0 }; order.push(k); }
      byKa[k].got += a.got; byKa[k].max += it.marks;
    });
    return { got: got, max: max, skipped: skipped, byKa: byKa, order: order };
  }
  function similarPool(t) {
    var lost = t.order.filter(function (k) { return t.byKa[k].got < t.byKa[k].max; });
    return D.items.filter(function (it) { return lost.indexOf(kaOf(it)) >= 0 && !tried(it.id); });
  }
  function results(announce) {
    clear();
    run.review = false;
    var t = runTotals();
    var line = t.got + " of " + plural(t.max, "mark") + " (" + pct(t.got, t.max) + "%)";
    var rows = t.order.map(function (k) {
      var r = t.byKa[k];
      return el("tr", null, [
        el("th", { scope: "row", text: kaName(k) }),
        el("td", { text: r.got + " of " + r.max }),
        el("td", { text: pct(r.got, r.max) + "%" })
      ]);
    });
    var list = el("ol", { "class": "qp-reslist" }, run.ids.map(function (id, n) {
      var it = byId[id], a = run.ans[id];
      var done = a && a.done;
      var state = !done ? "not answered" : a.got === it.marks ? "full marks" : "marks dropped";
      return el("li", { "class": "qp-res" + (!done ? " is-none" : a.got === it.marks ? " is-full" : " is-lost") }, [
        el("span", { "class": "qp-resref", text: it.ref }),
        el("span", { "class": "qp-resmk", text: (done ? a.got + " of " + it.marks : "0 of " + it.marks) + ", " + state }),
        btn("Review", function () { run.review = true; run.i = n; question(); }, "qp-small", { "aria-label": "Review " + it.ref })
      ]);
    }));
    var sim = similarPool(t), ms = mistakes();
    var acts = el("div", { "class": "qp-links" }, [
      sim.length ? btn("Practise similar", function () { startSet(sim, run.target || 20, "similar", "Practise similar"); }, "primary", { id: "qpSimilar" }) : null,
      ms.length ? btn("Review my mistakes (" + ms.length + ")", startMistakes, "", { id: "qpMistakes" }) : null,
      btn("Strengths map", strengths, "", { id: "qpMap" }),
      btn("Back to the start", home, sim.length ? "" : "primary", { id: "qpHome" })
    ]);
    app.appendChild(el("div", { "class": "qp-sub qp-results" }, [
      heading("Your results"),
      el("p", { "class": "qp-score", id: "qpScore", text: line }),
      t.skipped ? el("p", { "class": "qp-stat", text: plural(t.skipped, "question") + " not answered, so not counted." }) : null,
      acts,
      el("div", { "class": "qp-rescols" }, [
        el("div", null, [
          el("h3", { "class": "qp-h3", text: "By key area" }),
          el("table", { "class": "qp-table" }, [
            el("thead", null, [el("tr", null, [el("th", { scope: "col", text: "Key area" }), el("th", { scope: "col", text: "Marks" }), el("th", { scope: "col", text: "Percent" })])]),
            el("tbody", null, rows)
          ])
        ]),
        el("div", null, [el("h3", { "class": "qp-h3", text: "Every question" }), list])
      ])
    ]));
    window.scrollTo(0, 0);
    focusHead();
    if (announce === true) { say("Set finished. You scored " + line + "."); }
  }

  /* ----- strengths map ----- */
  function strengths() {
    var kas = kaList();
    var groups = [];
    (D.units || []).concat([{ id: "", name: "Other" }]).forEach(function (u) {
      var mine = kas.filter(function (k) { return (k.unit || "") === u.id || (u.id === "" && !unitById[k.unit]); });
      if (mine.length) { groups.push({ unit: u, kas: mine }); }
    });
    var body = [
      el("ul", { "class": "qp-legend", "aria-label": "Bands" }, BANDS.map(function (b) {
        return el("li", { "class": "qp-band-" + b.id, text: b.label });
      }).concat([el("li", { "class": "qp-band-none", text: "fewer than " + BAND_MIN_MARKS + " marks tried" })]))
    ];
    groups.forEach(function (g) {
      if (groups.length > 1) { body.push(el("h3", { "class": "qp-h3", text: g.unit.name })); }
      body.push(el("div", { "class": "qp-map" }, g.kas.map(function (k) {
        var s = kaStats(k.id);
        /* one right answer is not a strength: the score shows, but no band colour until enough marks are tried */
        var b = s.max >= BAND_MIN_MARKS ? bandOf(s.pct) : null;
        var items = D.items.filter(function (it) { return kaOf(it) === k.id; });
        return el("button", { type: "button", "class": "qp-tile qp-band-" + (b ? b.id : "none"), "data-ka": k.id,
          "aria-label": k.name + ": " + (s.tried ? s.pct + "%, " + s.got + " of " + s.max + " marks" + (b ? ", band " + b.label : ", too few marks tried for a band") : "not tried yet") + ". Start a set on this key area.",
          on: { click: function () { startSet(items, 10, "ka", k.name); } } }, [
          el("span", { "class": "qp-tilename", text: k.name }),
          el("span", { "class": "qp-tilepct", text: s.tried ? s.pct + "%" : "Not tried" }),
          el("span", { "class": "qp-tilesub", text: s.tried ? s.got + " of " + s.max + " marks · " + s.tried + " of " + s.total + " tried" : plural(s.total, "question") })
        ]);
      })));
    });
    subview("Strengths map", body);
  }

  /* ----- ask my teacher ----- */
  function askList() {
    var items = askItems();
    var body = [];
    if (!items.length) {
      body.push(el("p", { "class": "qp-stat", text: "Nothing on your list. Tap Ask my teacher on a question to add it." }));
    } else {
      body.push(el("div", { "class": "qp-links" }, [btn("Try these as a set", function () { startAsk(0); }, "primary", { id: "qpAskSet" })]));
      body.push(el("ol", { "class": "qp-reslist", id: "qpAskList" }, items.map(function (it, n) {
        return el("li", { "class": "qp-res" }, [
          el("span", { "class": "qp-resref", text: it.ref }),
          el("span", { "class": "qp-resmk", text: kaName(it.ka) + ", " + plural(it.marks, "mark") }),
          btn("Open", function () { startAsk(n); }, "qp-small", { "aria-label": "Open " + it.ref }),
          btn("Remove", function () {
            rec.ask.splice(rec.ask.indexOf(it.id), 1); saveRec(); askList(); say(it.ref + " taken off your list.");
          }, "qp-small", { "aria-label": "Remove " + it.ref + " from the list" })
        ]);
      })));
    }
    subview("Ask my teacher", body);
  }

  /* ----- backup and restore: the tool's record and the course's progress key ----- */
  function progressKey() { return "progress-" + D.ns + "-v1"; }
  function backup() {
    var status = el("p", { "class": "qp-status", id: "qpBackupStatus", "aria-live": "polite" });
    var confirmRow = el("div", { "class": "qp-confirm", id: "qpConfirm", hidden: true });
    var file = el("input", { type: "file", accept: ".json,application/json", "class": "visually-hidden", id: "qpFile", tabindex: "-1", "aria-hidden": "true" });
    function saveFile() {
      var out = { app: APP_ID, course: COURSE, name: NAME, saved: new Date().toISOString(), keys: {} };
      out.keys[KEY] = rec;
      try {
        var raw = window.localStorage.getItem(progressKey());
        if (raw) { out.keys[progressKey()] = JSON.parse(raw); }
      } catch (e) {}
      var blob = new Blob([JSON.stringify(out)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = el("a", { href: url, download: "question-practice-" + COURSE + "-" + today() + ".json" });
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      status.textContent = "Saved. The file is in this device's downloads. Keep it somewhere safe.";
    }
    function chosen() {
      var f = file.files && file.files[0];
      if (!f) { return; }
      var reader = new FileReader();
      reader.onerror = function () { status.textContent = "That file could not be read."; };
      reader.onload = function () {
        var d;
        try { d = JSON.parse(String(reader.result)); } catch (e) { d = null; }
        file.value = "";
        if (!d || d.app !== APP_ID || !d.keys || typeof d.keys !== "object") { status.textContent = "That file is not a question practice record."; return; }
        if (d.course !== COURSE || !d.keys[KEY]) { status.textContent = "That record is for another course" + (d.name ? " (" + d.name + ")" : "") + ". Open that course's question practice to load it."; return; }
        var n = Object.keys(tidy(d.keys[KEY]).q).length;
        confirmRow.innerHTML = "";
        confirmRow.hidden = false;
        confirmRow.appendChild(el("p", { text: "This file holds " + plural(n, "question") + " tried, saved on " + String(d.saved || "").slice(0, 10) + ". Loading it replaces the record, badges and points on this device for " + NAME + "." }));
        confirmRow.appendChild(btn("Replace the record on this device", function () { restore(d); }, "primary", { id: "qpRestoreYes" }));
        confirmRow.appendChild(btn("Cancel", function () {
          confirmRow.hidden = true; status.textContent = "Nothing was changed.";
          var back = document.getElementById("qpLoadFile"); if (back) { back.focus(); }
        }, "", { id: "qpRestoreNo" }));
        status.textContent = "Check the details, then choose.";
        confirmRow.querySelector("button").focus();
      };
      reader.readAsText(f);
    }
    function restore(d) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(tidy(d.keys[KEY])));
        var pk = progressKey();
        var b = d.keys[pk] && typeof d.keys[pk] === "object" && !Array.isArray(d.keys[pk]) ? d.keys[pk].badges : null;
        if (b && typeof b === "object" && !Array.isArray(b)) { window.localStorage.setItem(pk, JSON.stringify(d.keys[pk])); }
        try { window.sessionStorage.setItem("qp-restored", "1"); } catch (e) {}
        window.location.reload();
      } catch (e) { status.textContent = "The record could not be saved on this device (saving is off in this browser)."; }
    }
    file.addEventListener("change", chosen);
    subview("Backup and restore", [
      el("p", { "class": "qp-stat", text: "Your record is kept on this device only. Save it to a file to move it to another device or keep a copy. The file holds your question record and your " + NAME + " badges and points." }),
      el("div", { "class": "qp-links" }, [
        btn("Save my record to a file", saveFile, "primary", { id: "qpSaveFile" }),
        btn("Load a record from a file", function () { file.click(); }, "", { id: "qpLoadFile" }),
        file
      ]),
      confirmRow,
      status
    ]);
  }

  /* ---------- keys: A to E on the answer buttons, Escape closes the sheet, Tab stays in a full-screen sheet ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) { return; }
    if (e.key === "Escape" && sheetsOpen) { toggleSheets(false); return; }
    if (e.key === "Tab" && sheetsOpen && !wide()) {
      var panel = document.getElementById("qpSheets");
      var stops = panel ? [].filter.call(panel.querySelectorAll("button, a[href], [tabindex='0']"), function (n) { return n.offsetParent !== null; }) : [];
      if (stops.length) {
        var at = stops.indexOf(document.activeElement);
        var to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at === stops.length - 1 ? 0 : at + 1);
        e.preventDefault(); stops[to].focus();
      }
      return;
    }
    var t = e.target && e.target.tagName;
    if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") { return; }
    if (document.querySelector(".prog-dialog-overlay:not([hidden])") || document.body.classList.contains("site-menu-open")) { return; }
    /* a letter answers only while the focus is on the A to E buttons (no page-wide single-key shortcut) */
    var L = (e.key || "").toUpperCase();
    if (L.length === 1 && LETTERS.indexOf(L) >= 0 && !sheetsOpen && e.target && e.target.closest && e.target.closest(".qp-opts")) {
      var b = app.querySelector('.qp-opt[data-l="' + L + '"]');
      if (b) { e.preventDefault(); b.focus(); b.click(); }
    }
  });
  /* the tool open in two tabs: take in what the other tab saved, or the next answer here would overwrite it */
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY || !e.newValue || !rec || !D) { return; }
    var mine = rec.cur, other;
    try { other = tidy(JSON.parse(e.newValue)); } catch (err) { return; }
    rec = other;
    rec.cur = run && !run.review && !run.over ? run : mine;
    if (document.hidden && document.getElementById("qpRandom")) { home(); }
  });
  window.addEventListener("resize", fitStage);
  window.addEventListener("orientationchange", fitStage);

  /* ---------- start ---------- */
  function fail() {
    clear();
    app.appendChild(el("div", { "class": "qp-card" }, [
      el("p", { "class": "qp-note", id: "qpError", role: "status", text: "The questions could not be loaded. Check your connection, then try again." }),
      btn("Try again", load, "primary")
    ]));
  }
  function ready(data) {
    if (!data || !Array.isArray(data.items) || !data.items.length) { return fail(); }
    D = data;
    D.items.forEach(function (it) { byId[it.id] = it; });
    (D.key_areas || []).forEach(function (k) { kaById[k.id] = k; });
    (D.units || []).forEach(function (u) { unitById[u.id] = u; });
    rec = loadRec();
    rec.ask = rec.ask.filter(function (id) { return byId[id]; });
    rec.cur = tidyRun(rec.cur);
    var p = P();
    if (p && D.badge) { p.markSeen(D.badge); }
    home();
    var restored = false;
    try { restored = window.sessionStorage.getItem("qp-restored") === "1"; window.sessionStorage.removeItem("qp-restored"); } catch (e) {}
    if (restored) {
      var st = document.getElementById("qpStat");
      if (st) { st.textContent = "Record loaded. " + st.textContent; }
      say("Record loaded from the file.");
    }
    app.setAttribute("data-qp-ready", "1");
  }
  function load() {
    clear();
    app.appendChild(el("p", { "class": "qp-note", text: "Loading the questions." }));
    if (!window.fetch) { return fail(); }
    window.fetch(DATA_URL, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) { throw new Error(String(r.status)); } return r.json(); })
      .then(function (data) { window.setTimeout(function () { ready(data); }, 0); })
      .catch(fail);
  }
  /* the course config (deferred, after this file's tag or before it) sets the engine up first */
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", load); } else { load(); }
})();
