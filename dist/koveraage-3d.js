/*! koveraage 0.1.0: 3D module | Copyright (c) 2026 Mehmet Yilmaz | PolyForm Noncommercial License 1.0.0 | https://github.com/cablepull/koveraage */
/*! koveraage 3D form of the rings view. Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0 */
/* An optional module, loaded when a 3D view is first shown. One meaning: rings are exposure, height is how far the chain holds.
   A link that holds is a solid block. A link that is absent is a wire frame in its place, so a blind spot has a shape. */
(function (root) {
  'use strict';
  var K = root.Koveraage; if (!K) return;
  K.register3D(function (g, scene, cam, H) {
    var C = H.C, cx = cam.w / 2, cy = cam.h / 2 + 70, R = Math.min(cam.w, cam.h * 1.25) / 2.5 * cam.zoom, U = 0.085, B = 0.036;
    var ct = Math.cos(cam.yaw), st = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    function P(x, y, z) { var xr = x * ct - z * st, zr = x * st + z * ct; return { x: cx + xr * R, y: cy - (y * cp - zr * sp) * R, d: y * sp + zr * cp }; }
    function poly(pts, close) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); if (close) g.closePath(); }
    function circle(r, y) { var pts = []; for (var i = 0; i <= 72; i++) { var t = i * Math.PI / 36; pts.push(P(r * Math.cos(t), y, r * Math.sin(t))); } return pts; }
    /* the ground: one band per ring, the outermost the most exposed */
    scene.levels.forEach(function (l, i) {
      poly(circle(l.r, 0), true); g.fillStyle = i % 2 ? '#171411' : '#1d1a16'; g.fill(); g.strokeStyle = C.line; g.lineWidth = 1; g.setLineDash([]); g.stroke();
    });
    var n = scene.levels.length || 1, inner = scene.levels.length ? scene.levels[n - 1].r - 0.66 / n : 0.3;
    poly(circle(Math.max(inner, 0.08), 0), true); g.fillStyle = C.bg; g.fill(); g.setLineDash([3, 3]); g.strokeStyle = C.line; g.stroke(); g.setLineDash([]);
    scene.levels.forEach(function (l, i) { var q = P(-l.r * ct, 0, l.r * st); H.badge(g, q.x, q.y, i + 1); });
    if (scene.centreLabel) { var c0 = P(0, 0, 0); g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText(scene.centreLabel, c0.x, c0.y + Math.max(inner, 0.08) * R * sp + 12); }
    /* the path on the ground, lit where a deployed detection reads the step it leads into */
    scene.segs.forEach(function (s) {
      var a = P(s.a.x, 0, s.a.z), b = P(s.b.x, 0, s.b.z);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineWidth = 2.5; g.strokeStyle = s.seen ? C.yes : C.no; g.setLineDash(s.seen ? [] : [6, 5]); g.stroke(); g.setLineDash([]);
      g.fillStyle = s.seen ? C.yes : C.no; g.font = '10px system-ui,sans-serif'; g.fillText(String(s.n), (a.x + b.x) / 2 + 6, (a.y + b.y) / 2 - 6);
    });
    /* one block per link, drawn far to near */
    var FACES = [[[0, 1, 5, 4], 0, -1], [[1, 2, 6, 5], 1, 0], [[2, 3, 7, 6], 0, 1], [[3, 0, 4, 7], -1, 0]];
    function block(nd, i, state) {
      var y0 = i * U + 0.004, y1 = y0 + U * 0.86, x = nd.x, z = nd.z;
      var v = [P(x - B, y0, z - B), P(x + B, y0, z - B), P(x + B, y0, z + B), P(x - B, y0, z + B), P(x - B, y1, z - B), P(x + B, y1, z - B), P(x + B, y1, z + B), P(x - B, y1, z + B)];
      var top = [v[4], v[5], v[6], v[7]], sides = FACES.filter(function (f) { return (f[1] * st + f[2] * ct) * cp > 0; });
      var col = state === 'yes' ? C.yes : state === 'no' ? C.no : state === 'unknown' ? C.unknown : state === 'disputed' ? C.disputed : C.blocked;
      g.lineJoin = 'round'; g.lineWidth = state === 'blocked' ? 1 : 1.5; g.setLineDash(state === 'unknown' ? [3, 2] : state === 'blocked' ? [1, 3] : []);
      sides.forEach(function (f, k) {
        poly(f[0].map(function (q) { return v[q]; }), true);
        if (state === 'yes') { g.fillStyle = col; g.globalAlpha = k ? 0.62 : 0.8; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#0d2b22'; g.lineWidth = 0.6; g.stroke(); }
        else { if (state === 'disputed') { g.fillStyle = col; g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1; } if (state === 'unknown') { g.fillStyle = col; g.globalAlpha = 0.12; g.fill(); g.globalAlpha = 1; } g.strokeStyle = col; g.stroke(); }
        if (state === 'no') { var q = f[0].map(function (t) { return v[t]; }); g.beginPath(); g.moveTo(q[0].x, q[0].y); g.lineTo(q[2].x, q[2].y); g.moveTo(q[1].x, q[1].y); g.lineTo(q[3].x, q[3].y); g.stroke(); }
      });
      poly(top, true);
      if (state === 'yes') { g.fillStyle = col; g.fill(); g.strokeStyle = '#0d2b22'; g.lineWidth = 0.6; g.stroke(); } else { if (state === 'disputed') { g.fillStyle = col; g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1; } g.strokeStyle = col; g.stroke(); }
      g.setLineDash([]);
      return v;
    }
    scene.nodes.slice().sort(function (a, b) { return P(a.x, 0, a.z).d - P(b.x, 0, b.z).d; }).forEach(function (nd) {
      var base = P(nd.x, 0, nd.z), tip = P(nd.x, 6 * U + 0.02, nd.z);
      g.beginPath(); g.ellipse(base.x, base.y, B * R * 1.9, B * R * 1.9 * sp, 0, 0, 2 * Math.PI);
      if (nd.ghost) { g.strokeStyle = C.no; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); } else { g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); }
      if (nd.sel) { g.beginPath(); g.ellipse(base.x, base.y, B * R * 2.6, B * R * 2.6 * sp, 0, 0, 2 * Math.PI); g.strokeStyle = C.accent; g.lineWidth = 2; g.stroke(); }
      nd.states.forEach(function (state, i) { block(nd, i, state); });
      H.marks(g, tip.x, tip.y - 12, nd.asset); H.label(g, base.x, base.y + B * R * 1.9 * sp + 12, nd.label, nd.sel);
      H.hits.push({ id: nd.id, x: base.x - 22, y: tip.y - 16, w: 44, h: base.y - tip.y + 40 });
    });
  });
})(typeof self !== 'undefined' ? self : this);
