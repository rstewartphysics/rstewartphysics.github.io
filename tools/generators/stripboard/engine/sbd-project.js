/* sbd-project.js: projects of up to 4 boards (SPEC-ELEC-APPS 3, 7, 9.3).

   Loaded after sbd-engine.js.  It adds SBD.project and changes nothing the
   one-board apps use: every board's copper still comes from SBD.topology(),
   so there is one reading of the copper, not two.

   SBD.project.load(file)   -> the project file, normalised (see load()).
   SBD.project.build(file)  -> the MODEL every project check and drawing reads:

     model.proj      the normalised project
     model.boards    [{ index (1-based), name, rows, cols, board, attempt, top, errors }]
     model.parts     { id: { id, board, offBoard, footprint, kind, chip, value, type, at, rot,
                             socket, colour, pins: [pin ids] } }
     model.pins      { "R1.1": { id, comp, pin, board, hole: {r,c}|null, ref: "C7"|null,
                                 offBoard, to: "TB6.2"|null, colour, net: index into nets } }
     model.nets      [{ i, name, kind, pins, wires, boards }]   kind: "pos" | "neg" | "supply-side"
                                                                    | "net" | "alone"
     model.wires     [{ n, from, to, via, colour, signal }]
     model.supply    { volts, label, part, plus, minus, switches, fuses, pos, neg }
     model.errors    placement errors, each with .board
     model.netOf(pinId)            the net object a pin is on (open view: as the net list shows it)
     model.closedOf(pinId)         an id for the pin's net with every fuse closed and supply switch ON
     model.isPos(pinId) / isNeg(pinId)   on +V / on 0 V in that closed view (what the checks ask)
     model.netAt(boardIndex, ref)  the net a hole's copper is on, or null

   Two views of the same joins (SPEC 4.3 rule 9).  The OPEN view is the net
   list: the battery side of a fuse or supply switch is its own net.  The
   CLOSED view is what a check means by "+V": fuse in, switch ON. */

