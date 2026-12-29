/* ============================================================
   ah-lab.js — AH lab pages (with /assets/css/ah-lab.css).
   The page holds one <script type="application/json" id="labData">:
     { id, fixed: { key, label, values[] }, cols: [{ key, label, group?, sub?, calc?, max?, maxMsg? }],
       extra: [{ key, label }], graph: { x, y, plot: [keys], runs: [names], title, xKey? } }
   With graph.xKey, each row's x is read from that column instead of the set value, and the
   x axis grows to fit (for a straight-line check such as lambda against 1/f).
   Readings and ticks are kept on this device only (localStorage "ahlab-<id>-v1"); nothing is
   sent anywhere. The live graph plots the raw readings, never a worked-out quantity: the pupil
   still does the analysis. Runs are nudged apart sideways so equal readings stay visible.
   ============================================================ */
(function () {
  "use strict";

  var dataEl = document.getElementById("labData");
  if (!dataEl) { return; }
  var CFG = JSON.parse(dataEl.textContent);
  var KEY = "ahlab-" + CFG.id + "-v1";
  var page = document.querySelector(".lab-page") || document.body;
  var status = document.getElementById("labStatus");

  var store = {};
  try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
  store.cells = store.cells || {};
  store.ticks = store.ticks || {};

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ }
    }, 250);
  }
  function say(msg) { if (status) { status.textContent = msg; } }

  function plain(html) {
    var d = document.createElement("div");
    d.innerHTML = html;
    return d.textContent.replace(/\s+/g, " ").trim();
  }
  function parseNum(v) {
    var s = String(v || "").trim().replace(",", ".").replace("−", "-");
    if (!s) { return null; }
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  /* A reading can be used if it is a number and no more than its column's optional "max". */
  function reading(r, key) {
    var n = parseNum(store.cells[cellKey(r, key)]), c = colOf(key);
    return n === null || isNaN(n) || (c && c.max !== undefined && n > c.max) ? null : n;
  }
  function colOf(key) { return CFG.cols.filter(function (c) { return c.key === key; })[0]; }

  /* ---------- results table ---------- */
  var table = document.getElementById("labTable");
  var inputs = {};
  function cellKey(row, col) { return row + "|" + col; }

  function buildTable() {
    /* Optional SQA-style two-row header: cols that share a "group" get one merged cell in
       row 1 and their "sub" in row 2; every other column spans both rows. */
    var grouped = CFG.cols.some(function (c) { return c.group; });
    var thead = document.createElement("thead"), hr = document.createElement("tr");
    var hr2 = document.createElement("tr");
    var th = document.createElement("th");
    th.scope = "col";
    th.innerHTML = CFG.fixed.label;
    if (grouped) { th.rowSpan = 2; }
    hr.appendChild(th);
    CFG.cols.forEach(function (c, i) {
      var h = document.createElement("th");
      if (grouped && c.group) {
        var prev = CFG.cols[i - 1];
        if (!prev || prev.group !== c.group) {
          var span = 0;
          for (var j = i; j < CFG.cols.length && CFG.cols[j].group === c.group; j++) { span++; }
          var g = document.createElement("th");
          g.scope = "colgroup";
          g.colSpan = span;
          g.innerHTML = c.group;
          hr.appendChild(g);
        }
        h.scope = "col";
        h.innerHTML = c.sub || c.label;
        hr2.appendChild(h);
        return;
      }
      h.scope = "col";
      h.innerHTML = c.label;
      if (grouped) { h.rowSpan = 2; }
      hr.appendChild(h);
    });
    thead.appendChild(hr);
    if (grouped) { thead.appendChild(hr2); }
    var tbody = document.createElement("tbody");
    CFG.fixed.values.forEach(function (v, r) {
      var tr = document.createElement("tr");
      var td = document.createElement("td");
      td.className = "fixed";
      td.textContent = v;
      tr.appendChild(td);
      CFG.cols.forEach(function (c) {
        if (c.calc) {
          /* A worked column the page does for the pupil (teacher's choice). Shown, saved and copied
             like a typed cell. "calc": { "from": "n", "times": 0.5 } scales one column;
             "byFixed": true also multiplies by the row's set value; { "mean": [keys] } and
             { "range": [keys] } give the mean and (max - min) / n of the repetitions. */
          var out = document.createElement("td"), o = document.createElement("output");
          out.className = "calc";
          o.setAttribute("aria-label", plain(c.label) + " at " + plain(CFG.fixed.label)
            .replace(/\s*\(.*\)/, "") + " = " + v + ", worked out for you");
          calcs.push({ r: r, c: c, el: o });
          out.appendChild(o);
          tr.appendChild(out);
          return;
        }
        var cell = document.createElement("td"), inp = document.createElement("input");
        inp.type = "text";
        inp.inputMode = "decimal";
        inp.autocomplete = "off";
        inp.spellcheck = false;
        inp.setAttribute("aria-label", plain(c.label) + " at " + plain(CFG.fixed.label)
          .replace(/\s*\(.*\)/, "") + " = " + v + " " + (CFG.fixed.unit || ""));
        var k = cellKey(r, c.key);
        inp.value = store.cells[k] || "";
        inp.addEventListener("input", function () {
          store.cells[k] = inp.value;
          mark(inp, c);
          warnMax();
          recalc(r);
          save();
          if (CFG.graph) { drawGraph(); }
        });
        inputs[k] = inp;
        mark(inp, c);
        cell.appendChild(inp);
        tr.appendChild(cell);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(thead);
    table.appendChild(tbody);
    CFG.fixed.values.forEach(function (v, r) { recalc(r); });
  }
  var calcs = [];
  function dps(s) { var m = String(s).trim().replace(",", ".").match(/\.(\d+)/); return m ? m[1].length : 0; }
  /* Halves round up: plain toFixed turns 0.0075 into 0.007 or 0.008 depending on the readings. */
  function fix(v, p) {
    var t = Math.pow(10, p), n = Math.round(Number((Math.abs(v) * t).toPrecision(10))) / t;
    return (v < 0 && n ? "-" : "") + n.toFixed(p);
  }
  function work(r, c) {
    var k = c.calc;
    if (k.mean || k.range) {
      var keys = k.mean || k.range, vals = [], dp = 0;
      keys.forEach(function (key) {
        var raw = store.cells[cellKey(r, key)], n = parseNum(raw);
        if (n !== null && !isNaN(n)) { vals.push(n); dp = Math.max(dp, dps(raw)); }
      });
      if (!vals.length || (k.range && vals.length < 2)) { return ""; }
      /* one decimal place more than the readings, as a guard digit */
      var v = k.mean
        ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length
        : (Math.max.apply(null, vals) - Math.min.apply(null, vals)) / vals.length;
      return fix(v, dp + 1);
    }
    var n = parseNum(store.cells[cellKey(r, k.from)]);
    if (n === null || isNaN(n)) { return ""; }
    var f = k.byFixed ? Number(CFG.fixed.values[r]) : 1;
    return String(Number((n * (k.times || 1) * f).toPrecision(6)));
  }
  function recalc(r) {
    calcs.forEach(function (k) {
      if (k.r !== r) { return; }
      var key = cellKey(r, k.c.key), val = work(r, k.c);
      k.el.textContent = val;
      if (val) { store.cells[key] = val; } else { delete store.cells[key]; }
    });
  }
  function mark(inp, c) {
    var n = parseNum(inp.value), over = !!c && c.max !== undefined && n !== null && n > c.max;
    var bad = over || (n !== null && isNaN(n));
    inp.classList.toggle("bad", bad);
    if (bad) { inp.setAttribute("aria-invalid", "true"); }
    else { inp.removeAttribute("aria-invalid"); }
  }

  var maxMsg = "";
  function warnMax() {
    var msg = "";
    CFG.cols.forEach(function (c) {
      if (c.max === undefined) { return; }
      CFG.fixed.values.forEach(function (v, r) {
        var n = parseNum(store.cells[cellKey(r, c.key)]);
        if (n !== null && n > c.max) { msg = c.maxMsg || plain(c.label) + " cannot be more than " + c.max + "."; }
      });
    });
    if (msg) { if (msg !== maxMsg || (status && status.textContent !== msg)) { say(msg); } }
    else if (maxMsg && status && status.textContent === maxMsg) { say(""); }
    maxMsg = msg;
  }

  /* ---------- single extra fields (e.g. l and its uncertainty) ---------- */
  page.querySelectorAll("input[data-lab-extra]").forEach(function (inp) {
    var k = "x|" + inp.getAttribute("data-lab-extra");
    inp.value = store.cells[k] || "";
    inp.addEventListener("input", function () { store.cells[k] = inp.value; save(); });
  });

  /* ---------- tick boxes ---------- */
  page.querySelectorAll("input[type=checkbox][data-tick]").forEach(function (cb) {
    var k = cb.getAttribute("data-tick");
    cb.checked = !!store.ticks[k];
    cb.addEventListener("change", function () { store.ticks[k] = cb.checked; save(); });
  });

  /* ---------- live graph of the raw readings ---------- */
  var graph = null, gsvg = document.getElementById("labGraph");
  function drawGraph() {
    if (!graph || !CFG.graph) { return; }
    var G = CFG.graph, ymax = 0, ymin = 0, count = 0, xmax = 0;
    function xOf(v, r) {
      if (!G.xKey) { return Number(v); }
      var x = parseNum(store.cells[cellKey(r, G.xKey)]);
      return x === null || isNaN(x) ? null : x;
    }
    CFG.fixed.values.forEach(function (v, r) {
      var x = xOf(v, r);
      if (x === null) { return; }
      xmax = Math.max(xmax, x);
      G.plot.forEach(function (key) {
        var n = reading(r, key);
        if (n !== null) { ymax = Math.max(ymax, n); ymin = Math.min(ymin, n); }
      });
    });
    if (G.xKey) {
      var xs = G.x.step;
      graph.setX({ min: 0, max: xmax > 0 ? (xs ? Math.ceil(xmax * 1.05 / xs) * xs : niceCeil(xmax * 1.1)) : G.x.max });
    }
    var hi = ymax > 0 ? niceCeil(ymax * 1.1) : (ymin < 0 ? 0 : G.y.max);
    var lo = ymin < 0 ? -niceCeil(-ymin * 1.1) : 0;
    graph.setY({ min: lo, max: hi });
    CFG.fixed.values.forEach(function (v, r) {
      G.plot.forEach(function (key, i) {
        var name = "p" + r + "-" + i, n = reading(r, key), x = xOf(v, r);
        if (x !== null && n !== null) {
          var nudge = G.xKey ? 0 : (i - 1) * G.x.step * 0.12;
          graph.marker(name, x + nudge, n, { cls: "kg-c" + (i + 1) });
          count++;
        } else {
          graph.remove(name);
        }
      });
    });
    graph.describe(count ? count + " readings plotted." : "No readings yet.");
  }
  function niceCeil(x) {
    var mag = Math.pow(10, Math.floor(Math.log10(x))), f = x / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  }

  /* ---------- buttons ---------- */
  function tsv() {
    var head = [plain(CFG.fixed.label)].concat(CFG.cols.map(function (c) { return plain(c.label); }));
    var rows = [head.join("\t")];
    CFG.fixed.values.forEach(function (v, r) {
      rows.push([v].concat(CFG.cols.map(function (c) {
        return (store.cells[cellKey(r, c.key)] || "").trim();
      })).join("\t"));
    });
    (CFG.extra || []).forEach(function (x) {
      rows.push(plain(x.label) + "\t" + (store.cells["x|" + x.key] || "").trim());
    });
    return rows.join("\n");
  }
  var copyBtn = document.getElementById("labCopy");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var text = tsv();
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        say(ok ? "Copied. Paste it into cell A1 in Excel." : "Copy did not work on this device.");
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          say("Copied. Paste it into cell A1 in Excel.");
        }, fallback);
      } else { fallback(); }
    });
  }
  var clearBtn = document.getElementById("labClear"), armTimer = null;
  if (clearBtn) {
    var idle = clearBtn.textContent;
    clearBtn.addEventListener("click", function () {
      if (!clearBtn.classList.contains("armed")) {
        clearBtn.classList.add("armed");
        clearBtn.textContent = "Tap again to clear";
        armTimer = setTimeout(function () { clearBtn.classList.remove("armed"); clearBtn.textContent = idle; }, 4000);
        return;
      }
      clearTimeout(armTimer);
      clearBtn.classList.remove("armed");
      clearBtn.textContent = idle;
      store.cells = {};
      Object.keys(inputs).forEach(function (k) { inputs[k].value = ""; mark(inputs[k]); });
      CFG.fixed.values.forEach(function (v, r) { recalc(r); });
      page.querySelectorAll("input[data-lab-extra]").forEach(function (inp) { inp.value = ""; });
      save();
      drawGraph();
      maxMsg = "";
      say("Table cleared.");
    });
  }

  buildTable();
  if (gsvg && CFG.graph && window.WidgetKit) {
    graph = window.WidgetKit.graph(gsvg, {
      x: CFG.graph.x, y: CFG.graph.y, title: CFG.graph.title,
      layouts: CFG.graph.xKey
        ? [{ maxWidth: 520, w: 310, h: 280, m: { l: CFG.graph.ml || 52, r: CFG.graph.mr || 26 } }, { w: 640, h: 320, m: { r: 30 } }]
        : [{ maxWidth: 520, w: 310, h: 280, m: { l: CFG.graph.ml || 52, r: CFG.graph.mr || 10 } }, { w: 640, h: 320 }]
    });
    drawGraph();
  }
})();
