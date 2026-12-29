/* sbd-project-render.js: draws a whole project (SPEC-ELEC-APPS 5.1, 5.2).

   Loaded after sbd-engine.js and sbd-project.js.  It reads the MODEL from
   SBD.project.build() and nothing else, and it changes nothing the one-board
   apps use: sbd-render.js still draws those, untouched.

   SBD.projectRender.board(model, index, opts) -> { svg, w, h, name, crossings }
   SBD.projectRender.between(model, opts)      -> { svg, w, h }   the white strips between boards
   SBD.projectRender.project(model, opts)      -> { boards: [...], between }
   SBD.projectRender.strip(model, opts)        -> { svg, w, h, order, boards }   every board in one strip, in signal order
   opts.scale: px per logical px (the check sheets use 1.5 = 36 px per hole).
   opts.shortPads: a pad shows its name and wire number only (the Board Planner; teacher 20 Dec 2026).
   opts.padNames false: a wired pad shows its number ring only (the strip writes the signal on the wire).
   opts.offSide "left" | "right": off-board parts on that side of the board when no pad's lead leaves by it.

   The look is the approved stage 3 footprint set (footprints/tools/fp.py and
   batch1-5.py) as used on the approved stage 4 sheets: flat planner style,
   light shading on round bodies only, real part colours, every polarised part
   marked, a wire end in its hole for every lead.

   Geometry.  Hole A1 is the origin and one hole is P (24) logical px, so a
   hole's centre is ((col - 1) * P, row * P).  Each footprint is drawn once, in
   one canonical turn, and the engine's own cellsOf() says where its pins land:
   the body is turned to fit those holes, never the other way round.  Legs, pin
   dots, link ends, cuts, pads and lead ends are written in page units with a
   data- attribute each, which is what the hole check reads. */