(function (root) {
  "use strict";
  var SBD = root.SBD;

  /* What a part is, for the checks and the words.  Read from the footprint for
     parts on a board, from `kind` for parts off it. */
  var KIND_BY_FOOTPRINT = [
    [/^res-/, "resistor"], [/^cap-/, "capacitor"], [/^ecap-/, "ecap"], [/^led-rgb/, "led-rgb"],
    [/^led-bi-3$/, "led-rgb"], [/^led-bi-2$/, "led-bi"],
    [/^led-/, "led"], [/^diode-/, "diode"], [/^ldr-/, "ldr"], [/^ther-/, "thermistor"],
    [/^npn-/, "npn"], [/^pnp-/, "pnp"], [/^mosfet-/, "mosfet"], [/^pot-/, "preset"],
    [/^spdt-/, "switch"], [/^button-/, "button"], [/^buzzer-/, "buzzer"], [/^relay-/, "relay"],
    [/^fuse-/, "fuse"], [/^term-1$/, "pad"], [/^term-/, "terminal"], [/^dip-/, "chip"]
  ];
  var KIND_OFF = [
    [/^bench/, "supply"], [/^battery/, "supply"], [/strip/, "strip"], [/^buzzer/, "buzzer"],
    [/^motor/, "motor"], [/^solenoid/, "solenoid"], [/speaker/, "loudspeaker"], [/^lamp/, "lamp"],
    [/switch/, "switch"], [/^fuse/, "fuse"], [/^push/, "button"], [/^pot/, "preset"]
  ];
  function kindOf(table, s) {
    for (var i = 0; i < table.length; i++) if (table[i][0].test(s)) return table[i][1];
    return s;
  }
  /* The chip a DIL holds, as the engine's own tables name it: "7400", "555", "741".  The real part is
     printed with its family letters (SN74HC08N, 74LS00, NE555P, LM741CN), so those read as the same chip. */
  function chipOf(value) {
    var s = String(value || ""), m = /74\s*[A-Z]{0,4}\s*(\d\d)(?!\d)/i.exec(s);
    if (m) return "74" + m[1];
    m = /(555|741)/.exec(s);
    return m ? m[1] : null;
  }

  /* A resistor's value as a pupil types it: 330, 330R, 330E, 4k7, 4R7, R22, 2,2k, 10 k\u03a9, 47R 0.25 W.  NaN if it cannot be read.
     A small m means milli, so "1 m\u03a9" is not read as a million. */
  function ohms(value) {
    var s = String(value === undefined || value === null ? "" : value).trim().replace(/(\s*[\u00b1]?\d+(\.\d+)?\s*%|\s+[\d.\/]+\s*W)+$/i, "");
    s = /^\d{1,3}(,\d{3})+(?!\d)\s*(\u03a9|\u2126|ohms?|R)?$/i.test(s) ? s.replace(/,/g, "") : s.replace(/^(\d+),(\d)/, "$1.$2");
    var m = /^(\d*)([kKMRE])(\d+)\s*(?:\u03a9|\u2126|ohms?)?$/.exec(s), by = { k: 1e3, K: 1e3, M: 1e6 };
    if (m && (m[1] || m[2] === "R")) return Number((m[1] || "0") + "." + m[3]) * (by[m[2]] || 1);
    m = /^(\d+(?:\.\d+)?|\.\d+)\s*([kKM])?\s*(?:\u03a9|\u2126|ohms?|R|E)?$/i.exec(s);
    return !m || m[2] === "m" ? NaN : Number(m[1]) * (by[m[2]] || 1);
  }

  /* The holes a round body hides although its legs are not in them.  The drawing's own radius, in mm, about a
     centre given in holes from the first pin at rot 0.  Kept here, not in the engine's hole patterns, because the
     one-board apps' approved answers use those patterns as they are. */
  function coverOf(p) {
    var words = String(p.type || "") + " " + String(p.value || "");
    if (p.footprint === "ldr-4" && /12\s*mm|12528|NORP/i.test(words)) return { r: 6.45, dr: 0, dc: 1.5 };
    if (p.footprint === "buzzer-2") return { r: 6.0, dr: 0, dc: 1.5 };
    if (p.footprint === "npn-can") return { r: /BC10[789]|TO-?18/i.test(words) ? 2.92 : 4.69, dr: 1, dc: 0 };
    return null;
  }
  function covered(p, board) {
    var cv = coverOf(p), fp = SBD.FOOTPRINTS[p.footprint];
    if (!cv || !fp) return [];
    var o = SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot || 0, board).pins[0].hole, f0 = fp.pins[0], out = [], R = (cv.r - 0.3) / 2.54;
    var dr = cv.dr - f0.dr, dc = cv.dc - f0.dc, rot = p.rot || 0;
    var t = rot === 90 ? [dc, -dr] : rot === 180 ? [-dr, -dc] : rot === 270 ? [-dc, dr] : [dr, dc], cr = o.r + t[0], cc = o.c + t[1];
    if (board.real) {
      if (o.r < 0) return [];
      cr = board.rowY[o.r] + t[0];
      board.rowY.forEach(function (y, r) { for (var c = Math.ceil(cc - R); c <= cc + R; c++) if (SBD.isHole(board, { r: r, c: c }) && Math.pow(y - cr, 2) + Math.pow(c - cc, 2) <= R * R) out.push({ r: r, c: c }); });
      return out;
    }
    for (var r = Math.ceil(cr - R); r <= cr + R; r++) for (var c = Math.ceil(cc - R); c <= cc + R; c++)
      if (Math.pow(r - cr, 2) + Math.pow(c - cc, 2) <= R * R) out.push({ r: r, c: c });
    return out;
  }

  /* The one-board engine's placement errors, in words for this app.  Its own words stay as they are for the
     one-board apps.  Here a refusal never names a hole that is not on the board. */
  function placeWords(e, rows, cols, board) {
    var out = { code: e.code, msg: e.msg, refs: e.refs }, m;
    if (board.real) return breadWords(out);
    if (e.code === "off-board") out.msg = e.refs[0] + " does not fit there. It would hang off the board.";
    if (e.code === "link-in-cut" && (m = /the link (\S+)\u2013(\S+) lands/.exec(e.msg))) {
      var off = [m[1], m[2]].some(function (x) { var h = SBD.parseRef(x); return h.r >= rows || h.c < 1 || h.c > cols; });
      out.code = off ? "link-off-board" : e.code;
      out.msg = "The link " + m[1] + "-" + m[2] + (off ? " would be off the board." : " ends in a hole where the track is cut.");
    }
    out.msg = out.msg.charAt(0).toUpperCase() + out.msg.slice(1);
    return out;
  }
  /* The same for a breadboard.  A hole is named as the board names it: "e12", "top + rail 12". */
  var HOLE = "((?:[a-j]|[+\u2212])\\d+(?: \\((?:top|bottom) rail\\))?)", IN_HOLE = new RegExp(HOLE, "g"), LINK = new RegExp("the link " + HOLE + "\u2013" + HOLE, "g");
  function breadWords(out) {
    if (out.code === "off-board") out.msg = out.refs[0] + " does not fit there. It would hang off the board.";
    if (out.code === "no-hole") out.msg = out.refs[0] + " does not fit there. Some of its legs would miss the holes.";
    if (out.code === "link-in-cut") { out.code = "link-off-board"; out.msg = out.msg.replace(/ lands in .*$/, " would miss the holes."); }
    out.msg = out.msg.replace(LINK, "the jumper wire $1 to $2").replace(/([+\u2212])(\d+) \((top|bottom) rail\)/g, "$3 $1 rail $2");
    out.msg = out.msg.charAt(0).toUpperCase() + out.msg.slice(1);
    return out;
  }
  function holeWords(board, ref) {
    if (!board.real) return ref;
    var h = SBD.parseRef(ref), rail = board.rails.filter(function (x) { return x.r === h.r; })[0];
    return rail ? rail.where + " " + rail.pol + " rail " + h.c : board.rowDisp[h.r] + h.c;
  }
  /* What a hole is joined to before anything is placed: "track C", "column 12 (a to e)", "the top + rail". */
  function netWords(board, ref) {
    var h = SBD.parseRef(ref); if (!board.real) return "track " + SBD.rowLetter(h.r);
    var rail = board.rails.filter(function (x) { return x.r === h.r; })[0];
    return rail ? "the " + rail.where + " " + rail.pol + " rail" : "column " + h.c + (h.r < 7 ? " (f to j)" : " (a to e)");
  }
  /* The parts that change or have no place on a breadboard.  A chip sits across the centre channel; the four-leg
     switch is made for it.  The rest have legs that cannot go in without joining two of them, or are too thick. */
  var BREAD = { swap: { "dip-8": "dip-8-bb", "dip-14": "dip-14-bb", "button-s4": "button-4" },
                never: ["relay-g5v1", "fuse-clips", "term-2", "term-3", "led-rgb-sq"] };
  function breadPart(fp) { return BREAD.swap[fp] || (BREAD.never.indexOf(fp) >= 0 || !SBD.FOOTPRINTS[fp] || fp === "dip-16" ? null : fp); }

  var slug = function (s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, "-"); };

  /* ------------------------------------------------------------------ load
     One shape out, whatever small differences the file has.  The three stage 4
     tabs wrote the same things three ways (size as {tracks, holes} or [rows,
     cols]; a lead's hole as `at` or `hole`; an off-board part's `kind` or
     `part`; supply as a number or an object), so the reader takes all of them
     and the rest of the engine sees one. */
  function load(file) {
    if (typeof file === "string") file = JSON.parse(file);
    if (!file || !Array.isArray(file.boards)) throw new Error("not a project file");
    var sup = file.supply;
    var supply = (sup && typeof sup === "object")
      ? { volts: Number(sup.volts), part: sup.part || null, switch: sup.switch || null }
      : { volts: sup === undefined || sup === null ? null : Number(sup), part: null, switch: null };
    var bread = file.boardType === "breadboard";
    var boards = file.boards.map(function (b, i) {
      var size = Array.isArray(b.size) ? { tracks: b.size[0], holes: b.size[1] } : (b.size || {});
      if (bread) size = { tracks: 14, holes: size.holes > 30 ? 63 : 30 };      // two boards, and no other size
      return {
        index: i + 1,
        name: b.name || ("Board " + (i + 1)),
        rows: size.tracks, cols: size.holes,
        parts: (b.parts || []).map(function (p) {
          return { id: p.id, footprint: p.footprint, at: p.at, rot: p.rot || 0,
                   value: p.value === undefined ? null : p.value, type: p.type || null,
                   socket: !!p.socket, colour: p.colour || null, stub: p.stub || null,
                   kind: kindOf(KIND_BY_FOOTPRINT, p.footprint), chip: chipOf(p.value) };
        }),
        links: (b.links || []).map(function (l) { var k = { a: l.a, b: l.b, colour: l.colour || null }; if (l.n > 0) k.n = l.n; return k; }),
        cuts: bread ? [] : (b.cuts || []).slice(),
        testpoints: (b.testpoints || []).map(function (t, k) { return { id: t.id || ("TP" + (k + 1)), at: t.at, desc: t.desc || "" }; }),
        offBoard: (b.offBoard || []).map(function (o) {
          var kind = slug(o.kind || o.part);
          return { id: o.id, kindName: kind, kind: kindOf(KIND_OFF, kind),
                   value: o.value === undefined ? null : o.value,
                   leads: (o.leads || []).map(function (l) {
                     return { pin: String(l.pin), colour: l.colour || null,
                              at: l.at || l.hole || null, to: l.to || null };
                   }) };
        })
      };
    });
    return {
      app: file.app || "board-planner", v: file.v || 1,
      title: file.title || "", name: file.name || "",
      boardType: file.boardType || "stripboard",
      supply: supply, boards: boards,
      strips: (file.strips || []).map(function (s) {
        return { id: s.id, kind: s.kind || "terminal-strip", value: s.value || null, ways: s.ways || 1 };
      }),
      wires: (file.wires || []).map(function (w) {
        return { n: w.n, from: w.from || null, to: w.to || null, via: w.via || null,
                 colour: w.colour || null, signal: w.signal || null };
      }),
      mend: file.mend || null,      // rails taken as fed while the checks look at the rest (C37); never saved
      tried: file.tried || null,    // legs taken as joined somewhere else, to see if that puts a fault right: { "LED1.a": "LED1.k", "D1.k": "+" }; never saved
      netNames: file.netNames || {}
    };
  }

  /* A project board is any size, so each size gets its own entry in the
     engine's board table the first time it is met. */
  function boardFor(type, rows, cols) {
    if (type === "breadboard") { var k = "proj-bb-" + cols; return SBD.BOARDS[k] || (SBD.BOARDS[k] = SBD.realBread(k, cols)); }
    var id = "proj-" + rows + "x" + cols;
    if (!SBD.BOARDS[id]) SBD.BOARDS[id] = { id: id, rows: rows, cols: cols, topo: "strip", label: "project board" };
    return SBD.BOARDS[id];
  }

  var volts = function (v) { return "+" + String(Number(v)) + " V"; };

  /* ----------------------------------------------------------------- build */
  function build(file) {
    var proj = load(file);
    var parts = {}, pins = {}, errors = [];
    var joins = [];        // [a, b] node pairs true in both views
    var toggles = [];      // on/off switches off the board
    var closedJoins = [];  // extra pairs true only with fuses in and supply switches ON
    var pinNode = function (id) { return "pin:" + id; };
    var spot = function (id) { return proj.tried ? "spot:" + id : pinNode(id); };      // the place a leg was put in

    var boards = proj.boards.map(function (b) {
      var board = boardFor(proj.boardType, b.rows, b.cols);
      var cuts = b.cuts.slice();
      // cuts that are part of a footprint (the relay's two) belong to the board's copper
      b.parts.forEach(function (p) {
        var fp = SBD.FOOTPRINTS[p.footprint];
        if (!fp || !fp.cuts || board.real) return;
        SBD.cellsOf({ pins: fp.cuts.map(function (c, i) { return { pin: "x" + i, dr: c.dr, dc: c.dc }; })
                             .concat(fp.pins.map(function (q) { return { pin: "p" + q.pin, dr: q.dr, dc: q.dc }; })),
                      body: fp.body }, SBD.parseRef(p.at), p.rot)
          .pins.forEach(function (c) { if (c.pin.charAt(0) === "x") cuts.push(SBD.ref(c.hole)); });
      });
      var attempt = { cuts: cuts, links: b.links, testpoints: [],
                      placements: b.parts.map(function (p) { return { id: p.id, footprint: p.footprint, at: p.at, rot: p.rot }; }) };
      var top = SBD.topology(board, attempt);
      var B = { index: b.index, name: b.name, rows: b.rows, cols: b.cols, board: board,
                attempt: attempt, top: top, errors: top.errors.map(function (e) { return placeWords(e, b.rows, b.cols, board); }) };
      var copper = function (hole) {
        if (!hole) return null;
        var node = top.nodeOf.get(SBD.hid(hole));
        return node === undefined ? null : "cu:" + b.index + ":" + top.dsu.find(node);
      };
      B.copper = copper;

      b.parts.forEach(function (p) {
        parts[p.id] = { id: p.id, board: b.index, offBoard: false, footprint: p.footprint, kind: p.kind,
                        chip: p.chip, value: p.value, type: p.type, at: p.at, rot: p.rot,
                        socket: p.socket, colour: p.colour, pins: [] };
      });
      top.pins.forEach(function (tp) {
        pins[tp.id] = { id: tp.id, comp: tp.comp, pin: tp.pin, board: b.index, hole: tp.hole,
                        ref: tp.hole ? SBD.ref(tp.hole) : null, offBoard: false, to: null,
                        colour: parts[tp.comp].colour, net: null };
        parts[tp.comp].pins.push(tp.id);
        var cu = copper(tp.hole);
        if (cu) joins.push([spot(tp.id), cu]);
      });
      b.parts.forEach(function (p) {
        var fp = SBD.FOOTPRINTS[p.footprint];
        if (!fp) return;
        (fp.joined || []).forEach(function (j) { joins.push([pinNode(p.id + "." + j[0]), pinNode(p.id + "." + j[1])]); });
        if (p.kind === "fuse") closedJoins.push([pinNode(p.id + ".a1"), pinNode(p.id + ".b1")]);
      });

      // off-board parts: each lead is a pin; it ends in a hole on this board or in a strip way
      var leadAt = new Map();
      b.offBoard.forEach(function (o) {
        parts[o.id] = { id: o.id, board: b.index, offBoard: true, footprint: null, kind: o.kind,
                        kindName: o.kindName, chip: null, value: o.value, type: null, at: null, rot: 0,
                        socket: false, colour: null, pins: [] };
        o.leads.forEach(function (l) {
          var id = o.id + "." + l.pin, hole = l.at ? SBD.parseRef(l.at) : null;
          pins[id] = { id: id, comp: o.id, pin: l.pin, board: b.index, hole: hole,
                       ref: hole ? SBD.ref(hole) : null, offBoard: true, to: l.to, colour: l.colour, net: null };
          parts[o.id].pins.push(id);
          if (hole) {
            var k = SBD.hid(hole), where = SBD.holeName(board, hole);
            if (board.real) where = holeWords(board, l.at);
            if (!SBD.isHole(board, hole))
              B.errors.push({ code: "off-board", msg: id + (board.real ? " lead has no hole at " : " lead is off the board at ") + where, refs: [o.id] });
            else if (top.cuts.has(k))
              B.errors.push({ code: "pin-in-cut", msg: id + " lead is in " + where + ", where the copper has been cut away", refs: [l.at] });
            else if (top.pinAt.has(k) || leadAt.has(k) || top.linkAt.has(k))
              B.errors.push({ code: "hole-clash", msg: id + " lead and " + (top.pinAt.get(k) || leadAt.get(k) || (board.real ? "a jumper wire" : top.linkAt.get(k))) +
                              " are both in " + where + " \u2014 two things cannot go in one hole", refs: [l.at] });
            leadAt.set(k, id);
            var cu = copper(hole);
            if (cu) joins.push([spot(id), cu]);
          }
          if (l.to) joins.push([spot(id), pinNode(l.to)]);
        });
        // an off-board supply switch counts as ON when the checks look for +V: see below
        if (o.kind === "switch" && o.leads.length === 2) toggles.push({ id: o.id, a: o.id + "." + o.leads[0].pin, b: o.id + "." + o.leads[1].pin });
        if (o.kind === "fuse" && o.leads.length === 2)
          closedJoins.push([pinNode(o.id + "." + o.leads[0].pin), pinNode(o.id + "." + o.leads[1].pin)]);
      });
      B.leadAt = leadAt;
      B.coverAt = new Map();
      b.parts.forEach(function (p) {
        covered(p, board).forEach(function (h) {
          var k = SBD.hid(h), who = top.pinAt.get(k) || leadAt.get(k), lk = top.linkAt.get(k);
          if (!B.coverAt.has(k)) B.coverAt.set(k, p.id);
          if (top.bodyAt.has(k)) return;                      // the engine has already said so
          if (who && who.split(".")[0] !== p.id)
            B.errors.push({ code: "under-body", msg: who.split(".")[0] + " does not fit there. " + p.id + " covers hole " + holeWords(board, SBD.ref(h)) + ".", refs: [] });
          else if (lk) B.errors.push({ code: "under-body", msg: (board.real ? "A jumper wire" : "A link") + " ends in hole " + holeWords(board, SBD.ref(h)) + ", under " + p.id + ".", refs: [] });
        });
      });
      /* On a breadboard: the strip a chip or switch lies in, legs and all.  A jumper wire may not cross it. */
      if (board.real) {
        B.chipAt = new Map();
        b.parts.forEach(function (p) {
          var fp = SBD.FOOTPRINTS[p.footprint]; if (!fp || !fp.straddle) return;
          var c = SBD.cellsOf(fp, SBD.parseRef(p.at), p.rot, board);
          c.pins.map(function (x) { return x.hole; }).concat(c.body).forEach(function (h) { if (h.r >= 0) B.chipAt.set(SBD.hid(h), p.id); });
        });
      }
      B.errors.forEach(function (e) { e.board = b.index; errors.push(e); });
      return B;
    });

    // board-to-board wires: pin to pin.  The strip way it passes through (`via`) is a label.
    proj.wires.forEach(function (w) {
      if (w.from && w.to && pins[w.from] && pins[w.to]) joins.push([pinNode(w.from), pinNode(w.to)]);
    });

    (proj.mend || []).forEach(function (d) {
      var to = Object.keys(parts).filter(function (id) { return parts[id].offBoard && parts[id].kind === "supply"; })[0], cu = boards[d.board - 1].copper(SBD.parseRef(d.at));
      if (proj.supply.part && parts[proj.supply.part]) to = proj.supply.part;
      var lead = to ? parts[to].pins.filter(function (id) { return (pins[id].pin === "+") === d.plus; })[0]
                    : Object.keys(parts).filter(function (id) { var p = parts[id]; return p.kind === "pad" && (d.plus ? /^\+/ : /^0 V/).test(String(p.value || "")) && p.colour === (d.plus ? "red" : "black"); }).map(function (id) { return id + ".1"; })[0];
      if (lead && cu) joins.push([pinNode(lead), cu]);
    });

    if (proj.tried) Object.keys(pins).forEach(function (id) {
      var t = proj.tried[id], s = parts[proj.supply.part] || Object.keys(parts).map(function (x) { return parts[x]; }).filter(function (x) { return x.kind === "supply"; })[0];
      if (t === "+" || t === "-") t = s && s.pins.filter(function (x) { return (pins[x].pin === "+") === (t === "+"); })[0];
      joins.push([pinNode(id), spot(t || id)]);
    });

    var open = SBD.makeDSU(), closed = SBD.makeDSU();
    joins.forEach(function (j) { open.union(j[0], j[1]); closed.union(j[0], j[1]); });
    var openPins = new Map();
    Object.keys(pins).forEach(function (id) { var r = open.find(pinNode(id)); if (!openPins.has(r)) openPins.set(r, []); openPins.get(r).push(id); });
    var CHIP_SUPPLY = { "555": ["1", "8"], "741": ["4", "7"] };
    var onNet = function (id) { return openPins.get(open.find(pinNode(id))) || []; };
    var powers = function (lead) { return onNet(lead).some(function (y) { var c = parts[pins[y].comp].chip; return c && (CHIP_SUPPLY[c] || ["7", "14"]).indexOf(pins[y].pin) >= 0; }); };
    /* Every switch can be on or off.  Only the one the whole supply goes through counts as ON: with it off nothing runs at all.
       So does one that feeds a chip's supply pin, or the chip would be called unpowered.
       main: a net that is the supply's own lead, before anything else is joined to it. */
    var main = {}, mainSwitch = {}, noted = /^(supply|pad|terminal|strip)$/;
    Object.keys(pins).forEach(function (id) { if (parts[pins[id].comp].kind === "supply") follow(id); });
    function follow(id) {
      var r = open.find(pinNode(id)); if (main[r]) return; main[r] = 1;
      var on = onNet(id).filter(function (q) { return !noted.test(parts[pins[q].comp].kind); }), p = on.length === 1 && parts[pins[on[0]].comp];
      if (!p || (p.kind !== "fuse" && !(p.kind === "switch" && p.offBoard && p.pins.length === 2))) return;
      if (p.kind === "switch") mainSwitch[p.id] = 1;
      p.pins.forEach(follow);
    }
    // the chip has to be on the far side, going out from the supply
    var out = Object.assign({}, main), spread = function (a, b) { var x = open.find(pinNode(a)), y = open.find(pinNode(b)); if (!!out[x] === !!out[y]) return false; out[x] = out[y] = 1; return true; };
    for (var more = true, onAlways = Object.assign({}, mainSwitch); more;) {
      more = false;
      Object.keys(parts).forEach(function (id) { var x = parts[id].pins; if (parts[id].kind === "fuse") x.forEach(function (q) { if (spread(x[0], q)) more = true; }); });
      toggles.forEach(function (t) { if (!onAlways[t.id] && powers(out[open.find(pinNode(t.a))] ? t.b : t.a) && spread(t.a, t.b)) onAlways[t.id] = more = true; });
    }
    toggles.forEach(function (t) { if (onAlways[t.id]) closedJoins.push([pinNode(t.a), pinNode(t.b)]); else parts[t.id].signal = true; });
    /* A changeover switch with one side free, in the lead from the supply to a chip's supply pin, is an on/off supply switch: it is ON too. */
    var inLead = [];
    Object.keys(parts).forEach(function (id) {
      var p = parts[id]; if (p.kind !== "switch" || p.pins.length !== 3) return;
      var mid = id + (p.offBoard ? ".2" : ".c"), ends = p.pins.filter(function (x) { return x !== mid && onNet(x).length > 1; });
      if (ends.length !== 1 || !pins[mid]) return;
      var side = [mid, ends[0]], fed = function (x) { return onNet(x).some(function (y) { var k = parts[pins[y].comp].kind; return k === "supply" || k === "fuse"; }); };
      if ((fed(side[0]) && powers(side[1])) || (fed(side[1]) && powers(side[0]))) { closedJoins.push([pinNode(side[0]), pinNode(side[1])]); inLead.push(id); }
    });
    /* With no battery or bench supply, the "+V supply lead" and "0 V supply lead" pads are the supply. */
    var padRail = function (plus) {
      return Object.keys(parts).filter(function (id) {
        var p = parts[id], v = String(p.value || "");
        return p.kind === "pad" && (plus ? /^\+/.test(v) && p.colour === "red" : /^0 V/.test(v) && p.colour === "black");
      }).map(function (id) { return id + ".1"; });
    };
    var hasSupply = !!proj.supply.part && !!parts[proj.supply.part] || Object.keys(parts).some(function (id) { return parts[id].offBoard && parts[id].kind === "supply"; });
    var padPlus = hasSupply ? [] : padRail(true), padMinus = hasSupply ? [] : padRail(false);
    [padPlus, padMinus].forEach(function (list) { list.slice(1).forEach(function (id) { closedJoins.push([pinNode(list[0]), pinNode(id)]); }); });
    closedJoins.forEach(function (j) { closed.union(j[0], j[1]); });
    var closedOf = function (id) { return closed.find(pinNode(id)); };

    /* ------------------------------------------------------------ supply */
    var supplyPart = proj.supply.part ? parts[proj.supply.part] : null;
    if (!supplyPart) Object.keys(parts).some(function (id) {
      if (parts[id].offBoard && parts[id].kind === "supply") { supplyPart = parts[id]; return true; }
      return false;
    });
    var supply = { volts: proj.supply.volts, label: proj.supply.volts === null ? "+V" : volts(proj.supply.volts),
                   part: supplyPart ? supplyPart.id : null, plus: null, minus: null, pos: null, neg: null,
                   switches: Object.keys(parts).filter(function (id) { return parts[id].offBoard ? parts[id].kind === "switch" : inLead.indexOf(id) >= 0; }),
                   fuses: Object.keys(parts).filter(function (id) { return parts[id].kind === "fuse"; }) };
    if (supplyPart) {
      supplyPart.pins.forEach(function (id) {
        if (pins[id].pin === "+") supply.plus = id;
        if (pins[id].pin === "-" || pins[id].pin === "\u2212") supply.minus = id;
      });
      if (supply.plus) supply.pos = closedOf(supply.plus);
      if (supply.minus) supply.neg = closedOf(supply.minus);
    } else {
      supply.pads = padPlus.concat(padMinus);
      if (padPlus.length) { supply.plus = padPlus[0]; supply.pos = closedOf(padPlus[0]); }
      if (padMinus.length) { supply.minus = padMinus[0]; supply.neg = closedOf(padMinus[0]); }
    }
    var isPos = function (id) { return supply.pos !== null && closedOf(id) === supply.pos; };
    supply.switches = supply.switches.filter(function (id) { return !parts[id].signal; });
    var isNeg = function (id) { return supply.neg !== null && closedOf(id) === supply.neg; };
    /* Wired straight to a rail: links, tracks, fuses and the main switch only.  Not so past any other switch. */
    var solid = SBD.makeDSU();
    joins.forEach(function (j) { solid.union(j[0], j[1]); });
    Object.keys(parts).forEach(function (id) { var p = parts[id]; if (mainSwitch[id] || p.kind === "fuse") p.pins.forEach(function (q) { solid.union(pinNode(p.pins[0]), pinNode(q)); }); });
    if (supply.pads) [padPlus, padMinus].forEach(function (list) { list.slice(1).forEach(function (id) { solid.union(pinNode(list[0]), pinNode(id)); }); });
    var straightTo = function (id, plus) { var s = plus ? supply.plus : supply.minus; return !!s && solid.find(pinNode(id)) === solid.find(pinNode(s)); };

    /* -------------------------------------------------------------- nets */
    var groups = new Map();
    Object.keys(pins).forEach(function (id) {
      var r = open.find(pinNode(id));
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(id);
    });
    var first = function (ids) {           // board order: board, track, hole (SPEC 7.2)
      var best = null;
      ids.forEach(function (id) {
        var p = pins[id], k = [p.board, p.hole ? p.hole.r : -1, p.hole ? p.hole.c : 0];
        if (!best || k[0] < best[0] || (k[0] === best[0] && (k[1] < best[1] || (k[1] === best[1] && k[2] < best[2])))) best = k;
      });
      return best;
    };
    var nets = [];
    groups.forEach(function (ids, r) {
      ids.sort();
      var net = { i: -1, root: r, name: null, kind: ids.length > 1 ? "net" : "alone", pins: ids,
                  wires: proj.wires.filter(function (w) { return ids.indexOf(w.from) >= 0 || ids.indexOf(w.to) >= 0; })
                                   .map(function (w) { return w.n; }).sort(function (a, b) { return a - b; }),
                  boards: [], first: first(ids) };
      ids.forEach(function (id) { if (net.boards.indexOf(pins[id].board) < 0) net.boards.push(pins[id].board); });
      net.boards.sort();
      nets.push(net);
    });

    /* Supply names.  +V is the open net the boards are fed from: the one on the
       far side of every fuse and supply switch.  The net the battery's own +
       lead is on, when a fuse or switch stands between, is "Battery side of F1"
       ("Supply side of F1" for a bench supply). */
    var posNets = nets.filter(function (n) { return supply.pos !== null && closedOf(n.pins[0]) === supply.pos; });
    var negNets = nets.filter(function (n) { return supply.neg !== null && closedOf(n.pins[0]) === supply.neg; });
    var shorted = supply.pos !== null && supply.pos === supply.neg;
    if (!shorted) {
      var source = posNets.filter(function (n) { return n.pins.indexOf(supply.plus) >= 0; })[0];
      var others = posNets.filter(function (n) { return n !== source; });
      if (!supplyPart) posNets.forEach(function (n) { n.kind = "pos"; n.name = supply.label; });
      else if (!others.length && source) { source.name = supply.label; source.kind = "pos"; }
      else {
        others.sort(function (a, b) { return b.pins.length - a.pins.length; });
        others.forEach(function (n, i) {
          n.kind = "pos";
          n.name = i === 0 ? supply.label : supply.label + " (part " + (i + 1) + ")";
        });
        if (source) {
          var gate = null;       // the fuse or switch with a pin on the source net
          source.pins.forEach(function (id) {
            var k = parts[pins[id].comp].kind;
            if (!gate && (k === "fuse" || (k === "switch" && (parts[pins[id].comp].offBoard || inLead.indexOf(pins[id].comp) >= 0)))) gate = pins[id].comp;
          });
          var bench = supplyPart && /^bench/.test(supplyPart.kindName || "");
          source.kind = "supply-side";
          source.name = (bench ? "Supply side" : "Battery side") + (gate ? " of " + gate : "");
        }
      }
      negNets.forEach(function (n) { n.kind = "neg"; n.name = "0 V"; });
    } else {
      posNets.forEach(function (n) { n.kind = "pos"; n.name = supply.label + " and 0 V (joined)"; });
    }

    var named = nets.filter(function (n) { return n.kind === "net"; });
    named.sort(function (a, b) { return a.first[0] - b.first[0] || a.first[1] - b.first[1] || a.first[2] - b.first[2]; });
    named.forEach(function (n, i) { n.name = "Net " + (i + 1); });

    // a pupil's own names: keyed by the default name, or by any pin on the net
    Object.keys(proj.netNames).forEach(function (key) {
      nets.forEach(function (n) {
        if (n.kind === "alone") return;
        if (n.name === key || n.pins.indexOf(key) >= 0) { n.defaultName = n.name; n.name = proj.netNames[key]; }
      });
    });

    var rank = { pos: 0, neg: 1, "supply-side": 2, net: 3, alone: 4 };
    nets.sort(function (a, b) {
      return rank[a.kind] - rank[b.kind] || a.first[0] - b.first[0] || a.first[1] - b.first[1] || a.first[2] - b.first[2];
    });
    var byRoot = new Map();
    nets.forEach(function (n, i) {
      n.i = i; byRoot.set(n.root, n);
      n.pins.forEach(function (id) { pins[id].net = i; });
    });

    var netOf = function (id) { return pins[id] ? nets[pins[id].net] : null; };
    var netAt = function (boardIndex, ref) {
      var B = boards[boardIndex - 1];
      if (!B) return null;
      var cu = B.copper(SBD.parseRef(ref));
      if (!cu) return null;
      return byRoot.get(open.find(cu)) || null;      // null: copper with no leg on it
    };

    return { proj: proj, boards: boards, parts: parts, pins: pins, nets: nets, wires: proj.wires,
             supply: supply, errors: errors, netOf: netOf, closedOf: closedOf, isPos: isPos, isNeg: isNeg, straightTo: straightTo,
             netAt: netAt,
             /* "pos", "neg" or null: what a hole's metal is joined to, legs on it or not */
             fedAt: function (boardIndex, ref) { var cu = boards[boardIndex - 1].copper(SBD.parseRef(ref)), r = cu && closed.find(cu); return !cu ? null : r === supply.pos ? "pos" : r === supply.neg ? "neg" : null; },
             sameNet: function (a, b) { return open.find(pinNode(a)) === open.find(pinNode(b)); },
             sameClosed: function (a, b) { return closedOf(a) === closedOf(b); } };
  }

  /* The full net list (SPEC 7.3): supply nets first, then by name. */
  function netList(model) {
    return model.nets.filter(function (n) { return n.kind !== "alone"; })
      .map(function (n) { return { name: n.name, kind: n.kind, pins: n.pins.slice(), wires: n.wires.slice(), boards: n.boards.slice() }; });
  }

  SBD.project = { load: load, build: build, netList: netList, kindOf: kindOf, chipOf: chipOf, ohms: ohms, boardFor: boardFor,
                  holeWords: holeWords, netWords: netWords, breadPart: breadPart,
                  LEVELS: { 1: "Could damage parts", 2: "Will not work", ask: "Check this", 3: "Tidy up" } };
})(typeof globalThis !== "undefined" ? globalThis : this);
