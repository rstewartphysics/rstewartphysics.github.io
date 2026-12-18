/* ============================================================
   elec-pair.js: a circuit diagram beside its stripboard, tap to match.

     <figure class="cpair">
       <div class="cpair-draw">
         <div class="cpair-circ" data-pair="/assets/boards/elec-<id>.json"
              role="img" aria-label="…"></div>
         <div class="cpair-board" data-board="/assets/boards/elec-<id>.json"
              data-crop="F13" data-label="…"></div>
       </div>
       <figcaption>…</figcaption>
     </figure>

   board-figure.js draws the board (and checks it against its netlist);
   this script draws the circuit from the same file once the board is
   in, then lays a hit area over every part and every track on the board.
   A tap, click or button press lights the same part or net in both
   drawings and names it in the line under the pair. Files come from
   tools/generators/elec-pairs/build.mjs.
   ============================================================ */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var figs = [].slice.call(document.querySelectorAll(".cpair"));
  if (!figs.length || !window.fetch) { return; }

  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    return e;
  }
  function keyAttr(rec, k) { return rec.names && rec.nets.some(function (n) { return n.id === k; }) ? "data-net" : "data-part"; }

  function whenBoard(board, cb) {
    if (board.hasAttribute("data-board-ok")) { cb(); return; }
    var mo = new MutationObserver(function () {
      if (board.hasAttribute("data-board-ok")) { mo.disconnect(); cb(); }
    });
    mo.observe(board, { attributes: true });
  }

  function setup(fig) {
    var circ = fig.querySelector(".cpair-circ");
    var board = fig.querySelector("[data-board]");
    if (!circ || !board) { return; }
    var rec = null, lit = null;

    var keys = document.createElement("div");
    keys.className = "cpair-keys";
    keys.setAttribute("role", "group");
    keys.setAttribute("aria-label", "Light up a part or a connection in both drawings");
    var name = document.createElement("p");
    name.className = "cpair-name";
    name.setAttribute("aria-live", "polite");
    var HINT = "Tap a part or a connection to light it up in both drawings.";
    name.textContent = HINT;
    fig.appendChild(keys);
    fig.appendChild(name);

    function select(k) {
      lit = (lit === k) ? null : k;
      [].forEach.call(fig.querySelectorAll("[data-part],[data-net]"), function (e) {
        var id = e.getAttribute("data-part") || e.getAttribute("data-net");
        e.classList.toggle("is-lit", id === lit);
      });
      [].forEach.call(keys.querySelectorAll("button"), function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-k") === lit ? "true" : "false");
      });
      name.textContent = lit ? rec.names[lit] : HINT;
    }

    function buildKeys() {
      var rows = [["Parts", rec.keys.filter(function (k) { return keyAttr(rec, k) === "data-part"; })],
                  ["Connections", rec.keys.filter(function (k) { return keyAttr(rec, k) === "data-net"; })]];
      rows.forEach(function (r) {
        var row = document.createElement("div");
        row.className = "cpair-row";
        var lab = document.createElement("span");
        lab.className = "cpair-rowlab";
        lab.textContent = r[0];
        row.appendChild(lab);
        r[1].forEach(function (k) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "cpair-key";
          b.setAttribute("data-k", k);
          b.setAttribute("aria-pressed", "false");
          b.textContent = (rec.short && rec.short[k]) || k;
          b.setAttribute("aria-label", rec.names[k]);
          row.appendChild(b);
        });
        keys.appendChild(row);
      });
      keys.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-k]");
        if (b) { select(b.getAttribute("data-k")); }
      });
    }

    function drawCircuit() {
      var c = rec.circuit;
      var svg = el("svg", { viewBox: "0 0 " + c.w + " " + c.h, "aria-hidden": "true", focusable: "false" });
      svg.innerHTML = c.svg;
      circ.innerHTML = "";
      circ.appendChild(svg);
      // a wide, invisible stroke under each wire, so a finger can find it; lit, it shows
      [].forEach.call(svg.querySelectorAll("g[data-net]"), function (g) {
        [].forEach.call(g.querySelectorAll("polyline"), function (pl) {
          g.insertBefore(el("polyline", { "class": "cp-halo", points: pl.getAttribute("points") }), g.firstChild);
        });
      });
      [].forEach.call(svg.querySelectorAll("g[data-part]"), function (g) {
        var b = g.getBBox(), pad = 6;
        g.insertBefore(el("rect", { "class": "cp-box", x: b.x - pad, y: b.y - pad,
          width: b.width + pad * 2, height: b.height + pad * 2, rx: 6 }), g.firstChild);
      });
      svg.addEventListener("click", function (e) {
        var g = e.target.closest("[data-part],[data-net]");
        if (g) { select(g.getAttribute("data-part") || g.getAttribute("data-net")); }
      });
    }

    function overlayBoard() {
      var S = window.SBD, svg = board.querySelector("svg");
      if (!S || !S.render || !svg) { return; }
      var R = S.render, P = R.P, B = S.BOARDS[rec.board];
      var at = function (r, c) { return R.centreOf(r, c, rec.board); };
      var place = {};
      rec.reference.placements.forEach(function (p) {
        place[p.id] = S.cellsOf(S.FOOTPRINTS[p.footprint], S.parseRef(p.at), p.rot || 0);
      });
      var g = el("g", { "class": "cp-ov" });

      // nets first, so a part's box sits on top and wins the tap
      rec.nets.forEach(function (n) {
        var ng = el("g", { "data-net": n.id });
        var first = n.pins[0].split("."), cells = place[first[0]];
        var pin = cells.pins.filter(function (x) { return x.pin === first[1]; })[0];
        var holes = S.netOf(B, rec.reference, S.ref(pin.hole)).map(S.parseRef);
        var inNet = {};
        holes.forEach(function (h) { inNet[h.r * 1000 + h.c] = true; });
        var runs = {};
        holes.forEach(function (h) { (runs[h.r] = runs[h.r] || []).push(h.c); });
        Object.keys(runs).forEach(function (r) {
          var cs = runs[r].sort(function (a, b) { return a - b; }), from = cs[0];
          for (var i = 1; i <= cs.length; i++) {
            if (i === cs.length || cs[i] !== cs[i - 1] + 1) {
              var a = at(+r, from), b = at(+r, cs[i - 1]);
              ng.appendChild(el("rect", { "class": "cp-track", x: a.x - P * 0.48, y: a.y - P * 0.4,
                width: b.x - a.x + P * 0.96, height: P * 0.8, rx: P * 0.4 }));
              if (i < cs.length) { from = cs[i]; }
            }
          }
        });
        (rec.reference.links || []).forEach(function (l) {
          var p1 = S.parseRef(l.a), p2 = S.parseRef(l.b);
          if (!inNet[p1.r * 1000 + p1.c]) { return; }
          var a = at(p1.r, p1.c), b = at(p2.r, p2.c);
          ng.appendChild(el("line", { "class": "cp-link", x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
        });
        g.appendChild(ng);
      });

      rec.reference.placements.forEach(function (p) {
        var cells = place[p.id];
        var all = cells.pins.map(function (x) { return x.hole; }).concat(cells.body);
        var rs = all.map(function (h) { return h.r; }), cs = all.map(function (h) { return h.c; });
        var a = at(Math.min.apply(null, rs), Math.min.apply(null, cs));
        var b = at(Math.max.apply(null, rs), Math.max.apply(null, cs));
        var tn = rec.termNet && rec.termNet[p.id];
        var attrs = { "class": "cp-box", x: a.x - P * 0.5, y: a.y - P * 0.5,
          width: b.x - a.x + P, height: b.y - a.y + P, rx: 5 };
        attrs[tn ? "data-net" : "data-part"] = tn || p.id;
        g.appendChild(el("rect", attrs));
      });
      svg.appendChild(g);
      svg.addEventListener("click", function (e) {
        var t = e.target.closest("[data-part],[data-net]");
        if (t) { select(t.getAttribute("data-part") || t.getAttribute("data-net")); }
      });
    }

    fetch(circ.getAttribute("data-pair"))
      .then(function (r) { return r.json(); })
      .then(function (q) {
        rec = q;
        buildKeys();
        whenBoard(board, function () {
          if (board.getAttribute("data-board-ok") === "error") { return; }
          drawCircuit();
          overlayBoard();
          if (lit) { var k = lit; lit = null; select(k); }
        });
      })
      .catch(function () {
        circ.textContent = "The circuit diagram could not load.";
      });
  }

  figs.forEach(setup);
})();
