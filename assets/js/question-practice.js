/* ============================================================
   Question practice: the question tool, one page per course
   (tools/build-guides/practice-pages-job.md, sections 5 and 5a).

   The page is a shell written by tools/generators/practice-pages/tool_page.py. This file reads
   the course's data file (/assets/data/question-practice/<course>.json, written by the
   practice-page generator from the same specs as the practice pages) and draws everything.
   Two ways in:
     Random questions   one at a time, or sets sized by marks: marking, results, practise similar
     Find a question    filters, a word search and a list in exam order, coloured by the pupil's own
                        marks; the whole question opens with its topic part marked; share, print,
                        and whole papers with a timer
   and My record: review my mistakes, the ask-my-teacher list, the strengths map, backup and restore.

   A run holds "ids" (item ids, one per screen), or, from Find a question, "qs" (exam questions, one per
   screen, each made of one or more items) as well.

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
  var LONG_PRINT = 60;                /* pages: past this the print window says so */
  var QR_URL = "/assets/js/qr-code.js?v=qr-20261223";
  var APP_ID = "mrstewartphysics question practice";

  var live = document.getElementById("qpLive");
  var D = null, byId = {}, kaById = {}, unitById = {}, qById = {}, paperById = {};
  var reportHref = "";
  var OFF_TEXT = "Saving is off in this browser, so your record will not be kept.";
  var rec = null, saveOff = false;
  var filt = { unit: "", ka: "", skill: "", type: "", a: false };
  var NOFIND = { unit: "", ka: "", paper: "", from: "", to: "", show: "", type: "", skill: "", a: false, q: "" };
  var find = copy(NOFIND), findMore = false;    /* findMore: the second row of filters */
  var run = null, clockTimer = null;
  var sheetsOpen = false, sheetTab = 0;

  /* ---------- small helpers ---------- */
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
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
  function hid(t) { return el("span", { "class": "visually-hidden", text: t }); }
  function btn(label, fn, cls, props) {
    var p = props || {};
    p.type = "button";
    p["class"] = "qp-btn" + (cls ? " " + cls : "");
    p.on = { click: fn };
    return el("button", p, [label]);
  }
  function icon(id) {
    var s = el("span", { html: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#ic-qp-' + id + '"/></svg>' });
    return s.firstChild;
  }
  /* a hub tile that is a button: mark, name, one line */
  function tile(ic, name, line, fn, id, cls) {
    return el("button", { type: "button", "class": "btn-tile qp-tilebtn" + (cls ? " " + cls : ""), id: id, on: { click: fn } }, [
      icon(ic), el("span", { "class": "bt-name", text: name }), el("span", { "class": "bt-line", text: line })]);
  }
  /* the unit's own colour, as on the course's hub and Lessons pages; a unit with no colour there is grey here */
  function unitClass(id) {
    var u = unitById[id];
    return "qp-unit" + (u && u.theme ? " theme-" + u.theme : " is-plain");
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
  function blank() { return { v: 1, q: {}, ask: [], deck: [], ka: {}, hadMistakes: false, cur: null, exam: null }; }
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
    c.review = false; c.over = false;
    return goodAns(c.ans) ? c : null;
  }
  function goodAns(ans) {
    if (!ans || typeof ans !== "object" || Array.isArray(ans)) { return false; }
    return Object.keys(ans).every(function (id) {
      var a = ans[id], it = byId[id];
      if (!a || typeof a !== "object" || Array.isArray(a) || !it) { return false; }
      if (it.type === "mc") { return a.first == null || LETTERS.indexOf(a.first) >= 0; }
      if (a.parts == null) { return true; }
      return Array.isArray(a.parts) && a.parts.length === partsOf(it).length &&
        a.parts.every(function (v, k) { return v === null || (typeof v === "number" && v % 1 === 0 && v >= 0 && v <= partsOf(it)[k].marks); });
    });
  }
  /* an unfinished paper, checked the same way; the clock comes back paused */
  function tidyExam(c) {
    var p = c && typeof c === "object" && c.mode === "paper" ? paperById[c.paper] : null;
    if (!p || !p.full || !goodAns(c.ans) || !c.clock || typeof c.clock.left !== "number" || !(c.clock.left >= 0)) { return null; }
    var fresh = paperRun(p);
    if (c.stage === "mark") { fresh.stage = "mark"; fresh.qs = writtenOf(fresh.all); }
    if (typeof c.i !== "number" || c.i % 1 !== 0 || c.i < 0 || c.i >= fresh.qs.length) { return null; }
    fresh.i = c.i; fresh.ans = c.ans; fresh.id = typeof c.id === "number" ? c.id : fresh.id;
    fresh.clock = { left: Math.min(c.clock.left, p.minutes * 60), on: false, off: !!c.clock.off, hide: !!c.clock.hide, told: false };
    return fresh;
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
  /* a written question left with some parts marked: the parts not tapped count as 0, so the marks given are never lost.
     In a paper that goes for the whole question; elsewhere a separate item nobody touched stays "not tried". */
  function started(a) { return !!a && !a.done && Array.isArray(a.parts) && a.parts.some(function (v) { return v !== null; }); }
  function settle(ids) {
    if (!run || run.review || run.over || (run.mode === "paper" && run.stage === "sit")) { return; }
    var tapped = ids.some(function (id) { var a = run.ans[id]; return started(a) || (a && a.done && byId[id].type !== "mc"); });
    ids.forEach(function (id) {
      var it = byId[id], a = run.ans[id];
      if (it.type === "mc" || !a || a.done || !Array.isArray(a.parts) || !(started(a) || (run.mode === "paper" && tapped))) { return; }
      a.parts = a.parts.map(function (v) { return v || 0; });
      a.got = a.parts.reduce(function (s, v) { return s + v; }, 0); a.max = it.marks; a.done = true;
      commit(it, a);
    });
  }
  function settleHere() { if (run) { settle(run.qs ? qById[run.qs[run.i]].ids : [run.ids[run.i]]); } }
  /* a paper is kept in its own place, so it can wait while sets are done; a list from Find a question is not kept
     (its marks are, question by question) */
  function saveRun() {
    var open = run && !run.review && !run.over;
    if (run && run.mode === "paper") { clockSync(); rec.exam = open ? run : null; }
    else if (!run || run.mode !== "list") { rec.cur = open ? run : null; }
    saveRec();
  }
  function endRun() {
    if (run.mode === "paper") { rec.exam = null; rec.sat = run.id; } else if (run.mode !== "list") { rec.cur = null; }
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
      hold.hidden = !wide() || frame.scrollHeight - frame.clientHeight - frame.scrollTop <= 24;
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

  var findWait = null;                /* the pause after a key in the word search */
  function clear() {
    reportAbout("");
    document.body.classList.remove("qp-running", "qp-printing");
    window.clearTimeout(findWait);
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
    setHash("");
    var all = D.items;
    var top = function () { window.scrollTo(0, 0); focusHead(); };
    var big = el("section", { "class": "qp-block", "aria-labelledby": "qpHead" }, [
      el("h2", { "class": "qp-h", id: "qpHead", tabindex: "-1", text: "Practise" }),
      el("div", { "class": "qp-start" }, [
        tile("random", "Random questions", "One question at a time, or a set of about 10, 20 or 40 marks.", function () { randomView(); top(); }, "qpGoRandom", "is-main"),
        tile("find", "Find a question", "By topic, year, paper or word, or sit a whole paper.", function () { finder(); focusHead(); }, "qpGoFind", "is-main")])
    ]);
    var units = (D.units || []).filter(function (u) { return all.some(function (it) { return it.unit === u.id; }); });
    var byUnit = units.length < 2 ? null : el("section", { "class": "qp-block", "aria-labelledby": "qpUnitHead" }, [
      el("h2", { "class": "qp-h", id: "qpUnitHead", text: "By unit" }),
      el("ul", { "class": "qp-units" + (units.length > 3 ? " is-many" : "") }, units.map(function (u) {
        var its = all.filter(function (it) { return it.unit === u.id; }), n = its.filter(function (it) { return tried(it.id); }).length;
        return el("li", { "class": unitClass(u.id) }, [
          el("span", { "class": "qp-unitname", text: u.name }),
          el("span", { "class": "qp-bar", "aria-hidden": "true" }, [el("i", { style: "width:" + (n ? Math.max(2, n / its.length * 100) : 0) + "%" })]),
          el("span", { "class": "qp-unitn", text: n + " of " + its.length + " tried" }),
          el("button", { type: "button", "class": "qp-shade", "data-unit": u.id, "aria-label": "Random questions: " + u.name, on: { click: function () {
            filt = { unit: u.id, ka: "", skill: "", type: "", a: false }; randomView(); top(); } } }, ["Random"]),
          el("button", { type: "button", "class": "qp-shade", "aria-label": "Find a question: " + u.name, on: { click: function () {
            find = copy(NOFIND); find.unit = u.id; finder(); focusHead(); } } }, ["Find"])
        ]);
      }))
    ]);
    var triedN = all.filter(function (it) { return tried(it.id); }).length;
    var got = 0, max = 0;
    all.forEach(function (it) { var r = rec.q[it.id]; if (r && r.n) { got += r.got; max += r.max; } });
    var ms = mistakes(), asks = askItems(), c = rec.cur, x = rec.exam;
    var mine = el("section", { "class": "qp-block qp-mine", "aria-labelledby": "qpMineHead" }, [
      el("h2", { "class": "qp-h", id: "qpMineHead", text: "My record" }),
      el("p", { "class": "qp-stat", id: "qpStat", text: triedN
        ? "Tried " + triedN + " of " + plural(all.length, "question") + ". Latest marks: " + got + " of " + max + " (" + pct(got, max) + "%)."
        : "You have not tried a question yet. There are " + all.length + " here." }),
      saveOff ? el("p", { "class": "qp-warn", text: OFF_TEXT }) : null,
      x || c ? el("div", { "class": "qp-links" }, [
        x ? btn("Carry on: " + paperById[x.paper].name + (x.stage === "mark" ? ", marking" : ""), function () { run = x; question(); }, "primary", { id: "qpExam" }) : null,
        c ? btn("Carry on: question " + (c.i + 1) + (c.mode === "random" ? "" : " of " + c.ids.length), function () { run = c; question(); }, x ? "" : "primary", { id: "qpResume" }) : null
      ]) : null,
      el("div", { "class": "qp-tiles" }, [
        ms.length ? tile("again", "My mistakes (" + ms.length + ")", "Try the questions where you dropped marks.", startMistakes, "qpMistakes") : null,
        tile("map", "Strengths map", "Your latest marks in each key area.", strengths, "qpMap"),
        tile("ask", "Ask my teacher (" + asks.length + ")", "Questions you want to ask about.", askList, "qpAsk"),
        tile("save", "Backup and restore", "Move your record to another device.", backup, "qpBackup")
      ])
    ]);
    app.appendChild(big);
    if (byUnit) { app.appendChild(byUnit); }
    app.appendChild(mine);
    if (e && e.type === "click") { window.scrollTo(0, 0); focusHead(); }   /* back from another view */
  }

  /* ----- random questions ----- */
  function randomView() {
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
        function (v) { filt.unit = v; filt.ka = ""; randomView(); focusSel("qpSelUnit"); }));
    }
    if (kas.length > 1 || filt.ka) {
      fields.push(select("Key area", filt.ka, [{ id: "", name: "Every key area" }].concat(kas),
        function (v) { filt.ka = v; randomView(); focusSel("qpSelKeyarea"); }));
    }
    if (skills.length) {
      fields.push(select("Skill", filt.skill, [{ id: "", name: "Every skill" }].concat(skills),
        function (v) { filt.skill = v; randomView(); focusSel("qpSelSkill"); }));
    }
    if (hasA) {
      var cb = el("input", { type: "checkbox", id: "qpA", checked: filt.a, on: { change: function () { filt.a = cb.checked; randomView(); focusSel("qpA"); } } });
      fields.push(el("label", { "class": "qp-check", "for": "qpA" }, [cb, el("span", { text: "A-type questions only" })]));
    } else { filt.a = false; }

    if (hasMc && hasWr) {
      var types = [["", "Both"], ["mc", "Multiple choice"], ["written", "Written"]];
      fields.push(el("div", { "class": "qp-field qp-wide" }, [
        el("span", { id: "qpTypeLab", "class": "qp-lab", text: "Question type" }),
        el("div", { "class": "qp-seg", role: "group", "aria-labelledby": "qpTypeLab" }, types.map(function (t) {
          return el("button", { type: "button", "class": "qp-segbtn", "data-type": t[0], "aria-pressed": filt.type === t[0] ? "true" : "false",
            on: { click: function () { filt.type = t[0]; randomView(); var b = app.querySelector('.qp-segbtn[data-type="' + t[0] + '"]'); if (b) { b.focus(); } } } }, [t[1]]);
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
    app.appendChild(el("section", { "class": "qp-sub", "aria-labelledby": "qpHead" }, [
      el("div", { "class": "qp-subhead" }, [
        btn("Back", home, "qp-quiet", { "aria-label": "Back to the start" }),
        heading("Random questions")
      ]),
      el("div", { "class": "qp-fields" }, fields),
      el("p", { "class": "qp-match", id: "qpMatch", text: none ? "No questions match. Change a choice above."
        : plural(items.length, "question") + ", " + plural(m, "mark") + "." }),
      go
    ]));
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
    var st = app.querySelector(".qp-stage, .qp-find");
    if (!st) { return; }
    if (!wide()) { st.style.height = ""; return; }
    var top = st.getBoundingClientRect().top + window.pageYOffset;
    st.style.height = Math.max(360, window.innerHeight - top - 10) + "px";
  }
  function runLen() { return (run.qs || run.ids).length; }
  function isLast() { return run.i >= runLen() - 1; }
  function doneCount() { return run.ids.filter(function (id) { return run.ans[id] && run.ans[id].done; }).length; }
  /* what is on the screen: one item, or an exam question put together from its items */
  function screenOf() {
    if (!run.qs) {
      var one = byId[run.ids[run.i]];
      return { ref: one.ref, its: [one], leads: {}, labels: {}, whole: false };
    }
    var q = qById[run.qs[run.i]];
    var its = q.ids.map(function (id) { return byId[id]; });
    return { q: q, ref: q.ref, its: its, leads: q.leads || {}, labels: q.labels || {}, whole: its.length > 1 };
  }

  function question() {
    clear();
    document.body.classList.add("qp-running");
    var sc = screenOf(), its = sc.its, it = its[0];
    its.forEach(function (x) { if (!run.ans[x.id]) { run.ans[x.id] = {}; } });
    var review = !!run.review, paper = run.mode === "paper", listed = run.mode === "list";
    var sitting = paper && run.stage === "sit" && !review;
    if (paper) { setHash(""); }        /* a reload comes back to the start screen, where "Carry on" is, not to the list */
    var isSet = run.mode !== "random";
    var hits = listed ? topicParts(sc.q) : null;

    /* left: the question in its own scrolling frame; the marking joins it when shown, each part's under the part */
    var frame = el("div", { "class": "qp-frame", id: "qpFrame", tabindex: "0", role: "region", "aria-label": "The question. Scroll to see all of it." });
    if (hits) { frame.appendChild(el("p", { "class": "qp-topicpart", id: "qpTopic", text: hits.text })); }
    if (sc.whole && sc.q.order) { frame.appendChild(el("p", { "class": "qp-lead", text: sc.q.order })); }
    var miBoxes = its.map(function (x, n) {
      var lead = sitting ? (sc.q.sit || {})[x.id] : sc.whole ? sc.leads[x.id] : x.lead;
      var hold = el("div", { "class": "qp-item" + (hits && hits.ids.indexOf(x.id) >= 0 ? " is-hit" : "") });
      if (lead) { hold.appendChild(el("p", { "class": "qp-lead", html: lead })); }
      hold.appendChild(crop(x.q));
      var mi = el("div", { "class": "qp-mi", id: "qpMi" + (n || ""), hidden: true });
      hold.appendChild(mi);
      frame.appendChild(hold);
      return mi;
    });

    /* right: everything the pupil presses, always in view */
    var marks = marksOf(its), kas = [];         /* one item for each key area on the screen */
    its.forEach(function (x) { if (!kas.some(function (y) { return y.ka === x.ka; })) { kas.push(x); } });
    var where = paper && !review ? paperById[run.paper].name + (sitting ? "" : ", marking") + ": " + (run.i + 1) + " of " + runLen()
      : listed ? "Your list: " + (run.i + 1) + " of " + runLen()
      : isSet ? "Question " + (run.i + 1) + " of " + runLen() : "Question " + (run.i + 1);
    var head = el("div", { "class": "qp-qhead" }, [
      el("p", { "class": "qp-where", text: (review ? "Review: " : "") + where }),
      sitting ? clockBox() : null,
      el("h2", { "class": "qp-ref", id: "qpHead", tabindex: "-1" }, [sc.ref + " ", el("span", { "class": "qp-marks", text: "(" + plural(marks, "mark") + ")" })]),
      sitting ? null : kas.length === 1 ? el("p", { "class": "qp-ka" }, [kaName(it.ka) + ". ",
        it.page.indexOf("#") > 0 ? el("a", { href: it.page, target: "_blank", rel: "noopener", "aria-label": "This question on its practice page (opens in a new tab)" }, ["On its practice page"])
          : el("a", { href: it.page, target: "_blank", rel: "noopener", "aria-label": "More practice on this topic (opens in a new tab)" }, ["More practice"])])
        : el("p", { "class": "qp-ka qp-kas" }, ["Practice pages: "].concat(kas.map(function (x) {
          return el("a", { href: x.page, target: "_blank", rel: "noopener", "aria-label": kaName(x.ka) + " practice page (opens in a new tab)" }, [kaName(x.ka)]);
        })))
    ]);
    var askBtn = el("button", { type: "button", "class": "qp-btn qp-small", id: "qpAskBtn" });
    function onAsk() { return its.some(function (x) { return rec.ask.indexOf(x.id) >= 0; }); }
    function paintAsk() {
      var on = onAsk();
      askBtn.setAttribute("aria-pressed", on ? "true" : "false");
      askBtn.textContent = on ? "On my ask list" : "Ask my teacher";
    }
    askBtn.addEventListener("click", function () {
      var on = onAsk();
      its.forEach(function (x) {
        var k = rec.ask.indexOf(x.id);
        if (on && k >= 0) { rec.ask.splice(k, 1); }
        if (!on && k < 0) { rec.ask.push(x.id); }
      });
      say(on ? "Taken off your ask-my-teacher list." : "Added to your ask-my-teacher list.");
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
    var tools = el("div", { "class": "qp-tools" }, [sheetBtn].concat(sheetLinks, [sitting ? null : askBtn]));

    var answer = el("div", { "class": "qp-answer" });
    var status = el("p", { "class": "qp-status", id: "qpStatus", "aria-live": "polite" });
    if (sitting) { sitUI(sc, answer); }
    else if (it.type === "mc") { mcUI(it, run.ans[it.id], answer, status, review); }
    else { writtenUI(sc, answer, status, miBoxes, frame, review); }

    var foot = el("div", { "class": "qp-foot" + (sitting ? " qp-sitfoot" : "") });
    var nextBtn;
    function go(by) { return function () { if (by > 0 || listed) { settleHere(); } run.i += by; saveRun(); question(); }; }
    function isDone() { return its.every(function (x) { return run.ans[x.id].done; }); }
    function paintNext() {
      if (review || !nextBtn) { return; }
      if (listed) { nextBtn.classList.toggle("primary", isDone()); return; }
      if (sitting) { return; }
      var last = isSet && isLast();
      nextBtn.textContent = last ? "See my results" : (isDone() ? "Next question" : "Skip this question");
      nextBtn.classList.toggle("primary", isDone());
    }
    if (review) {
      foot.appendChild(btn("Back to my results", results, "primary", { id: "qpBackResults" }));
      if (run.i > 0) { foot.appendChild(btn("Previous", function () { run.i--; question(); }, "qp-small")); }
      if (!isLast()) { foot.appendChild(btn("Next", function () { run.i++; question(); }, "qp-small")); }
    } else if (listed) {
      if (!isLast()) { nextBtn = btn("Next in the list", go(1), "", { id: "qpNext" }); foot.appendChild(nextBtn); }
      if (run.i > 0) { foot.appendChild(btn("Previous", go(-1), "qp-small", { id: "qpPrev" })); }
      foot.appendChild(btn("Back to the list", backToList, "qp-small", { id: "qpList" }));
    } else if (sitting) {
      if (!isLast()) { nextBtn = btn("Next question", go(1), "primary", { id: "qpNext" }); foot.appendChild(nextBtn); }
      if (run.i > 0) { foot.appendChild(btn("Previous", go(-1), "qp-small", { id: "qpPrev" })); }
      foot.appendChild(btn("All questions", allQuestions, "qp-small", { id: "qpAll" }));
      foot.appendChild(btn("Finish and mark", askFinish, "qp-small" + (isLast() ? " primary" : ""), { id: "qpEnd" }));
    } else {
      nextBtn = btn("", function () {
        settleHere();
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
      if (run.i > 0) { foot.appendChild(btn("Previous", go(-1), "qp-small", { id: "qpPrev" })); }
      if (paper) { foot.appendChild(btn("Finish marking later", function () { saveRun(); home(); window.scrollTo(0, 0); focusHead(); }, "qp-small", { id: "qpLater" })); }
      else if (!(isSet && isLast())) {
        foot.appendChild(btn(isSet ? "End the set" : "Finish", finish, "qp-small", { id: "qpEnd" }));
      }
    }
    paintNext();
    run.paintNext = paintNext;

    var side = el("div", { "class": "qp-side" }, [
      /* the answer first, the sheet and ask buttons under it: a question of six parts keeps every mark row in view */
      el("div", { "class": "qp-sidebody" }, [head, answer, status, tools]),
      foot
    ]);
    var sheets = hasSheets ? sheetsPanel() : null;
    app.appendChild(el("div", { "class": "qp-stage " + unitClass(it.unit), "data-qp-item": its.map(function (x) { return x.id; }).join(" "), "data-qp-type": it.type }, [frame, side, sheets]));
    /* one column: the clock is under the question, so the time also sits in the corner of the screen */
    if (sitting && !run.clock.off) { app.appendChild(el("p", { "class": "qp-pill", id: "qpPill", "aria-hidden": "true" })); paintClock(); }
    warnOff();
    window.scrollTo(0, 0);
    fitStage();
    scrollCue(frame);
    reportAbout(sc.ref);
    focusHead();
    if (sitting && !run.clock.off && run.clock.left <= 0) { timeUp(); }      /* the page was closed at "Time is up" */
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

  /* one set of marks for each item on the screen: each item is saved when all its own parts have a mark */
  function writtenUI(sc, box, status, miBoxes, frame, review) {
    var its = sc.its, A = its.map(function (it) { return run.ans[it.id]; });
    its.forEach(function (it, n) {
      if (!Array.isArray(A[n].parts) || A[n].parts.length !== partsOf(it).length) { A[n].parts = partsOf(it).map(function () { return null; }); }
    });
    var marksBox = el("div", { "class": "qp-parts", id: "qpParts", hidden: true });
    var showBtn = btn("Show the marking", reveal, "primary", { id: "qpShow", "aria-expanded": "false", "aria-controls": miBoxes.map(function (m) { return m.id; }).join(" ") });

    function reveal(quiet) {
      A.forEach(function (a) { a.shown = true; });
      showBtn.hidden = true;
      showBtn.setAttribute("aria-expanded", "true");
      its.forEach(function (it, n) {
        var miBox = miBoxes[n];
        if (!miBox.hidden) { return; }
        miBox.hidden = false;
        miBox.appendChild(el("h3", { "class": "qp-mihead", id: "qpMiHead" + (n || ""), tabindex: "-1", text: "Marking instructions" + (sc.whole && sc.q.at[it.id] ? " for " + sc.q.at[it.id] : "") }));
        if (it.mi) { miBox.appendChild(crop(it.mi)); }
        if (it.mi_note) { miBox.appendChild(el("p", { "class": "qp-minote", html: it.mi_note })); }
        if (!it.mi && !it.mi_note) { miBox.appendChild(el("p", { "class": "qp-minote", text: "The marking for this question is on its practice page." })); }
        if ((it.skills || []).indexOf("open") >= 0) {
          miBox.appendChild(el("p", { "class": "qp-minote qp-openline", text: "This is an open-ended question, so there is more than one good answer. Ask your teacher to read yours." }));
        }
      });
      marksBox.hidden = false;
      if (quiet !== true) {
        var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (wide()) { frame.scrollTo({ top: miBoxes[0].offsetTop - 6, behavior: reduce ? "auto" : "smooth" }); }
        else { miBoxes[0].scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }); }
        say("Marking instructions shown under " + (its.length > 1 ? "each part" : "the question") + ". Tap the marks you earned for each part.");
        /* the button just pressed is now hidden: focus goes on to the first mark, not back to the top of the page */
        var first = marksBox.querySelector(".qp-mk:not([disabled])");
        if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
      }
    }
    function full(a) { return a.parts.every(function (v) { return v !== null; }); }
    function total(a) { return a.parts.reduce(function (s, v) { return s + (v || 0); }, 0); }
    function paintStatus() {
      if (!A[0].shown) { status.textContent = review ? (run.mode === "paper" ? "Not marked." : "Not answered.") : ""; return; }
      status.textContent = A.every(full) ? (review ? "Your marks: " : "Saved: ") + A.reduce(function (s, a) { return s + total(a); }, 0) + " of " + marksOf(its) + "."
        : left();
    }
    /* once a mark is given, say which parts still have none */
    function left() {
      var names = [];
      if (!A.some(function (a) { return a.parts.some(function (v) { return v !== null; }); })) { return "Choose the marks you earned for each part."; }
      its.forEach(function (it, n) {
        if (!started(A[n]) && !(run.mode === "paper" && !A[n].done)) { return; }
        A[n].parts.forEach(function (v, k) { if (v === null) { names.push((sc.labels[it.id] || [])[k] || partsOf(it)[k].label); } });
      });
      if (!names.length) { return "Choose the marks you earned for each part."; }
      return "No mark yet for " + (names.length > 3 ? names.length + " parts" : names.join(", ")) + ". " + (names.length > 1 ? "They count" : "It counts") + " as 0 when you move on.";
    }
    var row = 0;
    its.forEach(function (it, n) {
      var a = A[n], names = sc.labels[it.id] || [];
      partsOf(it).forEach(function (p, k) {
        var labId = "qpPart" + row++;
        var label = names[k] || p.label;
        var group = el("div", { "class": "qp-mks", role: "group", "aria-labelledby": labId });
        for (var m = 0; m <= p.marks; m++) {
          (function (m) {
            group.appendChild(el("button", { type: "button", "class": "qp-mk", "data-part": k, "data-item": n, "data-mark": m, disabled: review,
              "aria-pressed": a.parts[k] === m ? "true" : "false", "aria-label": m + " of " + p.marks,
              on: { click: function () {
                a.parts[k] = m;
                [].forEach.call(group.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-mark") === String(m) ? "true" : "false"); });
                if (full(a)) {
                  a.got = total(a); a.max = it.marks; a.done = true;
                  commit(it, a);
                  if (run.paintNext) { run.paintNext(); }
                } else { saveRun(); }
                paintStatus();
                /* the saved line sits under the last part: bring it into the panel's view, never the page's */
                if (A.every(full) && wide() && status.scrollIntoView) { status.scrollIntoView({ block: "nearest" }); }
              } } }, [String(m)]));
          })(m);
        }
        marksBox.appendChild(el("div", { "class": "qp-part" }, [
          el("span", { "class": "qp-partlab", id: labId }, label === "whole question" ? [el("b", { text: "Whole question" }), hid(": "), el("span", { text: plural(p.marks, "mark") })]
            : [hid("Part "), el("b", { text: label }), hid(": "), el("span", { text: plural(p.marks, "mark") })]),
          group
        ]));
      });
    });
    box.appendChild(showBtn);
    box.appendChild(marksBox);
    if (review && !A.some(function (a) { return a.done; })) { showBtn.hidden = true; }
    if (A[0].shown) { reveal(true); }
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
    if (run.qs) { run.qs.forEach(function (id) { settle(qById[id].ids); }); } else { run.ids.forEach(function (id) { settle([id]); }); }
    var answered = doneCount(), exam = run.mode === "paper";
    if (!answered && !exam) { endRun(); return home(); }
    var p = P();
    run.over = true;
    if (exam && p && D.badge) { p.record(D.badge, answered === run.ids.length ? 1 : 0, 1); }
    /* the scored badge is "a set finished": yes or no for this set, never one set's count against another's length */
    if (run.target && p && D.badge) { p.record(D.badge, answered === run.ids.length ? 1 : 0, 1); }
    if (run.target && run.atype && answered === run.ids.length && p && p.count) { p.count("qp-atype-set", 1, { to: true }); }
    endRun();
    results(true);
  }
  function runTotals() {
    var got = 0, max = 0, skipped = 0, byKa = {}, order = [];
    run.ids.forEach(function (id) {
      var it = byId[id], a = run.ans[id];
      if (!a || !a.done) {
        skipped++;
        if (run.mode !== "paper") { return; }     /* in a paper, a question with no answer scores 0 */
        a = { got: 0 };
      }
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
    if (run.all) { run.qs = run.all; }
    var t = runTotals(), exam = run.mode === "paper";
    var line = t.got + " of " + plural(t.max, "mark") + " (" + pct(t.got, t.max) + "%)";
    var rows = t.order.map(function (k) {
      var r = t.byKa[k];
      return el("tr", null, [
        el("th", { scope: "row", text: kaName(k) }),
        el("td", { text: r.got + " of " + r.max }),
        el("td", { text: pct(r.got, r.max) + "%" })
      ]);
    });
    var screens = run.qs ? run.qs.map(function (id) { return qById[id]; }) : run.ids.map(function (id) { return { ref: byId[id].ref, ids: [id] }; });
    var list = el("ol", { "class": "qp-reslist" }, screens.map(function (s, n) {
      var it = { ref: s.ref, marks: 0 }, a = { got: 0 }, done = false;
      s.ids.forEach(function (id) {
        var b = run.ans[id];
        it.marks += byId[id].marks;
        if (b && b.done) { done = true; a.got += b.got; }
      });
      var state = !done ? (exam && byId[s.ids[0]].type !== "mc" ? "not marked" : "not answered") : a.got === it.marks ? "full marks" : "marks dropped";
      return el("li", { "class": "qp-res" + (!done ? " is-none" : a.got === it.marks ? " is-full" : " is-lost") }, [
        el("span", { "class": "qp-resref", text: it.ref }),
        el("span", { "class": "qp-resmk", text: (done ? a.got + " of " + it.marks : "0 of " + it.marks) + ", " + state }),
        btn("Review", function () { run.review = true; run.i = n; question(); }, "qp-small", { "aria-label": "Review " + it.ref })
      ]);
    }));
    var sim = similarPool(t), ms = mistakes();
    var acts = el("div", { "class": "qp-links" }, [
      sim.length ? btn("Practise similar questions", function () { startSet(sim, run.target || 20, "similar", "Practise similar"); }, "primary", { id: "qpSimilar" }) : null,
      ms.length ? btn("Review my mistakes (" + ms.length + ")", startMistakes, "", { id: "qpMistakes" }) : null,
      btn("Strengths map", strengths, "", { id: "qpMap" }),
      btn("Back to the start", home, sim.length ? "" : "primary", { id: "qpHome" })
    ]);
    app.appendChild(el("div", { "class": "qp-sub qp-results" }, [
      heading(exam ? "Your results: " + paperById[run.paper].name : "Your results"),
      el("p", { "class": "qp-score", id: "qpScore", text: line }),
      exam && !run.clock.off ? el("p", { "class": "qp-stat", id: "qpTime", text: "Time used: " + inWords(paperById[run.paper].minutes * 60 - run.clock.left) + " of " + inWords(paperById[run.paper].minutes * 60) + "." }) : null,
      t.skipped ? el("p", { "class": "qp-stat", text: exam ? "Questions with no answer or no marks count as 0." : plural(t.skipped, "question") + " not answered, so not counted." }) : null,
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
    if (announce === true) { say((exam ? "Paper" : "Set") + " finished. You scored " + line + "."); }
  }

  /* ============================================================
     Find a question
     ============================================================ */
  function yearOf(q) { return paperById[q.p].year || byId[q.ids[0]].year || 0; }
  /* the heading a question sits under in the list: its year, or which specimen paper */
  function groupOf(q) {
    var p = paperById[q.p];
    if (p.id === "tasks") { return p.name; }
    if (/sqp/.test(p.id)) { return p.name.replace(/ Paper \d$/, "").replace(/^(\d{4} )?specimen/i, "$& paper"); }
    return String(yearOf(q));
  }
  function itemsOf(q) { return q.ids.map(function (id) { return byId[id]; }); }
  /* the same marks can be held another way ("also"): the filters look at those items too */
  function allItems(q) { return q.ids.concat(q.also || []).map(function (id) { return byId[id]; }); }
  function hitsOf(q, f) { return allItems(q).filter(function (it) { return matches(it, f); }); }

  /* words are compared as a pupil types them: no capitals, accents or apostrophes, and the start of a word is enough */
  function plain(t) {
    t = String(t).toLowerCase();
    if (t.normalize) { t = t.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    return t.replace(/['’]/g, "").replace(/[^a-z0-9\u03b1-\u03c9]+/g, " ").trim();
  }
  function wordsOf(t) {
    return plain(t).split(" ").filter(Boolean);
  }
  /* "batteries" also finds "battery" and "waves" finds "wave", as whole words, so that "lens" does not find "length" */
  function hasWord(text, w) {
    if (text.indexOf(" " + w) >= 0) { return true; }
    if (w.length < 4 || !/[^s]s$/.test(w)) { return false; }
    return [w.slice(0, -1), w.replace(/es$/, ""), w.replace(/ies$/, "y")].some(function (x) { return x !== w && text.indexOf(" " + x + " ") >= 0; });
  }
  function textOf(q) {
    if (!q.text) {
      q.text = " " + plain([q.ref].concat(allItems(q).map(function (it) {
        return [kaName(it.ka), (unitById[it.unit] || {}).name || "", it.q.alt || ""].join(" ");
      })).join(" ")) + " ";
    }
    return q.text;
  }

  /* the pupil's latest marks on a question: { got, max, part } (part: only some of it is tried), or null */
  function scoreOf(q) {
    var read = function (ids) {
      var s = { got: 0, max: 0, n: 0 };
      ids.forEach(function (id) { var r = rec.q[id]; if (r && r.n) { s.got += r.got; s.max += r.max; s.n++; } });
      return s;
    };
    var s = read(q.ids);
    if (s.n) { s.part = s.n < q.ids.length; return s; }
    s = q.also ? read(q.also.slice(0, 1)) : s;
    if (!s.n) { return null; }
    s.part = true;
    return s;
  }
  function colourOf(s) { return !s ? "none" : pct(s.got, s.max) >= 70 ? "top" : pct(s.got, s.max) >= 50 ? "low" : "under"; }

  function found(f) {
    var words = wordsOf(f.q), from = Number(f.from) || 0, to = Number(f.to) || 9999;
    if (from > to) { var t = from; from = to; to = t; }
    return D.questions.filter(function (q) {
      if (f.paper && q.p !== f.paper) { return false; }
      if ((f.from || f.to) && (yearOf(q) < from || yearOf(q) > to)) { return false; }
      if (!hitsOf(q, f).length) { return false; }
      if (f.show) {
        var s = scoreOf(q);
        if (f.show === "new" && s) { return false; }
        if (f.show === "lost" && !(s && s.got < s.max)) { return false; }
        if (f.show === "ask" && !allItems(q).some(function (it) { return rec.ask.indexOf(it.id) >= 0; })) { return false; }
      }
      return words.every(function (w) { return hasWord(textOf(q), w); });
    });
  }
  function marksIn(qs) { return qs.reduce(function (s, q) { return s + marksOf(itemsOf(q)); }, 0); }

  /* when only some of a question matches the filters: which parts, in words, and their marks */
  function topicParts(q) {
    var f = run.filt, hit = hitsOf(q, f);
    if (!q.at || !hit.length || !(f.unit || f.ka || f.skill || f.a)) { return null; }
    var on = hit.filter(function (it) { return q.ids.indexOf(it.id) >= 0; });
    if (on.length === q.ids.length) { return null; }
    if (!on.length) { on = hit.slice(0, 1); }
    var names = [];
    on.forEach(function (it) { if (q.at[it.id]) { names = names.concat(q.at[it.id].split(/, | and /)); } });
    if (!names.length) { return null; }
    names = names.filter(function (x, n) { return names.indexOf(x) === n; });
    var many = names.length > 1;
    return { ids: on.map(function (it) { return it.id; }),
      text: (many ? "Parts " + names.slice(0, -1).join(", ") + " and " + names[names.length - 1] + " are" : "Part " + names[0] + " is") +
        (f.unit || f.ka ? " on this topic: " : " what you filtered for: ") + plural(marksOf(on), "mark") + "." };
  }

  /* ----- the filters in the address: what Share sends, and what a reload comes back to ----- */
  var FKEYS = ["unit", "ka", "paper", "from", "to", "show", "type", "skill", "a", "q"];
  function hashOf(f) {
    var out = FKEYS.filter(function (k) { return f[k]; }).map(function (k) { return k + "=" + encodeURIComponent(f[k] === true ? "1" : f[k]); });
    return "#find" + (out.length ? "?" + out.join("&") : "");
  }
  function setHash(h) {
    if ((window.location.hash || "") === h) { return; }
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search + h); } catch (e) {}
  }
  function readHash() {
    var m = /^#find(?:\?(.*))?$/.exec(window.location.hash || "");
    if (!m || !D.questions || !D.questions.length) { return false; }
    var got = {};
    (m[1] || "").split("&").forEach(function (kv) {
      var at = kv.indexOf("=");
      if (at < 1) { return; }
      try { got[kv.slice(0, at)] = decodeURIComponent(kv.slice(at + 1).replace(/\+/g, " ")); } catch (e) {}
    });
    var f = copy(NOFIND);
    var has = function (list, id) { return (list || []).some(function (x) { return x.id === id; }); };
    /* a link can be old, or typed: anything this course does not know is left out */
    if (has(D.units, got.unit)) { f.unit = got.unit; }
    if (has(kaList(), got.ka)) { f.ka = got.ka; }
    if (paperById[got.paper]) { f.paper = got.paper; }
    var held = function (y) { return D.questions.some(function (q) { return String(yearOf(q)) === y && y !== "0"; }); };
    if (held(got.from)) { f.from = got.from; }
    if (held(got.to)) { f.to = got.to; }
    if (["new", "lost", "ask"].indexOf(got.show) >= 0) { f.show = got.show; }
    if (got.type === "mc" || got.type === "written") { f.type = got.type; }
    if (has(D.skills, got.skill)) { f.skill = got.skill; }
    f.a = got.a === "1";
    f.q = String(got.q || "").slice(0, 80);
    find = f;
    return true;
  }
  var SHOWS = [{ id: "", name: "Every question" }, { id: "new", name: "Not tried yet" }, { id: "lost", name: "Marks dropped" }, { id: "ask", name: "On my ask list" }];
  function summary(f) {
    var bits = [], name = function (list, id) { return list.filter(function (x) { return x.id === id; }).map(function (x) { return x.name; })[0]; };
    if (f.ka) { bits.push(kaName(f.ka)); } else if (f.unit) { bits.push(unitById[f.unit].name); }
    if (f.paper) { bits.push(paperById[f.paper].name); }
    if (f.from || f.to) { bits.push(f.from === f.to ? f.from : f.from && f.to ? f.from + " to " + f.to : f.from ? "from " + f.from : "up to " + f.to); }
    if (f.show) { bits.push(name(SHOWS, f.show).toLowerCase()); }
    if (f.type) { bits.push(f.type === "mc" ? "multiple choice" : "written"); }
    if (f.skill) { bits.push(name(D.skills, f.skill)); }
    if (f.a) { bits.push("A-type"); }
    if (f.q) { bits.push("“" + f.q + "”"); }
    return bits.join(", ");
  }

  /* ----- the find view: filters | list ----- */
  function finder() {
    clear();
    run = null;
    document.body.classList.add("qp-running");
    var side = el("div", { "class": "qp-filters", id: "qpFilters" });
    var list = el("div", { "class": "qp-list", id: "qpListBox" });
    var wrap = el("div", { "class": "qp-find" }, [side, list]);
    app.appendChild(wrap);
    function change(k, id) {
      return function (v) {
        var words = document.getElementById("qpWords");
        window.clearTimeout(findWait);
        if (words) { find.q = words.value.trim(); }
        find[k] = v;
        if (k === "unit") { find.ka = ""; }
        drawSide(); drawList(); focusSel(id);
      };
    }
    function drawSide() {
      side.innerHTML = "";
      var all = D.items, any = function (fn) { return all.some(fn); };
      var units = (D.units || []).filter(function (u) { return any(function (it) { return it.unit === u.id; }); });
      var kas = kaList().filter(function (k) { return !find.unit || k.unit === find.unit; });
      var skills = (D.skills || []).filter(function (s) { return any(function (it) { return (it.skills || []).indexOf(s.id) >= 0; }); });
      var years = [];
      D.questions.forEach(function (q) { var y = yearOf(q); if (y && years.indexOf(y) < 0) { years.push(y); } });
      years.sort(function (a, b) { return b - a; });
      var opt = function (first, xs) { return [{ id: "", name: first }].concat(xs); };
      var ys = function (w) { return opt(w + ": any year", years.map(function (y) { return { id: String(y), name: w + ": " + y }; })); };
      var search = el("input", { type: "search", id: "qpWords", "class": "qp-select", value: find.q, placeholder: "Search for a word", maxlength: "80", autocomplete: "off", enterkeyhint: "search" });
      search.addEventListener("input", function () {
        window.clearTimeout(findWait);
        findWait = window.setTimeout(function () { find.q = search.value.trim(); drawList(); }, 200);
      });
      search.addEventListener("keydown", function (e) { if (e.key === "Enter") { search.blur(); } });
      var row = el("div", { "class": "qp-filtbody", id: "qpFiltBody" }, [
        el("div", { "class": "qp-field" }, [el("label", { "for": "qpWords", text: "Search for a word" }), search]),
        units.length > 1 ? select("Unit", find.unit, opt("Every unit", units), change("unit", "qpSelUnit")) : null,
        kas.length > 1 || find.ka ? select("Key area", find.ka, opt("Every key area", kas), change("ka", "qpSelKeyarea")) : null,
        select("Paper", find.paper, opt("Every paper", D.papers.map(function (p) { return { id: p.id, name: p.name + (p.full ? " (whole paper)" : "") }; })), change("paper", "qpSelPaper")),
        select("Show", find.show, SHOWS, change("show", "qpSelShow")),
        btn("", function () { findMore = !findMore; drawSide(); drawList(); fitStage(); focusSel("qpMore"); }, "qp-morebtn",
          { id: "qpMore", "aria-expanded": findMore ? "true" : "false", "aria-controls": "qpMoreBody" })
      ]);
      var more = el("div", { "class": "qp-filtbody qp-morebody", id: "qpMoreBody", hidden: !findMore }, [
        select("From", find.from, ys("From"), change("from", "qpSelFrom")),
        select("To", find.to, ys("To"), change("to", "qpSelTo")),
        any(function (it) { return it.type === "mc"; }) && any(function (it) { return it.type === "written"; })
          ? select("Type", find.type, opt("Every type", [{ id: "mc", name: "Multiple choice" }, { id: "written", name: "Written" }]), change("type", "qpSelType")) : null,
        skills.length ? select("Skill", find.skill, opt("Every skill", skills), change("skill", "qpSelSkill")) : null
      ]);
      if (any(function (it) { return it.a; })) {
        var cb = el("input", { type: "checkbox", id: "qpFindA", checked: find.a, on: { change: function () { change("a", "qpFindA")(cb.checked); } } });
        more.appendChild(el("label", { "class": "qp-check", "for": "qpFindA" }, [cb, el("span", { text: "A-type only" })]));
      }
      side.appendChild(el("div", { "class": "qp-findtop" }, [
        btn("Back", home, "qp-quiet", { id: "qpFindBack", "aria-label": "Back to the start" }),
        heading("Find a question"),
        btn("Clear", function () { window.clearTimeout(findWait); find = copy(NOFIND); drawSide(); drawList(); focusHead(); }, "qp-quiet", { id: "qpClear", "aria-label": "Clear the filters" })
      ]));
      side.appendChild(row);
      side.appendChild(more);
      [].forEach.call(side.querySelectorAll("select"), function (x) { x.classList.toggle("is-on", !!x.value); });
    }
    function drawList() {
      setHash(hashOf(find));
      var qs = found(find), none = !qs.length, p = paperById[find.paper];
      var tally = none ? "No questions match. Change or clear a filter." : plural(qs.length, "question") + ", " + plural(marksIn(qs), "mark");
      if (list.firstChild) { say(tally); }
      document.getElementById("qpClear").hidden = !summary(find);
      /* a filter that is on but out of sight is counted on the button */
      var tucked = ["from", "to", "type", "skill", "a"].filter(function (k) { return find[k]; }).length;
      document.getElementById("qpMore").textContent = findMore ? "Fewer filters" : "More filters" + (tucked ? " (" + tucked + ")" : "");
      list.innerHTML = "";
      list.scrollTop = 0;
      if (p) {
        list.appendChild(el("div", { "class": "qp-sit" }, p.full && p.minutes ? [
          el("p", { text: p.name + " is complete: " + plural(p.marks, "mark") + ", " + inWords(p.minutes * 60) + "." }),
          btn("Sit this paper", function () { askSit(p); }, "qp-small primary", { id: "qpSit" })
        ] : [el("p", { text: p.name + " is not complete here" + (p.marks ? " (" + p.held + " of " + p.marks + " marks)" : "") + ", so there is no timer." })]));
      }
      list.appendChild(el("div", { "class": "qp-listhead" }, [
        el("p", { "class": "qp-match", id: "qpFound", text: tally }),
        none ? null : btn("Start at the top", function () { openList(qs, 0); }, "qp-small" + (p && p.full ? "" : " primary"), { id: "qpTop" }),
        btn("Share", shareView, "qp-small", { id: "qpShare" }),
        none ? null : btn("Print", function () { printView(qs); }, "qp-small", { id: "qpPrintBtn" })
      ]));
      if (none) { return; }
      /* under each year, so the year is not said again on every line */
      var groups = [];
      qs.forEach(function (q, n) {
        var name = groupOf(q);
        if (!groups.length || groups[groups.length - 1].name !== name) { groups.push({ name: name, qs: [] }); }
        groups[groups.length - 1].qs.push([q, n]);
      });
      groups.forEach(function (g) {
        list.appendChild(el("h3", { "class": "qp-year", text: g.name }));
        list.appendChild(el("ol", { "class": "qp-rows" }, g.qs.map(function (x) {
          var q = x[0], n = x[1], its = itemsOf(q), s = scoreOf(q), kas = [], m = marksOf(its);
          var shown = (find.ka || find.unit ? hitsOf(q, find) : []).concat(its), rowUnit = shown[0].unit;     /* the topic asked for comes first */
          shown.forEach(function (it) { if (kas.indexOf(kaName(it.ka)) < 0) { kas.push(kaName(it.ka)); } });
          var ref = q.p === "tasks" ? q.ref : q.ref.replace(/^\d{4}(?! specimen)[, ]+|^(\d{4} )?[Ss]pecimen( paper)?[, ]+/, "");
          return el("li", null, [el("button", { type: "button", "class": "qp-row qp-band-" + colourOf(s), "data-q": q.id, on: { click: function () { openList(qs, n); } } }, [
            el("span", { "class": "qp-rowref" }, [ref !== q.ref ? el("span", { "class": "visually-hidden", text: g.name + " " }) : null, ref]),
            el("span", { "class": "qp-rowka " + unitClass(rowUnit) }, [el("span", { text: kas.join(", ") })]),
            el("span", { "class": "qp-rowmk", text: plural(m, "mark") }),
            el("span", { "class": "qp-rowgot" }, [s ? s.got + " of " + s.max + (s.part ? " so far" : "") : el("span", { "class": "visually-hidden", text: "not tried" })])
          ])]);
        })));
      });
    }
    drawSide(); drawList();
    window.scrollTo(0, 0);
    fitStage();
  }
  function openList(qs, at) {
    var ids = [];
    qs.forEach(function (q) { ids = ids.concat(q.ids); });
    begin({ mode: "list", qs: qs.map(function (q) { return q.id; }), ids: ids, filt: copy(find) }, at);
  }
  /* back to the list, at the question just left (it may have dropped out: "not tried yet" is one of the filters) */
  function backToList() {
    settleHere();
    var id = run.qs[run.i], rest = run.qs.slice(run.i);
    finder();
    var rows = [].slice.call(app.querySelectorAll(".qp-row"));
    var row = null;
    [id].concat(rest).some(function (x) { row = rows.filter(function (b) { return b.getAttribute("data-q") === x; })[0]; return !!row; });
    if (!row) { return focusHead(); }
    row.scrollIntoView({ block: "center" });
    try { row.focus({ preventScroll: true }); } catch (e) { row.focus(); }
  }

  /* ----- a window over the page: holds the focus, Escape and Close leave it ----- */
  /* Safari does not give a tapped button the focus, so the button that opens a window is noted here */
  var pressed = null;
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("button, a[href]") : null;
    if (t && !t.closest(".qp-pop")) { pressed = t; }
  }, true);
  function popup(title, body, opts) {
    var o = opts || {}, back = pressed && document.body.contains(pressed) ? pressed : document.activeElement;
    var h = el("h2", { "class": "qp-h", id: "qpPopHead", tabindex: "-1", text: title });
    var box = el("div", { "class": "qp-popbox", role: "dialog", "aria-modal": "true", "aria-labelledby": "qpPopHead" }, [h].concat(body));
    var pop = el("div", { "class": "qp-pop" + (o.cls ? " " + o.cls : "") }, [box]);
    function close(quiet) {
      document.body.classList.remove("qp-printing");
      if (pop.parentNode) { pop.parentNode.removeChild(pop); }
      if (quiet !== true && back && document.body.contains(back)) { back.focus(); }
    }
    pop.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !o.hold) { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") { return; }
      var stops = [].filter.call(box.querySelectorAll("button, a[href], input, [tabindex='0']"), function (n) { return n.offsetParent !== null && !n.disabled; });
      if (!stops.length) { e.preventDefault(); return; }
      var first = stops[0], last = stops[stops.length - 1], now = document.activeElement;
      if (e.shiftKey && (now === first || now === h)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
    });
    pop.escape = o.hold ? null : close;
    if (!o.hold) { pop.addEventListener("click", function (e) { if (e.target === pop) { close(); } }); }
    [].forEach.call(app.querySelectorAll(".qp-pop"), function (n) { n.parentNode.removeChild(n); });
    app.appendChild(pop);
    h.focus();
    return close;
  }

  /* ----- share: a link and a QR code of the filters, drawn on the device ----- */
  function shareView() {
    var url = window.location.origin + window.location.pathname + hashOf(find);
    var status = el("p", { "class": "qp-status", "aria-live": "polite" });
    var link = el("input", { type: "text", "class": "qp-select", id: "qpLink", readonly: true, value: url, "aria-label": "The link" });
    var pic = el("div", { "class": "qp-qr", id: "qpQr" });
    var close = popup("Share this list", [
      el("p", { "class": "qp-stat", text: NAME + ": " + (summary(find) || "every question") }),
      pic, link,
      el("div", { "class": "qp-links" }, [
        btn("Copy the link", function () {
          var done = function () { status.textContent = "Copied."; };
          var hand = function () {
            link.focus(); link.select();
            var ok = false;
            try { ok = document.execCommand("copy"); } catch (e) {}
            if (ok) { done(); } else { status.textContent = "Select the link above and copy it."; }
          };
          if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, hand); } else { hand(); }
        }, "primary", { id: "qpCopy" }),
        btn("Large QR code", function () { pic.parentNode.classList.toggle("is-large"); }, "", { id: "qpQrBig" }),
        btn("Close", function () { close(); }, "", { id: "qpPopClose" })
      ]),
      status,
      el("p", { "class": "qp-stat", text: "The link holds the filters only, nothing about you." })
    ]);
    function draw() {
      var svg = window.QRCode && window.QRCode.svg(url, "QR code of the link");
      if (svg) { pic.innerHTML = svg; } else { pic.appendChild(el("p", { text: "The QR code could not be drawn. The link still works." })); }
    }
    if (window.QRCode) { draw(); return; }
    var s = el("script", { src: QR_URL });
    s.onload = draw; s.onerror = draw;
    document.head.appendChild(s);
  }

  /* ----- print ----- */
  var PRINT_PT = 728;                 /* the printed height of an A4 page inside its margins, in points */
  function printWidth(c) { return Math.min(510, (c.minw || 550) / 1.1667); }     /* a crop at the size of the paper */
  function printView(qs) {
    var pick = {}, want = { q: true, mi: true, log: false, sheets: false };
    var had = {};                     /* a question the SQA used in two papers is ticked once, not printed twice */
    qs.forEach(function (q) { pick[q.id] = !q.ids.every(function (i) { return had[i]; }); q.ids.forEach(function (i) { had[i] = true; }); });
    var chosen = function () { return qs.filter(function (q) { return pick[q.id]; }); };
    var labels = {}, count = el("p", { "class": "qp-stat", id: "qpPrintCount", role: "status" });
    var tick = function (id, text, on, fn) {
      var cb = el("input", { type: "checkbox", id: id, checked: on, on: { change: function () { fn(cb.checked); paint(); } } });
      labels[id] = el("span", { text: text });
      return el("label", { "class": "qp-check", "for": id }, [cb, labels[id]]);
    };
    function pagesOf(part) {
      /* fill the pages as the browser will: a picture is never split, and a heading stays with what follows it */
      var pages = 0, at = PRINT_PT, put = function (h) {
        if (at + h > PRINT_PT) { pages++; at = 0; }
        at += Math.min(h, PRINT_PT);
      };
      chosen().forEach(function (q) {
        var head = 34;
        itemsOf(q).forEach(function (it) {
          var c = part === "q" ? it.q : it.mi;
          (c ? c.pieces && c.pieces.length ? c.pieces : [c] : [{ w: 0 }]).forEach(function (p) {
            put(head + (p.w ? Math.min(652, p.h / p.w * printWidth(c)) : 34));
            head = 0;
          });
          at += 8;
        });
      });
      return pages;
    }
    function paint() {
      var n = chosen(), a = pagesOf("q"), b = pagesOf("mi"), all = (want.q ? a : 0) + (want.mi ? b : 0);
      labels.qpPrQ.textContent = "Questions, about " + plural(a, "page");
      labels.qpPrMi.textContent = "Marking instructions, on separate pages, about " + plural(b, "page");
      count.textContent = plural(n.length, "question") + ", " + plural(marksIn(n), "mark") + "." + (all > LONG_PRINT ? " That is a long print. Untick some questions, or go back and use the filters." : "");
      document.getElementById("qpPrintGo").disabled = !n.length || !(want.q || want.mi || want.log || want.sheets);
    }
    var hasSheets = (D.sheets || []).some(function (s) { return s.img || s.pieces; });
    var status = el("p", { "class": "qp-status", "aria-live": "polite" });
    var busy = false;                 /* not "disabled": a disabled button drops the focus, and Escape with it */
    var go = btn("Print", function () {
      if (busy) { return; }
      busy = true;
      status.textContent = "Getting the pages ready.";
      printNow(chosen(), want, function (bad) { busy = false; status.textContent = bad ? plural(bad, "picture") + " did not load. Check your connection and print again." : ""; });
    }, "primary", { id: "qpPrintGo" });
    var close = popup("Print", [
      count,
      tick("qpPrQ", "Questions", true, function (v) { want.q = v; }),
      tick("qpPrMi", "Marking instructions", true, function (v) { want.mi = v; }),
      tick("qpPrLog", "Revision log: this list as a table to colour in", false, function (v) { want.log = v; }),
      hasSheets ? tick("qpPrSheets", "Data and relationships sheets", false, function (v) { want.sheets = v; }) : null,
      el("details", { "class": "qp-choose" }, [
        el("summary", { text: "Choose the questions" }),
        el("div", { "class": "qp-chooselist", tabindex: "0", role: "group", "aria-label": "Questions to print" }, qs.map(function (q, n) {
          return tick("qpPr" + n, q.ref + " (" + marksOf(itemsOf(q)) + ")", pick[q.id], function (v) { pick[q.id] = v; });
        }))
      ]),
      el("div", { "class": "qp-links" }, [go, btn("Close", function () { close(); }, "", { id: "qpPopClose" })]),
      status
    ]);
    paint();
  }
  /* top: what stays on the page with the first picture. Safari leaves a heading behind unless they share one unbroken box */
  function printPic(c, top) {
    var pics = (c.pieces && c.pieces.length ? c.pieces : [c]).map(function (p, k) {
      return el("img", { src: p.img, width: p.w, height: p.h, alt: k === 0 ? (c.alt || "") : "", style: "width:" + printWidth(c).toFixed(0) + "pt" });
    });
    return el("div", { "class": "qpp-pic" }, [el("div", { "class": "qpp-keep" }, (top || []).concat(pics[0]))].concat(pics.slice(1)));
  }
  /* key area down the side, year along the top, as the revision logs in the past-paper finders */
  function revisionLog(qs) {
    var cols = [], rows = {}, f = find;
    qs.forEach(function (q) {
      var p = paperById[q.p], y = /pecimen/.test(p.name) ? p.name.replace(/ Paper \d$/, "") : String(yearOf(q));
      if (cols.indexOf(y) < 0) { cols.push(y); }
      var part = /(Paper|Section) (\d)/.exec(q.ref), num = /(Question|Task) (\d+)/.exec(q.ref);
      var hit = hitsOf(q, f).filter(function (it) { return q.ids.indexOf(it.id) >= 0; });
      (hit.length ? hit : itemsOf(q)).forEach(function (it) {
        var k = kaOf(it), some = q.ids.length > 1 && q.at ? q.at[it.id] || "" : "";
        rows[k] = rows[k] || {};
        (rows[k][y] = rows[k][y] || []).push((part ? part[1].charAt(0) + part[2] + " " : "") + (num ? (num[1] === "Task" ? "T" : "Q") + num[2] : q.ref) + some);
      });
    });
    cols.sort(function (a, b) { var x = /pecimen/.test(a), y = /pecimen/.test(b); return x !== y ? (x ? 1 : -1) : x ? (a < b ? 1 : -1) : Number(b) - Number(a); });
    return el("section", { "class": "qpp-sec qpp-log" }, [
      el("h1", { text: NAME + " revision log" + (summary(f) ? ": " + summary(f) : "") }),
      el("p", { text: "Colour each question. Green: right, and you are sure of it. Yellow: right with help or notes. Red: you could not do it yet." }),
      el("table", null, [
        el("thead", null, [el("tr", null, [el("th", { scope: "col", text: "Key area" })].concat(cols.map(function (y) { return el("th", { scope: "col", text: y }); })))]),
        el("tbody", null, kaList().filter(function (k) { return rows[k.id]; }).map(function (k) {
          return el("tr", null, [el("th", { scope: "row", text: k.name })].concat(cols.map(function (y) {
            return el("td", null, (rows[k.id][y] || []).map(function (t) { return el("span", { "class": "qpp-box", text: t }); }));
          })));
        }))
      ])
    ]);
  }
  function printNow(qs, want, done) {
    var old = document.getElementById("qpPrint");
    if (old) { old.parentNode.removeChild(old); }
    var secs = [], title = NAME + (summary(find) ? ": " + summary(find) : "");
    if (want.log) { secs.push(revisionLog(qs)); }
    if (want.q) {
      secs.push(el("section", { "class": "qpp-sec" }, [el("h1", { text: title })].concat(qs.map(function (q) {
        var its = itemsOf(q);
        return el("div", { "class": "qpp-q" }, its.map(function (it, n) {
          var lead = its.length > 1 ? (q.leads || {})[it.id] : it.lead;
          return printPic(it.q, [n ? null : el("h2", { text: q.ref + " (" + plural(marksOf(its), "mark") + ")" }), !n && its.length > 1 && q.order ? el("p", { text: q.order }) : null, lead ? el("p", { html: lead }) : null]);
        }));
      }))));
    }
    if (want.mi) {
      secs.push(el("section", { "class": "qpp-sec" }, [el("h1", { text: "Marking: " + title })].concat(qs.map(function (q) {
        return el("div", { "class": "qpp-q" }, itemsOf(q).map(function (it, n) {
          var head = n ? null : el("h2", { text: q.ref });
          if (it.type === "mc") { return el("div", { "class": "qpp-keep" }, [head, el("p", { html: "Answer: <strong>" + it.key + "</strong>. " + ((it.fb && it.fb[LETTERS.indexOf(it.key)]) || "").replace(/^<strong>Right\.<\/strong>\s*/, "") })]); }
          return el("div", null, [it.mi ? printPic(it.mi, [head]) : head, it.mi_note ? el("p", { html: it.mi_note }) : null]);
        }));
      }))));
    }
    if (want.sheets) {
      D.sheets.forEach(function (s) {
        if (!s.img && !s.pieces) { return; }
        secs.push(el("section", { "class": "qpp-sec qpp-sheet" }, [el("h1", { text: s.title })].concat((s.pieces || [s]).map(function (p) {
          return el("img", { src: p.img, width: p.w, height: p.h, alt: s.alt || s.title });
        }))));
      });
    }
    secs[secs.length - 1].appendChild(el("p", { "class": "qpp-foot", text: "Questions and marking © Qualifications Scotland (SQA). Printed from " + window.location.host + "." }));
    var out = el("div", { id: "qpPrint", "class": "qp-print" }, secs);
    document.body.appendChild(out);
    var imgs = [].slice.call(out.querySelectorAll("img")), left = imgs.length, bad = 0, sent = false;
    function send() {
      if (sent) { return; }
      sent = true;
      if (!document.getElementById("qpPrintGo")) { return; }        /* the Print window was closed while the pictures loaded */
      document.body.classList.add("qp-printing");
      window.print();      /* on an iPad this returns before the pages are drawn: the class stays until the window closes */
      done(bad);
    }
    function one() { left--; if (left <= 0) { send(); } }
    if (!left) { return send(); }
    imgs.forEach(function (im) {
      if (im.complete && im.naturalWidth) { return one(); }
      im.addEventListener("load", one);
      im.addEventListener("error", function () { bad++; one(); });
    });
  }

  /* ----- a whole paper: sat in exam order, then marked ----- */
  function inWords(sec) {
    var m = Math.max(0, Math.round(sec / 60)), h = Math.floor(m / 60);
    m -= h * 60;
    return [h ? plural(h, "hour") : "", m || !h ? plural(m, "minute") : ""].filter(Boolean).join(" ");
  }
  function clockText(sec) {
    var s = Math.max(0, Math.ceil(sec)), two = function (n) { return (n < 10 ? "0" : "") + n; };
    return Math.floor(s / 3600) + ":" + two(Math.floor(s / 60) % 60) + ":" + two(s % 60);
  }
  function writtenOf(qs) { return qs.filter(function (id) { return byId[qById[id].ids[0]].type !== "mc"; }); }
  function paperRun(p) {
    var qs = D.questions.filter(function (q) { return q.p === p.id; }), ids = [];
    qs.forEach(function (q) { ids = ids.concat(q.ids); });
    qs = qs.map(function (q) { return q.id; });
    return { mode: "paper", id: Date.now(), paper: p.id, stage: "sit", all: qs, qs: qs, ids: ids, i: 0, ans: {}, clock: { left: p.minutes * 60, on: false, off: false, hide: false, told: false } };
  }
  function askSit(p) {
    var x = rec.exam;
    var start = function (timed) {
      return function () {
        close(true);
        run = paperRun(p);
        run.clock.off = !timed;
        if (timed) { clockGo(true); }
        saveRun(); question();
      };
    };
    var close = popup(p.name, [
      el("p", { "class": "qp-stat", text: plural(p.marks, "mark") + " in " + inWords(p.minutes * 60) + ". Write your answers on paper. The marking opens when you finish." }),
      x ? el("p", { "class": "qp-warn", id: "qpExamWarn", text: "You have not finished " + paperById[x.paper].name + ". Starting this paper drops it." }) : null,
      el("div", { "class": "qp-links" }, [
        x ? btn("Carry on with " + paperById[x.paper].name, function () { close(true); run = x; question(); }, "primary", { id: "qpExamOld" }) : null,
        btn("Start the clock", start(true), x ? "" : "primary", { id: "qpSitGo" }),
        btn("Start without a clock", start(false), "", { id: "qpSitNoClock" }),
        btn("Not now", function () { close(); }, "", { id: "qpPopClose" })
      ])
    ]);
  }
  /* the clock runs on real time, so it keeps going while the screen is off; closing the page pauses it */
  function clockSync() {
    var c = run && run.clock;
    if (!c || !c.on) { return; }
    var now = Date.now();
    c.left = Math.max(0, c.left - Math.max(0, now - (c.at || now)) / 1000);
    c.at = now;
  }
  function clockGo(on) {
    clockSync();
    run.clock.on = on; run.clock.at = Date.now();
    if (!clockTimer) { clockTimer = window.setInterval(clockTick, 500); }
  }
  var lastSave = 0;
  function clockTick() {
    if (!run || run.mode !== "paper" || run.stage !== "sit" || run.over || !run.clock.on) { return; }
    clockSync();
    paintClock();
    if (Date.now() - lastSave > 10000) { lastSave = Date.now(); saveRun(); }
    if (run.clock.left <= 0 && !run.clock.told) { timeUp(); }
  }
  function paintClock() {
    var t = document.getElementById("qpClock");
    if (t && run && run.clock) { t.textContent = clockText(run.clock.left); }
    var pill = document.getElementById("qpPill");
    if (pill) { pill.textContent = t ? t.textContent : ""; pill.hidden = !t || t.hidden; }
  }
  function timeUp() {
    run.clock.told = true; run.clock.on = false;
    saveRun();
    if (sheetsOpen) { toggleSheets(false); }
    var close = popup("Time is up", [
      el("p", { "class": "qp-stat", text: "In the exam you would stop here." }),
      el("div", { "class": "qp-links" }, [
        btn("Mark my paper", function () { close(true); toMarking(); }, "primary", { id: "qpUpMark" }),
        btn("Carry on without the clock", function () { run.clock.off = true; close(true); saveRun(); question(); }, "", { id: "qpUpGo" })
      ])
    ], { hold: true });
    say("Time is up.");
  }
  function clockBox() {
    var c = run.clock, p = paperById[run.paper];
    if (c.off) { return null; }
    var pause = btn(c.on ? "Pause" : "Start the clock again", function () {
      clockGo(!run.clock.on); saveRun();
      pause.textContent = run.clock.on ? "Pause" : "Start the clock again";
      note.textContent = run.clock.on ? "left of " + inWords(p.minutes * 60) : "Paused";
    }, "qp-small", { id: "qpPause" });
    var note = el("p", { "class": "qp-ka", id: "qpClockNote", text: c.on ? "left of " + inWords(p.minutes * 60) : "Paused" });
    var face = el("p", { "class": "qp-clock", id: "qpClock", role: "timer", "aria-live": "off", hidden: c.hide, text: clockText(c.left) });
    var hide = btn(c.hide ? "Show the clock" : "Hide the clock", function () {
      run.clock.hide = !run.clock.hide; saveRun();
      face.hidden = run.clock.hide; paintClock();
      hide.textContent = run.clock.hide ? "Show the clock" : "Hide the clock";
    }, "qp-small", { id: "qpHide" });
    return el("div", { "class": "qp-clockbox" }, [face, note, el("div", { "class": "qp-two" }, [pause, hide])]);
  }
  /* sitting the paper: a pick can be changed, and nothing says whether it is right */
  function sitUI(sc, box) {
    var it = sc.its[0], a = run.ans[it.id];
    if (it.type !== "mc") {
      box.appendChild(el("p", { "class": "qp-stat", text: "Write your answer on paper." }));
      return;
    }
    var btns = LETTERS.map(function (L) {
      return el("button", { type: "button", "class": "qp-opt", "data-l": L, on: { click: function () {
        a.first = a.first === L ? null : L; saveRun(); paint();
      } } }, [L]);
    });
    function paint() {
      btns.forEach(function (b, k) {
        var on = a.first === LETTERS[k];
        b.classList.toggle("is-picked", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.setAttribute("aria-label", "Answer " + LETTERS[k]);
      });
    }
    paint();
    box.appendChild(el("div", { "class": "qp-opts", role: "group", "aria-label": "Choose A to E" }, btns));
  }
  function unanswered() { return run.ids.filter(function (id) { return byId[id].type === "mc" && !(run.ans[id] && run.ans[id].first); }).length; }
  function allQuestions() {
    var close = popup(paperById[run.paper].name, [
      el("div", { "class": "qp-grid" }, run.qs.map(function (id, n) {
        var q = qById[id], it = byId[q.ids[0]], a = run.ans[it.id];
        var num = /(?:(Section|Paper) (\d), )?Question (\d+)/.exec(q.ref);
        var state = it.type !== "mc" ? plural(marksOf(itemsOf(q)), "mark") : a && a.first ? "picked " + a.first : "no answer";
        return el("button", { type: "button", "class": "qp-cell" + (n === run.i ? " is-here" : ""), "aria-label": q.ref + ", " + state, "aria-current": n === run.i ? "true" : null,
          on: { click: function () { close(true); run.i = n; saveRun(); question(); } } }, [
          el("strong", { text: (num && num[1] === "Section" ? "S" + num[2] + " " : "") + "Q" + (num ? num[3] : n + 1) }),
          el("span", { text: state })
        ]);
      })),
      el("div", { "class": "qp-links" }, [
        btn("Close", function () { close(); }, "primary", { id: "qpPopClose" }),
        btn("Leave this paper for now", function () { leavePaper(); home(); window.scrollTo(0, 0); focusHead(); }, "", { id: "qpLeave" })
      ])
    ]);
  }
  function leavePaper() { if (run.clock) { clockSync(); run.clock.on = false; } saveRun(); }
  function askFinish() {
    var n = unanswered();
    var close = popup("Finish and mark", [
      el("p", { "class": "qp-stat", text: (n ? plural(n, "multiple choice question") + (n === 1 ? " has" : " have") + " no answer. " : "") + (run.ids.some(function (id) { return byId[id] && byId[id].type === "mc"; }) ? "The marking opens now, and you cannot change your multiple choice answers after this." : "The marking opens now.") }),
      el("div", { "class": "qp-links" }, [
        btn("Finish and mark", function () { close(true); toMarking(); }, "primary", { id: "qpFinishYes" }),
        btn("Carry on with the paper", function () { close(); }, "", { id: "qpPopClose" })
      ])
    ]);
  }
  /* the multiple choice marks itself; the written questions come round again, one by one, with their marking open */
  function toMarking() {
    clockSync();
    run.clock.on = false;
    run.stage = "mark";
    run.qs = writtenOf(run.all); run.i = 0;
    run.ids.forEach(function (id) {
      var it = byId[id], a = run.ans[id];
      if (it.type !== "mc") { run.ans[id] = { shown: true }; return; }
      if (!a || !a.first || a.done) { return; }
      a.got = a.first === it.key ? it.marks : 0; a.max = it.marks; a.done = true;
      commit(it, a);
    });
    if (!run.qs.length) { return finish(); }
    saveRun(); question();
  }

  /* ----- strengths map ----- */
  /* ----- how to use: a panel down the side, as on the Stripboard Planner ----- */
  function howTo() {
    var has = function (t) { return D.items.some(function (it) { return it.type === t; }); };
    var full = D.papers.some(function (p) { return p.full && p.minutes; });
    var steps = [
      ["Choose a question", "<b>Random questions</b> gives one question at a time, or a set. <b>Find a question</b> lists them by topic, year, paper or word."],
      ["Answer it", (has("mc") ? "Multiple choice: choose A to E. Your first choice is the one that counts. " : "") + (has("written") ? "Written questions: write your answer on paper, with all your working." : "")],
      has("written") ? ["Mark it", "Choose <b>Show the marking</b>. Compare your answer with the marking instructions, then choose the marks you earned for each part."] : null,
      ["Get help", (D.sheets && D.sheets.length ? "<b>" + sheetLabel() + "</b> opens beside the question. " : "") + "<b>Ask my teacher</b> keeps a list of questions to ask about in class."],
      full ? ["Sit a whole paper", "In <b>Find a question</b>, choose a paper marked “whole paper”, then <b>Sit this paper</b>. You can pause the clock or hide it. The marking opens when you finish."] : null,
      ["See how you are doing", "<b>Strengths map</b> shows your latest marks in each key area. <b>My mistakes</b> brings back questions where you dropped marks."],
      ["Print or share a list", "Both buttons are above the list in <b>Find a question</b>. Share gives a link and a QR code."],
      ["Keep your record", "Your record is on this device only. <b>Backup and restore</b> saves it to a file."]
    ].filter(Boolean);
    var close = popup("How to use this page", [
      el("ol", { "class": "qp-steps" }, steps.map(function (s) { return el("li", null, [el("h3", { text: s[0] }), el("p", { html: s[1] })]); })),
      el("div", { "class": "qp-links" }, [btn("Close", function () { close(); }, "primary", { id: "qpPopClose" })])
    ], { cls: "is-side" });
  }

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
      if (groups.length > 1) { body.push(el("h3", { "class": "qp-h3 " + unitClass(g.unit.id), text: g.unit.name })); }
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
      body.push(el("p", { "class": "qp-stat", text: "Your list is empty. To add a question, choose Ask my teacher beside it." }));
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
    var pop = document.querySelector(".qp-pop");
    if (pop) {                        /* a window over the page has its own keys; printing can take the focus out of it */
      if (!pop.contains(e.target)) {
        if (e.key === "Escape" && pop.escape) { pop.escape(); }
        else if (e.key === "Tab") { e.preventDefault(); document.getElementById("qpPopHead").focus(); }
      }
      return;
    }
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
    var exam = run && run.mode === "paper" && !run.review && !run.over, other;
    try { other = tidy(JSON.parse(e.newValue)); } catch (err) { return; }
    /* a tab still sitting a paper saves its clock, and that save can land just after the paper was finished here:
       it is the older copy, so put this one back */
    var old = other.exam, mine = rec.exam;
    if (old && old.stage === "sit" && (old.id === rec.sat || (mine && mine.id === old.id && mine.stage === "mark"))) { saveRec(); return; }
    rec = other;
    rec.cur = run && run.ids && !run.qs && !run.review && !run.over ? run : tidyRun(rec.cur);
    /* this paper was finished, or its marking begun, in the other tab: let it go here, or it would come back unfinished */
    var x = tidyExam(rec.exam);
    if (exam && (rec.sat === run.id || (x && x.id === run.id && x.stage === "mark" && run.stage === "sit"))) {
      rec.exam = x;
      /* this tab's last save may have landed on top of the finished copy, and the other tab may be shut by now */
      var kept = loadRec().exam;
      if (kept && kept.id === run.id && kept.stage === "sit") { saveRec(); }
      home(); say("This paper is open in another tab."); return;
    }
    rec.exam = exam ? run : tidyExam(rec.exam);
    if (document.hidden && document.getElementById("qpGoRandom")) { home(); }
  });
  window.addEventListener("resize", fitStage);
  window.addEventListener("orientationchange", fitStage);
  /* a sheet or picture that arrives late moves the panels: measure again when it does */
  window.addEventListener("load", fitStage);
  if (window.ResizeObserver) { new ResizeObserver(function () { window.requestAnimationFrame(fitStage); }).observe(app.parentNode); }
  window.addEventListener("pagehide", function () { if (run && run.mode === "paper" && run.stage === "sit" && !run.over) { saveRun(); } });
  window.addEventListener("hashchange", function () {
    if (D && readHash()) { if (run && run.mode === "paper" && !run.over) { leavePaper(); } finder(); }
  });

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
    var whole = function (t) { return /^\(?whole( question)?\)?$/i.test(t) ? "whole question" : t; };     /* the marking files write it three ways */
    D.items.forEach(function (it) { byId[it.id] = it; (it.parts || []).forEach(function (x) { x.label = whole(x.label); }); });
    (D.questions || []).forEach(function (q) { for (var k in q.labels || {}) { if (Array.isArray(q.labels[k])) { q.labels[k] = q.labels[k].map(whole); } } });
    (D.key_areas || []).forEach(function (k) { kaById[k.id] = k; });
    (D.units || []).forEach(function (u) { unitById[u.id] = u; });
    (D.papers || []).forEach(function (p) { paperById[p.id] = p; });
    (D.questions || []).forEach(function (q) { qById[q.id] = q; });
    rec = loadRec();
    rec.ask = rec.ask.filter(function (id) { return byId[id]; });
    rec.cur = tidyRun(rec.cur);
    rec.exam = tidyExam(rec.exam);
    var p = P();
    if (p && D.badge) { p.markSeen(D.badge); }
    if (readHash()) { finder(); } else { home(); }
    var restored = false;
    try { restored = window.sessionStorage.getItem("qp-restored") === "1"; window.sessionStorage.removeItem("qp-restored"); } catch (e) {}
    if (restored) {
      var st = document.getElementById("qpStat");
      if (st) { st.textContent = "Record loaded. " + st.textContent; }
      say("Record loaded from the file.");
    }
    var how = document.getElementById("qpHow");
    if (how) { how.hidden = false; how.addEventListener("click", howTo); }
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
