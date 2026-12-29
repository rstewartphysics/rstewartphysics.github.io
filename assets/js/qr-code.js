/* QR code maker for the Share window of the question tool (question-practice.js loads it when it is
   first needed). Byte mode, error correction level L, versions 1 to 15 (up to 520 characters), ISO/IEC 18004.
   window.QRCode.svg(text, title) -> an <svg> string, or "" when the text is too long. Nothing leaves the device. */
(function () {
  "use strict";
  /* level L, by version: [error correction codewords per block, blocks in group 1, data codewords in each, blocks in group 2] */
  var SPEC = [null, [7, 1, 19, 0], [10, 1, 34, 0], [15, 1, 55, 0], [20, 1, 80, 0], [26, 1, 108, 0], [18, 2, 68, 0], [20, 2, 78, 0], [24, 2, 97, 0],
    [30, 2, 116, 0], [18, 2, 68, 2], [20, 4, 81, 0], [24, 2, 92, 2], [26, 4, 107, 0], [30, 3, 115, 1], [22, 5, 87, 1]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58],
    [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];
  var EXP = [], LOG = [], x = 1, i;
  for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1; if (x & 256) { x ^= 0x11d; } }
  function mul(a, b) { return a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0; }
  function ecc(data, n) {
    var g = [1], k, j, out;
    for (k = 0; k < n; k++) {
      var next = [];
      for (j = 0; j <= g.length; j++) { next[j] = (g[j] || 0) ^ mul(g[j - 1] || 0, EXP[k]); }
      g = next;
    }
    out = data.concat(new Array(n + 1).join("0").split("").map(Number));
    for (k = 0; k < data.length; k++) {
      var f = out[k];
      if (f) { for (j = 0; j < g.length; j++) { out[k + j] ^= mul(g[j], f); } }
    }
    return out.slice(data.length);
  }
  function codewords(bytes) {
    for (var v = 1; v < SPEC.length; v++) {
      var s = SPEC[v], cap = s[1] * s[2] + s[3] * (s[2] + 1), lenBits = v < 10 ? 8 : 16;
      if (4 + lenBits + bytes.length * 8 > cap * 8) { continue; }
      var bits = [], put = function (val, n) { for (var b = n - 1; b >= 0; b--) { bits.push(val >> b & 1); } };
      put(4, 4); put(bytes.length, lenBits);
      bytes.forEach(function (b) { put(b, 8); });
      for (var t = 0; t < 4 && bits.length < cap * 8; t++) { bits.push(0); }
      while (bits.length % 8) { bits.push(0); }
      var data = [];
      for (var k = 0; k < bits.length; k += 8) { data.push(parseInt(bits.slice(k, k + 8).join(""), 2)); }
      for (var pad = 0; data.length < cap; pad++) { data.push(pad % 2 ? 0x11 : 0xec); }
      var blocks = [], at = 0;
      for (k = 0; k < s[1] + s[3]; k++) {
        var size = s[2] + (k >= s[1] ? 1 : 0);
        blocks.push(data.slice(at, at + size)); at += size;
      }
      var eccs = blocks.map(function (b) { return ecc(b, s[0]); }), out = [];
      for (k = 0; k <= s[2]; k++) { blocks.forEach(function (b) { if (k < b.length) { out.push(b[k]); } }); }
      for (k = 0; k < s[0]; k++) { eccs.forEach(function (b) { out.push(b[k]); }); }
      return { v: v, words: out };
    }
    return null;
  }
  function bch(val, poly, n) {
    var d = val << n, top = poly.toString(2).length;
    while (d.toString(2).length >= top && d) { d ^= poly << (d.toString(2).length - top); }
    return val << n | d;
  }
  var MASKS = [
    function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; },
    function (r, c) { return (r + c) % 3 === 0; }, function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; },
    function (r, c) { return r * c % 2 + r * c % 3 === 0; }, function (r, c) { return (r * c % 2 + r * c % 3) % 2 === 0; },
    function (r, c) { return ((r + c) % 2 + r * c % 3) % 2 === 0; }];
  function matrix(cw, mask) {
    var n = cw.v * 4 + 17, M = [], F = [], r, c, k;
    for (r = 0; r < n; r++) { M.push([]); F.push([]); for (c = 0; c < n; c++) { M[r].push(0); F[r].push(false); } }
    function set(a, b, on) { if (a >= 0 && b >= 0 && a < n && b < n) { M[a][b] = on ? 1 : 0; F[a][b] = true; } }
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
      for (r = -1; r < 8; r++) { for (c = -1; c < 8; c++) {
        var d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(p[0] + r, p[1] + c, d !== 2 && d < 4);
      } }
    });
    for (k = 8; k < n - 8; k++) { set(6, k, k % 2 === 0); set(k, 6, k % 2 === 0); }
    var al = ALIGN[cw.v], end = al.length - 1;
    al.forEach(function (a, ia) { al.forEach(function (b, ib) {
      if ((ia === 0 && ib === 0) || (ia === 0 && ib === end) || (ia === end && ib === 0)) { return; }
      for (r = -2; r < 3; r++) { for (c = -2; c < 3; c++) { set(a + r, b + c, Math.max(Math.abs(r), Math.abs(c)) !== 1); } }
    }); });
    var fmt = bch(1 << 3 | mask, 0x537, 10) ^ 0x5412;          /* level L is 01 */
    for (k = 0; k < 15; k++) {
      var on = fmt >> k & 1;
      set(k < 6 ? k : k < 8 ? k + 1 : n - 15 + k, 8, on);
      set(8, k < 8 ? n - 1 - k : k < 9 ? 7 : 14 - k, on);
    }
    set(n - 8, 8, true);
    if (cw.v >= 7) {
      var ver = bch(cw.v, 0x1f25, 12);
      for (k = 0; k < 18; k++) { set(Math.floor(k / 3), n - 11 + k % 3, ver >> k & 1); set(n - 11 + k % 3, Math.floor(k / 3), ver >> k & 1); }
    }
    var bit = 0, up = true;
    for (c = n - 1; c > 0; c -= 2) {
      if (c === 6) { c--; }
      for (k = 0; k < n; k++) {
        r = up ? n - 1 - k : k;
        for (var j = 0; j < 2; j++) {
          if (F[r][c - j]) { continue; }
          var w = cw.words[bit >> 3], dark = w === undefined ? 0 : w >> (7 - bit % 8) & 1;
          M[r][c - j] = dark ^ (MASKS[mask](r, c - j) ? 1 : 0);
          bit++;
        }
      }
      up = !up;
    }
    return M;
  }
  function penalty(M) {
    var n = M.length, p = 0, dark = 0, r, c;
    function line(get) {
      for (var a = 0; a < n; a++) {
        var run = 1, s = String(get(a, 0));
        for (var b = 1; b < n; b++) {
          s += get(a, b);
          if (get(a, b) === get(a, b - 1)) { run++; if (run === 5) { p += 3; } else if (run > 5) { p++; } } else { run = 1; }
        }
        for (var k = 0; k + 11 <= n; k++) { var t = s.substr(k, 11); if (t === "10111010000" || t === "00001011101") { p += 40; } }
      }
    }
    line(function (a, b) { return M[a][b]; }); line(function (a, b) { return M[b][a]; });
    for (r = 0; r < n; r++) { for (c = 0; c < n; c++) {
      dark += M[r][c];
      if (r && c && M[r][c] === M[r - 1][c] && M[r][c] === M[r][c - 1] && M[r][c] === M[r - 1][c - 1]) { p += 3; }
    } }
    return p + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10;
  }
  function make(text) {
    var bytes = unescape(encodeURIComponent(text)).split("").map(function (ch) { return ch.charCodeAt(0); });
    var cw = codewords(bytes), best = null, low = Infinity;
    if (!cw) { return null; }
    for (var m = 0; m < 8; m++) { var M = matrix(cw, m), p = penalty(M); if (p < low) { low = p; best = M; } }
    return best;
  }
  function svg(text, title) {
    var M = make(text);
    if (!M) { return ""; }
    var n = M.length + 8, d = "";
    M.forEach(function (row, r) { row.forEach(function (on, c) { if (on) { d += "M" + (c + 4) + " " + (r + 4) + "h1v1h-1z"; } }); });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + " " + n + '" role="img" shape-rendering="crispEdges"><title>' +
      String(title || "QR code").replace(/&/g, "&amp;").replace(/</g, "&lt;") + '</title><rect width="' + n + '" height="' + n + '" fill="#fff"/><path fill="#000" d="' + d + '"/></svg>';
  }
  window.QRCode = { svg: svg };
})();