(function (root) {
  "use strict";
  var SBD = root.SBD, R = SBD.render || {};
  var P = R.P || 24, MM = P / 2.54;
  var mm = function (v) { return v * MM; };
  var n = function (v) { return String(Math.round(v * 100) / 100); };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };

  var INK = "#1d2a24", TRACK = "#d7ded9", HOLE = "#fbfdfc", HOLELINE = "#b9c4bd", LAB = "#55635c",
      POS = "#c0392b", CUT = "#c0392b", BLACK = "#26292b", METAL = "#c9ced2", BLUE = "#2f6db5",
      PLASTIC = "#3d4144", PRESET = "#3a6fb5";
  var WIRE = { red: "#c0392b", black: "#2b2b2b", yellow: "#d3a017", blue: "#2668b8", green: "#1d8a4e",
               orange: "#d2691e", white: "#8a8a8a", purple: "#8e44ad", brown: "#7b4a2a", grey: "#607078", pink: "#d9659b" };
  var LED_COL = { red: "#d8322b", green: "#2fa84f", yellow: "#f2c230", blue: "#2f6fd6" };
  var BANDS = ["#222222", "#7b4a2a", "#c0392b", "#e0892c", "#e4c342", "#3d9a5c", "#2668b8", "#8352a8", "#8a8a8a", "#f3f5f6"];
  var GOLD = "#c9a227", SILVER = "#b4babd";
  var COLOUR_LETTERS = { red: "R", black: "Bk", blue: "Bu", green: "G", yellow: "Y", orange: "O", purple: "P", pink: "Pk", brown: "Bn", grey: "Gy", white: "W" };
  var SANS = "ui-sans-serif, system-ui, -apple-system, Helvetica, sans-serif";
  var wireCol = function (c) { return WIRE[c] || "#2668b8"; };
  var tw = function (s, size) { return String(s).length * size * 0.6; };

  function mix(a, b, t) {
    var h = function (s, i) { return parseInt(s.substr(i, 2), 16); }, out = "#";
    [1, 3, 5].forEach(function (i) {
      var v = Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16);
      out += v.length < 2 ? "0" + v : v;
    });
    return out;
  }

  /* --------------------------------------------------------------- canvas */
  var LAYERS = ["base", "off", "wire", "lead", "body", "pin", "label"];   // legs under bodies
  var GID = 0;      // gradient ids stay unique across every drawing on one page

  /* A breadboard's rows are not evenly spaced: the board says where each one is drawn. */
  function Canvas(board) {
    var self = this;
    this.board = board && board.topo === "bread" ? board : null;
    this.L = {}; LAYERS.forEach(function (k) { self.L[k] = []; });
    this.defs = []; this.defKey = {};
    this.bb = null;        // everything drawn, for the viewBox
    this.boxes = [];       // what a label must keep clear of
  }
  Canvas.prototype.add = function (s, layer) { this.L[layer || "body"].push(s); };
  Canvas.prototype.grow = function (x1, y1, x2, y2) {
    var b = this.bb;
    if (!b) this.bb = [x1, y1, x2, y2];
    else { b[0] = Math.min(b[0], x1); b[1] = Math.min(b[1], y1); b[2] = Math.max(b[2], x2); b[3] = Math.max(b[3], y2); }
  };
  Canvas.prototype.block = function (x1, y1, x2, y2) {
    this.boxes.push([Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]);
    this.grow(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
  };
  Canvas.prototype.X = function (c) { return (c - 1) * P; };
  Canvas.prototype.Y = function (r) { return (this.board ? this.board.rowY[r] : r) * P; };

  /* The breadboard: a plastic slab, square holes, a recessed channel, a to j on both edges, the column numbers
     beside rows j and a, and the printed line and sign of each rail.  Each set of joined holes sits in one capsule,
     the same mark as a stripboard track.  Rail holes come in groups of five, as on the real board. */
  Canvas.prototype.breadGrid = function (cols, rows) {
    var b = this.board, self = this, x0 = -P * 0.5 - 26, x1 = this.R + 10, y0 = -P * 0.5 - 14, y1 = this.B + 10, r, c;
    var last = function (row) { var a = []; for (var q = 1; q <= cols; q++) if (b.hole(row, q)) a.push(q); return [a[0], a[a.length - 1]]; };
    this.add('<rect data-slab="1" x="' + n(x0) + '" y="' + n(y0) + '" width="' + n(x1 - x0) + '" height="' + n(y1 - y0) + '" rx="7" fill="#f7f6f1" stroke="#c5cbc2" stroke-width="1.6"/>', "base");
    var c1 = this.Y(b.bands[0][1]) + P * 0.62, c2 = this.Y(b.bands[1][0]) - P * 0.62;
    this.add('<rect data-channel="1" x="' + n(x0 + 1) + '" y="' + n(c1) + '" width="' + n(x1 - x0 - 2) + '" height="' + n(c2 - c1) + '" fill="#e3e4db"/>' +
             '<path d="M ' + n(x0 + 1) + " " + n(c1) + " H " + n(x1 - 1) + '" stroke="#c5cbc2" stroke-width="1.4"/>', "base");
    var cap = function (x, y, w, h) {
      self.add('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(Math.min(w, h) / 2) + '" fill="' + TRACK + '"/>', "base");
    };
    b.rails.forEach(function (q) {
      var e = last(q.r), y = self.Y(q.r), up = b.rails.some(function (z) { return z.r === q.r + 1; }), col = q.pol === "+" ? POS : "#2668b8";
      cap(self.X(e[0]) - P * 0.37, y - P * 0.37, self.X(e[1]) - self.X(e[0]) + P * 0.74, P * 0.74);
      var ly = y + (up ? -P * 0.5 : P * 0.5);
      self.add('<path data-rail="' + q.pol + '" d="M ' + n(self.X(e[0]) - 8) + " " + n(ly) + " H " + n(self.X(e[1]) + 8) + '" stroke="' + col + '" stroke-width="1.8"/>', "base");
      [-P * 0.5 - 12, self.R - 4].forEach(function (x) {
        self.add('<rect x="' + n(x - 7) + '" y="' + n(y - 8) + '" width="14" height="16" rx="3" fill="#f7f6f1"/>', "label");
        self.text(x, y + 5.5, q.pol, { size: 16, anchor: "middle", weight: 800, fill: col, halo: false, free: true });
      });
    });
    b.bands.forEach(function (q) {
      for (c = 1; c <= cols; c++) cap(self.X(c) - P * 0.37, self.Y(q[0]) - P * 0.4, P * 0.74, self.Y(q[1]) - self.Y(q[0]) + P * 0.8);
      for (r = q[0]; r <= q[1]; r++) [-P * 0.5 - 12, self.R - 4].forEach(function (x) {
        self.add('<rect x="' + n(x - 7) + '" y="' + n(self.Y(r) - 8) + '" width="14" height="16" rx="3" fill="#f7f6f1"/>', "label");
        self.text(x, self.Y(r) + 4, b.rowDisp[r], { size: 12, anchor: "middle", weight: 700, fill: LAB, halo: false, free: true });
      });
    });
    var k = P * 0.14;
    for (r = 0; r < rows; r++) for (c = 1; c <= cols; c++) if (b.hole(r, c))
      this.add('<rect x="' + n(this.X(c) - k) + '" y="' + n(this.Y(r) - k) + '" width="' + n(2 * k) + '" height="' + n(2 * k) + '" rx="1" fill="' + HOLE + '" stroke="' + HOLELINE + '" stroke-width="0.9"/>', "base");
    for (c = 1; c <= cols; c++) if (c === 1 || c % 5 === 0 || c === cols) {
      if (c === cols && cols % 5 && cols % 5 < 2) continue;
      this.text(this.X(c), this.Y(b.bands[0][0]) - P * 0.62, String(c), { size: 11, anchor: "middle", weight: 700, fill: LAB, free: true, halo: false, layer: "base" });
      this.text(this.X(c), this.Y(b.bands[1][1]) + P * 0.94, String(c), { size: 11, anchor: "middle", weight: 700, fill: LAB, free: true, halo: false, layer: "base" });
    }
    this.grow(x0 - 2, y0 - 2, x1 + 2, y1 + 2);
  };

  Canvas.prototype.grid = function (cols, rows) {
    var th = P * 0.74, r, c;
    this.cols = cols; this.rows = rows;
    /* right-hand and bottom edges of the holes; a breadboard also has its letters down the right-hand side */
    this.R = (cols - 0.5) * P + (this.board ? 16 : 0); this.B = this.Y(rows - 1) + P * 0.5;
    this.LX = -P * 0.5 - (this.board ? 36 : 27); this.RX = this.R + (this.board ? 20 : 13);      // the first channel for a lead that goes round the side
    if (this.board) return this.breadGrid(cols, rows);
    for (r = 0; r < rows; r++) {
      this.add('<rect x="' + n(-P * 0.5) + '" y="' + n(r * P - th / 2) + '" width="' + n(cols * P) + '" height="' + n(th) +
               '" rx="' + n(th / 2) + '" fill="' + TRACK + '"/>', "base");
      var lx = -P * 0.5 - 12, ly = r * P;
      // white chip: a lead entering this row passes under the letter, not through it
      this.add('<rect x="' + n(lx - 7) + '" y="' + n(ly - 8) + '" width="14" height="16" rx="3" fill="#ffffff"/>', "label");
      this.text(lx, ly + 4, SBD.rowLetter(r), { size: 11, anchor: "middle", weight: 700, fill: LAB, halo: false, free: true });
    }
    for (r = 0; r < rows; r++)
      for (c = 0; c < cols; c++)
        this.add('<circle cx="' + n(c * P) + '" cy="' + n(r * P) + '" r="' + n(P * 0.15) + '" fill="' + HOLE +
                 '" stroke="' + HOLELINE + '" stroke-width="0.8"/>', "base");
    for (c = 1; c <= cols; c++)
      if (c === 1 || c % 5 === 0 || c === cols)
        this.text((c - 1) * P, -P * 0.5 - 7, String(c), { size: 11, anchor: "middle", weight: 700, fill: LAB });
    this.grow(-P * 0.5 - 22, -P * 0.5 - 20, (cols - 0.5) * P + 4, (rows - 0.5) * P + 4);
  };

  /* Text.  o.free: other labels may sit over it (grid letters).  o.raw: s is markup already. */
  Canvas.prototype.text = function (x, y, s, o) {
    o = o || {};
    var size = o.size || 12, anchor = o.anchor || "start", w = o.width || tw(o.plain || s, size);
    var halo = o.halo === false ? "" : ' paint-order="stroke" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"';
    this.add('<text x="' + n(x) + '" y="' + n(y) + '" font-family="' + SANS + '" font-size="' + size + '" font-weight="' +
             (o.weight || 800) + '"' + (o.attr || "") + ' text-anchor="' + anchor + '" fill="' + (o.fill || INK) + '"' + halo + '>' +
             (o.raw ? s : esc(s)) + '</text>', o.layer || "label");
    var x1 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    var box = [x1 - 2, y - size * 0.85, x1 + w + 2, y + size * 0.3];
    if (o.free) this.grow(box[0], box[1], box[2], box[3]); else this.block(box[0], box[1], box[2], box[3]);
    return box;
  };

  /* A flying lead or link: straight runs, rounded corners, white edge so it shows over anything. */
  Canvas.prototype.wire = function (pts, colour, rad, attr, layer) {
    var d = "M " + n(pts[0][0]) + " " + n(pts[0][1]), i, self = this;
    rad = rad === undefined ? 9 : rad;
    var toward = function (p, q, dist) {
      var L = Math.sqrt((q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1])) || 1, dd = Math.min(dist, L / 2);
      return [p[0] + (q[0] - p[0]) * dd / L, p[1] + (q[1] - p[1]) * dd / L];
    };
    for (i = 1; i < pts.length - 1; i++) {
      var p1 = toward(pts[i], pts[i - 1], rad), p2 = toward(pts[i], pts[i + 1], rad);
      d += " L " + n(p1[0]) + " " + n(p1[1]) + " Q " + n(pts[i][0]) + " " + n(pts[i][1]) + " " + n(p2[0]) + " " + n(p2[1]);
    }
    d += " L " + n(pts[pts.length - 1][0]) + " " + n(pts[pts.length - 1][1]);
    this.add('<path d="' + d + '" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>', layer || "wire");
    this.add('<path' + (attr || "") + ' d="' + d + '" fill="none" stroke="' + wireCol(colour) +
             '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>', layer || "wire");
    for (i = 1; i < pts.length; i++) self.block(pts[i - 1][0] - 3, pts[i - 1][1] - 3, pts[i][0] + 3, pts[i][1] + 3);
  };

  /* A wire end in its hole (teacher, 20 Dec): the lead's colour runs to the hole, a larger blob marks it. */
  Canvas.prototype.blob = function (x, y, colour, attr) {
    this.add('<circle' + (attr || "") + ' cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(P * 0.22) + '" fill="' + wireCol(colour) +
             '" stroke="' + INK + '" stroke-width="1"/>', "pin");
    this.block(x - 6, y - 6, x + 6, y + 6);
  };

  Canvas.prototype.badge = function (x, y, colour, num, attr) {
    this.add('<circle' + (attr || "") + ' cx="' + n(x) + '" cy="' + n(y) + '" r="10" fill="#ffffff" stroke="' + wireCol(colour) + '" stroke-width="2.4"/>', "label");
    this.text(x, y + 4.5, String(num), { size: 12, anchor: "middle", weight: 800, halo: false, free: true });
    this.block(x - 11, y - 11, x + 11, y + 11);
  };

  /* Light shading for a round body: a cylinder gradient across x (the cylinder lies along y) or y. */
  Canvas.prototype.shade = function (base, axis) {
    axis = axis || "x";
    var key = base + axis;
    if (this.defKey[key]) return "url(#" + this.defKey[key] + ")";
    var id = "pg" + (++GID);
    var stops = [[0, mix(base, "#000000", 0.18)], [0.28, mix(base, "#ffffff", 0.45)], [0.45, base], [1, mix(base, "#000000", 0.30)]];
    this.defs.push('<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (axis === "x" ? 1 : 0) + '" y2="' + (axis === "x" ? 0 : 1) + '">' +
      stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"/>'; }).join("") + '</linearGradient>');
    this.defKey[key] = id;
    return "url(#" + id + ")";
  };
  Canvas.prototype.dome = function (base) {
    var key = base + "r";
    if (this.defKey[key]) return "url(#" + this.defKey[key] + ")";
    var id = "pg" + (++GID);
    this.defs.push('<radialGradient id="' + id + '" cx="0.38" cy="0.36" r="0.7"><stop offset="0" stop-color="' + mix(base, "#ffffff", 0.75) +
      '"/><stop offset="0.35" stop-color="' + mix(base, "#ffffff", 0.25) + '"/><stop offset="0.8" stop-color="' + base +
      '"/><stop offset="1" stop-color="' + mix(base, "#000000", 0.25) + '"/></radialGradient>');
    this.defKey[key] = id;
    return "url(#" + id + ")";
  };

  Canvas.prototype.svg = function (scale, attr) {
    var self = this, pad = 10, b = this.bb || [0, 0, 10, 10];
    var x = b[0] - pad, y = b[1] - pad, w = b[2] - b[0] + 2 * pad, h = b[3] - b[1] + 2 * pad;
    scale = scale || 1;
    var body = LAYERS.map(function (k) { return self.L[k].join(""); }).join("");
    return { w: w * scale, h: h * scale, vb: [x, y, w, h],
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(w * scale) + '" height="' + n(h * scale) + '" viewBox="' +
           n(x) + " " + n(y) + " " + n(w) + " " + n(h) + '" data-p="' + P + '" data-x0="0" data-y0="0"' + (attr || "") +
           '><defs>' + this.defs.join("") + '</defs>' + body + '</svg>' };
  };

  /* ------------------------------------------------------------------ pen
     Collects the shapes of one body.  The same calls draw a part on the board
     (wrapped in a turn) and a part off it (wrapped in a shift). */
  function Pen(c) { this.c = c; this.s = ""; }
  Pen.prototype.raw = function (s) { this.s += s; };
  Pen.prototype.rect = function (x, y, w, h, fill, rx, sw, op) {
    this.s += '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(rx === undefined ? 3 : rx) +
      '" fill="' + (fill || "#ffffff") + '" fill-opacity="' + (op === undefined ? 1 : op) + '" stroke="' + INK + '" stroke-width="' +
      (sw === undefined ? 1.6 : sw) + '"/>';
  };
  Pen.prototype.circle = function (x, y, r, fill, sw, op) {
    this.s += '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + (fill || "#ffffff") + '" fill-opacity="' +
      (op === undefined ? 1 : op) + '" stroke="' + INK + '" stroke-width="' + (sw === undefined ? 1.6 : sw) + '"/>';
  };
  Pen.prototype.mark = function (pts, w, colour) {     // a line printed ON a body (slot, knurl)
    this.s += '<path d="M ' + pts.map(function (p) { return n(p[0]) + " " + n(p[1]); }).join(" L ") + '" fill="none" stroke="' +
      (colour || INK) + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  };
  Pen.prototype.txt = function (x, y, s, size, anchor, weight, fill) {      // print on a body, no halo
    this.s += '<text x="' + n(x) + '" y="' + n(y) + '" font-family="' + SANS + '" font-size="' + size + '" font-weight="' +
      (weight || 800) + '" text-anchor="' + (anchor || "middle") + '" fill="' + (fill || INK) + '">' + esc(s) + '</text>';
  };

  /* ---------------------------------------------------- parts on a board
     Each drawer works in its footprint's canonical turn (BASE below) with
     cp[pin] = that pin's page point, and returns the body's box.  g is the pen
     plus the page-level marks: g.leg, g.pin, g.label. */

  function ohmsOf(v) { var x = SBD.project.ohms(v); return isNaN(x) ? null : x; }      // the reader the checks use
  function bandsFor(ohms) {        // four bands from the value typed: two digits, multiplier, gold
    if (ohms === null || isNaN(ohms)) return [];      // no value: a plain body
    if (!ohms) return [null, null, BANDS[0]];         // a 0 ohm link has one black band
    var e = 0, d;
    while (ohms >= 100) { ohms /= 10; e++; }
    while (ohms < 10) { ohms *= 10; e--; }
    d = Math.round(ohms);
    if (d >= 100) { d = 10; e++; }
    var mult = e >= 0 ? BANDS[Math.min(e, 9)] : (e === -1 ? GOLD : SILVER);
    return [BANDS[Math.floor(d / 10)], BANDS[d % 10], mult, GOLD];
  }
  function ledColour(part) {
    var s = (String(part.value || "") + " " + String(part.type || "")).toLowerCase(), k;
    for (k in LED_COL) if (s.indexOf(k) >= 0) return LED_COL[k];
    return LED_COL.red;
  }

  function drawResistor(g, part, cp) {
    var x = cp["1"].x, y0 = cp["1"].y, y1 = cp["2"].y, ym = (y0 + y1) / 2;
    var L = mm(6.8), D = mm(2.5), t = ym - L / 2, b = ym + L / 2, cl = mm(1.5), w = D * 0.80;
    g.leg("1", [[x, ym], [x, y0]], 2); g.leg("2", [[x, ym], [x, y1]], 2);
    var d = "M " + n(x - D / 2) + " " + n(t + D * 0.45) + " Q " + n(x - D / 2) + " " + n(t) + " " + n(x) + " " + n(t) +
      " Q " + n(x + D / 2) + " " + n(t) + " " + n(x + D / 2) + " " + n(t + D * 0.45) +
      " L " + n(x + D / 2) + " " + n(t + cl) + " Q " + n(x + w / 2) + " " + n(t + cl + 2) + " " + n(x + w / 2) + " " + n(t + cl + 5) +
      " L " + n(x + w / 2) + " " + n(b - cl - 5) + " Q " + n(x + w / 2) + " " + n(b - cl - 2) + " " + n(x + D / 2) + " " + n(b - cl) +
      " L " + n(x + D / 2) + " " + n(b - D * 0.45) + " Q " + n(x + D / 2) + " " + n(b) + " " + n(x) + " " + n(b) +
      " Q " + n(x - D / 2) + " " + n(b) + " " + n(x - D / 2) + " " + n(b - D * 0.45) +
      " L " + n(x - D / 2) + " " + n(b - cl) + " Q " + n(x - w / 2) + " " + n(b - cl - 2) + " " + n(x - w / 2) + " " + n(b - cl - 5) +
      " L " + n(x - w / 2) + " " + n(t + cl + 5) + " Q " + n(x - w / 2) + " " + n(t + cl + 2) + " " + n(x - D / 2) + " " + n(t + cl) + " Z";
    g.raw('<path d="' + d + '" fill="' + g.c.shade("#dcc597") + '" stroke="' + INK + '" stroke-width="1.3"/>');
    var ys = [t + mm(1.0), t + mm(2.0), t + mm(2.9), b - mm(1.5)], bands = bandsFor(ohmsOf(part.value));
    ys.forEach(function (yy, i) {
      if (bands[i]) g.raw('<rect x="' + n(x - D / 2 + 1) + '" y="' + n(yy) + '" width="' + n(D - 2) + '" height="' + n(mm(0.6)) + '" fill="' + bands[i] + '"/>');
    });
    g.raw('<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="1.3"/>');
    g.pin("1"); g.pin("2");
    return [x - D / 2, y0, x + D / 2, y1];
  }

  function drawDiode(g, part, cp) {
    var x = cp.a.x, y0 = cp.a.y, y1 = cp.k.y, ym = (y0 + y1) / 2, L = mm(5.2), D = mm(2.7);
    g.leg("a", [[x, ym], [x, y0]], 2); g.leg("k", [[x, ym], [x, y1]], 2);
    g.rect(x - D / 2, ym - L / 2, D, L, g.c.shade("#2b2e30"), 2, 1.4);
    g.raw('<rect x="' + n(x - D / 2 + 1) + '" y="' + n(ym + L / 2 - mm(1.5)) + '" width="' + n(D - 2) + '" height="' + n(mm(0.8)) + '" fill="#c9ced2"/>');
    g.pin("a"); g.pin("k");
    return [x - D / 2, y0, x + D / 2, y1];
  }

  /* Two upright legs: a short leg from the body to its hole wherever the real leg shows. */
  function legsTo(g, x, exits, names, cp) {
    names.forEach(function (k, i) {
      if (Math.abs(cp[k].y - exits[i]) > 1) g.leg(k, [[x, exits[i]], [x, cp[k].y]], 1.8);
    });
  }

  function drawEcap(g, part, cp) {
    var big = part.footprint === "ecap-3";                         // 10 mm can, legs 0.2 in apart (220 uF and up)
    var x = cp["+"].x, ym = (cp["+"].y + cp["-"].y) / 2, R0 = mm(big ? 10.0 : 6.3) / 2, ri = R0 * 0.78, half = mm(big ? 5.0 : 2.5) / 2;
    legsTo(g, x, [ym - half, ym + half], ["+", "-"], cp);
    g.circle(x, ym, R0, "#1e2224", 1.6);
    var a0 = 35 * Math.PI / 180, a1 = 145 * Math.PI / 180;       // the stripe is on the - leg's side
    g.raw('<path d="M ' + n(x + R0 * Math.cos(a0)) + " " + n(ym + R0 * Math.sin(a0)) + " A " + n(R0) + " " + n(R0) + " 0 0 1 " +
      n(x + R0 * Math.cos(a1)) + " " + n(ym + R0 * Math.sin(a1)) + " L " + n(x + ri * Math.cos(a1)) + " " + n(ym + ri * Math.sin(a1)) +
      " A " + n(ri) + " " + n(ri) + " 0 0 0 " + n(x + ri * Math.cos(a0)) + " " + n(ym + ri * Math.sin(a0)) +
      ' Z" fill="#a9afb3" stroke="' + INK + '" stroke-width="1"/>');
    g.circle(x, ym, R0 * 0.72, g.c.shade("#c9ced2"), 1.1);
    var k = R0 * 0.42;
    g.mark([[x - k, ym], [x + k, ym]], 1.2, "#7d8790"); g.mark([[x, ym - k], [x, ym + k]], 1.2, "#7d8790");
    g.pin("+"); g.pin("-");
    g.label(x + R0 + 5, cp["+"].y, 1, 0, "+", 11);
    g.label(x + R0 + 5, cp["-"].y, 1, 0, "\u2212", 11);
    return [x - R0, ym - R0, x + R0, ym + R0];
  }

  function drawCeramic(g, part, cp) {
    var x = cp["1"].x, ym = (cp["1"].y + cp["2"].y) / 2, L = mm(6.0), T = mm(3.0);
    g.rect(x - T / 2, ym - L / 2, T, L, g.c.shade("#d9692e"), T / 2, 1.5);
    g.pin("1"); g.pin("2");
    return [x - T / 2, ym - L / 2, x + T / 2, ym + L / 2];
  }

  function drawLed(g, part, cp) {
    var x = cp.a.x, ym = (cp.a.y + cp.k.y) / 2, col = ledColour(part);
    var three = /3\s*mm/.test(String(part.type || "") + String(part.value || ""));
    var Rf = mm(three ? 3.8 : 5.9) / 2, Rl = mm(three ? 3.0 : 5.0) / 2, cutd = Rf - mm(three ? 0.4 : 0.6);
    legsTo(g, x, [ym - mm(1.27), ym + mm(1.27)], ["a", "k"], cp);
    var hx = Math.sqrt(Rf * Rf - cutd * cutd);                    // the flat is the cathode's side
    g.raw('<path d="M ' + n(x - hx) + " " + n(ym + cutd) + " A " + n(Rf) + " " + n(Rf) + " 0 1 1 " + n(x + hx) + " " + n(ym + cutd) +
      ' Z" fill="' + mix(col, "#ffffff", 0.15) + '" stroke="' + INK + '" stroke-width="1.4"/>');
    g.circle(x, ym, Rl, g.c.dome(col), 1.1);
    g.pin("a"); g.pin("k");
    g.label(x - mm(3) - 3, cp.a.y, -1, 0, "+", 11);
    g.label(x - mm(3) - 3, cp.k.y, -1, 0, "\u2212", 11);
    return [x - Rf, Math.min(cp.a.y, ym - Rf), x + Rf, Math.max(cp.k.y, ym + Rf)];
  }

  function drawLdr(g, part, cp) {
    var x = cp["1"].x, y = (cp["1"].y + cp["2"].y) / 2, big = /12\s*mm|12528|NORP/i.test(String(part.type || "") + String(part.value || ""));
    var dia = big ? 12.0 : 5.1, flat = big ? 10.0 : 4.3, pitch = big ? 7.6 : 3.0;
    legsTo(g, x, [y - mm(pitch) / 2, y + mm(pitch) / 2], ["1", "2"], cp);
    var R0 = mm(dia) / 2, hw = mm(flat) / 2, dy = Math.sqrt(R0 * R0 - hw * hw), i;
    // the 12 mm LDR sits in a round blue plastic case: a blue rim shows round it (teacher, 20 Dec 2026)
    if (big) g.raw('<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(R0 + mm(0.45)) + '" fill="#dfeaf6" stroke="#2668b8" stroke-width="' + n(mm(0.9)) + '"/>');
    g.raw('<path d="M ' + n(x - hw) + " " + n(y - dy) + " A " + n(R0) + " " + n(R0) + " 0 0 1 " + n(x + hw) + " " + n(y - dy) + " L " + n(x + hw) + " " + n(y + dy) +
      " A " + n(R0) + " " + n(R0) + " 0 0 1 " + n(x - hw) + " " + n(y + dy) + ' Z" fill="#f3ede4" stroke="' + INK + '" stroke-width="1.6"/>');
    var turns = 5, spanx = hw * 0.74, dx = 2 * spanx / turns, xs = [], hs = [], ends = [];
    for (i = 0; i <= turns; i++) xs.push(x - spanx + dx * i);
    xs.forEach(function (xx) { hs.push(Math.min(Math.sqrt(R0 * R0 - (xx - x) * (xx - x)) * 0.8, mm(pitch) / 2 - mm(0.6)) - dx / 2); });
    for (i = 0; i <= turns; i++) {
      var top = (i % 2 === 0 && i > 0) ? Math.min(hs[i], hs[i - 1]) : ((i % 2 === 1 && i < turns) ? Math.min(hs[i], hs[i + 1]) : hs[i]);
      var bot = (i % 2 === 0 && i < turns) ? Math.min(hs[i], hs[i + 1]) : (i % 2 === 1 ? Math.min(hs[i], hs[i - 1]) : hs[i]);
      ends.push([top, bot]);
    }
    var rr = dx / 2, d = "M " + n(xs[0]) + " " + n(y - ends[0][0]) + " L " + n(xs[0]) + " " + n(y + ends[0][1]);
    for (i = 1; i <= turns; i++)
      d += i % 2 === 1 ? " A " + n(rr) + " " + n(rr) + " 0 0 0 " + n(xs[i]) + " " + n(y + ends[i][1]) + " L " + n(xs[i]) + " " + n(y - ends[i][0])
                       : " A " + n(rr) + " " + n(rr) + " 0 0 1 " + n(xs[i]) + " " + n(y - ends[i][0]) + " L " + n(xs[i]) + " " + n(y + ends[i][1]);
    g.raw('<path d="' + d + '" fill="none" stroke="#a8473a" stroke-width="' + n(mm(0.45)) + '" stroke-linecap="round"/>');
    g.circle(x, y - mm(pitch) / 2, mm(0.55), "#c9d0d4", 1); g.circle(x, y + mm(pitch) / 2, mm(0.55), "#c9d0d4", 1);
    g.pin("1"); g.pin("2");
    var Rb = big ? R0 + mm(0.9) : R0;
    return [x - Rb, Math.min(cp["1"].y, y - Rb), x + Rb, Math.max(cp["2"].y, y + Rb)];
  }

  function drawTo92(g, part, cp, fp) {
    var names = fp.pins.map(function (p) { return p.pin; }), x = cp[names[0]].x, yc = cp[names[1]].y;
    var fet = part.footprint === "mosfet-92", sp = mm(fet ? 1.27 : 2.54);      // the 2N7000's legs leave 1.27 mm apart
    legsTo(g, x, [yc - sp, yc, yc + sp], names, cp);
    var hw = mm(2.4), dep = mm(3.8), R0 = mm(2.4), f = x - mm(1.3);        // flat face on the left
    g.raw('<path d="M ' + n(f) + " " + n(yc - hw) + " L " + n(f + dep - R0) + " " + n(yc - hw) + " A " + n(R0) + " " + n(R0) + " 0 0 1 " +
      n(f + dep - R0) + " " + n(yc + hw) + " L " + n(f) + " " + n(yc + hw) + ' Z" fill="' + g.c.shade(fet ? "#5d6266" : "#26292b") + '" stroke="' + INK + '" stroke-width="1.6"/>');
    g.raw('<line x1="' + n(f) + '" y1="' + n(yc - hw + 2) + '" x2="' + n(f) + '" y2="' + n(yc + hw - 2) + '" stroke="#ffffff" stroke-width="1.4"/>');
    names.forEach(function (k) { g.pin(k); g.label(f - 4, cp[k].y, -1, 0, k, 10); });
    return [f, yc - P, f + dep, yc + P];
  }

  function valueCode(v) {                  // the three-figure code printed on a preset: 10 k is 103
    var ohms = ohmsOf(v), e = 0;
    if (!ohms || ohms < 10) return "";
    while (ohms >= 100) { ohms /= 10; e++; }
    return String(Math.round(ohms)) + e;
  }
  function drawMulti(g, part, cp) {        // Bourns 3296W multi-turn: square blue block, brass screw at one corner
    var x = cp.w.x, y = cp.w.y, W = mm(4.83), L = mm(9.53), bx = x - W / 2, by = y - L / 2;
    g.rect(bx, by, W, L, PRESET, 1, 1.6);
    var sx = bx + W - mm(1.2), sy = by + mm(1.2);
    g.circle(sx, sy, mm(1.0), g.c.shade("#d9b44a"), 1);
    g.mark([[sx - mm(0.8), sy], [sx + mm(0.8), sy]], 1.4);
    g.txt(bx + W / 2, by + L - mm(0.55), valueCode(part.value), mm(1.4), "middle", 700, "#ffffff");
    [["1", "1"], ["w", "2"], ["2", "3"]].forEach(function (k) { g.pin(k[0]); g.label(bx - 5, cp[k[0]].y, -1, 0, k[1], 10); });
    return [bx, by, bx + W, by + L];
  }
  function drawTri1(g, part, cp) {         // Bourns 3306P, lying flat: clipped white plate, blue D-shaped rotor, cross socket
    var x = cp["1"].x, y = cp.w.y, cx = x + mm(1.25), hx = mm(4.05), hy = mm(3.4), k = mm(1.3);
    g.tab("1", x, cp["1"].y, x, y - hy - mm(0.9), mm(1.4));
    g.tab("2", x, cp["2"].y, x, y + hy + mm(0.9), mm(1.4));
    g.tab("w", cp.w.x, y, cx + hx + mm(0.9), y, mm(1.4));
    var pts = [[cx - hx + k, y - hy], [cx + hx - k, y - hy], [cx + hx, y - hy + k], [cx + hx, y + hy - k],
               [cx + hx - k, y + hy], [cx - hx + k, y + hy], [cx - hx, y + hy - k], [cx - hx, y - hy + k]];
    g.raw('<polygon points="' + pts.map(function (q) { return n(q[0]) + "," + n(q[1]); }).join(" ") + '" fill="#f4f6f7" stroke="' + INK + '" stroke-width="1.6"/>');
    var R0 = mm(3.25), fx = cx - mm(2.4), dy = Math.sqrt(R0 * R0 - (fx - cx) * (fx - cx));      // flat side faces the two end pins
    g.raw('<path d="M ' + n(fx) + " " + n(y - dy) + " A " + n(R0) + " " + n(R0) + " 0 1 1 " + n(fx) + " " + n(y + dy) + ' Z" fill="' + PRESET +
      '" stroke="' + INK + '" stroke-width="1.4"/>');
    var rx = cx + mm(0.3);
    g.circle(rx, y, mm(1.9), "#2c5a96", 1.1);
    g.mark([[rx - mm(1.3), y], [rx + mm(1.3), y]], 2.4, "#183a66"); g.mark([[rx, y - mm(1.3)], [rx, y + mm(1.3)]], 2.4, "#183a66");
    g.pin("1"); g.pin("w"); g.pin("2");
    g.label(x - 8, cp["1"].y, -1, 0, "1", 10); g.label(x - 8, cp["2"].y, -1, 0, "3", 10);
    g.label(cx + hx + mm(0.9), y - 6, 0, -1, "2", 10);
    return [cx - hx, y - hy - mm(0.9), cx + hx + mm(0.9), y + hy + mm(0.9)];
  }
  function drawTri2(g, part, cp) {         // Piher PT-10: black disc, white rotor with cross socket, end legs as flat tabs over the rim
    var x = cp["1"].x, y = cp.w.y, cx = x + mm(2.5), R0 = mm(5.15);
    g.circle(cx, y, R0, "#2e3234", 1.6);
    ["1", "2"].forEach(function (k) {
      var ux = cp[k].x - cx, uy = cp[k].y - y, L0 = Math.sqrt(ux * ux + uy * uy);
      ux /= L0; uy /= L0;
      g.flat(k, cx + ux * mm(3.6), y + uy * mm(3.6), cp[k].x + ux * mm(0.9), cp[k].y + uy * mm(0.9), mm(2.4));
    });
    var rx = cx + mm(0.8);                 // the rotor sits towards the wiper
    g.circle(rx, y, mm(2.1), "#f3f5f6", 1.2); g.circle(rx, y, mm(1.2), "#c9cfd2", 0.9);
    g.mark([[rx - mm(1.0), y], [rx + mm(1.0), y]], 2.0, "#3b4246"); g.mark([[rx, y - mm(1.0)], [rx, y + mm(1.0)]], 2.0, "#3b4246");
    g.pin("1"); g.pin("w"); g.pin("2");
    g.label(x - 12, cp["1"].y, -1, 0, "1", 10); g.label(x - 12, cp["2"].y, -1, 0, "3", 10);
    g.label(cp.w.x + 8, y - 6, 1, -1, "2", 10);
    return [cx - R0, y - R0, cx + R0, y + R0];
  }

  function drawPreset(g, part, cp) {       // 3306W in-line: engine pins 1, w, 2 are the data sheet's 1, 2, 3
    if (/multi|3296/i.test(String(part.type || ""))) return drawMulti(g, part, cp);
    var x = cp.w.x, y = cp.w.y;
    ["1", "w", "2"].forEach(function (k) { g.tab(k, x + mm(1.2), cp[k].y, cp[k].x - mm(0.4), cp[k].y, mm(1.2)); });
    g.rect(x + mm(0.6), y - mm(3.4), mm(0.8), mm(6.8), "#f4f6f7", 1);
    g.rect(x + mm(1.4), y - mm(3.0), mm(2.4), mm(6.0), g.c.shade(BLUE, "y"), 1.2, 1.4);
    g.rect(x + mm(3.8), y - mm(2.5), mm(0.8), mm(5.0), g.c.shade("#2f5f9e", "y"), 0.8, 1.4);
    [["1", "1"], ["w", "2"], ["2", "3"]].forEach(function (k) { g.pin(k[0]); g.label(x - mm(1.9), cp[k[0]].y, -1, 0, k[1], 10); });
    return [x - 4, y - mm(3.4), x + mm(4.6), y + mm(3.4)];
  }

  function drawSlide(g, part, cp) {        // PCB slide switch, 2.5 mm pitch (78-3007)
    var x = cp.c.x, yc = cp.c.y, L = mm(9.1), W = mm(3.7), Lc = mm(6.8);
    g.rect(x - W / 2, yc - L / 2, W, L, BLACK, 1, 1.6);
    g.rect(x - W / 2, yc - Lc / 2, W, Lc, METAL, 0.6, 1.2);
    g.rect(x - mm(0.8), yc - mm(1.75), mm(1.6), mm(3.5), "#4a5054", 0.6, 1);
    g.rect(x - mm(0.7), yc - mm(1.75), mm(1.4), mm(1.5), BLACK, 0.5, 1);
    ["1", "c", "2"].forEach(function (k) { g.pin(k); g.label(x - W / 2 - 5, cp[k].y, -1, 0, k, 10); });
    return [x - W / 2, yc - L / 2, x + W / 2, yc + L / 2];
  }

  function drawTo220(g, part, cp) {        // TO-220AB from the top: 1 g, 2 d, 3 s, metal tab at the back
    var x = cp.g.x, yc = cp.d.y, back = x + mm(2.67), front = back - mm(4.45), E = mm(10.2);
    g.rect(front, yc - E / 2, mm(4.45 - 1.27), E, PLASTIC, 1.5, 1.6);
    g.rect(back - mm(1.27), yc - E / 2, mm(1.27), E, g.c.shade(METAL, "y"), 0.8, 1.3);
    [["g", "1 g"], ["d", "2 d"], ["s", "3 s"]].forEach(function (k) { g.pin(k[0]); g.label(front - 4, cp[k[0]].y, -1, 0, k[1], 10); });
    return [front, yc - E / 2, back, yc + E / 2];
  }

  function drawCan(g, part, cp) {          // TO-39 metal can from the top: tab beside the emitter
    var small = /BC10[789]|TO-?18/i.test(String(part.type || "") + " " + String(part.value || ""));     // BC108 / BC109
    var x = cp.c.x, yc = cp.b.y, Rf = mm(small ? 5.84 : 9.39) / 2, Rc = mm(small ? 4.97 : 8.5) / 2, twd = mm(small ? 0.8 : 0.86), tl = mm(small ? 0.9 : 1.0);
    if (small) {                           // legs on a 2.54 mm circle, spread out to the holes
      var rp = mm(1.27);
      g.leg("c", [[x, yc - rp], [cp.c.x, cp.c.y]], 1.6); g.leg("b", [[x + rp, yc], [cp.b.x, cp.b.y]], 1.6); g.leg("e", [[x, yc + rp], [cp.e.x, cp.e.y]], 1.6);
    }
    var ang = 135 * Math.PI / 180, tx = x + (Rf + tl / 2 - 1) * Math.cos(ang), ty = yc + (Rf + tl / 2 - 1) * Math.sin(ang);
    g.raw('<rect x="' + n(tx - tl / 2) + '" y="' + n(ty - twd / 2) + '" width="' + n(tl) + '" height="' + n(twd) + '" fill="#c2c8cc" stroke="' + INK +
      '" stroke-width="1.2" transform="rotate(-45 ' + n(tx) + " " + n(ty) + ')"/>');
    g.circle(x, yc, Rf, "#b9c0c4", 1.4);
    g.circle(x, yc, Rc, g.c.shade("#d5dadd"), 1.2);
    g.pin("c"); g.pin("b"); g.pin("e");
    g.label(x - Rf - 5, cp.c.y, -1, 0, "c", 11);
    g.label(x - Rf - 5, cp.e.y, -1, 0, "e", 11);
    g.label(cp.b.x + 8, cp.b.y, 1, 0, "b", 11);
    return [x - Rf, yc - Rf, x + Rf, yc + Rf];
  }

  function drawTactile(g, part, cp) {      // 6 mm tactile, legs bent out to 3 x 2 holes
    var xa = cp["1"].x, xb = cp["2"].x, ya = cp["1"].y, yb = cp["3"].y, cx = (xa + xb) / 2, cy = (ya + yb) / 2, S = mm(6.0);
    [["1", -1, -1], ["2", 1, -1], ["3", -1, 1], ["4", 1, 1]].forEach(function (k) {
      g.leg(k[0], [[cx + k[1] * mm(2.9), cy + k[2] * mm(2.25)], [cx + k[1] * mm(3.25), cy + k[2] * mm(2.25)], [cp[k[0]].x, cp[k[0]].y]], 1.6);
    });
    g.rect(cx - S / 2, cy - S / 2, S, S, BLACK, 1.5, 1.6);
    g.rect(cx - mm(2.6), cy - mm(2.6), mm(5.2), mm(5.2), METAL, 1, 1.1);
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) { g.circle(cx + sx * mm(2.0), cy + sy * mm(2.0), mm(0.5), BLACK, 0.8); }); });
    g.circle(cx, cy, mm(1.75), "#2b2e30", 1.2);
    ["1", "2", "3", "4"].forEach(function (k) { g.pin(k); g.label(cp[k].x + (k === "1" || k === "3" ? -8 : 8), cp[k].y, k === "1" || k === "3" ? -1 : 1, 0, k, 10); });
    return [xa, ya - 4, xb, yb + 4];
  }

  function drawTactileBread(g, part, cp) { // the same switch across the centre channel: legs 1-3 and 2-4 joined inside
    var xa = cp["1"].x, xb = cp["2"].x, ya = cp["1"].y, yb = cp["3"].y, cx = (xa + xb) / 2, cy = (ya + yb) / 2, S = mm(6.0);
    [["1", -1, -1], ["2", 1, -1], ["3", -1, 1], ["4", 1, 1]].forEach(function (k) {
      g.leg(k[0], [[cx + k[1] * mm(2.25), cy + k[2] * mm(2.9)], [cx + k[1] * mm(2.25), cy + k[2] * mm(3.25)], [cp[k[0]].x, cp[k[0]].y]], 1.6);
    });
    g.rect(cx - S / 2, cy - S / 2, S, S, BLACK, 1.5, 1.6);
    g.rect(cx - mm(2.6), cy - mm(2.6), mm(5.2), mm(5.2), METAL, 1, 1.1);
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) { g.circle(cx + sx * mm(2.0), cy + sy * mm(2.0), mm(0.5), BLACK, 0.8); }); });
    g.circle(cx, cy, mm(1.75), "#2b2e30", 1.2);
    ["1", "2", "3", "4"].forEach(function (k) { g.pin(k); g.label(cp[k].x + (k === "1" || k === "3" ? -8 : 8), cp[k].y, k === "1" || k === "3" ? -1 : 1, 0, k, 10); });
    return [xa - 4, ya, xb + 4, yb];
  }

  function drawRelay(g, part, cp) {        // Omron G5V-1; its two track cuts are drawn with the board's cuts
    var cx = (cp["1"].x + cp["10"].x) / 2, cy = (cp["1"].y + cp["5"].y) / 2, W = mm(7.3), L = mm(12.3);
    g.rect(cx - W / 2, cy - L / 2, W, L, BLACK, 1.5, 1.6);
    g.rect(cx - mm(2.0), cy - L / 2 + mm(0.25), mm(4.0), mm(0.45), "#9aa1a6", 0.3, 0.8);
    ["1", "2", "5", "10", "9", "6"].forEach(function (k) {
      g.pin(k, { fill: "#c9d0d4", stroke: true, layer: "label" });
      var left = cp[k].x < cx;
      g.label(left ? cx - W / 2 + 4 : cx + W / 2 - 4, cp[k].y, left ? 1 : -1, 0, k, 8.5, { weight: 700, fill: "#e6e9eb", halo: false, free: true });
    });
    return [cx - W / 2, cy - L / 2, cx + W / 2, cy + L / 2];
  }

  function drawFuse(g, part, cp) {         // 20 mm fuse in two clips, simple outline
    var xc = (cp.a1.x + cp.a2.x) / 2, yc = (cp.a1.y + cp.b1.y) / 2, L = mm(20), D = mm(5), capL = mm(5.5);
    g.rect(xc - D / 2, yc - L / 2, D, L, g.c.shade("#e6f1f5"), 2, 1.4, 0.9);
    g.rect(xc - D / 2, yc - L / 2, D, capL, g.c.shade("#c2c8cc"), 1.5, 1.2);
    g.rect(xc - D / 2, yc + L / 2 - capL, D, capL, g.c.shade("#c2c8cc"), 1.5, 1.2);
    g.raw('<line x1="' + n(xc) + '" y1="' + n(yc - L / 2 + capL) + '" x2="' + n(xc) + '" y2="' + n(yc + L / 2 - capL) + '" stroke="#7d8790" stroke-width="1"/>');
    [cp.a1.y, cp.b1.y].forEach(function (y) { g.rect(xc - mm(4.75), y - mm(2), mm(9.5), mm(4), g.c.shade("#b8c0c5", "y"), 2, 1.4, 0.6); });
    ["a1", "a2", "b1", "b2"].forEach(function (k) { g.pin(k); });
    return [xc - mm(4.75), yc - L / 2, xc + mm(4.75), yc + L / 2];
  }

  function drawRgb(g, part, cp) {          // square RGB, common anode: 1 +, 2 blue, 3 green, 4 red
    var x = (cp["4"].x + cp["1"].x) / 2, y = (cp["4"].y + cp["3"].y) / 2, h2 = mm(7.62) / 2, ch = mm(1.5);
    g.raw('<path d="M ' + n(x - h2 + ch) + " " + n(y - h2) + " L " + n(x + h2) + " " + n(y - h2) + " L " + n(x + h2) + " " + n(y + h2) + " L " + n(x - h2) + " " + n(y + h2) +
      " L " + n(x - h2) + " " + n(y - h2 + ch) + ' Z" fill="#eef1f2" fill-opacity="0.82" stroke="' + INK + '" stroke-width="1.6"/>');
    g.circle(x, y, mm(2.5), "#f8fafb", 1.1, 0.9);
    ["#d8322b", "#2fa84f", "#2f6fd6"].forEach(function (col, i) {
      g.rect(x - mm(0.45) * 3 + i * mm(0.9) + mm(0.15), y - mm(0.35), mm(0.6), mm(0.7), col, 0.5, 0.8);
    });
    [["4", "4 R\u2212", -1, -1], ["1", "1 +", 1, -1], ["3", "3 G\u2212", -1, 1], ["2", "2 B\u2212", 1, 1]].forEach(function (k) {
      g.pin(k[0]);
      g.label(cp[k[0]].x + k[2] * 8, cp[k[0]].y + k[3] * 9, k[2], 0, k[1], 9, { weight: 700 });
    });
    return [x - h2, y - h2, x + h2, y + h2];
  }

  function drawDil(g, part, cp, fp) {      // DIP-8 / DIP-14, in a socket or not
    var N = fp.pinCount || fp.pins.length, half = N / 2, i;
    var x1 = cp["1"].x, x2 = cp[String(N)].x, xm = (x1 + x2) / 2, ym = (cp["1"].y + cp[String(half)].y) / 2;
    var hw = mm(6.35) / 2, Lb = mm(N === 8 ? 9.81 : N === 16 ? 19.81 : 19.30);
    if (part.socket) {
      var SL = mm(half * 2.54), SW = mm(10.16), s = mm(1.5);
      g.rect(xm - SW / 2, ym - SL / 2, SW, SL, "#1d1f20", 1.5, 1.5);
      g.raw('<path d="M ' + n(xm - mm(1.0)) + " " + n(ym - SL / 2) + " A " + n(mm(1.0)) + " " + n(mm(1.0)) + " 0 0 0 " + n(xm + mm(1.0)) + " " + n(ym - SL / 2) +
        ' Z" fill="#ffffff" stroke="' + INK + '" stroke-width="1"/>');
      for (i = 1; i <= N; i++) g.rect(cp[String(i)].x - s / 2, cp[String(i)].y - s / 2, s, s, "#c9d0d4", 0.4, 0.9);
    }
    for (i = 1; i <= N; i++) {
      var q = cp[String(i)];
      g.flat(String(i), q.x < xm ? xm - hw + 1 : xm + hw - 1, q.y, q.x, q.y, mm(1.3));
    }
    g.rect(xm - hw, ym - Lb / 2, 2 * hw, Lb, "#26292b", 1.5, 1.5);
    var top = ym - Lb / 2;
    g.raw('<path d="M ' + n(xm - mm(1.0)) + " " + n(top) + " A " + n(mm(1.0)) + " " + n(mm(1.0)) + " 0 0 0 " + n(xm + mm(1.0)) + " " + n(top) +
      ' Z" fill="#5b6166" stroke="' + INK + '" stroke-width="1"/>');
    g.circle(xm - hw + mm(1.3), top + mm(1.7), mm(0.55), "#5b6166", 0.8);
    var mark = part.chip ? chipMark(part.chip) : String(part.value || "");
    g.raw('<text x="' + n(xm) + '" y="' + n(ym) + '" font-family="' + SANS + '" font-size="7.5" font-weight="700" fill="#aab2b7" text-anchor="middle" ' +
      'dominant-baseline="middle" transform="rotate(90 ' + n(xm) + " " + n(ym) + ')">' + esc(mark) + '</text>');
    var edge = part.socket ? mm(1.27) : 0;
    for (i = 1; i <= N; i++) {
      var p = cp[String(i)], left = p.x < xm;
      g.pin(String(i));
      g.label(left ? x1 - edge - 4 : x2 + edge + 4, p.y, left ? -1 : 1, 0, String(i), 9, { weight: 700 });
    }
    var bw = part.socket ? mm(10.16) / 2 : (x2 - x1) / 2 + 4, bh = Math.max(Lb, part.socket ? mm(half * 2.54) : 0) / 2;
    return [xm - bw, ym - bh, xm + bw, ym + bh];
  }

  function drawTher(g, part, cp) {         // EPCOS K164 disc seen edge-on; dark green, the department's own
    var x = cp["1"].x, ym = (cp["1"].y + cp["2"].y) / 2, L = mm(5.5), T = mm(3.0);
    legsTo(g, x, [ym - mm(2.5), ym + mm(2.5)], ["1", "2"], cp);
    g.rect(x - T / 2, ym - L / 2, T, L, g.c.shade("#24513a"), T / 2, 1.5);
    g.pin("1"); g.pin("2");
    return [x - T / 2, Math.min(cp["1"].y, ym - L / 2), x + T / 2, Math.max(cp["2"].y, ym + L / 2)];
  }

  function drawBuzzer(g, part, cp) {       // SoniCrest HCM1205X from the top: + marked, legs 7.6 mm apart
    var x = cp["+"].x, ym = (cp["+"].y + cp["-"].y) / 2, R0 = mm(6.0);
    legsTo(g, x, [ym - mm(3.8), ym + mm(3.8)], ["+", "-"], cp);
    g.circle(x, ym, R0, g.c.dome("#33373a"), 1.6);
    g.circle(x, ym, mm(1.0), "#0e1011", 1);
    g.pin("+", { fill: "#c9d0d4", stroke: true, layer: "label" }); g.pin("-", { fill: "#c9d0d4", stroke: true, layer: "label" });
    g.label(x + 7, cp["+"].y, 1, 0, "+", 13, { fill: "#ffffff", halo: false, free: true });
    return [x - R0, ym - R0, x + R0, ym + R0];
  }

  function drawTerm(g, part, cp, fp) {     // 5.08 mm screw terminal from the top: wire entry on the left, screws towards the back
    var names = fp.pins.map(function (p) { return p.pin; }), x = cp[names[0]].x;
    var y0 = cp[names[0]].y - mm(2.54), y1 = cp[names[names.length - 1]].y + mm(2.54), sx = x + mm(2.2);
    g.rect(x - mm(5.3), y0, mm(10.1), y1 - y0, "#8cbf6a", 1.5, 1.5);
    g.rect(x - mm(5.3), y0, mm(2.0), y1 - y0, "#6f9e52", 1.5, 1.2);
    names.slice(0, -1).forEach(function (k) { var yy = cp[k].y + mm(2.54); g.mark([[x - mm(5.3), yy], [x + mm(4.8), yy]], 1.0, "#4f7a3a"); });
    names.forEach(function (k) {
      g.circle(sx, cp[k].y, mm(2.1), "#6f9e52", 1.0);
      g.circle(sx, cp[k].y, mm(1.7), g.c.shade("#cfd5d8"), 1.1);
      g.mark([[sx - mm(1.6), cp[k].y - mm(0.5)], [sx + mm(1.6), cp[k].y + mm(0.5)]], 1.6, INK);
      g.pin(k);
    });
    return [x - mm(5.3), y0, x + mm(4.8), y1];
  }

  /* Bi-colour and round RGB LEDs: a clear or white 5 mm lens with the chips showing, the flat beside pin 1. */
  var MULTI = {
    "led-bi-2":   { lens: "#efe9e4", chips: ["#d8322b", "#2fa84f"], labels: ["1", "2"], pitch: 2.54 },
    "led-bi-3":   { lens: "#efe9e4", chips: ["#d8322b", "#2fa84f"], labels: ["1 R+", "2 \u2212", "3 G+"], pitch: 2.54, up: 1.27 },
    "led-rgb-rd": { lens: "#f4f6f7", chips: ["#d8322b", "#2f6fd6", "#2fa84f"], labels: ["1 R+", "2 \u2212", "3 B+", "4 G+"], pitch: 1.27 }
  };
  function drawLedMulti(g, part, cp, fp) {
    var m = MULTI[part.footprint], names = fp.pins.map(function (p) { return p.pin; }), N = names.length;
    var x = cp[names[0]].x, ym = (cp[names[0]].y + cp[names[N - 1]].y) / 2;
    legsTo(g, x, names.map(function (k, i) { return ym + (i - (N - 1) / 2) * mm(m.pitch); }), names, cp);
    var Rf = mm(5.9) / 2, Rl = mm(5.0) / 2, cutd = Rf - mm(0.6), hx = Math.sqrt(Rf * Rf - cutd * cutd);
    g.raw('<path d="M ' + n(x - hx) + " " + n(ym - cutd) + " A " + n(Rf) + " " + n(Rf) + " 0 1 0 " + n(x + hx) + " " + n(ym - cutd) +
      ' Z" fill="' + mix(m.lens, "#ffffff", 0.15) + '" stroke="' + INK + '" stroke-width="1.4"/>');
    g.circle(x, ym, Rl, g.c.dome(m.lens), 1.1);
    m.chips.forEach(function (col, i) {
      g.rect(x - mm(0.45) * m.chips.length + i * mm(0.9) + mm(0.15), ym - mm(m.up || 0) - mm(0.35), mm(0.6), mm(0.7), col, 0.5, 0.8);
    });
    names.forEach(function (k, i) { g.pin(k); g.label(x - mm(3) - 3, cp[k].y, -1, 0, m.labels[i], N === 2 ? 10 : 9, { weight: N === 2 ? undefined : 700 }); });
    return [x - Rf, Math.min(cp[names[0]].y, ym - Rf), x + Rf, Math.max(cp[names[N - 1]].y, ym + Rf)];
  }

  function drawUnknown(g, part, cp, fp) {  // a footprint with no drawing yet: outline and pins, never a crash
    var xs = [], ys = [];
    fp.pins.forEach(function (p) { xs.push(cp[p.pin].x); ys.push(cp[p.pin].y); });
    var b = [Math.min.apply(null, xs) - 7, Math.min.apply(null, ys) - 7, Math.max.apply(null, xs) + 7, Math.max.apply(null, ys) + 7];
    g.rect(b[0], b[1], b[2] - b[0], b[3] - b[1], "#ffffff", 3, 1.6, 0.9);
    fp.pins.forEach(function (p) { g.pin(p.pin); });
    return b;
  }

  /* footprint -> [drawer, canonical turn].  Upright two- and three-leg parts were approved drawn
     down a column, which is the engine's 90. */
  var DRAW = [
    [/^res-/, drawResistor, 90], [/^diode-/, drawDiode, 90], [/^ecap-/, drawEcap, 90], [/^cap-/, drawCeramic, 90],
    [/^led-rgb-sq$/, drawRgb, 0], [/^led-(bi-[23]|rgb-rd)$/, drawLedMulti, 90], [/^led-[23]$/, drawLed, 90], [/^ldr-/, drawLdr, 90], [/^(npn|mosfet)-92$/, drawTo92, 90],
    [/^pot-3$/, drawPreset, 90], [/^pot-tri1$/, drawTri1, 0], [/^pot-tri2$/, drawTri2, 0], [/^ther-/, drawTher, 90],
    [/^buzzer-2$/, drawBuzzer, 90], [/^term-[23]$/, drawTerm, 90], [/^spdt-3$/, drawSlide, 90], [/^mosfet-3$/, drawTo220, 90], [/^npn-can$/, drawCan, 0],
    [/^button-s4$/, drawTactile, 0], [/^relay-g5v1$/, drawRelay, 0], [/^fuse-clips$/, drawFuse, 0],
    [/^dip-(8|14|16)$/, drawDil, 0], [/^dip-(8|14)-bb$/, drawDil, 0, 270], [/^button-4$/, drawTactileBread, 0]
  ];
  function drawerFor(footprint) {
    for (var i = 0; i < DRAW.length; i++) if (DRAW[i][0].test(footprint)) return DRAW[i];
    return null;
  }

  /* On a breadboard the drawing is worked out in real pitches, not rows: the legs keep their true spacing and the
     engine says which holes they meet.  A chip there is the approved chip drawing turned to lie along the board. */
  function breadPins(c, part, fp, at, rot, base, cp, ap) {
    var deep = fp.straddle ? 3 : 1;
    var set = function (pins, turn, x0, y0, out) {
      var o = pins.map(function (p) {
        var r = p.dr * p.deep, q = p.dc;
        return { pin: p.pin, r: turn === 90 ? q : turn === 180 ? -r : turn === 270 ? -q : r, c: turn === 90 ? -r : turn === 180 ? -q : turn === 270 ? r : q };
      });
      var mr = Math.min.apply(null, o.map(function (z) { return z.r; })), mc = Math.min.apply(null, o.map(function (z) { return z.c; }));
      o.forEach(function (z) { out[z.pin] = { x: x0 + (z.c - mc) * P, y: y0 + (z.r - mr) * P }; });
    };
    var own = fp.pins.map(function (p) { return { pin: p.pin, dr: p.dr, dc: p.dc, deep: deep }; }), dil = /^(dip-\d+)-bb$/.exec(part.footprint);
    set(own, rot, c.X(at.c), c.Y(at.r), ap);
    set(dil ? SBD.FOOTPRINTS[dil[1]].pins.map(function (p) { return { pin: p.pin, dr: p.dr, dc: p.dc, deep: 1 }; }) : own, dil ? 0 : base, 0, 0, cp);
  }

  /* One part on the board.  Returns its page box. */
  function drawPart(c, part) {
    var fp = SBD.FOOTPRINTS[part.footprint], dr = drawerFor(part.footprint) || [null, drawUnknown, 0];
    var at = SBD.parseRef(part.at), rot = part.rot || 0, base = dr[2];
    var pt = function (h) { return { x: c.X(h.c), y: c.Y(h.r) }; };
    var cp = {}, ap = {};
    if (c.board) breadPins(c, part, fp, at, rot, base, cp, ap);
    else {
      SBD.cellsOf(fp, at, base).pins.forEach(function (q) { cp[q.pin] = pt(q.hole); });
      SBD.cellsOf(fp, at, rot).pins.forEach(function (q) { ap[q.pin] = pt(q.hole); });
    }
    if (dr[3]) base -= dr[3];
    var first = fp.pins[0].pin, o = cp[first], a = ap[first], th = ((rot - base) % 360 + 360) % 360;
    var turn = function (dx, dy) { return th === 90 ? [-dy, dx] : th === 180 ? [-dx, -dy] : th === 270 ? [dy, -dx] : [dx, dy]; };
    var T = function (x, y) { var v = turn(x - o.x, y - o.y); return [a.x + v[0], a.y + v[1]]; };
    fp.pins.forEach(function (q) {           // the turned drawing must land every pin where the engine put it
      var t = T(cp[q.pin].x, cp[q.pin].y);
      if (Math.abs(t[0] - ap[q.pin].x) > 0.01 || Math.abs(t[1] - ap[q.pin].y) > 0.01)
        throw new Error("drawing of " + part.id + " does not fit its holes at pin " + q.pin);
    });
    var tf = ' transform="translate(' + n(a.x) + " " + n(a.y) + ") rotate(" + th + ") translate(" + n(-o.x) + " " + n(-o.y) + ')"';
    var g = new Pen(c);
    var flush = function () { if (g.s) { c.add("<g" + tf + ' data-body="' + esc(part.id) + '">' + g.s + "</g>", "body"); g.s = ""; } };
    var path = function (pts) { return "M " + pts.map(function (p) { var t = T(p[0], p[1]); return n(t[0]) + " " + n(t[1]); }).join(" L "); };
    var id = function (k) { return ' data-leg="' + esc(part.id + "." + k) + '"'; };
    g.leg = function (k, pts, w) {           // a tinned wire leg, last point in its hole
      var d = path(pts);
      c.add('<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + n(w + 2) + '" stroke-linecap="round" stroke-linejoin="round"/>', "lead");
      c.add('<path' + id(k) + ' d="' + d + '" fill="none" stroke="#c9d0d4" stroke-width="' + n(w) + '" stroke-linecap="round" stroke-linejoin="round"/>', "lead");
    };
    g.tab = function (k, x1, y1, x2, y2, w) {    // a flat leg from a body edge into its hole
      var p1 = T(x1, y1), p2 = T(x2, y2);
      var line = function (extra, col, sw) {
        return '<line' + extra + ' x1="' + n(p1[0]) + '" y1="' + n(p1[1]) + '" x2="' + n(p2[0]) + '" y2="' + n(p2[1]) + '" stroke="' + col +
               '" stroke-width="' + n(sw) + '" stroke-linecap="round"/>';
      };
      c.add(line("", INK, w + 2), "lead");
      c.add(line(id(k), "#b8c0c5", w), "lead");
    };
    g.flat = function (k, x1, y1, x2, y2, w) {           // a chip leg: flat strip, body edge to hole
      flush();
      var p1 = T(x1, y1), p2 = T(x2, y2), dx = p2[0] - p1[0], dy = p2[1] - p1[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / L * w / 2, ny = dx / L * w / 2;
      var pts = [[p1[0] + nx, p1[1] + ny], [p2[0] + nx, p2[1] + ny], [p2[0] - nx, p2[1] - ny], [p1[0] - nx, p1[1] - ny]];
      c.add('<polygon' + id(k) + ' points="' + pts.map(function (q) { return n(q[0]) + "," + n(q[1]); }).join(" ") +
            '" fill="#c9d0d4" stroke="' + INK + '" stroke-width="1.1" stroke-linejoin="round"/>', "body");
    };
    g.pin = function (k, o2) {
      o2 = o2 || {};
      c.add('<circle data-pin="' + esc(part.id + "." + k) + '" cx="' + n(ap[k].x) + '" cy="' + n(ap[k].y) + '" r="' + n(P * 0.13) + '" fill="' +
            (o2.fill || INK) + '"' + (o2.stroke ? ' stroke="' + INK + '" stroke-width="1"' : "") + '/>', o2.layer || "pin");
    };
    g.label = function (x, y, sx, sy, s, size, o2) {     // a pin's name, always upright, on the side it was drawn
      var p = T(x, y), v = turn(sx, sy);
      o2 = o2 || {};
      c.text(p[0], p[1] + (v[1] < 0 ? -2 : v[1] > 0 ? size * 0.8 : size * 0.36), s,
             { size: size, anchor: v[0] < 0 ? "end" : v[0] > 0 ? "start" : "middle", weight: o2.weight, fill: o2.fill, halo: o2.halo, free: o2.free });
    };
    var b = dr[1](g, part, cp, fp);
    flush();
    var p1 = T(b[0], b[1]), p2 = T(b[2], b[3]);
    var box = [Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), Math.max(p1[0], p2[0]), Math.max(p1[1], p2[1])];
    fp.pins.forEach(function (q) {
      box[0] = Math.min(box[0], ap[q.pin].x - 4); box[1] = Math.min(box[1], ap[q.pin].y - 4);
      box[2] = Math.max(box[2], ap[q.pin].x + 4); box[3] = Math.max(box[3], ap[q.pin].y + 4);
    });
    c.block(box[0], box[1], box[2], box[3]);
    return box;
  }

  /* ------------------------------------------------------- label placing
     ID + value beside the part (SPEC 5.1), in the clearest of twelve places. */
  function labelLines(part, bread) {
    var v = part.value === null || part.value === undefined ? "" : String(part.value);
    if (part.kind === "chip" && !bread) return [part.id + " " + (part.chip || v), part.socket ? "in a socket" : "no socket"];
    if (!v) return [part.id];
    return v.length > 16 ? [part.id, v] : [part.id + " " + v];
  }
  function placeLabel(c, box, lines, id) {
    var w = Math.max(tw(lines[0], 13), lines[1] ? tw(lines[1], 11) : 0), h = lines[1] ? 30 : 15, gap = 6;
    var cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
    var cands = [
      ["start", box[2] + gap, cy - h / 2], ["middle", cx, box[3] + 4], ["middle", cx, box[1] - 4 - h], ["end", box[0] - gap, cy - h / 2],
      ["start", box[2] + gap, box[1] - 2], ["start", box[2] + gap, box[3] - h + 2], ["end", box[0] - gap, box[1] - 2], ["end", box[0] - gap, box[3] - h + 2],
      ["start", box[0], box[3] + 4], ["start", box[0], box[1] - 4 - h], ["end", box[2], box[3] + 4], ["end", box[2], box[1] - 4 - h]
    ];
    var best = null;
    cands.forEach(function (k, i) {
      var x1 = k[0] === "start" ? k[1] : k[0] === "end" ? k[1] - w : k[1] - w / 2, y1 = k[2], x2 = x1 + w, y2 = y1 + h, hit = 0;
      c.boxes.forEach(function (b) {
        var ox = Math.min(x2, b[2]) - Math.max(x1, b[0]), oy = Math.min(y2, b[3]) - Math.max(y1, b[1]);
        if (ox > 0 && oy > 0) hit += ox * oy;
      });
      var score = hit + i * 0.5;
      if (!best || score < best.score) best = { score: score, k: k };
    });
    var k = best.k;
    c.text(k[1], k[2] + 12, lines[0], { size: 13, anchor: k[0], weight: 800, attr: ' data-label="' + esc(id) + '"' });
    if (lines[1]) c.text(k[1], k[2] + 26, lines[1], { size: 11, anchor: k[0], weight: 600, fill: LAB, attr: ' data-label="' + esc(id) + '"' });
  }

  /* What is printed on a chip in a project drawing: the full marking on the real part
     (teacher, 20 Dec 2026).  The one-board apps keep R.chipPrint until stage 5. */
  function chipMark(chip) {
    var m = /^74(\d\d)$/.exec(chip);
    if (m) return "SN74HC" + m[1] + "N";
    if (chip === "555") return "NE555P";
    return R.chipPrint ? R.chipPrint(chip) : chip;
  }

  /* ------------------------------------------------- parts off the board
     Each returns { svg, w, h, terms }: drawn from (0, 0), not to scale, from the face you use.
     terms[pin] = { x, y, dir }: where that lead leaves ("up", or "right" then up). */

  function offBench(c, o, model) {
    var g = new Pen(c), w = 200, h = 104, volts = model.supply.volts, terms = {};
    if (c.smallSupply) {                   // Learn Stripboard: half the height, so the board can be bigger
      h = 46; g.rect(0, 0, w, h, "#e9ecee", 6); g.rect(8, 8, 74, 30, INK, 3, 1);
      g.txt(45, 29, (volts === null || isNaN(volts) ? "" : Number(volts).toFixed(1) + " V"), 15, "middle", 800, "#7fe0a0");
      [["+", 122, "red", "+"], ["-", 176, "black", "\u2212"]].forEach(function (k) {
        g.circle(k[1], 23, 11, wireCol(k[2]), 1.4); g.circle(k[1], 23, 4, "#111111", 1);
        g.txt(k[1] - 21, 28, k[3], 15, "middle", 800, INK);
        terms[k[0]] = { x: k[1], y: 23, dir: "up" };
      });
      return { svg: g.s, w: w, h: h, terms: terms };
    }
    g.rect(0, 0, w, h, "#e9ecee", 6);
    g.rect(12, 12, 86, 36, INK, 3, 1);
    g.txt(55, 37, (volts === null || isNaN(volts) ? "" : Number(volts).toFixed(1) + " V"), 17, "middle", 800, "#7fe0a0");
    g.circle(40, 76, 14, "#cfd5d8");
    [["+", 140, "red", "+"], ["-", 176, "black", "\u2212"]].forEach(function (k) {
      g.circle(k[1], 76, 11, wireCol(k[2]), 1.4); g.circle(k[1], 76, 4, "#111111", 1);
      g.txt(k[1], 32, k[3], 15, "middle", 800, INK);
      terms[k[0]] = { x: k[1], y: 76, dir: "up" };
    });
    return { svg: g.s, w: w, h: h, terms: terms };
  }

  function offPP3(c, o, model, flip) {     // on end, snap at the top, so both leads leave upwards and never cross (teacher, 20 Dec 2026)
    var k = 0.22, M = function (v) { return mm(v) * k; }, W = M(26.5), H = M(48.5), SN = M(8), g = new Pen(c);
    var xp = flip ? W - M(8) : M(8), xm = flip ? M(8) : W - M(8);
    g.rect(M(3.5), 0, W - M(7), SN + 2, "#4a5054", 3);
    g.rect(0, SN, W, H, c.shade("#3a3f42", "y"), 4, 1.6);
    g.txt(xp, SN - 3, "+", 11, "middle", 800, "#ffffff"); g.txt(xm, SN - 3, "\u2212", 11, "middle", 800, "#ffffff");
    g.txt(W / 2, SN + H / 2 + 5, "9 V", 13, "middle", 800, "#ffffff");
    return { svg: g.s, w: W, h: H + SN, sym: true, terms: { "+": { x: M(8), y: 1, dir: "up" }, "-": { x: W - M(8), y: 1, dir: "up" } } };
  }

  function offAA(c, o) {
    var m = /(\d)\s*x\s*AA/i.exec(String(o.kindName) + " " + String(o.value || "")), cells = m ? Number(m[1]) : 3;
    var g = new Pen(c), w = 150, h = 9 + cells * 19, i;
    g.rect(0, 0, w, h, "#2e3234", 3, 1.6);
    for (i = 0; i < cells; i++) {
      g.rect(8, 5 + i * 19, w - 16, 16, c.shade("#c9d0d4", "y"), 4, 1.2);
      g.txt(i % 2 === 0 ? w - 22 : 22, 5 + i * 19 + 12, "+", 12, "middle", 800, INK);
    }
    return { exit: "right", svg: g.s, w: w, h: h, terms: { "+": { x: w, y: 14, dir: "right" }, "-": { x: w, y: h - 14, dir: "right" } } };
  }

  function offToggle(c, o) {               // from the top: lug 2 left of lug 1 (SPST); changeover 3, 2, 1
    var M = mm, W = M(13.2), H = M(7.3), cx = W / 2, cy = H / 2 + 6, g = new Pen(c), i, pts = [], terms = {};
    g.rect(0, 6, W, H, METAL, 2, 1.6);
    g.circle(cx, cy, M(5.2), "#e3e7ea", 1.1);
    for (i = 0; i < 6; i++) pts.push(n(cx + M(4.6) * Math.cos(i * Math.PI / 3)) + "," + n(cy + M(4.6) * Math.sin(i * Math.PI / 3)));
    g.raw('<polygon points="' + pts.join(" ") + '" fill="#d2d7da" stroke="' + INK + '" stroke-width="1.2"/>');
    g.circle(cx, cy, M(3.1), c.shade("#c3c9cd"), 1.1);
    var lx = cx + M(3.2);
    g.raw('<line x1="' + n(cx) + '" y1="' + n(cy) + '" x2="' + n(lx) + '" y2="' + n(cy) + '" stroke="' + INK + '" stroke-width="' + n(M(2.8) + 2) + '" stroke-linecap="round"/>');
    g.raw('<line x1="' + n(cx) + '" y1="' + n(cy) + '" x2="' + n(lx) + '" y2="' + n(cy) + '" stroke="#e9ecee" stroke-width="' + n(M(2.8)) + '" stroke-linecap="round"/>');
    g.circle(lx, cy, M(1.4), c.dome("#c3c9cd"), 1);
    var pins = o.leads.map(function (l) { return l.pin; }).sort().reverse();       // highest lug number on the left
    pins.forEach(function (p, j) { terms[p] = { x: cx + M(4.7) * (j - (pins.length - 1) / 2), y: 8, dir: "up" }; });
    return { svg: g.s, w: W, h: Math.max(H + 6, cy + M(5.2)), terms: terms };
  }

  function offLamp(c, o, model, flip) {    // MES holder from the top; each lead runs over the base to its screw
    var k = 0.3, M = function (v) { return mm(v) * k; }, R0 = M(20), cx = R0, cy = R0, g = new Pen(c), terms = {};
    g.circle(cx, cy, R0, c.shade("#2e3234"), 1.6);
    [-1, 1].forEach(function (s) { g.circle(cx, cy + s * M(14.5), M(2.0), "#ffffff", 1.1); });
    g.circle(cx, cy, M(7.0), c.shade("#c9a45c"), 1.3);
    g.circle(cx, cy, M(5.2), c.dome("#f3e7b0"), 1.1);
    o.leads.slice(0, 2).forEach(function (l, i) {
      var xx = cx + ((i === 0) !== !!flip ? -1 : 1) * M(11), edge = cy - Math.sqrt(R0 * R0 - (xx - cx) * (xx - cx));
      g.mark([[xx, cy], [xx, edge]], 6, "#ffffff"); g.mark([[xx, cy], [xx, edge]], 3.2, wireCol(l.colour));
      g.circle(xx, cy, M(3.0), c.shade("#cfd5d8"), 1.2);
      g.mark([[xx - M(1.5), cy - M(1.5)], [xx + M(1.5), cy + M(1.5)]], 1.4, INK);
      terms[l.pin] = { x: xx, y: edge + 1, dir: "up" };
    });
    if (flip) { var ks = Object.keys(terms), t0 = terms[ks[0]]; terms[ks[0]] = terms[ks[1]]; terms[ks[1]] = t0; }   // term() flips back
    return { svg: g.s, w: 2 * R0, h: 2 * R0, terms: terms, sym: Object.keys(terms).length === 2 };
  }

  function offMotor(c) {
    var g = new Pen(c);
    g.rect(0, 8, 14, 5, c.shade("#c9d0d4", "y"), 1, 1.1);
    g.rect(12, 0, 62, 26, c.shade("#c9d0d4", "y"), 7, 1.6);
    g.rect(72, 3, 10, 20, "#efe8d8", 2, 1.4);
    return { exit: "right", svg: g.s, w: 84, h: 26, terms: { "+": { x: 84, y: 6, dir: "right" }, "-": { x: 84, y: 20, dir: "right" } } };
  }

  function offSpeaker(c, o) {
    var g = new Pen(c), terms = {};
    g.circle(28, 28, 28, "#3b3f42", 1.6); g.circle(28, 28, 24, "#1f2223", 1.1); g.circle(28, 28, 11, c.shade("#8d9499"), 1.4);
    o.leads.slice(0, 2).forEach(function (l, i) { terms[l.pin] = { x: 56, y: i === 0 ? 22 : 34, dir: "right" }; });
    return { exit: "right", svg: g.s, w: 56, h: 56, terms: terms };
  }

  function offBuzzer(c) {                  // flying-lead buzzer from the top, + marked
    var kb = Math.min(1.0, 110 / mm(41.5)), M = function (v) { return mm(v) * kb; }, g = new Pen(c), cx = M(20.5), by = M(13);
    [-1, 1].forEach(function (s) {
      var ex = cx + s * M(16);
      g.raw('<path d="M ' + n(cx + s * M(9)) + " " + n(by - M(5.5)) + " L " + n(ex) + " " + n(by - M(4.5)) + " A " + n(M(4.5)) + " " + n(M(4.5)) + " 0 0 " + (s > 0 ? 1 : 0) + " " +
        n(ex) + " " + n(by + M(4.5)) + " L " + n(cx + s * M(9)) + " " + n(by + M(5.5)) + ' Z" fill="#2e3234" stroke="' + INK + '" stroke-width="1.4"/>');
      g.circle(ex, by, M(1.6), "#ffffff", 1.1);
    });
    g.circle(cx, by, M(13), c.dome("#33373a"), 1.6);
    [10.5, 8.0, 5.5].forEach(function (r) { g.circle(cx, by, M(r), "none", 1.2); });
    g.circle(cx, by, M(1.6), "#0e1011", 1);
    g.txt(cx + M(13) + 4, by - M(9) + 4, "+", 13, "start", 800, POS);
    return { svg: g.s, w: M(41), h: M(26), terms: { "+": { x: cx + M(2.5), y: 2, dir: "up" }, "-": { x: cx - M(2.5), y: 2, dir: "up" } } };
  }

  var fitK = function (w, h) { return Math.min(1, 200 / mm(w), 110 / mm(h)); };       // every off-board part fits one box

  function offFuse(c, o) {                 // in-line holder in a lead: the fuse shows through the clear body
    var k = fitK(48.6, 15.5) * 0.85, M = function (v) { return mm(v) * k; }, g = new Pen(c), S = 92, w = M(48.6), h = M(15.5), y = h / 2;
    var out = o.leads.filter(function (l) { return l.at; }).pop() || o.leads[o.leads.length - 1];
    var inn = o.leads.filter(function (l) { return l !== out; })[0], terms = {};
    g.mark([[2, y], [S, y]], 6, "#ffffff"); g.mark([[2, y], [S, y]], 3.2, wireCol((inn && inn.colour) || "red"));
    var src = inn && inn.to ? String(inn.to).replace(".", " ").replace(/-$/, "\u2212") : "supply +";
    if (!(inn && inn.at)) g.txt(2, y - 9, "from " + src, 11, "start", 600, LAB);
    g.raw('<rect x="' + n(S) + '" y="0" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(h / 2) + '" fill="' + c.shade("#dfe8ec", "y") +
      '" fill-opacity="0.8" stroke="' + INK + '" stroke-width="1.6"/>');
    g.mark([[S + w * 0.84, 2], [S + w * 0.84, h - 2]], 1.2);
    var xc = S + w * 0.45, L = M(20), D = M(5), capL = M(5.5);
    g.rect(xc - L / 2, y - D / 2, L, D, c.shade("#e6f1f5", "y"), 2, 1.2, 0.9);
    g.rect(xc - L / 2, y - D / 2, capL, D, c.shade("#c2c8cc", "y"), 1.5, 1.2);
    g.rect(xc + L / 2 - capL, y - D / 2, capL, D, c.shade("#c2c8cc", "y"), 1.5, 1.2);
    g.mark([[xc - L / 2 + capL, y], [xc + L / 2 - capL, y]], 1, "#7d8790");
    if (inn) terms[inn.pin] = { x: 2, y: y, dir: "up" };
    if (out) terms[out.pin] = { x: S + w, y: y, dir: "right" };
    return { exit: "right", svg: g.s, w: S + w, h: h, terms: terms };
  }

  function offPot(c, o) {                  // Alpha RV16 from the front: the left lug is pin 3, then the wiper, then pin 1
    var k = fitK(16, 21) * 0.9, M = function (v) { return mm(v) * k; }, R0 = M(8), cx = R0, cy = M(5) + R0, g = new Pen(c), terms = {}, i, pts = [];
    var lugs = [cx - M(5), cx, cx + M(5)];
    g.rect(lugs[0] - M(2.4), cy - R0 - M(1.6), M(14.8), M(3.0), "#c9822f", 2, 1.4);
    lugs.forEach(function (lx) { g.rect(lx - M(1.1), cy - R0 - M(5), M(2.2), M(3.6), c.shade("#cfd5d8"), 1, 1.2); });
    g.circle(cx, cy, R0, c.shade("#d5dadd"), 1.6);
    g.rect(cx - M(7.4), cy - M(0.8), M(1.4), M(1.6), "#b9c0c4", 0.4, 1);
    g.circle(cx, cy, M(6.0), "#e3e7ea", 1.1);
    for (i = 0; i < 6; i++) pts.push(n(cx + M(5.4) * Math.cos((30 + 60 * i) * Math.PI / 180)) + "," + n(cy + M(5.4) * Math.sin((30 + 60 * i) * Math.PI / 180)));
    g.raw('<polygon points="' + pts.join(" ") + '" fill="#d2d7da" stroke="' + INK + '" stroke-width="1.2"/>');
    g.circle(cx, cy, M(3.5), c.shade("#c3c9cd"), 1.1);
    g.circle(cx, cy, M(3.0), "none", 0.7);
    g.circle(cx, cy, M(2.7), c.shade("#e9ecee"), 1.2);
    var names = o.leads.map(function (l) { return l.pin; });
    var order = names.indexOf("w") >= 0 ? ["2", "w", "1"] : names.slice().sort().reverse();
    order.forEach(function (p, j) { if (names.indexOf(p) >= 0 && j < 3) terms[p] = { x: lugs[j], y: cy - R0 - M(4.5), dir: "up" }; });
    return { svg: g.s, w: 2 * R0, h: cy + R0, terms: terms };
  }

  function offPush(c, o) {                 // panel push button from the top: white cap makes, red cap breaks
    var brk = /break/.test(o.kindName), k = fitK(14.1, 14.1), M = function (v) { return mm(v) * k; }, S = M(14.1), g = new Pen(c), terms = {};
    var spread = M(brk ? 5.75 : 3.0), cx = S / 2, cy = 6 + S / 2;
    g.rect(0, 6, S, S, BLACK, 2, 1.6);
    g.rect(cx - M(4.25), cy - M(4.25), M(8.5), M(8.5), brk ? "#d8322b" : "#f4f1ea", 1.5, 1.4);
    o.leads.slice(0, 2).forEach(function (l, i) { terms[l.pin] = { x: cx + (i ? 1 : -1) * spread, y: 8, dir: "up" }; });
    return { svg: g.s, w: S, h: S + 6, terms: terms, sym: Object.keys(terms).length === 2 };
  }

  function offSolenoid(c, o) {             // pull solenoid, plunger to the left, leads out of the back
    var k = fitK(46, 15), M = function (v) { return mm(v) * k; }, W = M(46), H = M(14.3), cy = H / 2, g = new Pen(c), terms = {}, i;
    g.rect(0, cy - M(1.6), M(6), M(3.2), "#cfd5d8", 1, 1.1);
    g.circle(M(2.5), cy, M(0.8), "#ffffff", 0.9);
    g.rect(M(5), cy - M(2.5), M(4), M(5), c.shade("#cfd5d8", "y"), 1, 1.1);
    g.rect(M(8.5), cy - M(4.75), M(6.35), M(9.5), c.shade("#c3a35a", "y"), 1, 1.2);
    for (i = 1; i < 6; i++) g.mark([[M(8.5) + i * M(6.35) / 6, cy - M(4.5)], [M(8.5) + i * M(6.35) / 6, cy + M(4.5)]], 0.8, "#8a6d2a");
    g.rect(M(10.5), cy - M(7.15), M(2.4), M(14.3), "#d2d7da", 0.5, 1.2);
    g.rect(M(14.85), cy - M(6.35), M(26.2), M(12.7), c.shade("#c9a45c", "y"), M(1.5), 1.6);
    o.leads.slice(0, 2).forEach(function (l, j) { terms[l.pin] = { x: M(41.05), y: cy + (j ? 1 : -1) * M(1.2), dir: "right" }; });
    return { exit: "right", svg: g.s, w: M(41.05), h: H, terms: terms };
  }

  function offGeneric(c, o) {
    var g = new Pen(c), terms = {}, w = Math.max(70, 26 * o.leads.length);
    g.rect(0, 0, w, 40, "#eef1f2", 5);
    o.leads.forEach(function (l, i) { terms[l.pin] = { x: w * (i + 1) / (o.leads.length + 1), y: 0, dir: "up" }; });
    return { svg: g.s, w: w, h: 40, terms: terms };
  }

  var OFF = [[/^fuse/, offFuse], [/^pot/, offPot], [/^push/, offPush], [/^solenoid/, offSolenoid], [/^bench/, offBench], [/^battery-\d*x?aa|aa/, offAA], [/^battery/, offPP3], [/toggle|switch/, offToggle], [/^lamp/, offLamp],
             [/^motor/, offMotor], [/speaker/, offSpeaker], [/^buzzer/, offBuzzer]];
  function offDrawer(kindName) {
    for (var i = 0; i < OFF.length; i++) if (OFF[i][0].test(kindName)) return OFF[i][1];
    return offGeneric;
  }

  /* The white terminal strip (TruConnect, cut to size), from the top.  One way = one wire through:
     a lead into each end.  Returns each way's two wire entries. */
  function stripArt(c, ways, k) {
    var M = function (v) { return mm(v) * k; }, H = M(16), cy = H / 2, g = new Pen(c), top = {}, bot = {}, i;
    for (i = 0; i < ways; i++) {
      var cx = M(8) * i + M(4);
      if (i) g.rect(cx - M(4) - M(0.6), cy - M(2.2), M(1.2), M(4.4), "#f1ece0", 0.5, 1.0);
      g.rect(cx - M(3.4), 0, M(6.8), H, "#f1ece0", M(1), 1.5);
      [-1, 1].forEach(function (s) {
        g.circle(cx, cy + s * M(4.4), M(2.4), c.shade("#cfd5d8"), 1.1);
        g.mark([[cx, cy + s * M(4.4) - M(1.7)], [cx, cy + s * M(4.4) + M(1.7)]], 1.4, INK);
      });
      top[String(i + 1)] = [cx, M(1)]; bot[String(i + 1)] = [cx, H - M(1)];
    }
    return { svg: g.s, w: M(8) * ways, h: H, top: top, bot: bot };
  }
  function waysOf(o, all) {
    var w = parseInt(o.value, 10) || 0;
    o.leads.forEach(function (l) { w = Math.max(w, parseInt(l.pin, 10) || 0); });
    all.forEach(function (x) { x.leads.forEach(function (l) {
      if (l.to && l.to.split(".")[0] === o.id) w = Math.max(w, parseInt(l.to.split(".")[1], 10) || 0);
    }); });
    return w || 1;
  }

  /* --------------------------------------------------------------- routes */
  var DIRS = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };
  function runOf(hole, dir, rows, cols) {
    var out = [], r = hole.r + DIRS[dir][0], c = hole.c + DIRS[dir][1];
    while (r >= 0 && r < rows && c >= 1 && c <= cols) { out.push(r * 1000 + c); r += DIRS[dir][0]; c += DIRS[dir][1]; }
    return out;
  }
  /* The way a lead leaves the board from its hole: the shortest straight run to an edge that
     passes over no other leg, link or lead. */
  function exitFor(hole, allowed, occ, rows, cols, hint) {
    var best = null;
    if (hint && allowed.indexOf(hint) >= 0) best = { dir: hint, run: runOf(hole, hint, rows, cols) };
    else allowed.forEach(function (d, i) {
      var run = runOf(hole, d, rows, cols), hit = run.filter(function (k) { return occ.has(k); }).length;
      var score = hit * 1000 + run.length + (d === "up" || d === "down" ? 2 : 0) + i * 0.1;
      if (!best || score < best.score) best = { dir: d, run: run, score: score };
    });
    best.run.forEach(function (k) { occ.add(k); });
    return best.dir;
  }

  function crossings(routes) {
    var segs = [], count = 0, i, j;
    routes.forEach(function (rt, id) {
      for (var q = 1; q < rt.length; q++) segs.push([id, rt[q - 1], rt[q]]);
    });
    var horiz = function (s) { return Math.abs(s[1][1] - s[2][1]) < 0.01; };
    for (i = 0; i < segs.length; i++) for (j = i + 1; j < segs.length; j++) {
      var a = segs[i], b = segs[j];
      if (a[0] === b[0]) continue;
      var ha = horiz(a), hb = horiz(b);
      if (ha !== hb) {
        var h = ha ? a : b, v = ha ? b : a, y = h[1][1], x = v[1][0];
        var hx1 = Math.min(h[1][0], h[2][0]), hx2 = Math.max(h[1][0], h[2][0]), vy1 = Math.min(v[1][1], v[2][1]), vy2 = Math.max(v[1][1], v[2][1]);
        if (x > hx1 - 0.5 && x < hx2 + 0.5 && y > vy1 - 0.5 && y < vy2 + 0.5) count++;
      } else {
        var k = ha ? 1 : 0, m = ha ? 0 : 1;                // same direction: lying on top of each other
        if (Math.abs(a[1][k] - b[1][k]) < 3) {
          var lo = Math.max(Math.min(a[1][m], a[2][m]), Math.min(b[1][m], b[2][m])), hi = Math.min(Math.max(a[1][m], a[2][m]), Math.max(b[1][m], b[2][m]));
          if (hi - lo > 1) count += 3;
        }
      }
    }
    return count;
  }
  function permutations(k) {
    var out = [], a = [], i;
    for (i = 0; i < k; i++) a.push(i);
    (function rec(m) {
      if (m === k) { out.push(a.slice()); return; }
      for (var j = m; j < k; j++) { var t = a[m]; a[m] = a[j]; a[j] = t; rec(m + 1); t = a[m]; a[m] = a[j]; a[j] = t; }
    })(0);
    return out;
  }

  /* The parts off one board, in a dashed box under it.  Leads go up, then across, then into their
     holes, with rounded corners.  Which edge each lead comes in by, and the level each one runs
     along, are chosen together so that as few leads cross as can be.
     Called twice: with no plan it only chooses (the pads need to know which holes the leads pass
     over); with the plan it draws. */
  function offZone(c, model, pb, cand, zoneY, plan) {
    var offs = pb.offBoard, cols = pb.cols;
    if (!offs.length) return null;
    var STEP = 9, groups = [], byStrip = {}, items = [];
    offs.forEach(function (o) {
      if (o.kind !== "strip") return;
      var gr = { strip: o, art: stripArt(c, waysOf(o, offs), 0.62), parts: [] };
      groups.push(gr); byStrip[o.id] = gr;
    });
    offs.forEach(function (o) {
      if (o.kind === "strip") return;
      var gr = null;
      o.leads.forEach(function (l) { if (!gr && l.to && byStrip[l.to.split(".")[0]]) gr = byStrip[l.to.split(".")[0]]; });
      var item = { o: o, draw: offDrawer(o.kindName), flip: plan ? !!plan.flips[items.length] : false };
      item.art = item.draw(c, o, model, item.flip);
      items.push(item);
      if (gr) gr.parts.push(item); else groups.push({ strip: null, parts: [item] });
    });

    /* the leads: board leads (to a hole) and strip leads (a part's own wire into a way) */
    var boardLeads = [];
    groups.forEach(function (gr) {
      gr.l2 = 0; gr.stripLeads = [];
      if (gr.strip) gr.strip.leads.forEach(function (l) {
        if (l.at) boardLeads.push({ gr: gr, from: "strip", way: l.pin, lead: l, id: gr.strip.id + "." + l.pin });
      });
      gr.parts.forEach(function (it) {
        it.o.leads.forEach(function (l) {
          if (l.at) boardLeads.push({ gr: gr, from: "part", it: it, lead: l, id: it.o.id + "." + l.pin, l2: gr.strip ? gr.l2++ : -1 });
          else if (l.to && gr.strip && l.to.split(".")[0] === gr.strip.id)
            gr.stripLeads.push({ it: it, lead: l, way: l.to.split(".")[1], l2: gr.l2++ });
        });
      });
    });
    var n1 = boardLeads.length;

    /* sizes; left to right in the order the leads meet the board */
    var bandTop = zoneY + 14, tier1 = bandTop + n1 * STEP + 12, GAP = 34;
    var layout = function (entries) {
      groups.forEach(function (gr) {
        var pw = 0;
        gr.parts.forEach(function (it, i) { pw += it.art.w + (i ? GAP : 0); });
        gr.pw = pw;
        gr.w = Math.max(gr.strip ? gr.art.w + 44 : 0, pw);
        gr.partsY = gr.strip ? gr.art.h + 16 + gr.l2 * STEP + 12 : 0;
        var xs = boardLeads.filter(function (b) { return b.gr === gr; }).map(function (b) { return entries[b.id].dir === "down" ? entries[b.id].x : entries[b.id].chx; });
        gr.want = xs.length ? xs.reduce(function (a, b) { return a + b; }, 0) / xs.length : 0;
        // a part whose leads leave by its right-hand end sits to the left of where they go
        if (!gr.strip && xs.length && gr.parts[0].art.exit === "right") gr.want = Math.min.apply(null, xs) - gr.w / 2 - 44;
      });
      var order = groups.slice().sort(function (a, b) { return a.want - b.want; }), right = c.board ? c.LX - GAP : -Infinity;   // under a breadboard, which is wide enough already
      order.forEach(function (gr) {
        gr.x = Math.max(gr.want - gr.w / 2, right + GAP);
        right = gr.x + gr.w;
        if (gr.strip) gr.sx = gr.x + (gr.w - gr.art.w) / 2;
        var px = gr.x + (gr.w - gr.pw) / 2;
        gr.parts.forEach(function (it) { it.x = px; it.y = tier1 + gr.partsY; px += it.art.w + GAP; });
      });
    };
    var term = function (it, pin) {
      var keys = Object.keys(it.art.terms), k = pin;
      if (it.flip && it.art.sym && keys.length === 2) k = keys[0] === pin ? keys[1] : keys[0];
      return it.art.terms[k] || { x: it.art.w / 2, y: 0, dir: "up" };
    };
    /* a terminal's first move: straight up, or out to the right and then up */
    var start = function (it, pin) {
      var t = term(it, pin), p = [it.x + t.x, it.y + t.y];
      if (t.dir !== "right") return [p];
      var above = Object.keys(it.art.terms).filter(function (k) { return it.art.terms[k].dir === "right" && it.art.terms[k].y < t.y; }).length;
      return [p, [p[0] + 12 + 9 * above, p[1]]];
    };
    var sideX = function (gr, e) {            // up past the side of the strip that faces the lead's edge
      var left = e.dir === "left" || (e.dir === "down" && e.x < gr.sx + gr.art.w / 2);
      return left ? gr.sx - 11 : gr.sx + gr.art.w + 11;
    };
    var settle = function (pick) {             // the entries for one choice of edges, with their side channels
      var entries = {}, sides = { left: [], right: [] };
      boardLeads.forEach(function (b, i) {
        var k = cand[b.id][pick[i]], e = entries[b.id] = { x: k.x, y: k.y, dir: k.dir, hole: k.hole, cost: k.cost, run: k.run, chx: k.x };
        if (k.dir !== "down") sides[k.dir].push(e);
      });
      ["left", "right"].forEach(function (d) {  // the lead to the higher track takes the outer channel
        sides[d].sort(function (a, b) { return a.hole.r - b.hole.r; });
        sides[d].forEach(function (e, i) {
          var out = sides[d].length - 1 - i;
          e.chx = d === "left" ? c.LX - STEP * out : c.RX + STEP * out;
        });
      });
      return entries;
    };
    var build = function (entries, p1, p2s) {
      var routes = [];
      boardLeads.forEach(function (b, i) {
        var e = entries[b.id], L = bandTop + p1[i] * STEP, pts;
        if (b.from === "strip") pts = [[b.gr.sx + b.gr.art.top[b.way][0], tier1 + b.gr.art.top[b.way][1]]];
        else {
          pts = start(b.it, b.lead.pin);
          if (b.l2 >= 0) {
            var y2 = tier1 + b.gr.art.h + 16 + p2s[groups.indexOf(b.gr)][b.l2] * STEP;
            pts.push([pts[pts.length - 1][0], y2]); pts.push([sideX(b.gr, e), y2]);
          }
        }
        pts.push([pts[pts.length - 1][0], L]);
        if (e.dir === "down") { pts.push([e.x, L]); pts.push([e.x, e.y]); }
        else { pts.push([e.chx, L]); pts.push([e.chx, e.y]); pts.push([e.x, e.y]); }
        routes.push(pts);
      });
      groups.forEach(function (gr, gi) {
        gr.stripLeads.forEach(function (s) {
          var pts = start(s.it, s.lead.pin), y2 = tier1 + gr.art.h + 16 + p2s[gi][s.l2] * STEP;
          var same = gr.stripLeads.filter(function (q) { return q.way === s.way; });   // two wires in one way sit side by side
          var wx = gr.sx + gr.art.bot[s.way][0] + (same.indexOf(s) - (same.length - 1) / 2) * 5;
          pts.push([pts[pts.length - 1][0], y2]); pts.push([wx, y2]); pts.push([wx, tier1 + gr.art.bot[s.way][1]]);
          routes.push(pts);
        });
      });
      return routes.map(function (pts) {           // drop a point that repeats the one before
        return pts.filter(function (p, i) { return i === 0 || Math.abs(p[0] - pts[i - 1][0]) > 0.01 || Math.abs(p[1] - pts[i - 1][1]) > 0.01; });
      });
    };

    if (!plan) {
      var ident = function (k) { var a = []; for (var i = 0; i < k; i++) a.push(i); return a; };
      var product = function (lists) {
        return lists.reduce(function (acc, l) { var out = []; acc.forEach(function (a) { l.forEach(function (x) { out.push(a.concat([x])); }); }); return out; }, [[]]);
      };
      var perms = function (k) { return k <= 5 ? permutations(k) : [ident(k)]; };
      var picks = product(boardLeads.map(function (b) { return ident(cand[b.id].length); }));
      var flipsAll = product(items.map(function (it) { return it.art.sym ? [false, true] : [false]; }));
      var p2All = product(groups.map(function (gr) { return perms(gr.l2); })), p1All = perms(n1);
      if (picks.length * flipsAll.length * p2All.length * p1All.length > 60000) picks = [boardLeads.map(function () { return 0; })];
      if (picks.length * flipsAll.length * p2All.length * p1All.length > 60000) p2All = [p2All[0]];
      var best = null;
      picks.forEach(function (pick) {
        var entries = settle(pick), cost0 = 0;
        boardLeads.forEach(function (b) { cost0 += entries[b.id].cost; });
        layout(entries);
        flipsAll.forEach(function (flips) {
          items.forEach(function (it, i) { it.flip = flips[i]; });
          p1All.forEach(function (p1) { p2All.forEach(function (p2s) {
            if (best && best.x === 0 && best.cost <= cost0) return;
            var x = crossings(build(entries, p1, p2s)), cost = x * 1000 + cost0;
            if (!best || cost < best.cost) best = { cost: cost, x: x, pick: pick, flips: flips, p1: p1, p2s: p2s, entries: entries };
          }); });
        });
      });
      return best;
    }

    /* draw: leads, wire ends in their holes, bodies, names */
    var entries = settle(plan.pick);
    layout(entries);
    var routes = build(entries, plan.p1, plan.p2s), k = 0, x1 = Infinity, x2 = -Infinity, y2 = 0;
    boardLeads.forEach(function (b) {
      var e = entries[b.id];
      c.wire(routes[k++], b.lead.colour, 6, ' data-leadwire="' + esc(b.id) + '"');
      c.blob(e.x, e.y, b.lead.colour, ' data-lead="' + esc(b.id) + '"');
    });
    groups.forEach(function (gr) { gr.stripLeads.forEach(function (s) { c.wire(routes[k++], s.lead.colour, 6); }); });
    groups.forEach(function (gr) {
      if (gr.strip) {
        c.add('<g data-off="' + esc(gr.strip.id) + '" transform="translate(' + n(gr.sx) + " " + n(tier1) + ')">' + gr.art.svg + "</g>", "body");
        Object.keys(gr.art.top).forEach(function (w) {
          c.text(gr.sx + gr.art.top[w][0], tier1 + gr.art.h / 2 + 3, w, { size: 9, anchor: "middle", weight: 700, fill: LAB, halo: false, free: true });
        });
        c.text(gr.sx + gr.art.w + 6, tier1 + gr.art.h / 2 + 4, gr.strip.id, { size: 13 });
        c.block(gr.sx, tier1, gr.sx + gr.art.w, tier1 + gr.art.h);
        y2 = Math.max(y2, tier1 + gr.art.h + 8);
      }
      gr.parts.forEach(function (it) {
        var v = it.o.value ? String(it.o.value) : "", two = v.length > 24;
        c.add('<g data-off="' + esc(it.o.id) + '" transform="translate(' + n(it.x) + " " + n(it.y) + ')">' + it.art.svg + "</g>", "body");
        c.block(it.x, it.y, it.x + it.art.w, it.y + it.art.h);
        var b1 = c.text(it.x + it.art.w / 2, it.y + it.art.h + 17, it.o.id + (two || !v ? "" : " " + v), { size: 13, anchor: "middle" });
        var b2 = two ? c.text(it.x + it.art.w / 2, it.y + it.art.h + 31, v, { size: 11, anchor: "middle", weight: 600, fill: LAB }) : b1;
        x1 = Math.min(x1, b1[0], b2[0]); x2 = Math.max(x2, b1[2], b2[2]);
        y2 = Math.max(y2, it.y + it.art.h + (two ? 38 : 24));
      });
      x1 = Math.min(x1, gr.x); x2 = Math.max(x2, gr.x + gr.w + (gr.strip ? 30 : 0));
    });
    routes.forEach(function (rt) { rt.forEach(function (p) { if (p[1] > zoneY) { x1 = Math.min(x1, p[0]); x2 = Math.max(x2, p[0]); } }); });
    x1 -= 16; x2 = Math.max(x2 + 16, x1 + 190); y2 += 26;
    c.add('<rect x="' + n(x1) + '" y="' + n(zoneY) + '" width="' + n(x2 - x1) + '" height="' + n(y2 - zoneY) + '" rx="8" fill="none" stroke="#b9c4bd" ' +
          'stroke-width="1.4" stroke-dasharray="5 4"/>', "off");
    c.text(x1 + 10, y2 - 9, '<tspan font-weight="800">Off the board</tspan><tspan font-weight="600" fill="' + LAB + '" dx="8">not to scale</tspan>',
           { size: 12, raw: true, plain: "Off the board  not to scale", halo: false });
    c.grow(x1, zoneY, x2, y2);
    return plan;
  }

  /* The parts off one board, beside it instead of under it (teacher, 20 Dec 2026: the engine uses
     this when it gives fewer crossed leads than the box under the board).  One column: each strip
     with its own parts below it.  Leads to the board run in channels between the column and the
     board and meet their tracks end on.  A part's leads to its strip run in channels on the far
     side.  Called twice, as offZone() is: with no plan it only chooses. */
  function sideZone(c, model, pb, side, rows, cols, occ, plan) {
    var offs = pb.offBoard, STEP = 9, sg = side === "left" ? -1 : 1;
    var xE = side === "left" ? c.LX : c.RX, X = function (u) { return xE + sg * u; };
    var groups = [], byStrip = {}, items = [], board = [], strip = [], ok = true;
    offs.forEach(function (o) {
      if (o.kind !== "strip") return;
      var gr = { strip: o, art: stripArt(c, waysOf(o, offs), 0.62), parts: [] };
      groups.push(gr); byStrip[o.id] = gr;
    });
    offs.forEach(function (o) {
      if (o.kind === "strip") return;
      var gr = null;
      o.leads.forEach(function (l) { if (!gr && l.to && byStrip[l.to.split(".")[0]]) gr = byStrip[l.to.split(".")[0]]; });
      var it = { o: o, draw: offDrawer(o.kindName), flip: plan ? !!plan.flips[items.length] : false, leads: [] };
      it.art = it.draw(c, o, model, it.flip);
      items.push(it);
      if (gr) gr.parts.push(it); else groups.push({ strip: null, parts: [it] });
    });
    var entry = function (l) {                 // straight along the track from this edge, over nothing
      var h = SBD.parseRef(l.at), run = runOf(h, side, rows, cols);
      if (!plan && run.some(function (q) { return occ.has(q); })) ok = false;
      return { x: c.X(h.c), y: c.Y(h.r), dir: side, hole: h, run: run, cost: run.length };
    };
    groups.forEach(function (gr) {
      if (gr.strip) gr.strip.leads.forEach(function (l) {
        if (l.at) board.push({ gr: gr, it: null, way: l.pin, lead: l, id: gr.strip.id + "." + l.pin, e: entry(l) });
      });
      gr.parts.forEach(function (it) {
        it.o.leads.forEach(function (l) {
          var q = null;
          if (l.at) { q = { gr: gr, it: it, lead: l, id: it.o.id + "." + l.pin, e: entry(l) }; board.push(q); }
          else if (l.to && gr.strip && l.to.split(".")[0] === gr.strip.id) { q = { gr: gr, it: it, lead: l, way: l.to.split(".")[1] }; strip.push(q); }
          if (q) { q.lv = it.leads.length; it.leads.push(q); }
        });
      });
    });
    if (!ok || !board.length) return null;

    var naming = function (it) {
      var v = it.o.value ? String(it.o.value) : "", two = v.length > 24;
      return { v: v, two: two, first: it.o.id + (two || !v ? "" : " " + v) };
    };
    var n1 = board.length, n2 = strip.length, u1 = (n1 - 1) * STEP + 18, colW = 0;
    groups.forEach(function (gr) {
      if (gr.strip) colW = Math.max(colW, gr.art.h);
      gr.parts.forEach(function (it) { var nm = naming(it); colW = Math.max(colW, it.art.w, tw(nm.first, 13), nm.two ? tw(nm.v, 11) : 0); });
    });
    var uc = u1 + colW / 2, u2 = u1 + colW + 16;
    var rowOf = function (gr) {
      var ys = board.filter(function (b) { return b.gr === gr; }).map(function (b) { return b.e.y; });
      return ys.length ? ys.reduce(function (a, b) { return a + b; }, 0) / ys.length : 1e9;
    };
    groups.sort(function (a, b) { return rowOf(a) - rowOf(b); });
    /* a strip can lie either way up: rev puts way 1 at the bottom, next to its parts */
    var wayY = function (gr, w, end) { var v = gr.art[end][w][0]; return gr.sy + (gr.rev ? gr.art.w - v : v); };
    var top = -P * 0.5 - 8, cur = top;
    var place = function (rev, ord) {          // ord: the order of each group's parts down the column
      cur = top;
      groups.forEach(function (gr, gi) {
        if (gr.strip) {                        // a way level with the track it feeds, where there is room
          var own = board.filter(function (b) { return b.gr === gr && !b.it; })[0];
          gr.rev = !!rev[gr.strip.id]; gr.sy = 0;
          gr.sy = Math.max(cur + 22, own ? own.e.y - wayY(gr, own.way, "top") : 0);
          cur = gr.sy + gr.art.w + 10;
        }
        (ord ? ord[gi].map(function (i) { return gr.parts[i]; }) : gr.parts).forEach(function (it) {
          var nm = naming(it);
          it.y = cur + 14 + it.leads.length * STEP; it.x = X(uc) - it.art.w / 2;
          cur = it.y + it.art.h + (nm.two ? 38 : 24) + 6;
        });
        cur += 8;
      });
    };
    place(plan ? plan.rev : {}, plan ? plan.ord : null);

    var term = function (it, pin) {
      var keys = Object.keys(it.art.terms), k = pin;
      if (it.flip && it.art.sym && keys.length === 2) k = keys[0] === pin ? keys[1] : keys[0];
      return it.art.terms[k] || { x: it.art.w / 2, y: 0, dir: "up" };
    };
    var start = function (it, pin) {
      var t = term(it, pin), p = [it.x + t.x, it.y + t.y];
      if (t.dir !== "right") return [p];
      var above = Object.keys(it.art.terms).filter(function (k) { return it.art.terms[k].dir === "right" && it.art.terms[k].y < t.y; }).length;
      return [p, [p[0] + 12 + 9 * above, p[1]]];
    };
    var build = function (p1, p2, lv) {
      var routes = [];
      var rise = function (q, pts) { pts.push([pts[pts.length - 1][0], q.it.y - 10 - lv[items.indexOf(q.it)][q.lv] * STEP]); };
      board.forEach(function (b, i) {
        var chx = X(p1[i] * STEP), pts;
        if (!b.it) pts = [[X(u1 + b.gr.art.top[b.way][1]), wayY(b.gr, b.way, "top")]];
        else { pts = start(b.it, b.lead.pin); rise(b, pts); }
        pts.push([chx, pts[pts.length - 1][1]]); pts.push([chx, b.e.y]); pts.push([b.e.x, b.e.y]);
        routes.push(pts);
      });
      strip.forEach(function (q, i) {
        var pts = start(q.it, q.lead.pin), chx = X(u2 + p2[i] * STEP);
        /* two wires in one way sit side by side; the one in the outer channel goes in higher up, clear of the other */
        var same = strip.filter(function (z) { return z.gr === q.gr && z.way === q.way; })
                        .sort(function (a, z) { return p2[strip.indexOf(z)] - p2[strip.indexOf(a)]; });
        var wy = wayY(q.gr, q.way, "bot") + (same.indexOf(q) - (same.length - 1) / 2) * 5;
        rise(q, pts);
        pts.push([chx, pts[pts.length - 1][1]]); pts.push([chx, wy]); pts.push([X(u1 + q.gr.art.bot[q.way][1]), wy]);
        routes.push(pts);
      });
      return routes.map(function (pts) {
        return pts.filter(function (p, i) { return i === 0 || Math.abs(p[0] - pts[i - 1][0]) > 0.01 || Math.abs(p[1] - pts[i - 1][1]) > 0.01; });
      });
    };

    if (!plan) {
      var ident = function (k) { var a = []; for (var i = 0; i < k; i++) a.push(i); return a; };
      var product = function (lists) {
        return lists.reduce(function (acc, l) { var out = []; acc.forEach(function (a) { l.forEach(function (x) { out.push(a.concat([x])); }); }); return out; }, [[]]);
      };
      var perms = function (k) { return k <= 5 ? permutations(k) : [ident(k)]; };
      var p1All = perms(n1), p2All = perms(n2), lvAll = product(items.map(function (it) { return perms(it.leads.length); }));
      var flipsAll = product(items.map(function (it) { return it.art.sym ? [false, true] : [false]; }));
      if (p1All.length * p2All.length * lvAll.length * flipsAll.length > 60000) lvAll = [items.map(function (it) { return ident(it.leads.length); })];
      if (p1All.length * p2All.length * lvAll.length * flipsAll.length > 60000) p2All = [ident(n2)];
      var strips = groups.filter(function (gr) { return gr.strip; });
      var revAll = product(strips.map(function () { return [false, true]; })).map(function (bits) {
        var rev = {}; strips.forEach(function (gr, i) { rev[gr.strip.id] = bits[i]; }); return rev; });
      var ordAll = product(groups.map(function (gr) { return perms(gr.parts.length); }));
      var size = function () { return p1All.length * p2All.length * lvAll.length * flipsAll.length * revAll.length * ordAll.length; };
      if (size() > 60000) ordAll = [ordAll[0]];
      if (size() > 60000) revAll = [revAll[0]];
      var best = null;
      revAll.forEach(function (rev) { ordAll.forEach(function (ord) {
        place(rev, ord);
        flipsAll.forEach(function (flips) {
          items.forEach(function (it, i) { it.flip = flips[i]; });
          p1All.forEach(function (p1) { p2All.forEach(function (p2) { lvAll.forEach(function (lv) {
            if (best && best.x === 0) return;
            var x = crossings(build(p1, p2, lv));
            if (!best || x < best.x) best = { side: side, x: x, p1: p1, p2: p2, lv: lv, flips: flips, rev: rev, ord: ord };
          }); }); });
        });
      }); });
      best.entries = {};
      board.forEach(function (b) { best.entries[b.id] = b.e; });
      return best;
    }

    /* draw: leads, wire ends in their holes, bodies, names */
    var routes = build(plan.p1, plan.p2, plan.lv), k = 0;
    board.forEach(function (b) {
      c.wire(routes[k++], b.lead.colour, 6, ' data-leadwire="' + esc(b.id) + '"');
      c.blob(b.e.x, b.e.y, b.lead.colour, ' data-lead="' + esc(b.id) + '"');
    });
    strip.forEach(function (q) { c.wire(routes[k++], q.lead.colour, 6); });
    groups.forEach(function (gr) {
      if (gr.strip) {
        var xa = Math.min(X(u1), X(u1 + gr.art.h));
        c.add('<g data-off="' + esc(gr.strip.id) + '" transform="matrix(0 ' + (gr.rev ? -1 : 1) + " " + sg + " 0 " + n(X(u1)) + " " + n(gr.sy + (gr.rev ? gr.art.w : 0)) + ')">' + gr.art.svg + "</g>", "body");
        Object.keys(gr.art.top).forEach(function (w) {
          c.text(xa + gr.art.h / 2, wayY(gr, w, "top") + 3, w, { size: 9, anchor: "middle", weight: 700, fill: LAB, halo: false, free: true });
        });
        c.text(xa + gr.art.h / 2, gr.sy - 7, gr.strip.id, { size: 13, anchor: "middle" });
        c.block(xa, gr.sy, xa + gr.art.h, gr.sy + gr.art.w);
      }
      gr.parts.forEach(function (it) {
        var nm = naming(it);
        c.add('<g data-off="' + esc(it.o.id) + '" transform="translate(' + n(it.x) + " " + n(it.y) + ')">' + it.art.svg + "</g>", "body");
        c.block(it.x, it.y, it.x + it.art.w, it.y + it.art.h);
        c.text(it.x + it.art.w / 2, it.y + it.art.h + 17, nm.first, { size: 13, anchor: "middle" });
        if (nm.two) c.text(it.x + it.art.w / 2, it.y + it.art.h + 31, nm.v, { size: 11, anchor: "middle", weight: 600, fill: LAB });
      });
    });
    var ua = u1 - 9, ub = Math.max(u2 + Math.max(n2 - 1, 0) * STEP + 10, ua + 190), x1 = Math.min(X(ua), X(ub)), x2 = Math.max(X(ua), X(ub)), y2 = cur + 18;
    c.add('<rect x="' + n(x1) + '" y="' + n(top) + '" width="' + n(x2 - x1) + '" height="' + n(y2 - top) + '" rx="8" fill="none" stroke="#b9c4bd" ' +
          'stroke-width="1.4" stroke-dasharray="5 4"/>', "off");
    c.text(x1 + 10, y2 - 9, '<tspan font-weight="800">Off the board</tspan><tspan font-weight="600" fill="' + LAB + '" dx="8">not to scale</tspan>',
           { size: 12, raw: true, plain: "Off the board  not to scale", halo: false });
    c.grow(x1, top, x2, y2);
    return plan;
  }

  /* ------------------------------------------------------------ one board */
  function board(model, index, opts) {
    opts = opts || {};
    var B = model.boards[index - 1], pb = model.proj.boards[index - 1];
    if (!B) throw new Error("no board " + index);
    var c = new Canvas(B.board), rows = B.rows, cols = B.cols, key = function (h) { return h.r * 1000 + h.c; };
    c.smallSupply = !!opts.smallSupply;
    c.grid(cols, rows);

    B.attempt.cuts.forEach(function (ref) {
      var h = SBD.parseRef(ref), x = c.X(h.c), y = c.Y(h.r), k = P * 0.28;
      c.add('<path data-cut="' + ref + '" d="M ' + n(x - k) + " " + n(y - k) + " l " + n(2 * k) + " " + n(2 * k) + " M " + n(x + k) + " " + n(y - k) + " l " + n(-2 * k) + " " + n(2 * k) +
            '" fill="none" stroke="' + CUT + '" stroke-width="2.4" stroke-linecap="round"/>', "label");
      c.block(x - k, y - k, x + k, y + k);
    });

    /* Test points (plan T12): a ring on the hole and its number above it.  In a column of test points
       (one on each track, beside the wire pads) the number goes beside the ring, on the side with a free hole. */
    var tpAt = {}, busy = {};
    (pb.testpoints || []).forEach(function (t) { var h = SBD.parseRef(t.at); tpAt[key(h)] = 1; });
    Object.keys(model.pins).forEach(function (id) { var q = model.pins[id]; if (q.board === index && q.hole) busy[key(q.hole)] = 1; });
    (pb.testpoints || []).forEach(function (t) {
      var h = SBD.parseRef(t.at), x = c.X(h.c), y = c.Y(h.r), r = P * 0.36, tw2 = tw(t.id, 10.5) + 4;
      var taken = function (dc) { var q = { r: h.r, c: h.c + dc }; return q.c < 1 || q.c > cols || busy[key(q)] || tpAt[key(q)]; };
      var numbered = h.r === (c.board ? c.board.bands[0][0] : 0) && (h.c === 1 || h.c === cols || h.c % 5 === 0);      // the hole number is printed above this hole
      var side = !tpAt[key({ r: h.r - 1, c: h.c })] && !numbered ? 0 : !taken(1) ? 1 : !taken(-1) ? -1 : 0;
      var tx = side ? x + side * (r + 4) : x, ty = side ? y + 3.8 : y - P * 0.56;
      c.add('<circle data-tp="' + esc(t.id) + '" cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="none" stroke="#1d6fa5" stroke-width="2.4"/>' +
            '<text x="' + n(tx) + '" y="' + n(ty) + '" text-anchor="' + (side > 0 ? "start" : side < 0 ? "end" : "middle") + '" font-family="' + SANS + '" font-size="10.5" font-weight="700" fill="#1d6fa5" stroke="#ffffff" stroke-width="3" paint-order="stroke">' + esc(t.id) + "</text>", "label");
      if (side) c.block(Math.min(x - r, tx - (side < 0 ? tw2 : 0)), y - r, Math.max(x + r, tx + (side > 0 ? tw2 : 0)), y + r);
      else c.block(x - r, y - P * 0.95, x + r, y + r);
    });

    var occ = new Set(), tags = [];
    B.attempt.links.forEach(function (l, i) {
      var a = SBD.parseRef(l.a), b = SBD.parseRef(l.b), x1 = c.X(a.c), y1 = c.Y(a.r), x2 = c.X(b.c), y2 = c.Y(b.r), r, q;
      var line = function (extra, col, w) {
        return '<line' + extra + ' x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>';
      };
      c.add(line("", "#ffffff", 5.6), "wire");
      c.add(line(' data-link="' + l.a + "-" + l.b + '"', wireCol(l.colour), 3.2), "wire");
      [[x1, y1, l.a], [x2, y2, l.b]].forEach(function (e) {
        c.add('<circle data-linkend="' + e[2] + '" cx="' + n(e[0]) + '" cy="' + n(e[1]) + '" r="' + n(P * 0.13) + '" fill="' + INK + '"/>', "pin");
      });
      c.block(x1 - 3, y1 - 3, x2 + 3, y2 + 3);
      if (l.n) tags.push({ l: l, x1: x1, y1: y1, x2: x2, y2: y2, own: c.boxes[c.boxes.length - 1] });
      for (r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) for (q = Math.min(a.c, b.c); q <= Math.max(a.c, b.c); q++) occ.add(r * 1000 + q);
    });

    var labels = [], pads = [];
    pb.parts.forEach(function (p) {
      var part = model.parts[p.id], fp = SBD.FOOTPRINTS[p.footprint];
      if (!fp) return;
      var cells = SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot || 0, B.board);
      cells.pins.forEach(function (q) { if (q.hole && q.hole.r >= 0) occ.add(key(q.hole)); });
      cells.body.forEach(function (h) { occ.add(key(h)); });
      if (p.footprint === "term-1") { pads.push({ p: p, part: part, hole: cells.pins[0].hole }); return; }
      labels.push({ box: drawPart(c, part), lines: labelLines(part, !!c.board), id: p.id });
    });

    /* A numbered link: its number and the letters of its colour, on the wire.  The letters are for a pupil who
       cannot tell red from green.  Only the planner's own projects number their links.  Placed once the parts are
       drawn: on the middle of the wire, or along it or beside it where that would cover a pin number or another tag. */
    tags.forEach(function (t) {
      var l = t.l, word = l.n + " " + (COLOUR_LETTERS[l.colour] || "Bu"), w = tw(word, 9.5) + 6, mx = (t.x1 + t.x2) / 2, my = (t.y1 + t.y2) / 2, up = t.x1 === t.x2, best = null;
      var long = Math.abs(up ? t.y2 - t.y1 : t.x2 - t.x1);
      // on a link between two holes side by side the tag would hide all of it, so it goes beside the wire
      var spots = long > P * 1.5 ? [[mx, my]] : up ? [[mx + w / 2 + 3, my], [mx - w / 2 - 3, my]] : [[mx, my - 11], [mx, my + 11]];
      for (var d = P / 2; d < long / 2 - 8; d += P / 2) spots.push(up ? [mx, my - d] : [mx - d, my], up ? [mx, my + d] : [mx + d, my]);
      if (long <= P * 1.5) spots.push([mx, my]); else if (up) spots.push([mx + w / 2 + 3, my], [mx - w / 2 - 3, my]); else spots.push([mx, my - 11], [mx, my + 11]);
      spots.forEach(function (q, i) {
        var b = [q[0] - w / 2, q[1] - 6.5, q[0] + w / 2, q[1] + 6.5], over = 0;
        c.boxes.forEach(function (o) { if (o !== t.own) over += Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])); });
        if (!best || over + i * 0.5 < best.cost) best = { cost: over + i * 0.5, x: q[0], y: q[1] };
      });
      c.add('<g data-linkno="' + l.n + '" data-link="' + l.a + "-" + l.b + '"><rect x="' + n(best.x - w / 2) + '" y="' + n(best.y - 6.5) + '" width="' + n(w) + '" height="13" rx="3" fill="#ffffff" stroke="' + wireCol(l.colour) +
            '" stroke-width="1.3"/><text x="' + n(best.x) + '" y="' + n(best.y + 3.5) + '" font-family="' + SANS + '" font-size="9.5" font-weight="800" text-anchor="middle" fill="' + INK + '">' + word + "</text></g>", "label");
      c.block(best.x - w / 2, best.y - 7, best.x + w / 2, best.y + 7);
    });

    /* where each off-board lead can meet the board: every edge it reaches without passing over
       another leg, link or lead, shortest run first */
    var cand = {}, zone = { offBoard: pb.offBoard, cols: cols };
    pb.offBoard.forEach(function (o) { o.leads.forEach(function (l) { if (l.at) occ.add(key(SBD.parseRef(l.at))); }); });
    pb.offBoard.forEach(function (o) {
      o.leads.forEach(function (l) {
        if (!l.at) return;
        var h = SBD.parseRef(l.at);
        var list = ["down", "left", "right"].map(function (d, i) {
          var run = runOf(h, d, rows, cols);
          return { dir: d, run: run, hit: run.filter(function (q) { return occ.has(q); }).length, cost: run.length + i * 0.1, x: c.X(h.c), y: c.Y(h.r), hole: h };
        }).sort(function (a, b) { return a.hit * 1000 + a.cost - b.hit * 1000 - b.cost; });
        var free = list.filter(function (q) { return !q.hit; });
        cand[o.id + "." + l.pin] = free.length ? free : [list[0]];
      });
    });
    var plan = offZone(c, model, zone, cand, c.B + 22, null), beside = null;
    /* under the board unless beside it crosses fewer leads; never on a side a pad's lead leaves by */
    if (plan && plan.x > 0) ["left", "right"].forEach(function (sd) {
      var sp = sideZone(c, model, pb, sd, rows, cols, occ, null);
      if (!sp || sp.x >= (beside || plan).x) return;
      var trial = new Set(occ);
      Object.keys(sp.entries).forEach(function (id) { sp.entries[id].run.forEach(function (q) { trial.add(q); }); });
      if (pads.some(function (pd) { return exitFor(pd.hole, ["left", "right", "up", "down"], trial, rows, cols, pd.p.stub || null) === sd; })) return;
      beside = sp;
    });
    if (opts.offSide && plan) {
      var want = sideZone(c, model, pb, opts.offSide, rows, cols, occ, null);
      if (want) {
        var tr2 = new Set(occ);
        Object.keys(want.entries).forEach(function (id) { want.entries[id].run.forEach(function (q) { tr2.add(q); }); });
        if (!pads.some(function (pd) { return exitFor(pd.hole, ["left", "right", "up", "down"], tr2, rows, cols, pd.p.stub || null) === opts.offSide; })) beside = want;
      }
    }
    if (beside) plan = beside;
    if (plan) Object.keys(plan.entries).forEach(function (id) { plan.entries[id].run.forEach(function (q) { occ.add(q); }); });

    /* pads: a flying lead soldered in a hole, its colour run to the board edge, numbered if it is a wire */
    var stubs = [], rings = {};
    pads.forEach(function (pd) {
      var dir = exitFor(pd.hole, ["left", "right", "up", "down"], occ, rows, cols, pd.p.stub || null);
      var pin = pd.p.id + ".1", wire = model.wires.filter(function (w) { return w.from === pin || w.to === pin; })[0] || null;
      stubs.push({ pd: pd, dir: dir, wire: wire, x: c.X(pd.hole.c), y: c.Y(pd.hole.r), name: pd.p.id + (pd.p.value ? " " + pd.p.value : "") });
    });
    ["up", "down"].forEach(function (d) {         // close neighbours step out like stairs, names to the left
      var run = [];
      var close = function (a, b) { return b.x - a.x < (tw(a.name, 11.5) + tw(b.name, 11.5)) / 2 + 14; };
      stubs.filter(function (s) { return s.dir === d; }).sort(function (a, b) { return a.x - b.x; }).forEach(function (s) {
        if (run.length && !close(run[run.length - 1], s)) run = [];
        run.push(s);
        s.level = run.length - 1;
        if (run.length > 1) run.forEach(function (q) { q.stairs = true; });
      });
    });
    stubs.forEach(function (s) {
      var colour = s.pd.part.colour || (s.wire && s.wire.colour) || "blue", ex = s.x, ey = s.y, far = "", sign = 1;
      if (s.dir === "left") { ex = -P * 0.5 - 30; sign = -1; }
      if (s.dir === "right") ex = c.R + 14;
      if (s.dir === "up") { ey = -P * 0.5 - 26 - 24 * s.level; sign = -1; }
      if (s.dir === "down") ey = c.B + 10 + 24 * s.level;
      c.wire([[s.x, s.y], [ex, ey]], colour, 6, ' data-padwire="' + esc(s.pd.p.id) + '"');
      c.blob(s.x, s.y, colour, ' data-pad="' + esc(s.pd.p.id) + '"');
      if (s.wire) {
        var other = s.wire.from === s.pd.p.id + ".1" ? s.wire.to : s.wire.from, op = model.pins[other];
        far = (s.wire.via ? s.wire.via.replace(".", " way ") + " " : "") + (op ? "to " + model.boards[op.board - 1].name + " " + op.comp : "");
      }
      if (opts.shortPads) far = "";              // the planner shows the far end in its details panel, not on the board
      var showName = !(opts.padNames === false && s.wire), ring = s.wire ? ' data-wire="' + s.wire.n + '" data-wirepad="' + esc(s.pd.p.id) + '"' : "";
      if (s.dir === "left" || s.dir === "right") {
        var bx = ex + sign * 11, tx = bx + sign * 15;
        if (s.wire) { c.badge(bx, ey, s.wire.colour || colour, s.wire.n, ring); rings[s.pd.p.id] = { x: bx, y: ey, dir: s.dir }; } else tx = ex + sign * 6;
        var nameT = '<tspan font-weight="800">' + esc(s.name) + '</tspan>', farT = far ? '<tspan font-weight="600" fill="' + LAB + '" dx="7">' + esc(far) + '</tspan>' : "";
        if (showName) c.text(tx, ey + 4.5, nameT + farT, { size: 11.5, anchor: sign > 0 ? "start" : "end", raw: true, plain: s.name + "  " + far });
      } else {
        var by = ey + sign * 11, ty = s.wire ? by + sign * 14 + (sign > 0 ? 9 : 0) : ey + sign * 5 + (sign > 0 ? 9 : 0);
        if (s.wire) { c.badge(ex, by, s.wire.colour || colour, s.wire.n, ring); rings[s.pd.p.id] = { x: ex, y: by, dir: s.dir }; }
        if (!showName) return;
        if (s.stairs) c.text(ex - (s.wire ? 15 : 6), by + 4, s.name, { size: 11.5, anchor: "end", weight: 800 });
        else c.text(ex, ty, s.name, { size: 11.5, anchor: "middle", weight: 800 });
      }
    });

    if (plan && plan.side) sideZone(c, model, pb, plan.side, rows, cols, occ, plan);
    else if (plan) offZone(c, model, zone, cand, Math.max(c.bb[3] + 12, c.B + 22), plan);

    labels.forEach(function (l) { placeLabel(c, l.box, l.lines, l.id); });

    (opts.rings || []).forEach(function (rg) {     // a change ringed in red, for the fault cards
      var a = SBD.parseRef(rg[0]), b = SBD.parseRef(rg[1] || rg[0]);
      var xa = c.X(Math.min(a.c, b.c)) - P * 0.75, ya = c.Y(Math.min(a.r, b.r)) - P * 0.75, xb = c.X(Math.max(a.c, b.c)) + P * 0.75, yb = c.Y(Math.max(a.r, b.r)) + P * 0.75;
      c.add('<rect x="' + n(xa) + '" y="' + n(ya) + '" width="' + n(xb - xa) + '" height="' + n(yb - ya) + '" rx="' + n(P * 0.6) + '" fill="none" stroke="#d1242f" stroke-width="5"/>', "label");
      c.grow(xa - 4, ya - 4, xb + 4, yb + 4);
    });

    var out = c.svg(opts.scale, ' data-board="' + index + '" data-rows="' + rows + '" data-cols="' + cols + '"');
    out.name = B.name; out.index = index; out.crossings = plan ? plan.x : 0; out.rings = rings;
    return out;
  }

  /* -------------------------------------------- the strips between boards
     Each way of a strip is one numbered wire: the lead from one board in one end, the lead from
     the other board in the other. */
  function between(model, opts) {
    opts = opts || {};
    var c = new Canvas(), x = 0;
    model.proj.strips.forEach(function (t) {
      var art = stripArt(c, t.ways, 1.0), y = 0, j;
      for (j = 1; j <= t.ways; j++) {
        var w = model.wires.filter(function (q) { return q.via === t.id + "." + j; })[0];
        var cx = x + art.top[String(j)][0], firstWay = j === 1, lastWay = j === t.ways;
        if (!w) continue;
        [[w.from, art.top[String(j)][1], -46], [w.to, art.bot[String(j)][1], art.h + 46]].forEach(function (e) {
          var p = model.pins[e[0]];
          c.wire([[cx, y + e[1]], [cx, y + e[2]]], w.colour, 6);
          var s = p ? model.boards[p.board - 1].name + " " + p.comp : e[0];
          var anchor = t.ways === 1 ? "middle" : firstWay ? "end" : lastWay ? "start" : "middle";
          c.text(cx + (anchor === "end" ? -6 : anchor === "start" ? 6 : 0), y + e[2] + (e[2] < 0 ? -6 - (anchor === "middle" && t.ways > 1 ? 14 : 0) : 14 + (anchor === "middle" && t.ways > 1 ? 14 : 0)),
                         s, { size: 11, anchor: anchor, weight: 700 });
        });
        var bx = firstWay ? cx - mm(3.4) - 16 : lastWay ? cx + mm(3.4) + 16 : cx, byy = firstWay || lastWay ? y + art.h / 2 : y + art.h + 20;
        if (t.ways === 1) { bx = cx - mm(3.4) - 16; byy = y + art.h / 2; }
        c.badge(bx, byy, w.colour, w.n);
      }
      c.add('<g transform="translate(' + n(x) + " " + n(y) + ')">' + art.svg + "</g>", "body");
      c.block(x, y, x + art.w, y + art.h);
      c.text(x + art.w / 2, y - (t.ways > 2 ? 92 : 76), t.id + (t.value ? " (" + t.value + ")" : ""), { size: 13, anchor: "middle" });
      x += art.w + 150;
    });
    if (!model.proj.strips.length) c.grow(0, 0, 10, 10);
    return c.svg(opts.scale, ' data-between="1"');
  }


  /* ------------------------------------------------------ all the boards as one strip
     (teacher, 22 Dec 2026).  Boards left to right in signal order, counted from the board with
     the supply.  Each terminal strip sits in the gap before the further of its two boards, with
     every wire run from its numbered ring to its way and on to the ring on the other board.
     Returns { svg, w, h, order, boards: [{ index, x, y, w, h }] }. */
  function strip(model, opts) {
    opts = opts || {};
    var N = model.boards.length, GAP = 320, TOP = 96, PADX = 30, i;      // TOP leaves room for a board name the page enlarges when zoomed out
    var bOf = function (pin) { return model.pins[pin] ? model.pins[pin].board : 0; };
    var wires = model.wires.filter(function (w) { return bOf(w.from) && bOf(w.to) && bOf(w.from) !== bOf(w.to); });
    var root = model.supply && model.supply.plus && bOf(model.supply.plus) || 1, depth = {}, queue = [root];
    depth[root] = 0;
    while (queue.length) {
      var cur = queue.shift();
      wires.forEach(function (w) {
        var a = bOf(w.from), b = bOf(w.to), nx = a === cur ? b : b === cur ? a : 0;
        if (nx && depth[nx] === undefined) { depth[nx] = depth[cur] + 1; queue.push(nx); }
      });
    }
    var order = [];
    for (i = 1; i <= N; i++) order.push(i);
    order.sort(function (a, b) { return (depth[a] === undefined ? 99 : depth[a]) - (depth[b] === undefined ? 99 : depth[b]) || a - b; });
    var col = {}; order.forEach(function (k, j) { col[k] = j; });
    /* opts.rows 2: for a tall screen.  The first half of the boards on top, the rest under them. */
    var per = opts.rows === 2 && N > 2 ? Math.ceil(N / 2) : N, rowOf = function (k) { return Math.floor(col[k] / per); };
    var rowsOf = [], ri; for (ri = 0; ri < Math.ceil(N / per); ri++) rowsOf.push({ up: 0, down: 0, lanes: 0 });
    var D = {}, W = 0;
    order.forEach(function (k, j) {
      var r = board(model, k, { scale: 1, shortPads: true, padNames: false, offSide: N > 1 && j === 0 ? "left" : N > 1 && j === N - 1 ? "right" : null });
      var row = rowsOf[rowOf(k)]; D[k] = r; r.row = row; row.up = Math.max(row.up, -r.vb[1]); row.down = Math.max(row.down, r.vb[1] + r.vb[3]);
    });
    var top0 = 0, lanes = 0;
    rowsOf.forEach(function (row, j) {
      var x = PADX + (j ? GAP + 90 : 0);          // a lower row starts with the gap its first terminal strip sits in
      row.top = top0; row.Y0 = top0 + TOP + row.up;                       // track A of every board in a row on one line
      order.forEach(function (k) { var r = D[k]; if (r.row !== row) return; r.X = x; r.Y = row.Y0 + r.vb[1]; x += r.vb[2] + GAP; });
      row.laneY = row.Y0 + row.down + 26; W = Math.max(W, x - GAP + PADX);
      top0 = row.laneY + wires.length * 12 + 14;                          // room for every wire to run between the rows
    });
    var at = function (k, q) { return { x: D[k].X + q.x - D[k].vb[0], y: D[k].row.Y0 + q.y, dir: q.dir }; };
    var next = function (a, b) { return col[b] - col[a] === 1 && D[a].row === D[b].row; };
    var out = [], top = [];
    var curve = function (a, b, colour, n) {            // ring or strip end to ring or strip end
      var v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, k = Math.max(40, Math.min(110, Math.abs(b.x - a.x) / 2));
      var d = "M " + n2(a.x) + " " + n2(a.y) + " C " + n2(a.x + v[a.dir][0] * k) + " " + n2(a.y + v[a.dir][1] * k) + " " + n2(b.x + v[b.dir][0] * k) + " " + n2(b.y + v[b.dir][1] * k) + " " + n2(b.x) + " " + n2(b.y);
      path(d, colour, n);
    };
    var n2 = n;
    var path = function (d, colour, num) {
      out.push('<path d="' + d + '" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
               '<path data-stripwire="' + num + '" d="' + d + '" fill="none" stroke="' + wireCol(colour) + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
    };
    var lane = function (a, xEnd, yEnd, colour, num) {  // round a board that lies between: out, down, along under the boards, up, in
      var ly = D[a.k].row.laneY + D[a.k].row.lanes++ * 12, x1 = D[a.k].X + D[a.k].vb[2] + 22 + lanes * 12, x2 = xEnd - 34 - lanes * 12, r = 10;
      lanes++;
      var pts = [[a.x, a.y], [x1, a.y], [x1, ly], [x2, ly], [x2, yEnd], [xEnd, yEnd]], d = "M " + n(pts[0][0]) + " " + n(pts[0][1]);
      for (var j = 1; j < pts.length - 1; j++) {
        var p = pts[j], q0 = pts[j - 1], q1 = pts[j + 1];
        var e0 = [p[0] + Math.sign(q0[0] - p[0]) * r, p[1] + Math.sign(q0[1] - p[1]) * r], e1 = [p[0] + Math.sign(q1[0] - p[0]) * r, p[1] + Math.sign(q1[1] - p[1]) * r];
        d += " L " + n(e0[0]) + " " + n(e0[1]) + " Q " + n(p[0]) + " " + n(p[1]) + " " + n(e1[0]) + " " + n(e1[1]);
      }
      path(d + " L " + n(xEnd) + " " + n(yEnd), colour, num);
    };
    /* A lead that leaves its board on the far side goes round the board, never across it: out, down past the bottom
       edge, along, up and in.  Each such wire has its own lane. */
    var round = function (a, b, colour, num) {
      var row = D[a.k || b.k].row, out1 = 22 + lanes * 12, ly = row.laneY + row.lanes++ * 12;
      var clear = function (p) {
        if (!p.k) return p.x + (p.dir === "left" ? -34 : 34);                       // an end on a terminal strip
        return p.dir === "left" ? D[p.k].X - out1 : D[p.k].X + D[p.k].vb[2] + out1;
      };
      lanes++;
      var xa = clear(a), xb = clear(b), pts = [[a.x, a.y], [xa, a.y], [xa, ly], [xb, ly], [xb, b.y], [b.x, b.y]], d = "M " + n(a.x) + " " + n(a.y), r = 10;
      for (var j = 1; j < pts.length - 1; j++) {
        var p = pts[j], q0 = pts[j - 1], q1 = pts[j + 1];
        d += " L " + n(p[0] + Math.sign(q0[0] - p[0]) * r) + " " + n(p[1] + Math.sign(q0[1] - p[1]) * r) + " Q " + n(p[0]) + " " + n(p[1]) + " " + n(p[0] + Math.sign(q1[0] - p[0]) * r) + " " + n(p[1] + Math.sign(q1[1] - p[1]) * r);
      }
      path(d + " L " + n(b.x) + " " + n(b.y), colour, num);
    };
    /* a is left of b: only a lead that points the other way has to go round */
    var join = function (a, b, colour, num) { if (a.dir === "left" || b.dir === "right") round(a, b, colour, num); else curve(a, b, colour, num); };
    var ringOn = function (p, w) {
      top.push('<circle cx="' + n(p.x) + '" cy="' + n(p.y) + '" r="10" fill="#ffffff" stroke="' + wireCol(w.colour) + '" stroke-width="2.4"/><text x="' + n(p.x) + '" y="' + n(p.y + 4.5) +
               '" data-ringno="' + w.n + '" font-family="' + SANS + '" font-size="12" font-weight="800" text-anchor="middle" fill="' + INK + '">' + w.n + "</text>");
    };
    var mean = function (a) { return a.reduce(function (t, v) { return t + v; }, 0) / a.length; };
    var ends = function (w) {
      var a = { k: bOf(w.from), id: w.from.split(".")[0] }, b = { k: bOf(w.to), id: w.to.split(".")[0] }, t;
      if (col[a.k] > col[b.k]) { t = a; a = b; b = t; }
      var ra = D[a.k].rings[a.id], rb = D[b.k].rings[b.id];
      if (!ra || !rb) return null;
      var pa = at(a.k, ra), pb2 = at(b.k, rb); pa.k = a.k; pb2.k = b.k;
      return { w: w, a: pa, b: pb2 };
    };
    var art = new Canvas(), done = {}, taken = {};
    (model.proj.strips || []).forEach(function (t) {
      var ws = wires.filter(function (w) { return w.via && w.via.split(".")[0] === t.id; }).map(function (w) { done[w.n] = 1; return ends(w); }).filter(Boolean);
      if (!ws.length) return;
      var a0 = ws[0].a.k, b0 = ws[0].b.k, near = next(a0, b0), sa = stripArt(art, t.ways, 1.0), sx = D[b0].X - GAP / 2 - sa.h / 2;
      var cy = near ? (mean(ws.map(function (e) { return e.a.y; })) + mean(ws.map(function (e) { return e.b.y; }))) / 2 : mean(ws.map(function (e) { return e.b.y; }));
      var sy = Math.max(D[b0].row.top + TOP + 18, cy - sa.w / 2), below = (taken[b0] || []).filter(function (q) { return sy < q[1] + 30 && sy + sa.w + 30 > q[0]; });
      if (below.length) {                   // two strips in one gap: the second goes above the first if there is room, or under it
        var hi = Math.min.apply(null, taken[b0].map(function (q) { return q[0]; })) - sa.w - 30;
        sy = hi >= D[b0].row.top + TOP + 18 ? hi : Math.max.apply(null, taken[b0].map(function (q) { return q[1]; })) + 30;
      }
      (taken[b0] = taken[b0] || []).push([sy, sy + sa.w]);
      top.push('<g data-strip="' + esc(t.id) + '" transform="matrix(0 1 1 0 ' + n(sx) + " " + n(sy) + ')">' + sa.svg + "</g>" +
               '<text x="' + n(sx + sa.h / 2) + '" y="' + n(sy - 9) + '" font-family="' + SANS + '" font-size="13" font-weight="800" text-anchor="middle" fill="' + INK + '">' + esc(t.id + (t.value ? " (" + t.value + ")" : "")) + "</text>");
      ws.forEach(function (e) {
        var way = e.w.via.split(".")[1], wy = sy + sa.top[way][0], L = { x: sx + sa.top[way][1], y: wy, dir: "left" }, Rr = { x: sx + sa.bot[way][1], y: wy, dir: "right" };
        if (near || e.a.dir === "left") join(e.a, L, e.w.colour, e.w.n); else lane(e.a, L.x, wy, e.w.colour, e.w.n);
        join(Rr, e.b, e.w.colour, e.w.n);
        ringOn(e.a, e.w); ringOn(e.b, e.w);
        top.push('<text x="' + n(sx + sa.h / 2) + '" y="' + n(wy + 3.5) + '" font-family="' + SANS + '" font-size="10" font-weight="800" text-anchor="middle" fill="' + INK + '">' + esc(way) + "</text>");
        if (e.w.signal) top.push('<text x="' + n(sx - 9) + '" y="' + n(wy - 7) + '" font-family="' + SANS + '" font-size="12" font-weight="800" text-anchor="end" fill="' + INK +
                                 '" paint-order="stroke" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round">' + esc(e.w.signal) + "</text>");
      });
    });
    wires.forEach(function (w) {                          // a wire with no strip: ring to ring
      if (done[w.n]) return;
      var e = ends(w); if (!e) return;
      ringOn(e.a, w); ringOn(e.b, w);
      if (e.a.dir === "left" || e.b.dir === "right") round(e.a, e.b, w.colour, w.n);
      else if (next(e.a.k, e.b.k)) curve(e.a, e.b, w.colour, w.n); else lane(e.a, e.b.x, e.b.y, w.colour, w.n);
    });
    var last = rowsOf[rowsOf.length - 1], H = last.laneY + (last.lanes ? last.lanes * 12 + 14 : 0) + 8, cards = "", inner = "", boards = [];
    order.forEach(function (k) {
      var r = D[k], B = model.boards[k - 1];
      cards += '<rect data-board="' + k + '" x="' + n(r.X - 6) + '" y="' + n(r.Y - 72) + '" width="' + n(r.vb[2] + 12) + '" height="' + n(r.row.Y0 + r.row.down - r.Y + 78) + '" rx="8" fill="#fbfdfc" stroke="#c9d1db" stroke-width="1.5"/>' +
        '<text class="sbd-striptitle" data-board="' + k + '" x="' + n(r.X + 2) + '" y="' + n(r.Y - 14) + '" font-family="' + SANS + '" font-size="20" font-weight="800" fill="' + INK + '">Board ' + k + ": " + esc(B.name) +
        '<tspan font-weight="500" fill="' + LAB + '" dx="10">' + (B.board.topo === "bread" ? (B.cols > 30 ? "full" : "half") + " board, " + B.cols + " columns" : B.rows + " x " + B.cols) + "</tspan></text>";
      inner += r.svg.replace("<svg ", '<svg x="' + n(r.X) + '" y="' + n(r.Y) + '" ').replace(/ width="[^"]*" height="[^"]*"/, ' width="' + n(r.vb[2]) + '" height="' + n(r.vb[3]) + '"');
      boards.push({ index: k, x: r.X, y: r.Y, w: r.vb[2], h: r.vb[3] });
    });
    var sc = opts.scale || 1;
    return { w: W * sc, h: H * sc, order: order, boards: boards, rows: rowsOf.length,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(W * sc) + '" height="' + n(H * sc) + '" viewBox="0 0 ' + n(W) + " " + n(H) + '" data-strip-view="1"><defs>' + art.defs.join("") + "</defs>" +
           cards + inner + out.join("") + top.join("") + "</svg>" };
  }

  function project(model, opts) {
    return { boards: model.boards.map(function (B) { return board(model, B.index, opts); }), between: between(model, opts) };
  }

  /* What can be drawn, for the tests: every footprint and off-board kind with its own drawing. */
  function hasDrawing(footprint) { return footprint === "term-1" || !!drawerFor(footprint); }
  function hasOffDrawing(kindName) { return /strip/.test(kindName) || offDrawer(kindName) !== offGeneric; }

  /* Where a breadboard drawing puts each leg, for the test that holds it to the engine's holes. */
  function legsAt(board, part) {
    var c = new Canvas(board), at = SBD.parseRef(part.at), ap = {};
    breadPins(c, part, SBD.FOOTPRINTS[part.footprint], at, part.rot || 0, 0, {}, ap);
    return ap;
  }

  SBD.projectRender = { legsAt: legsAt, board: board, between: between, project: project, strip: strip, hasDrawing: hasDrawing, hasOffDrawing: hasOffDrawing,
                        bandsFor: bandsFor, ohmsOf: ohmsOf, P: P };
  /* The 555 as every paper draws it (2018 Q9, 2024 Q5, 2025 Q11 MI): the approved symbol, its pin numbers in three rows
     and "555" reading upwards.  sbd-circuit.js keeps its older box, because the older pages are built from it. */

})(typeof globalThis !== "undefined" ? globalThis : this);
