/* The old walled town: city wall and gate tower, the main street, a courtyard house, a temple with its bell,
   the canal and bridges, a data hall full of racks, and everything Ram does there. */
(function () {
  'use strict';
  if (!window.THREE) return;
  var T = THREE, PW = window.PW;
  var clamp = PW.clamp, lerp = PW.lerp, smooth = PW.smooth, damp = PW.damp, M = PW.mat, tint = PW.tint, PI = Math.PI;
  var UP = new T.Vector3(0, 1, 0), XA = new T.Vector3(1, 0, 0);
  var K = {
    brick: 0x8b8d8a, brickDark: 0x6f7170, tile: 0x4a4f52, tileDark: 0x3c4043, plaster: 0xd6ccb8, red: 0x8e3b2e, redDark: 0x6b2b23,
    wood: 0x6b4f3a, woodDark: 0x3f2f26, woodPale: 0x9c7a55, stone: 0x9a968c, stoneDark: 0x77736b, concrete: 0x9d9c96, rust: 0x8a5a3c,
    steel: 0x5b6066, teal: 0x4e746d, gold: 0xc9a04a, straw: 0xc9b17c, earth: 0xb39f84, cabbage: 0xcfe0a8, coal: 0x26262a,
    persimmon: 0xe2742a, bronze: 0x5f6f5c, blue: 0x4a6288, cream: 0xe6dcc6, rack: 0x1d1f22
  };

  PW.buildPlaces = function (c) {
    var B = c.B, rnd = c.rnd, scene = c.scene, pog = c.pog, groundY = c.groundY, col = c.col, blob = c.blob, rod = c.rodBetween, redLantern = c.redLantern, propMesh = c.propMesh;
    var WB = new PW.Builder(), GB = new PW.Builder(), EB = new PW.Builder();        // warm lamps, green LEDs, embers
    var warmMat = new T.MeshBasicMaterial({ color: 0xffffff }), ledMat = new T.MeshBasicMaterial({ color: 0x40ff70 }), emberMat = new T.MeshBasicMaterial({ color: 0xff7a2a });
    var dot = c.glowTex, out = { spots: [], fade: 0, nav: [] };
    function at(b) { return function (l) { return b.clone().multiply(l); }; }
    function Wp(b, x, y, z) { return new T.Vector3(x, y, z).applyMatrix4(b); }
    function bx(w, h, d, m, color, mat, o) {
      o = o || {}; if (mat !== undefined) o.mat = mat; B.add(new T.BoxGeometry(w, h, d), m, color, o);
      if (h <= 0.75 && w >= 1.2 && d >= 1.2) {                     // a slab lying on the ground is something to stand on
        var e = m.elements;
        if (e[5] > 0.999 && Math.abs(Math.hypot(e[0], e[2]) - 1) < 0.02 && Math.hypot(e[12], e[14]) < 180) {
          var top = e[13] + h / 2, g0 = groundY(e[12], e[14]);
          if (top - g0 > 0.03 && top - g0 < 0.8 && e[13] - h / 2 - g0 < 0.12) c.plat(e[12], e[14], w / 2, d / 2, e[0], e[2], top);
        }
      }
    }
    function cy(rt, rb, h, seg, m, color, mat, o) { o = o || {}; if (mat !== undefined) o.mat = mat; B.add(new T.CylinderGeometry(rt, rb, h, seg, 1), m, color, o); }
    function bl(x, y, z, rx, ry, rz, color, mat, yaw) { blob(x, y, z, rx, ry, rz, color, { ws: 9, hs: 6, mat: mat, yaw: yaw || 0 }); }
    function sprite(color, add) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, color: color, opacity: 0, blending: add ? T.AdditiveBlending : T.NormalBlending }));
      scene.add(s);
      return s;
    }
    var gableGeo = (function () { var g = new T.CylinderGeometry(1, 1, 1, 3, 1); g.rotateX(-PI / 2); g.rotateY(PI / 2); g.translate(0, 0.5, 0); g.scale(1, 1 / 1.5, 1 / Math.sqrt(3)); return g; })();
    var puffs = [];                                   // steam, smoke, incense: [sprite, origin, rise, size, alpha, phase, drift]
    function puff(p, n, rise, size, alpha, drift) { for (var i = 0; i < n; i++) puffs.push({ s: sprite(0xffffff), p: p, rise: rise, size: size, a: alpha, o: i / n + rnd(), d: drift || 0.3 }); }

    // ------------------------------------------------------------------ building kit
    function tileRoof(b, w, d, rise, y, o) {
      o = o || {};
      var A = at(b), ov = o.over === undefined ? 0.75 : o.over, half = d / 2 + ov, ang = Math.atan2(rise, half), sl = Math.hypot(rise, half), L = w + 0.6, i;
      [1, -1].forEach(function (s) {
        bx(L, 0.1, sl, A(M(0, y + rise / 2, s * half / 2, s * ang, 0, 0)), K.tileDark, 4);
        for (i = 0; i <= Math.floor((L - 0.2) / 0.37); i++) cy(0.07, 0.07, sl + 0.08, 5, A(M(-L / 2 + 0.12 + i * 0.37, y + rise / 2 + 0.07, s * half / 2, s * ang + PI / 2, 0, 0)), tint(K.tile, rnd, 0.09), 4);
        bx(L, 0.09, 0.12, A(M(0, y - 0.02, s * (half - 0.03))), K.woodDark, 2);
        for (i = 0; i < Math.round(L / 0.74); i++) bx(0.1, 0.1, 0.5, A(M(-L / 2 + 0.3 + i * 0.74, y + 0.06, s * (half - 0.3), s * ang, 0, 0)), K.woodDark, 2);   // rafter tails
        if (o.moss !== 0) for (i = 0; i < 3; i++) {     // lichen and old leaves caught on the tiles
          var q = Wp(b, (rnd() - 0.5) * L * 0.8, y + rise * (0.25 + rnd() * 0.5) + 0.1, 0);
          q = Wp(b, (rnd() - 0.5) * L * 0.8, y + rise * 0.5 + 0.12, s * half * (0.3 + rnd() * 0.4));
          bl(q.x, q.y - rise * 0.0, q.z, 0.3 + rnd() * 0.3, 0.035, 0.22 + rnd() * 0.2, rnd() < 0.5 ? 0x6c7350 : 0x7a6a50, 8, rnd() * 3);
        }
      });
      bx(L + 0.1, 0.22, 0.3, A(M(0, y + rise + 0.07, 0)), K.tileDark, 4);
      cy(0.1, 0.1, L + 0.14, 6, A(M(0, y + rise + 0.22, 0, 0, 0, PI / 2)), K.tile, 4);
      [-1, 1].forEach(function (s) { bx(0.34, 0.4, 0.22, A(M(s * (L / 2 + 0.02), y + rise + 0.24, 0, 0, 0, s * -0.55)), K.tileDark, 4); });
    }
    function gables(b, w, d, rise, y, color, mat, ov) {
      var A = at(b), half = d / 2 + (ov === undefined ? 0.75 : ov), e = rise * (1 - (d / 2) / half);
      [-1, 1].forEach(function (s) {
        bx(0.3, e, d, A(M(s * (w / 2 - 0.15), y + e / 2, 0)), color, mat);
        B.add(gableGeo, A(M(s * (w / 2 - 0.15), y + e, 0, 0, 0, 0, 0.3, rise - e, d)), color, { mat: mat });
      });
    }
    function lattice(b, x, y, z, w, h, glow) {       // a papered window behind a wooden grid
      var A = at(b), i;
      if (glow) WB.add(new T.BoxGeometry(w, h, 0.04), A(M(x, y, z)), 0xffffff); else bx(w, h, 0.04, A(M(x, y, z)), K.cream, 6);
      bx(w + 0.12, 0.08, 0.1, A(M(x, y + h / 2, z + 0.03)), K.woodDark, 2); bx(w + 0.12, 0.08, 0.1, A(M(x, y - h / 2, z + 0.03)), K.woodDark, 2);
      bx(0.08, h + 0.1, 0.1, A(M(x - w / 2, y, z + 0.03)), K.woodDark, 2); bx(0.08, h + 0.1, 0.1, A(M(x + w / 2, y, z + 0.03)), K.woodDark, 2);
      for (i = 1; i < Math.round(w / 0.24); i++) bx(0.03, h, 0.05, A(M(x - w / 2 + i * w / Math.round(w / 0.24), y, z + 0.035)), K.woodDark, 2);
      for (i = 1; i < Math.round(h / 0.3); i++) bx(w, 0.03, 0.05, A(M(x, y - h / 2 + i * h / Math.round(h / 0.3), z + 0.035)), K.woodDark, 2);
    }
    function doors(b, x, z, w, h, color) {
      var A = at(b), i;
      [-1, 1].forEach(function (s) {
        bx(w / 2 - 0.02, h, 0.08, A(M(x + s * w / 4, h / 2 + 0.02, z)), color || K.red, 11);
        for (i = 0; i < 6; i++) B.add(PW.sphereGeo(6, 4), A(M(x + s * (w / 4 - 0.14 + (i % 2) * 0.28), h * (0.3 + Math.floor(i / 2) * 0.2), z + 0.05, 0, 0, 0, 0.03, 0.03, 0.02)), K.gold, { mat: 10 });
        B.add(new T.TorusGeometry(0.06, 0.012, 5, 10), A(M(x + s * 0.1, h * 0.48, z + 0.06)), K.gold, { mat: 10 });
      });
      bx(w + 0.3, 0.16, 0.16, A(M(x, h + 0.1, z)), K.woodDark, 2);
      bx(w + 0.2, 0.12, 0.3, A(M(x, 0.06, z + 0.06)), K.stone, 4);
    }
    var signMats = {};
    function sign(p, yaw, ch, w, h, vertical) {
      var key = ch + (vertical ? 'v' : '');
      var m = new T.Mesh(new T.PlaneGeometry(w, h), signMats[key] || (signMats[key] = new T.MeshLambertMaterial({ map: c.plate(vertical ? 96 : 128, vertical ? 96 * Math.round(h / w) : 128, ch, !!vertical) })));
      m.position.copy(p); m.rotation.y = yaw;
      scene.add(m);
    }
    /* a timber-and-brick building. Local +z is the front. */
    function hall(x, z, yaw, w, d, h, o) {
      o = o || {};
      var p = o.plinth === undefined ? 0.28 : o.plinth, gy = groundY(x, z), b = M(x, gy, z, 0, yaw, 0), A = at(b), rise = o.rise || d * 0.3 + 0.5;
      var wc = o.wall || K.brick, wm = o.wallMat === undefined ? 9 : o.wallMat, i;
      bx(w + 0.9, p, d + 0.9, A(M(0, p / 2, 0)), K.stone, 4);
      bx(w, h, 0.3, A(M(0, p + h / 2, -d / 2 + 0.15)), wc, wm);
      bx(0.3, h, d, A(M(-w / 2 + 0.15, p + h / 2, 0)), wc, wm); bx(0.3, h, d, A(M(w / 2 - 0.15, p + h / 2, 0)), wc, wm);
      if (o.front !== 'open') {
        var n = o.bays || Math.max(2, Math.round(w / 2.4)), bw = (w - 0.3) / n, door = o.door === undefined ? Math.floor(n / 2) : o.door;
        for (i = 0; i <= n; i++) cy(0.13, 0.14, h, 8, A(M(-w / 2 + 0.15 + i * bw, p + h / 2, d / 2 - 0.16)), tint(K.red, rnd, 0.05), 11);
        for (i = 0; i <= n; i++) cy(0.2, 0.22, 0.14, 8, A(M(-w / 2 + 0.15 + i * bw, p + 0.07, d / 2 - 0.16)), K.stone, 4);
        for (i = 0; i < n; i++) {
          var cx = -w / 2 + 0.15 + (i + 0.5) * bw;
          if (i === door) doors(at(b)(M(0, p, 0)), cx, d / 2 - 0.2, Math.min(1.7, bw - 0.5), Math.min(2.1, h - 0.7), o.doorCol);
          else {
            bx(bw - 0.26, 0.85, 0.24, A(M(cx, p + 0.43, d / 2 - 0.2)), wc, wm);
            lattice(b, cx, p + 0.85 + (h - 1.4) / 2, d / 2 - 0.22, bw - 0.4, h - 1.5, o.glow !== 0);
          }
          if (i !== door) continue;
          bx(bw - 0.26, h - Math.min(2.1, h - 0.7) - 0.5, 0.1, A(M(cx, p + h - (h - Math.min(2.1, h - 0.7) - 0.5) / 2 - 0.4, d / 2 - 0.22)), K.woodDark, 2);
        }
        bx(w + 0.1, 0.3, 0.2, A(M(0, p + h - 0.22, d / 2 - 0.14)), tint(K.teal, rnd, 0.05), 11);
        for (i = 0; i < n * 3; i++) bx(0.14, 0.14, 0.34, A(M(-w / 2 + 0.3 + i * (w - 0.6) / (n * 3 - 1), p + h - 0.02, d / 2 + 0.02)), K.woodDark, 2);
      }
      tileRoof(b, w, d, rise, p + h, o);
      gables(b, w, d, rise, p + h, wc, wm);
      if (o.sign) { sign(Wp(b, 0, p + h + 0.1, d / 2 + 0.36), yaw, o.sign, 0.8, 0.8); bx(1.0, 1.0, 0.06, A(M(0, p + h + 0.1, d / 2 + 0.31)), K.woodDark, 2); }
      if (o.lantern !== 0) [-1, 1].forEach(function (s) { var q = Wp(b, s * (w / 2 - 0.5), p + h - 0.62, d / 2 + 0.38); redLantern(q.x, q.y, q.z, 0.8, 0.22); });
      if (o.ac) { bx(0.8, 0.5, 0.3, A(M(o.ac, p + h * 0.7, -d / 2 - 0.16)), 0xcfcabb, 12); cy(0.02, 0.02, h * 0.7, 4, A(M(o.ac + 0.3, p + h * 0.35, -d / 2 - 0.05)), K.steel, 10); }
      if (o.noBlock !== 1) {
        c.blk({ box: true, x: x, z: z, hw: w / 2 + 0.55, hd: d / 2 + 0.75, cs: Math.cos(yaw), sn: Math.sin(yaw), h: p + h + rise + 0.3 });
        var e1 = Wp(b, -(w - d) / 2, 0, 0), e2 = Wp(b, (w - d) / 2, 0, 0); col(e1.x, e1.z, d / 2 + 0.25, e2.x, e2.z);
      }
      return { b: b, top: gy + p + h + rise, p: p };
    }
    function brickWall(x0, z0, x1, z1, h, th) {
      var len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, gy = groundY(mx, mz), A = at(M(mx, gy, mz, 0, yaw, 0));
      th = th || 0.36;
      bx(len, h, th, A(M(0, h / 2, 0)), tint(K.brick, rnd, 0.03), 9);
      bx(len, 0.1, th + 0.3, A(M(0, h + 0.05, 0)), K.tileDark, 4);
      for (var i = 0; i < Math.floor(len / 0.36); i++) cy(0.07, 0.07, th + 0.36, 5, A(M(-len / 2 + 0.18 + i * 0.36, h + 0.14, 0, PI / 2, 0, 0)), tint(K.tile, rnd, 0.08), 4);
      cy(0.09, 0.09, len, 6, A(M(0, h + 0.24, 0, 0, 0, PI / 2)), K.tileDark, 4);
      col(x0, z0, th / 2 + 0.1, x1, z1);
      c.blk({ box: true, x: mx, z: mz, hw: len / 2, hd: th / 2 + 0.2, cs: Math.cos(yaw), sn: Math.sin(yaw), h: h + 0.4 });
    }
    // ------------------------------------------------------------------ props
    function bareTree(x, z, h, o) {
      o = o || {};
      var gy = groundY(x, z), base = new T.Vector3(x, gy, z), lean = (rnd() - 0.5) * 0.12;
      function grow(p, dir, len, r, depth) {
        var e = p.clone().addScaledVector(dir, len);
        rod(B, p, e, r, depth > 2 ? K.woodDark : 0x5a4a3e, { mat: 7, sway: depth < 2 ? 0.25 : 0 });
        if (o.fruit && depth < 2 && rnd() < 0.8) bl(e.x, e.y - 0.07, e.z, 0.075, 0.065, 0.075, tint(K.persimmon, rnd, 0.06), 10);
        if (o.ribbons && depth < 2) bx(0.05, 0.5 + rnd() * 0.3, 0.012, M(e.x, e.y - 0.3, e.z, 0, rnd() * 3, 0), rnd() < 0.8 ? 0xb3322a : K.gold, 6, { sway: 0.6 });
        if (depth <= 0) return;
        var n = depth > 2 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0);
        for (var i = 0; i < n; i++) {
          var a = rnd() * PI * 2, sp = o.poplar ? 0.28 : 0.62;
          var d2 = dir.clone().add(new T.Vector3(Math.cos(a) * sp, o.poplar ? 0.5 : 0.25, Math.sin(a) * sp)).normalize();
          grow(e.clone().addScaledVector(dir, -len * rnd() * 0.3), d2, len * (0.62 + rnd() * 0.16), r * 0.62, depth - 1);
        }
      }
      grow(base, new T.Vector3(lean, 1, lean * 0.5).normalize(), h * 0.42, 0.06 + h * 0.012, o.depth || 4);
      col(x, z, 0.22); c.blk({ x: x, z: z, r: 0.3, h: h * 0.5 });
    }
    function cypress(x, z, s) {
      var gy = groundY(x, z);
      cy(0.1 * s, 0.13 * s, 0.9 * s, 6, M(x, gy + 0.45 * s, z), 0x5a4a3e, 7);
      for (var i = 0; i < 4; i++) bl(x + (rnd() - 0.5) * 0.15 * s, gy + (1.2 + i * 0.75) * s, z + (rnd() - 0.5) * 0.15 * s, (0.62 - i * 0.12) * s, 0.7 * s, (0.62 - i * 0.12) * s, tint(0x3f5540, rnd, 0.1), 8);
      col(x, z, 0.3 * s); c.blk({ x: x, z: z, r: 0.6 * s, h: 4 * s, cone: true });
    }
    function tufts(x0, z0, rx, rz, n) {
      for (var k = 0; k < n; k++) {
        var x = x0 + (rnd() * 2 - 1) * rx, z = z0 + (rnd() * 2 - 1) * rz, gy = groundY(x, z);
        for (var i = 0; i < 4; i++) {
          var a = rnd() * 6.28, h = 0.2 + rnd() * 0.3;
          B.add(new T.ConeGeometry(0.016, h, 3, 1), M(x + Math.cos(a) * 0.05, gy + h * 0.45, z + Math.sin(a) * 0.05, 0.25 + rnd() * 0.5, a, 0), tint(K.straw, rnd, 0.12), { mat: 8, sway: 0.5 });
        }
      }
    }
    function jar(x, z, s, color) { var gy = groundY(x, z); bl(x, gy + 0.3 * s, z, 0.28 * s, 0.32 * s, 0.28 * s, tint(color || 0x5d4336, rnd, 0.08), 10); cy(0.17 * s, 0.2 * s, 0.07 * s, 10, M(x, gy + 0.62 * s, z), 0x4a342a, 10); col(x, z, 0.28 * s); }
    function cabbages(x, z, n) {
      var gy = groundY(x, z);
      for (var i = 0; i < n; i++) { var r = Math.floor(i / 5), k = i % 5; bl(x + (k - 2) * 0.3 + (r % 2) * 0.14, gy + 0.14 + r * 0.24, z + (rnd() - 0.5) * 0.08, 0.2, 0.15, 0.15, tint(i % 3 ? K.cabbage : 0xa9c47c, rnd, 0.08), 0, PI / 2); }
      col(x - 0.5, z, 0.3, x + 0.5, z);
    }
    function coalStack(x, z, yaw) {
      var gy = groundY(x, z), A = at(M(x, gy, z, 0, yaw, 0));
      for (var i = 0; i < 24; i++) cy(0.085, 0.085, 0.1, 8, A(M((i % 4) * 0.18 - 0.27, 0.05 + Math.floor(i / 8) * 0.105, (Math.floor(i / 4) % 2) * 0.18)), K.coal, 1);
      col(x, z, 0.4);
    }
    function stool(x, z, color) { var gy = groundY(x, z); bx(0.34, 0.05, 0.34, M(x, gy + 0.3, z), color || K.woodPale, 2); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { bx(0.04, 0.3, 0.04, M(x + q[0] * 0.13, gy + 0.15, z + q[1] * 0.13), color || K.wood, 2); }); }
    function bike(x, z, yaw) {
      var gy = groundY(x, z), b = M(x, gy, z, 0, yaw, 0.08), A = at(b), R = 0.34;
      [-0.55, 0.55].forEach(function (wz) { B.add(new T.TorusGeometry(R - 0.03, 0.028, 5, 18), A(M(0, R, wz, 0, PI / 2, 0)), 0x2c2d30, { mat: 10 }); for (var k = 0; k < 4; k++) cy(0.005, 0.005, R * 1.8, 3, A(M(0, R, wz, k * PI / 4, 0, 0)), 0xa9acb0, 10); });
      var pr = [[0, R, -0.55], [0, 0.3, -0.08], [0, 0.86, -0.3], [0, 0.9, 0.34], [0, R, 0.55], [0, 1.05, 0.28]].map(function (q) { return Wp(b, q[0], q[1], q[2]); });
      [[0, 1], [1, 2], [2, 0], [1, 3], [2, 3], [3, 4], [3, 5]].forEach(function (e) { rod(B, pr[e[0]], pr[e[1]], 0.022, 0x35403c, { mat: 11 }); });
      rod(B, Wp(b, -0.28, 1.05, 0.25), Wp(b, 0.28, 1.05, 0.25), 0.018, 0xa9acb0, { mat: 10 });
      var se = Wp(b, 0, 0.92, -0.34); bl(se.x, se.y, se.z, 0.17, 0.045, 0.1, 0x3a2c24, 6, yaw + PI / 2);
      bx(0.34, 0.03, 0.36, A(M(0, 0.74, -0.62)), K.steel, 11);
      col(x, z, 0.5);
    }
    function trike(x, z, yaw, load) {
      var gy = groundY(x, z), b = M(x, gy, z, 0, yaw, 0), A = at(b);
      bx(1.0, 0.06, 1.3, A(M(0, 0.46, -0.35)), K.rust, 11);
      [-0.5, 0.5].forEach(function (s) { bx(0.04, 0.3, 1.3, A(M(s, 0.62, -0.35)), 0x3f6a78, 11); B.add(new T.TorusGeometry(0.28, 0.035, 5, 16), A(M(s * 1.08, 0.31, -0.5, 0, PI / 2, 0)), 0x2c2d30, { mat: 10 }); });
      bx(1.0, 0.3, 0.04, A(M(0, 0.62, -1.0)), 0x3f6a78, 11);
      B.add(new T.TorusGeometry(0.28, 0.035, 5, 16), A(M(0, 0.31, 0.95, 0, PI / 2, 0)), 0x2c2d30, { mat: 10 });
      rod(B, Wp(b, 0, 0.46, 0.3), Wp(b, 0, 0.95, 0.8), 0.025, 0x3f6a78, { mat: 11 }); rod(B, Wp(b, 0, 0.95, 0.8), Wp(b, 0, 0.31, 0.95), 0.022, 0x3f6a78, { mat: 11 });
      rod(B, Wp(b, -0.3, 1.02, 0.74), Wp(b, 0.3, 1.02, 0.74), 0.018, 0xa9acb0, { mat: 10 });
      var s2 = Wp(b, 0, 0.82, 0.25); bl(s2.x, s2.y, s2.z, 0.16, 0.05, 0.12, 0x3a2c24, 6, yaw);
      if (load === 'sacks') [[-0.2, -0.2], [0.22, -0.4], [0, -0.75], [0.05, -0.45]].forEach(function (q, i) { var p = Wp(b, q[0], 0.62 + (i === 3 ? 0.28 : 0), q[1]); bl(p.x, p.y, p.z, 0.28, 0.17, 0.22, tint(0xc8b994, rnd, 0.06), 6, yaw + i); });
      var e1 = Wp(b, 0, 0, -0.7), e2 = Wp(b, 0, 0, 0.7); col(e1.x, e1.z, 0.6, e2.x, e2.z);
      return b;
    }
    function lampPost(x, z, yaw) {
      var gy = groundY(x, z), b = M(x, gy, z, 0, yaw, 0), A = at(b);
      cy(0.055, 0.08, 3.6, 6, A(M(0, 1.8, 0)), 0x4a4f4a, 11); rod(B, Wp(b, 0, 3.5, 0), Wp(b, 0.7, 3.75, 0), 0.03, 0x4a4f4a, { mat: 11 });
      B.add(new T.ConeGeometry(0.2, 0.14, 8, 1, true), A(M(0.7, 3.74, 0)), 0x3a3f3c, { mat: 11 });
      WB.add(PW.sphereGeo(8, 6), A(M(0.7, 3.64, 0, 0, 0, 0, 0.09, 0.09, 0.09)), 0xffffff);
      col(x, z, 0.12);
    }
    function pole(x, z, h) {
      var gy = groundY(x, z);
      cy(0.07, 0.1, h, 6, M(x, gy + h / 2, z), 0x6a5a4a, 2); bx(1.5, 0.08, 0.08, M(x, gy + h - 0.3, z), 0x5a4a3e, 2); bx(1.1, 0.07, 0.07, M(x, gy + h - 0.75, z), 0x5a4a3e, 2);
      [-0.6, 0, 0.6].forEach(function (d) { cy(0.03, 0.04, 0.1, 5, M(x + d, gy + h - 0.2, z), 0xd8d2c0, 10); });
      col(x, z, 0.14);
      return new T.Vector3(x, gy + h - 0.25, z);
    }
    function wire(a, b2, sag, n, off) {
      var prev = null;
      for (var i = 0; i <= (n || 6); i++) {
        var k = i / (n || 6), p = new T.Vector3().lerpVectors(a, b2, k); p.y -= sag * (1 - (2 * k - 1) * (2 * k - 1)); p.x += off || 0;
        if (prev) rod(B, prev, p, 0.008, 0x1e1e20, { mat: 10 });
        prev = p;
      }
    }

    // =================================================================== the city wall
    var WZ = c.WALL_Z;
    (function () {
      var i, s;
      [-1, 1].forEach(function (sd) {
        var x0 = sd * 4.6, x1 = sd * (c.WALL_X + 2.1), len = Math.abs(x1 - x0), mx = (x0 + x1) / 2;
        bx(len, 5.6, 4.2, M(mx, 2.8, WZ), K.brick, 9); bx(len, 1.2, 4.9, M(mx, 0.6, WZ), K.brickDark, 9);
        bx(len, 0.25, 4.7, M(mx, 5.7, WZ), K.stoneDark, 4);
        for (i = 0; i < Math.floor(len / 1.5); i++) [-1, 1].forEach(function (f) { bx(0.85, 0.8, 0.4, M(x0 + sd * (0.6 + i * 1.5), 6.2, WZ + f * 2.1), tint(K.brick, rnd, 0.05), 9); });
        for (i = 0; i < 14; i++) { var px = x0 + sd * rnd() * len, py = 0.6 + rnd() * 4.2; bx(0.6 + rnd() * 1.6, 0.4 + rnd() * 1.1, 0.06, M(px, py, WZ + 2.12), rnd() < 0.5 ? 0x77796f : 0x9c9a90, 3); }   // patched repairs, stains
        for (i = 0; i < 9; i++) tufts(x0 + sd * rnd() * len, WZ + 2.5, 0.8, 0.25, 3);
        col(x0 + sd * 2.2, WZ, 2.3, x1, WZ);
      });
      c.blk({ box: true, x: -32.3, z: WZ, hw: 27.9, hd: 2.4, cs: 1, sn: 0, h: 6.7 }); c.blk({ box: true, x: 32.3, z: WZ, hw: 27.9, hd: 2.4, cs: 1, sn: 0, h: 6.7 });
      out.wallKit = true;
      // gate block and tunnel
      [-1, 1].forEach(function (sd) { bx(2.9, 7.0, 6.4, M(sd * 3.25, 3.5, WZ), K.brick, 9); bx(3.1, 1.3, 6.7, M(sd * 3.3, 0.65, WZ), K.brickDark, 9); col(sd * 3.3, WZ - 2.4, 1.45, sd * 3.3, WZ + 2.4); });
      bx(9.4, 2.7, 6.4, M(0, 5.65, WZ), K.brick, 9);
      for (i = 0; i < 9; i++) { var a = PI * i / 8; [-1, 1].forEach(function (f) { bx(0.5, 0.42, 0.22, M(Math.cos(a) * 2.05, 2.5 + Math.sin(a) * 1.9, WZ + f * 3.22, 0, 0, a + PI / 2), K.stone, 4); }); }
      bx(3.6, 2.6, 0.3, M(0, 3.0, WZ), 0x1a1614, 10);                                     // dark of the tunnel vault
      [-1, 1].forEach(function (sd) { var bq = M(sd * 1.75, 0, WZ + 2.4, 0, sd * 1.1, 0); doors(bq, sd * 0.75, 0, 1.6, 3.6, K.redDark); });
      bx(9.8, 0.3, 6.9, M(0, 7.15, WZ), K.stoneDark, 4);
      for (i = 0; i < 7; i++) [-1, 1].forEach(function (f) { bx(0.85, 0.8, 0.4, M(-4.5 + i * 1.5, 7.7, WZ + f * 3.25), K.brick, 9); });
      c.blk({ box: true, x: 0, z: WZ, hw: 5, hd: 3.6, cs: 1, sn: 0, h: 14 });
      // the gate tower: two tiers under grey tiles
      var b1 = M(0, 7.3, WZ, 0, 0, 0), A1 = at(b1);
      for (i = 0; i < 6; i++) [-1, 1].forEach(function (f) { cy(0.17, 0.18, 2.6, 8, A1(M(-3.6 + i * 1.44, 1.3, f * 2.0)), K.red, 11); });
      bx(6.4, 2.3, 3.2, A1(M(0, 1.15, 0)), K.redDark, 11);
      for (i = 0; i < 4; i++) lattice(b1, -2.4 + i * 1.6, 1.3, 1.62, 1.1, 1.3, true);
      bx(7.8, 0.34, 4.6, A1(M(0, 2.75, 0)), K.teal, 11);
      c.eaveRoof(0, 7.3 + 2.9, WZ, 0, 10.4, 7.0, 1.3);
      bx(5.6, 1.5, 2.8, A1(M(0, 4.7, 0)), K.redDark, 11);
      for (i = 0; i < 5; i++) [-1, 1].forEach(function (f) { cy(0.14, 0.15, 1.6, 8, A1(M(-2.8 + i * 1.4, 4.7, f * 1.5)), K.red, 11); });
      bx(6.2, 0.3, 3.6, A1(M(0, 5.55, 0)), K.teal, 11);
      c.eaveRoof(0, 7.3 + 5.7, WZ, 0, 8.4, 5.6, 1.7);
      sign(new T.Vector3(0, 7.3 + 4.0, WZ + 3.6), 0, '永安', 0.9, 1.7, true); bx(1.1, 1.9, 0.08, M(0, 11.3, WZ + 3.54), K.blue, 11);
      [-1, 1].forEach(function (sd) { redLantern(sd * 2.6, 7.3 + 2.0, WZ + 3.3, 1.3, 0.4); redLantern(sd * 2.6, 3.4, WZ + 3.5, 1.1, 0.3); });
    })();

    // south, east and west walls, their gates, the water gates and the corner towers
    (function () {
      var WX = c.WALL_X, ZS = c.WALL_S, GZ = c.GATE_Z, i;
      function run(horizontal, cst, a, b) {            // a plain stretch of wall between two points along one axis
        var len = b - a, mid = (a + b) / 2;
        function P(u, y, v, w, h, d, color, mat) { if (horizontal) bx(w, h, d, M(u, y, cst + v), color, mat); else bx(d, h, w, M(cst + v, y, u), color, mat); }
        P(mid, 2.8, 0, len, 5.6, 4.2, K.brick, 9); P(mid, 0.6, 0, len, 1.2, 4.9, K.brickDark, 9); P(mid, 5.7, 0, len, 0.25, 4.7, K.stoneDark, 4);
        for (i = 0; i < Math.floor(len / 1.5); i++) [-1, 1].forEach(function (f) { P(a + 0.6 + i * 1.5, 6.2, f * 2.1, 0.85, 0.8, 0.4, K.brick, 9); });
        for (i = 0; i < len / 5; i++) P(a + rnd() * len, 0.8 + rnd() * 4, (rnd() < 0.5 ? -1 : 1) * 2.13, 0.6 + rnd() * 1.8, 0.4 + rnd() * 1.2, 0.06, rnd() < 0.5 ? 0x77796f : 0x9c9a90, 3);
        if (horizontal) { col(a, cst, 2.3, b, cst); c.blk({ box: true, x: mid, z: cst, hw: len / 2, hd: 2.4, cs: 1, sn: 0, h: 6.7 }); }
        else { col(cst, a, 2.3, cst, b); c.blk({ box: true, x: cst, z: mid, hw: 2.4, hd: len / 2, cs: 1, sn: 0, h: 6.7 }); }
      }
      function gate(horizontal, cst, at2, water) {     // an arch through the wall with a small tower over it
        var hw = water ? 4.2 : 2.0;
        [-1, 1].forEach(function (sd) {
          if (horizontal) { bx(2.6, 7.0, 6.0, M(at2 + sd * (hw + 1.3), 3.5, cst), K.brick, 9); col(at2 + sd * (hw + 1.3), cst - 2.2, 1.4, at2 + sd * (hw + 1.3), cst + 2.2); }
          else { bx(6.0, 7.0, 2.6, M(cst, 3.5, at2 + sd * (hw + 1.3)), K.brick, 9); col(cst - 2.2, at2 + sd * (hw + 1.3), 1.4, cst + 2.2, at2 + sd * (hw + 1.3)); }
        });
        var top = water ? 3.4 : 3.9;
        if (horizontal) { bx(hw * 2 + 0.2, 7.0 - top, 6.0, M(at2, top + (7 - top) / 2, cst), K.brick, 9); bx(hw * 2, 2.6, 0.3, M(at2, top - 1.4, cst), 0x1a1614, 10); }
        else { bx(6.0, 7.0 - top, hw * 2 + 0.2, M(cst, top + (7 - top) / 2, at2), K.brick, 9); bx(0.3, 2.6, hw * 2, M(cst, top - 1.4, at2), 0x1a1614, 10); }
        var tx = horizontal ? at2 : cst, tz = horizontal ? cst : at2, yaw = horizontal ? 0 : PI / 2;
        bx(horizontal ? hw * 2 + 5.4 : 6.6, 0.3, horizontal ? 6.6 : hw * 2 + 5.4, M(tx, 7.15, tz), K.stoneDark, 4);
        if (!water) {
          bx(horizontal ? 5.4 : 3.0, 2.2, horizontal ? 3.0 : 5.4, M(tx, 8.4, tz), K.redDark, 11);
          for (i = 0; i < 4; i++) cy(0.15, 0.16, 2.4, 8, M(tx + (horizontal ? -2.7 + i * 1.8 : (i < 2 ? -1.7 : 1.7)), 8.5, tz + (horizontal ? (i % 2 ? 1.7 : -1.7) : -2.7 + (i % 2) * 5.4)), K.red, 11);
          c.eaveRoof(tx, 9.7, tz, yaw, 8.6, 5.8, 1.5);
          [-1, 1].forEach(function (f) { if (horizontal) redLantern(tx + f * 2.4, 3.3, tz - 3.2, 1.1, 0.3); else redLantern(tx + (tx > 0 ? -3.2 : 3.2), 3.3, tz + f * 2.4, 1.1, 0.3); });
        }
        c.blk({ box: true, x: tx, z: tz, hw: horizontal ? hw + 2.7 : 3.2, hd: horizontal ? 3.2 : hw + 2.7, cs: 1, sn: 0, h: water ? 7.6 : 11.6 });
      }
      run(true, ZS, -WX - 2.1, -4.7); run(true, ZS, 4.7, WX + 2.1); gate(true, ZS, 0, false);
      [-1, 1].forEach(function (sd) {
        var x = sd * WX;
        run(false, x, WZ + 2.1, GZ - 4.7); run(false, x, GZ + 4.7, c.CANAL.z - 6.9); run(false, x, c.CANAL.z + 6.9, ZS - 2.1);
        gate(false, x, GZ, false); gate(false, x, c.CANAL.z, true);
        [WZ, ZS].forEach(function (z) {                                              // corner towers
          bx(7.4, 8.0, 7.4, M(x, 4.0, z), K.brick, 9); bx(7.8, 1.3, 7.8, M(x, 0.65, z), K.brickDark, 9);
          bx(4.6, 2.2, 4.6, M(x, 9.1, z), K.redDark, 11); c.eaveRoof(x, 10.2, z, 0, 7.6, 7.6, 1.8);
          col(x, z, 4.4); c.blk({ box: true, x: x, z: z, hw: 4.2, hd: 4.2, cs: 1, sn: 0, h: 12.4 });
        });
      });
    })();

    // ================================================================= the main street
    (function () {
      var i, j;
      for (i = 0; i < 34; i++) {                                  // worn paving, some slabs sunk or cracked
        var z = -26.2 + i * 2.0;
        if (Math.abs(z - c.CANAL.z) < c.CANAL.w + 2.4) continue;
        for (j = 0; j < 3; j++) bx(1.56, 0.12, 1.95, M(-1.62 + j * 1.62 + (rnd() - 0.5) * 0.03, groundY(0, z) - 0.02 + rnd() * 0.03, z, (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.03), tint(0x8f8c84, rnd, 0.08), 4);
      }
      var shops = [
        [-5.9, -16.4, PI / 2, 7.2, 4.8, 3.0, '茶'], [-5.9, -8.4, PI / 2, 7.0, 4.8, 3.3, '米'], [-5.9, 3.6, PI / 2, 7.4, 4.8, 3.2, '布'], [-5.9, 9.6, PI / 2, 4.0, 4.6, 2.9, 0],
        [5.9, -15.6, -PI / 2, 7.0, 4.8, 3.2, '药'], [5.9, -7.6, -PI / 2, 7.2, 4.8, 3.0, '酒'], [5.9, 0.0, -PI / 2, 6.4, 4.8, 3.4, '面'],
        [-5.9, 23.4, PI / 2, 7.0, 4.8, 3.1, '书'], [-5.9, 31.4, PI / 2, 7.4, 4.8, 3.3, 0], [5.9, 36.0, -PI / 2, 7.0, 4.8, 3.0, '油']
      ];
      shops.forEach(function (s, k) { hall(s[0], s[1], s[2], s[3], s[4], s[5], { sign: s[6] || undefined, ac: k % 2 ? 1.4 : -1.6, wall: k % 3 === 1 ? K.plaster : K.brick, wallMat: k % 3 === 1 ? 3 : 9 }); });
      out.roofShop = { x: -5.9, z: 3.6, top: groundY(-5.9, 3.6) + 0.28 + 3.2 + (4.8 * 0.3 + 0.5) };
      // things left out in the street
      bike(-3.0, -12.2, 0.3); bike(3.1, -3.6, 2.8); bike(-3.1, 6.2, 0.2);
      trike(3.2, -11.6, 0.1, 'sacks');
      [[-3.0, -19.4], [3.1, -18.6], [-3.1, 0.8], [3.0, 3.4], [-3.1, 26.6], [3.0, 33]].forEach(function (p, k) { jar(p[0], p[1], 0.9 + (k % 3) * 0.15); });
      stool(-3.0, -6.2); stool(-3.3, -5.6, K.rust); stool(3.2, -9.4);
      coalStack(3.2, -5.6, 0.2); coalStack(-3.2, -10.4, 1.4); cabbages(-3.25, -14.6, 14); cabbages(3.3, 1.6, 9);
      [[-2.9, -21.6, 0], [2.9, -13.2, PI], [-2.9, 0.2, 0], [2.9, 3.9, PI], [-2.9, 21.2, 0], [2.9, 29.6, PI]].forEach(function (p) { lampPost(p[0], p[1], p[2]); });
      // poles and a mess of wires
      var tops = [[-3.4, -24.5], [3.5, -10.2], [-3.5, 0.2], [3.7, 11.8], [-3.5, 20.6], [3.4, 34]].map(function (p) { return pole(p[0], p[1], 6.2); });
      for (i = 0; i < tops.length - 1; i++) for (j = 0; j < 4; j++) wire(tops[i].clone().add(new T.Vector3((j - 1.5) * 0.35, -(j % 2) * 0.45, 0)), tops[i + 1].clone().add(new T.Vector3((j - 1.5) * 0.35, -(j % 2) * 0.45, 0)), 0.35 + j * 0.12, 6);
      // lantern strings across the street
      [-20, -12, -4, 4].forEach(function (z, k) {
        var a = new T.Vector3(-3.3, 4.3, z), b2 = new T.Vector3(3.3, 4.3, z + 1.5), prev = null;
        for (i = 0; i <= 6; i++) { var kk = i / 6, p = new T.Vector3().lerpVectors(a, b2, kk); p.y -= 0.55 * (1 - (2 * kk - 1) * (2 * kk - 1)); if (prev) rod(B, prev, p, 0.01, 0x1e1e20, { mat: 10 }); if (i > 0 && i < 6) redLantern(p.x, p.y - 0.16, p.z, 0.72); prev = p; }
      });
      // faded banners
      [[-3.35, -17.8, 0xa53a30], [3.35, -6.4, 0xc9a04a], [-3.35, 2.2, 0x4a6288], [3.35, 1.2, 0xa53a30]].forEach(function (f) { bx(0.04, 1.7, 0.5, M(f[0], 3.0, f[1]), f[2], 6, { sway: 0.15 }); rod(B, new T.Vector3(f[0] + (f[0] < 0 ? -0.5 : 0.5), 3.9, f[1]), new T.Vector3(f[0], 3.9, f[1]), 0.015, K.woodDark, { mat: 2 }); });
    })();

    // =============================================================== the courtyard house
    var CY = { x: -17.5, z: -12 };
    (function () {
      hall(CY.x, CY.z - 6.4, 0, 9.6, 3.8, 3.1, { rise: 1.8, wall: K.brick });
      hall(CY.x + 6.4, CY.z + 0.6, -PI / 2, 7.4, 3.4, 2.7, { wall: K.brick, lantern: 0, ac: 1.2 });
      hall(CY.x - 6.4, CY.z + 0.6, PI / 2, 7.4, 3.4, 2.7, { wall: K.plaster, wallMat: 3, lantern: 0 });
      brickWall(CY.x - 8.2, CY.z + 7.2, CY.x - 1.3, CY.z + 7.2, 2.6); brickWall(CY.x + 1.3, CY.z + 7.2, CY.x + 8.2, CY.z + 7.2, 2.6);
      var gb = M(CY.x, groundY(CY.x, CY.z + 7.2), CY.z + 7.2, 0, 0, 0);
      [-1.25, 1.25].forEach(function (dx) { bx(0.4, 3.0, 0.6, at(gb)(M(dx, 1.5, 0)), K.brick, 9); });
      tileRoof(gb, 2.9, 0.9, 0.6, 3.0, { over: 0.45, moss: 0 }); bx(2.6, 0.3, 0.3, at(gb)(M(0, 2.8, 0)), K.teal, 11);
      [-1, 1].forEach(function (s) { bx(0.9, 2.3, 0.08, at(gb)(M(s * 1.0, 1.17, 0.5, 0, s * -1.25, 0)), K.redDark, 11); sign(Wp(gb, s * 1.25, 1.6, 0.33), 0, s < 0 ? '平安喜乐' : '万事如意', 0.28, 1.5, true); });
      redLantern(CY.x - 1.7, 2.5, CY.z + 7.6, 0.8, 0.2); redLantern(CY.x + 1.7, 2.5, CY.z + 7.6, 0.8, 0.2);
      // brick floor
      for (var i = 0; i < 6; i++) for (var j = 0; j < 7; j++) bx(1.48, 0.08, 1.48, M(CY.x - 3.75 + i * 1.5, groundY(CY.x, CY.z) + 0.0 + rnd() * 0.02, CY.z - 3.6 + j * 1.5), tint(0x7d7f7c, rnd, 0.07), 9);
      bareTree(CY.x - 2.6, CY.z - 2.2, 4.6, { fruit: 1, depth: 4 });
      cabbages(CY.x + 3.6, CY.z - 3.6, 19); coalStack(CY.x + 3.9, CY.z + 2.6, 0.1); coalStack(CY.x + 3.9, CY.z + 3.5, 0.0);
      jar(CY.x - 3.9, CY.z + 4.4, 1.5, 0x4d5a52); jar(CY.x - 3.9, CY.z + 5.6, 1.0);
      bike(CY.x - 3.9, CY.z + 1.8, 0.1);
      // the stove with its kettle
      var sx = CY.x + 1.3, sz = CY.z - 2.4, gy = groundY(sx, sz);
      cy(0.22, 0.25, 0.55, 10, M(sx, gy + 0.28, sz), K.rust, 11); cy(0.05, 0.05, 1.5, 6, M(sx + 0.16, gy + 1.2, sz - 0.1), K.steel, 11);
      EB.add(new T.BoxGeometry(0.14, 0.1, 0.03), M(sx, gy + 0.2, sz + 0.25), 0xffffff);
      bl(sx, gy + 0.7, sz, 0.15, 0.13, 0.15, 0x8f9498, 10); rod(B, new T.Vector3(sx + 0.13, gy + 0.72, sz), new T.Vector3(sx + 0.27, gy + 0.82, sz), 0.02, 0x8f9498, { mat: 10 });
      puff(new T.Vector3(sx + 0.28, gy + 0.86, sz), 3, 0.8, 0.3, 0.3); col(sx, sz, 0.3);
      // washing line and quilts
      var p0 = new T.Vector3(CY.x - 3.4, 2.1, CY.z + 5.9), p1 = new T.Vector3(CY.x + 3.2, 2.1, CY.z + 5.4);
      rod(B, p0, p1, 0.008, 0x2a2a2a, { mat: 10 });
      [[0.2, 0xa53a30, 1.3, 1.2], [0.5, 0xd9cfbc, 1.2, 0.9], [0.78, 0x4a6288, 1.1, 1.1]].forEach(function (q) { var p = new T.Vector3().lerpVectors(p0, p1, q[0]); bx(q[2], q[3], 0.05, M(p.x, p.y - q[3] / 2, p.z, 0, 0.08, 0), q[1], 6, { sway: 0.2 }); });
      // a bamboo chair, a radio on a stool, a broom
      stool(CY.x + 2.5, CY.z - 0.2); bx(0.26, 0.17, 0.1, M(CY.x + 2.5, groundY(CY.x, CY.z) + 0.41, CY.z - 0.2, 0, 0.5, 0), 0x6a2f28, 10);
      rod(B, new T.Vector3(CY.x - 4.2, 0, CY.z - 3.9), new T.Vector3(CY.x - 4.35, 1.5, CY.z - 4.3), 0.018, K.woodPale, { mat: 2 });
      // the straw mat he naps on
      bx(1.5, 0.04, 1.1, M(CY.x + 0.2, groundY(CY.x, CY.z) + 0.07, CY.z - 0.3, 0, 0.3, 0), K.straw, 5);
      for (i = 0; i < 7; i++) { var q = new T.Vector3(CY.x - 4.3 + (i % 2) * 0.05, 2.4 - i * 0.09, CY.z - 4.25); bl(q.x, q.y, q.z, 0.05, 0.065, 0.05, i % 2 ? 0xc8281e : 0xe7b63a, 0); }
    })();

    // ====================================================================== the temple
    var TP = { x: 20, z: -18 }, BELL = { x: 12.6, z: -9.4 };
    var bellMesh;
    (function () {
      var i, gy = groundY(TP.x, TP.z);
      hall(TP.x, TP.z, 0, 12.4, 6.0, 3.9, { plinth: 0.9, rise: 2.7, bays: 5, wall: K.red, wallMat: 11, doorCol: K.redDark, sign: '寺' });
      for (i = 0; i < 4; i++) bx(4.4 - i * 0.0, 0.225, 0.42, M(TP.x, gy + 0.11 + i * 0.225, TP.z + 4.9 - i * 0.42), K.stone, 4);
      brickWall(9.6, -3.0, 18.3, -3.0, 2.5); brickWall(21.7, -3.0, 30.4, -3.0, 2.5); brickWall(30.4, -3.0, 30.4, -22, 2.5); brickWall(9.6, -3.0, 9.6, -12.4, 2.5);
      // temple gate
      [-1.7, 1.7].forEach(function (dx) { cy(0.17, 0.19, 3.6, 8, M(TP.x + dx, 1.8, -3.0), K.red, 11); bx(0.5, 0.4, 0.5, M(TP.x + dx, 0.2, -3.0), K.stone, 4); col(TP.x + dx, -3.0, 0.3); });
      bx(4.4, 0.3, 0.3, M(TP.x, 3.3, -3.0), K.teal, 11); bx(4.0, 0.25, 0.25, M(TP.x, 2.7, -3.0), K.red, 11);
      c.eaveRoof(TP.x, 3.6, -3.0, 0, 5.6, 1.6, 0.8);
      sign(new T.Vector3(TP.x, 3.0, -2.83), 0, '静', 0.5, 0.5); sign(new T.Vector3(TP.x, 3.0, -3.17), PI, '静', 0.5, 0.5);
      // stone lions
      [-1, 1].forEach(function (s) {
        var lx = TP.x + s * 2.8, lz = -1.9;
        bx(0.8, 0.6, 0.8, M(lx, 0.3, lz), K.stoneDark, 4); bl(lx, 0.95, lz, 0.3, 0.36, 0.34, K.stone, 4); bl(lx, 1.42, lz + 0.12, 0.25, 0.24, 0.24, K.stone, 4);
        bl(lx, 1.44, lz - 0.02, 0.3, 0.28, 0.2, K.stoneDark, 4); bl(lx - 0.14, 0.75, lz + 0.3, 0.09, 0.2, 0.1, K.stone, 4); bl(lx + 0.14, 0.75, lz + 0.3, 0.09, 0.2, 0.1, K.stone, 4);
        col(lx, lz, 0.5);
      });
      // the incense burner
      var bx0 = TP.x, bz0 = -11.2;
      bx(1.5, 0.3, 1.5, M(bx0, 0.15, bz0), K.stone, 4);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { cy(0.07, 0.05, 0.5, 6, M(bx0 + q[0] * 0.33, 0.55, bz0 + q[1] * 0.33, q[1] * 0.2, 0, -q[0] * 0.2), K.bronze, 10); });
      bl(bx0, 1.05, bz0, 0.58, 0.42, 0.58, K.bronze, 10); cy(0.56, 0.5, 0.12, 14, M(bx0, 1.36, bz0), 0x4c5a4a, 10); cy(0.5, 0.5, 0.03, 14, M(bx0, 1.41, bz0), 0xb5ab98, 1);
      for (i = 0; i < 9; i++) { var a = rnd() * 6.28, r = rnd() * 0.36; cy(0.006, 0.006, 0.4, 3, M(bx0 + Math.cos(a) * r, 1.6, bz0 + Math.sin(a) * r, (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3), 0x8a3a2a, 2); EB.add(PW.sphereGeo(5, 4), M(bx0 + Math.cos(a) * r, 1.8, bz0 + Math.sin(a) * r, 0, 0, 0, 0.012, 0.012, 0.012), 0xffffff); }
      puff(new T.Vector3(bx0, 1.85, bz0), 5, 2.6, 0.5, 0.22, 0.5); col(bx0, bz0, 0.85);
      // bell pavilion
      var gb = groundY(BELL.x, BELL.z);
      bx(3.4, 0.3, 3.4, M(BELL.x, gb + 0.15, BELL.z), K.stone, 4);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { cy(0.13, 0.14, 3.7, 8, M(BELL.x + q[0] * 1.35, gb + 2.15, BELL.z + q[1] * 1.35), K.red, 11); col(BELL.x + q[0] * 1.35, BELL.z + q[1] * 1.35, 0.2); });
      [[0, 1.35, 0], [0, -1.35, 0], [1.35, 0, PI / 2], [-1.35, 0, PI / 2]].forEach(function (q) { bx(3.0, 0.22, 0.18, M(BELL.x + q[0], gb + 3.85, BELL.z + q[1], 0, q[2], 0), K.teal, 11); });
      bx(0.2, 0.2, 3.0, M(BELL.x, gb + 3.75, BELL.z), K.woodDark, 2);
      c.eaveRoof(BELL.x, gb + 4.0, BELL.z, 0, 4.6, 4.6, 1.5);
      var bb = new PW.Builder();
      var pts = [[0.001, 0.0], [0.16, 0.0], [0.3, -0.1], [0.4, -0.35], [0.45, -0.75], [0.5, -0.98], [0.56, -1.08], [0.5, -1.08], [0.42, -0.8], [0.001, -0.3]].map(function (q) { return new T.Vector2(q[0], q[1]); });
      bb.add(new T.LatheGeometry(pts, 20), M(0, -0.5, 0), K.bronze, { mat: 10 });
      [-0.45, -0.85, -1.4].forEach(function (y, k) { bb.add(new T.TorusGeometry(0.3 + k * 0.1 + (k === 2 ? 0.02 : 0), 0.02, 5, 20), M(0, y, 0, PI / 2, 0, 0), 0x738470, { mat: 10 }); });
      bb.add(new T.TorusGeometry(0.1, 0.03, 5, 10), M(0, -0.38, 0), 0x4c5a4a, { mat: 10 });
      bb.add(new T.CylinderGeometry(0.012, 0.012, 0.42, 4), M(0, -0.2, 0), 0x2a2a2a, { mat: 10 });
      bellMesh = propMesh(bb);
      bellMesh.position.set(BELL.x, gb + 3.55, BELL.z); scene.add(bellMesh);
      cypress(27.6, -6.2, 1.2); cypress(12.2, -20.2, 1.4); cypress(28.2, -20.4, 1.5);
      bareTree(26.4, -10.6, 5.2, { ribbons: 1, depth: 4 });
      stool(15.6, -13.2); jar(28.6, -14.6, 1.4, 0x4d5a52);
      // a drum on a stand
      cy(0.5, 0.5, 0.5, 14, M(27.2, 1.2, -16.2, 0, 0, PI / 2), 0x8e3b2e, 11); cy(0.46, 0.46, 0.52, 14, M(27.2, 1.2, -16.2, 0, 0, PI / 2), K.cream, 6);
      [-0.3, 0.3].forEach(function (d) { bx(0.08, 0.75, 0.08, M(27.2, 0.37, -16.2 + d), K.woodDark, 2); }); col(27.2, -16.2, 0.55);
    })();

    // ================================================================= canal and bridges
    var CN = c.CANAL;
    (function () {
      var i, s;
      [-1, 1].forEach(function (sd) {
        var z = CN.z + sd * (CN.w + 0.25);
        for (i = 0; i < 44; i++) {
          var x = -64.5 + i * 3.0;
          if (c.BRIDGES.some(function (b) { return Math.abs(x - b.x) < b.hw + 1.2; })) { continue; }
          bx(3.0, 1.9, 0.6, M(x, -0.72 + rnd() * 0.03, z, 0, 0, 0), tint(K.stoneDark, rnd, 0.08), 4);
          bx(3.02, 0.16, 0.8, M(x, 0.26, z), tint(K.stone, rnd, 0.06), 4);
          if (Math.abs(x) < 45) { cy(0.07, 0.08, 0.7, 6, M(x - 1.5, 0.66, z), K.stone, 4); bx(3.0, 0.09, 0.09, M(x, 0.86, z), K.stone, 4); bx(3.0, 0.07, 0.07, M(x, 0.56, z), K.stone, 4); }
          if (rnd() < 0.4) bl(x + rnd(), -0.25, z - sd * 0.32, 0.5, 0.25, 0.06, 0x5d6a4a, 8);             // slime at the waterline
        }
        var xs = [-66].concat.apply([-66], c.BRIDGES.slice().sort(function (p, q) { return p.x - q.x; }).map(function (b) { return [b.x - b.hw - 0.35, b.x + b.hw + 0.35]; })).concat([66]);
        for (i = 0; i < xs.length; i += 2) col(xs[i], z, 0.42, xs[i + 1], z);
      });
      c.BRIDGES.forEach(function (b) {
        var span = CN.w + 2.2, n = 12;
        for (i = 0; i < n; i++) {
          var z0 = CN.z - span + (i + 0.5) * 2 * span / n, dz = (z0 - CN.z) / span, y = 0.12 + 1.05 * (1 - dz * dz), sl = Math.atan(2.1 * dz / span);
          bx(b.hw * 2, 0.34, 2 * span / n + 0.06, M(b.x, y - 0.17, z0, sl, 0, 0), tint(K.stone, rnd, 0.06), 4);
          [-1, 1].forEach(function (sd) { bx(0.22, 0.7, 2 * span / n + 0.04, M(b.x + sd * (b.hw - 0.11), y + 0.33, z0, sl, 0, 0), K.stoneDark, 4); if (i % 3 === 1) cy(0.13, 0.13, 0.95, 6, M(b.x + sd * (b.hw - 0.11), y + 0.5, z0), K.stone, 4); });
        }
        for (i = 0; i < 9; i++) { var a = PI * i / 8; [-1, 1].forEach(function (sd) { bx(0.3, 0.5, 0.7, M(b.x + sd * (b.hw - 0.15), -0.35 + Math.sin(a) * 1.25, CN.z + Math.cos(a) * (CN.w - 0.1), -a + PI / 2, 0, 0), K.stoneDark, 4); }); }
        [-1, 1].forEach(function (sd) { bx(b.hw * 2, 2.0, 1.9, M(b.x, -0.7, CN.z + sd * (CN.w + 1.1)), K.stoneDark, 4); });
        c.blk({ box: true, x: b.x, z: CN.z, hw: b.hw, hd: 1.2, cs: 1, sn: 0, h: 1.2 });
      });
      // a flat boat, stone steps, bare willows
      var by = c.WATER_Y;
      bx(1.2, 0.3, 3.6, M(-9.5, by + 0.06, CN.z + 0.9, 0, 0.12, 0), K.wood, 2); bx(1.0, 0.06, 3.2, M(-9.5, by + 0.22, CN.z + 0.9, 0, 0.12, 0), K.woodPale, 2);
      rod(B, new T.Vector3(-9.9, by + 0.3, CN.z + 0.4), new T.Vector3(-8.2, by + 0.7, CN.z + 3.2), 0.025, K.woodPale, { mat: 2 });
      for (i = 0; i < 5; i++) bx(1.6, 0.22, 0.4, M(10.5, 0.15 - i * 0.24, CN.z - CN.w - 0.1 + i * 0.36), K.stone, 4);
      [[-14, CN.z - 4.4], [-24, CN.z + 4.3], [13, CN.z + 4.2], [38, CN.z - 4.3]].forEach(function (w) {
        var gy = groundY(w[0], w[1]), top = new T.Vector3(w[0], gy + 3.6, w[1]);
        rod(B, new T.Vector3(w[0], gy, w[1]), top, 0.16, 0x5a4a3e, { mat: 7 });
        for (i = 0; i < 16; i++) { var a = i / 16 * 6.28, r = 1.2 + rnd() * 0.9, e = new T.Vector3(w[0] + Math.cos(a) * r, gy + 4.2 + rnd() * 0.5, w[1] + Math.sin(a) * r); rod(B, top, e, 0.03, 0x5a4a3e, { mat: 7 });
          rod(B, e, new T.Vector3(e.x + Math.cos(a) * 0.5, gy + 1.2 + rnd() * 1.2, e.z + Math.sin(a) * 0.5), 0.008, 0x8a7a50, { mat: 8, sway: 0.5 }); }
        col(w[0], w[1], 0.3); c.blk({ x: w[0], z: w[1], r: 0.4, h: 3.4 });
      });
    })();

    // ==================================================================== the data hall
    var DH = { x: 100, z: 4, w: 18, d: 11.5, h: 5.2 };       // out on the plain east of the city, beside the airstrip
    var fans = [];
    (function () {
      var i, j, gy = groundY(DH.x, DH.z), b = M(DH.x, gy, DH.z, 0, PI, 0), A = at(b), w = DH.w, d = DH.d, h = DH.h, p = 0.3;
      // an old grain store: concrete and brick below, a tiled roof above, and a great deal of new plumbing
      bx(w + 1, p, d + 1, A(M(0, p / 2, 0)), K.concrete, 12);
      bx(w, h, 0.4, A(M(0, p + h / 2, -d / 2 + 0.2)), K.concrete, 12);
      [-1, 1].forEach(function (s) { bx(0.4, h, d, A(M(s * (w / 2 - 0.2), p + h / 2, 0)), K.brick, 9); bx(2.6, h, 0.4, A(M(s * (w / 2 - 1.3), p + h / 2, d / 2 - 0.2)), K.brick, 9); bx(2.3, h - 0.4, 0.12, A(M(s * (w / 2 - 3.7), p + (h - 0.4) / 2, d / 2 + 0.05)), K.rust, 11); });
      bx(w, 0.9, 0.4, A(M(0, p + h - 0.45, d / 2 - 0.2)), K.concrete, 12);
      bx(w - 5, 0.14, 0.14, A(M(0, p + h - 0.95, d / 2 + 0.12)), K.steel, 11);
      tileRoof(b, w, d, 2.6, p + h, { over: 0.9 }); gables(b, w, d, 2.6, p + h, K.brick, 9, 0.9);
      for (i = 0; i < 12; i++) for (j = 0; j < 7; j++) bx(1.42, 0.05, 1.42, A(M(-7.9 + i * 1.44, p + 0.03, -4.4 + j * 1.44)), (i + j) % 2 ? 0xb9bab6 : 0xa9aaa6, 12);
      // racks: three aisles of them
      function rack(lx, lz, open) {
        bx(0.62, 2.1, 1.05, A(M(lx, p + 1.1, lz)), K.rack, 10);
        bx(0.66, 0.06, 1.09, A(M(lx, p + 2.17, lz)), 0x2c2f33, 10);
        for (var u = 0; u < 9; u++) {
          var y = p + 0.25 + u * 0.21;
          [-1, 1].forEach(function (s) {
            if (open && s > 0 && u > 2 && u < 7) {                  // a shelf of graphics cards, fans out
              bx(0.03, 0.17, 0.95, A(M(lx + s * 0.3, y, lz)), 0x101214, 10);
              for (var g = 0; g < 4; g++) { bx(0.05, 0.15, 0.2, A(M(lx + s * 0.33, y, lz - 0.36 + g * 0.24)), 0x2a2d31, 10); GB.add(new T.BoxGeometry(0.012, 0.02, 0.18), A(M(lx + s * 0.36, y + 0.06, lz - 0.36 + g * 0.24)), 0xffffff);
                B.add(new T.TorusGeometry(0.05, 0.012, 4, 10), A(M(lx + s * 0.36, y - 0.01, lz - 0.36 + g * 0.24, 0, PI / 2, 0)), 0x8f9498, { mat: 10 }); }
            } else {
              bx(0.02, 0.17, 0.97, A(M(lx + s * 0.315, y, lz)), u % 3 ? 0x2b2e33 : 0x35393e, 10);
              for (var l = 0; l < 3; l++) (rnd() < 0.8 ? GB : WB).add(new T.BoxGeometry(0.012, 0.018, 0.03), A(M(lx + s * 0.328, y + 0.04, lz - 0.38 + l * 0.07 + rnd() * 0.5)), 0xffffff);
            }
          });
        }
      }
      for (i = 0; i < 3; i++) for (j = 0; j < 6; j++) rack(-5.6 + i * 5.6 + (j % 2 ? 0 : 0), -4.2 + j * 1.12, (i + j) % 3 === 0);
      for (i = 0; i < 3; i++) { col(Wp(b, -5.6 + i * 5.6, 0, -4.7).x, Wp(b, 0, 0, -4.7).z, 0.5, Wp(b, -5.6 + i * 5.6, 0, 1.9).x, Wp(b, 0, 0, 1.9).z); }
      // cable trays overhead, with cables spilling out
      for (i = 0; i < 3; i++) {
        bx(0.5, 0.06, 8.6, A(M(-5.6 + i * 5.6, p + 2.9, -1.2)), K.steel, 11);
        for (j = 0; j < 6; j++) { var cc = [0x2a4f8a, 0xc9a04a, 0x9a2f2a, 0x2a2a2a, 0x3f7f3c, 0xd8d2c0][j]; cy(0.022, 0.022, 8.6, 4, A(M(-5.8 + i * 5.6 + j * 0.08, p + 2.96, -1.2, PI / 2, 0, 0)), cc, 10);
          rod(B, Wp(b, -5.8 + i * 5.6 + j * 0.08, p + 2.95, -4.0 + j * 1.2), Wp(b, -5.6 + i * 5.6 + (j % 2 ? 0.2 : -0.2), p + 2.2, -4.2 + j * 1.12), 0.014, cc, { mat: 10 }); }
      }
      bx(w - 1, 0.06, 0.5, A(M(0, p + 2.9, 3.2)), K.steel, 11);
      for (i = 0; i < 5; i++) WB.add(new T.BoxGeometry(1.6, 0.05, 0.12), A(M(-6.4 + i * 3.2, p + 3.6, 0.6)), 0xffffff);
      for (i = 0; i < 4; i++) { cy(0.012, 0.012, 1.6, 3, A(M(-6.4 + i * 4.2, p + 4.4, 0.6)), 0x2a2a2a, 10); }
      // floor vents, hazard stripes at the door, and one tile lifted to show the cables underneath
      for (i = 0; i < 9; i++) bx(1.36, 0.02, 1.36, A(M(-6.46 + (i % 3) * 5.76 + 1.44, p + 0.062, -3.68 + Math.floor(i / 3) * 2.88)), 0x55595c, 10);
      for (i = 0; i < 22; i++) bx(0.42, 0.015, 0.3, A(M(-6.3 + i * 0.6, p + 0.065, 5.3, 0, 0.6, 0)), i % 2 ? 0xd9b23a : 0x1c1c1e, 11);
      bx(1.36, 0.3, 1.36, A(M(-2.14, p - 0.1, 3.52)), 0x101112, 10); bx(1.42, 0.05, 1.42, A(M(-3.3, p + 0.09, 3.9, 0.12, 0.3, 0)), 0xb9bab6, 12);
      for (i = 0; i < 6; i++) rod(B, Wp(b, -2.7 + i * 0.2, p - 0.02, 2.9), Wp(b, -1.6 + i * 0.1, p - 0.02, 4.1), 0.02, [0x2a4f8a, 0xc9a04a, 0x9a2f2a, 0x3f7f3c, 0xd8d2c0, 0x2a2a2a][i], { mat: 10 });
      // cooling cabinets along the back wall, with chilled-water pipes over them
      for (i = 0; i < 4; i++) {
        var ccx = -6.3 + i * 4.2;
        bx(1.7, 2.3, 0.8, A(M(ccx, p + 1.2, -5.05)), 0xc9cbc6, 12);
        for (j = 0; j < 8; j++) bx(1.4, 0.04, 0.03, A(M(ccx, p + 0.5 + j * 0.14, -4.64)), 0x3a3d40, 10);
        bx(0.36, 0.2, 0.03, A(M(ccx + 0.45, p + 1.95, -4.64)), 0x101214, 10); GB.add(new T.BoxGeometry(0.26, 0.1, 0.02), A(M(ccx + 0.45, p + 1.95, -4.62)), 0xffffff);
        cy(0.07, 0.07, 1.3, 6, A(M(ccx - 0.5, p + 3.0, -5.0)), 0x3d6aa0, 10); cy(0.07, 0.07, 1.6, 6, A(M(ccx + 0.5, p + 3.15, -5.0)), 0xa0523d, 10);
        B.add(new T.TorusGeometry(0.11, 0.022, 5, 10), A(M(ccx - 0.5, p + 2.7, -4.9)), 0xb3322a, { mat: 10 });
      }
      cy(0.09, 0.09, w - 1.2, 8, A(M(0, p + 3.65, -5.0, 0, 0, PI / 2)), 0x3d6aa0, 10); cy(0.09, 0.09, w - 1.2, 8, A(M(0, p + 3.95, -5.0, 0, 0, PI / 2)), 0xa0523d, 10);
      cy(0.035, 0.035, w - 1, 6, A(M(0, p + 4.5, 2.2, 0, 0, PI / 2)), 0xb3322a, 10);                                    // sprinkler main
      for (i = 0; i < 6; i++) cy(0.02, 0.05, 0.12, 6, A(M(-7 + i * 2.8, p + 4.42, 2.2)), 0xb9bcc0, 10);
      // a status board hung over the aisle
      (function () {
        var cv = document.createElement('canvas'); cv.width = 384; cv.height = 128;
        var g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
        function draw() {
          g.fillStyle = '#030605'; g.fillRect(0, 0, 384, 128);
          g.fillStyle = '#54ff8c'; g.textBaseline = 'middle'; g.font = '56px "Ma Shan Zheng", "Kaiti SC", serif'; g.fillText('算力', 14, 44);
          g.font = '700 30px ui-monospace, Menlo, monospace'; g.fillText('8192 GPU', 150, 34); g.fillStyle = '#ffb84d'; g.fillText('71°C  98%', 150, 72);
          for (var k = 0; k < 28; k++) { g.fillStyle = k < 24 ? '#54ff8c' : '#ff5a3c'; g.fillRect(14 + k * 12.8, 100, 9, 16 - (k * 7 % 5)); }
          tex.needsUpdate = true;
        }
        draw(); if (document.fonts && document.fonts.load) document.fonts.load('32px "Ma Shan Zheng"', '算力').then(draw, function () {});
        var m = new T.Mesh(new T.PlaneGeometry(2.4, 0.8), new T.MeshBasicMaterial({ map: tex })); m.position.copy(Wp(b, 0, p + 3.55, 4.2)); m.rotation.y = 0; scene.add(m); out.board = m.material;
        bx(2.56, 0.94, 0.1, A(M(0, p + 3.55, 4.14)), 0x1c1d20, 10); [-1, 1].forEach(function (sd) { cy(0.012, 0.012, 1.0, 4, A(M(sd * 1.1, p + 4.5, 4.14)), 0x2a2a2a, 10); });
      })();
      // a crash cart with a screen, a chair, a ladder, extinguishers, boxes of cards
      var kc = A(M(-4.6, 0, 1.2, 0, -0.5, 0));
      bx(0.7, 0.04, 0.5, kc.clone().multiply(M(0, p + 0.95, 0)), 0x8f9498, 10); bx(0.7, 0.04, 0.5, kc.clone().multiply(M(0, p + 0.3, 0)), 0x8f9498, 10);
      [[-0.32, -0.22], [0.32, -0.22], [-0.32, 0.22], [0.32, 0.22]].forEach(function (q) { bx(0.03, 0.95, 0.03, kc.clone().multiply(M(q[0], p + 0.5, q[1])), K.steel, 10); });
      bx(0.52, 0.36, 0.04, kc.clone().multiply(M(0, p + 1.2, -0.12, -0.15, 0, 0)), 0x16181a, 10); GB.add(new T.BoxGeometry(0.46, 0.3, 0.01), kc.clone().multiply(M(0, p + 1.2, -0.095, -0.15, 0, 0)), 0xffffff);
      bx(0.44, 0.02, 0.16, kc.clone().multiply(M(0, p + 0.985, 0.12)), 0x26282b, 10);
      var ch = A(M(3.4, 0, 3.3, 0, 2.4, 0));
      cy(0.24, 0.24, 0.07, 12, ch.clone().multiply(M(0, p + 0.5, 0)), 0x2a2c30, 6); bx(0.44, 0.5, 0.06, ch.clone().multiply(M(0, p + 0.85, -0.22, 0.1, 0, 0)), 0x2a2c30, 6); cy(0.03, 0.03, 0.42, 6, ch.clone().multiply(M(0, p + 0.26, 0)), K.steel, 10);
      for (i = 0; i < 5; i++) bx(0.3, 0.04, 0.05, ch.clone().multiply(M(Math.cos(i * 1.257) * 0.15, p + 0.06, Math.sin(i * 1.257) * 0.15, 0, -i * 1.257, 0)), K.steel, 10);
      rod(B, Wp(b, 7.6, p, 3.9), Wp(b, 7.9, p + 2.6, 4.9), 0.025, 0xb9bcc0, { mat: 10 }); rod(B, Wp(b, 7.1, p, 3.9), Wp(b, 7.4, p + 2.6, 4.9), 0.025, 0xb9bcc0, { mat: 10 });
      for (i = 0; i < 6; i++) rod(B, Wp(b, 7.13 + i * 0.045, p + 0.35 + i * 0.38, 4.03 + i * 0.146), Wp(b, 7.63 + i * 0.045, p + 0.35 + i * 0.38, 4.03 + i * 0.146), 0.018, 0xb9bcc0, { mat: 10 });
      [-6.9, 6.9].forEach(function (ex2) { cy(0.09, 0.09, 0.5, 10, A(M(ex2, p + 0.3, 5.2)), 0xb3322a, 10); cy(0.03, 0.04, 0.12, 6, A(M(ex2, p + 0.6, 5.2)), 0x1c1c1e, 10); });
      for (i = 0; i < 7; i++) { var bq = A(M(6.5 - (i % 3) * 0.72, p + 0.2 + Math.floor(i / 3) * 0.36, -0.6 + (i % 2) * 0.1 + Math.floor(i / 3) * 0.05, 0, (rnd() - 0.5) * 0.2, 0)); bx(0.66, 0.34, 0.42, bq, 0x1d1f22, 6); bx(0.67, 0.06, 0.43, bq.clone().multiply(M(0, 0.06, 0)), 0x4fd07a, 10); }
      EB.add(new T.BoxGeometry(0.22, 0.1, 0.06), A(M(0, p + 4.25, 5.4)), 0xffffff);                                      // exit light
      var dq = Wp(b, 5.5, p + 4.6, 4.9); bl(dq.x, dq.y, dq.z, 0.1, 0.07, 0.1, 0x16181a, 10);                             // camera dome
      // rack labels and handles
      for (i = 0; i < 3; i++) for (j = 0; j < 6; j++) [-1, 1].forEach(function (sd) { bx(0.012, 0.07, 0.16, A(M(-5.6 + i * 5.6 + sd * 0.33, p + 2.0, -4.2 + j * 1.12)), 0xe6dcc6, 10); bx(0.02, 0.3, 0.03, A(M(-5.6 + i * 5.6 + sd * 0.335, p + 1.1, -4.2 + j * 1.12 + 0.44)), 0x8f9498, 10); });
      var wb = A(M(4.4, 0, 4.2, 0, 0.2, 0));
      bx(1.9, 0.07, 0.8, wb.clone().multiply(M(0, p + 0.82, 0)), 0x44686a, 10);
      [[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.3], [0.85, 0.3]].forEach(function (q) { bx(0.06, 0.8, 0.06, wb.clone().multiply(M(q[0], p + 0.4, q[1])), K.steel, 11); });
      for (i = 0; i < 12; i++) { var cq = wb.clone().multiply(M(-0.72 + (i % 4) * 0.2, p + 0.875, -0.2 + Math.floor(i / 4) * 0.2)); bx(0.15, 0.012, 0.15, cq, 0x3f7f3c, 6); bx(0.09, 0.02, 0.09, cq.clone().multiply(M(0, 0.012, 0)), 0xb9bcc0, 10); }   // a tray of chips
      bx(0.26, 0.04, 0.62, wb.clone().multiply(M(0.45, p + 0.88, 0.02, 0, 0.3, 0)), 0x2a2d31, 10); bx(0.2, 0.05, 0.56, wb.clone().multiply(M(0.45, p + 0.92, 0.02, 0, 0.3, 0)), 0x16181a, 10);
      [0, 1].forEach(function (k) { B.add(new T.TorusGeometry(0.075, 0.016, 4, 12), wb.clone().multiply(M(0.45 + (k ? 0.045 : -0.045), p + 0.95, k ? 0.17 : -0.13, PI / 2, 0, 0)), 0x8f9498, { mat: 10 }); });
      GB.add(new T.BoxGeometry(0.02, 0.012, 0.5), wb.clone().multiply(M(0.57, p + 0.95, 0.02, 0, 0.3, 0)), 0xffffff);
      cy(0.05, 0.05, 0.26, 8, wb.clone().multiply(M(0.82, p + 0.99, -0.26)), 0x9a2f2a, 10); cy(0.04, 0.035, 0.08, 8, wb.clone().multiply(M(0.66, p + 0.9, -0.3)), 0xf1eee6, 10);
      bx(0.34, 0.015, 0.24, wb.clone().multiply(M(-0.2, p + 0.865, 0.24)), 0x8f9498, 10); bx(0.34, 0.22, 0.012, wb.clone().multiply(M(-0.2, p + 0.97, 0.37, 0.25, 0, 0)), 0x16181a, 10); GB.add(new T.BoxGeometry(0.3, 0.18, 0.006), wb.clone().multiply(M(-0.2, p + 0.97, 0.362, 0.25, 0, 0)), 0xffffff);
      for (i = 0; i < 3; i++) bx(0.3, 0.012, 0.2, wb.clone().multiply(M(0.1 + i * 0.02, p + 0.865 + i * 0.013, -0.25, 0, i * 0.2, 0)), 0xb9bcc0, 10);
      [[-4.6, 4.3, 0.2], [-5.4, 4.5, -0.1], [-4.9, 4.4, 0.5]].forEach(function (q, k) { var cb = A(M(q[0], p + 0.25 + (k === 2 ? 0.5 : 0), q[1], 0, q[2], 0)); bx(0.7, 0.5, 0.6, cb, 0xb99a6a, 6); bx(0.72, 0.04, 0.09, cb.clone().multiply(M(0, 0.25, 0)), 0xd8d2c0, 10); });
      sign(Wp(b, -4.6, p + 0.3, 4.62), PI + 0.2, '芯', 0.32, 0.32);
      // outside: chillers, fans, ducts, a transformer
      for (i = 0; i < 4; i++) {
        var fx = -6 + i * 4, fb = A(M(fx, p + h + 1.55, -2.2, -0.42, 0, 0));
        bx(2.0, 0.8, 2.0, fb, 0xa9aba6, 12); cy(0.8, 0.8, 0.14, 14, fb.clone().multiply(M(0, 0.45, 0)), 0x3a3d40, 10);
        var fm = new T.Mesh(new T.BoxGeometry(1.45, 0.02, 0.16), new T.MeshLambertMaterial({ color: 0x8f9498 }));
        fm.applyMatrix4(fb.clone().multiply(M(0, 0.53, 0))); scene.add(fm); fans.push(fm);
        var fm2 = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 1.45), fm.material); fm.add(fm2);
        if (i % 2) puff(Wp(b, fx, p + h + 2.2, -2.0), 3, 3.0, 1.2, 0.22, 0.9);
      }
      cy(0.3, 0.3, w - 2, 10, A(M(0, p + h + 0.9, 3.4, 0, 0, PI / 2)), 0xb9bcc0, 10); cy(0.3, 0.3, 3.0, 10, A(M(w / 2 - 1, p + h - 0.5, 4.6)), 0xb9bcc0, 10);
      var ex = DH.x + w / 2 + 2.2;
      [0, 1, 2].forEach(function (k) { var z = DH.z - 3.6 + k * 3.4; bx(2.0, 2.2, 2.6, M(ex, gy + 1.25, z), 0xa9aba6, 12); bx(2.1, 0.12, 2.7, M(ex, gy + 0.1, z), K.concrete, 12); cy(0.85, 0.85, 0.12, 14, M(ex, gy + 2.42, z), 0x3a3d40, 10);
        for (var l = 0; l < 7; l++) bx(0.04, 1.5, 2.3, M(ex - 1.02, gy + 1.3, z - 0.0), 0x6f7377, 11); puff(new T.Vector3(ex, gy + 2.8, z), 2, 2.6, 1.3, 0.2, 0.9); col(ex, z, 1.3); });
      c.blk({ box: true, x: ex, z: DH.z - 0.2, hw: 1.3, hd: 5.2, cs: 1, sn: 0, h: 2.8 });
      var tx = DH.x - w / 2 - 2.4, tz = DH.z + 1;
      bx(1.6, 1.7, 1.2, M(tx, gy + 0.95, tz), 0x66706a, 11); for (i = 0; i < 6; i++) bx(1.7, 1.2, 0.05, M(tx, gy + 0.95, tz - 0.5 + i * 0.2), 0x59625c, 11);
      [-0.4, 0, 0.4].forEach(function (d2) { cy(0.06, 0.08, 0.5, 6, M(tx + d2, gy + 2.05, tz), 0xd8d2c0, 10); });
      bx(0.5, 0.36, 0.03, M(tx, gy + 1.2, tz + 0.63), 0xd9b23a, 11); col(tx, tz, 1.1);
      for (i = 0; i < 9; i++) { cy(0.03, 0.03, 1.7, 4, M(tx - 1.6 + (i % 5) * 0.8 * (i < 5 ? 1 : 0) + (i >= 5 ? 3.2 : 0), gy + 0.85, tz + 1.6 - (i >= 5 ? (i - 4) * 0.8 : 0)), K.rust, 11); }
      // dish, walls and blockers; the front stays open
      bl(DH.x + 6.5, gy + p + h + 2.2, DH.z + 3.6, 0.7, 0.7, 0.16, 0xcfcabb, 10, 0.6); cy(0.04, 0.04, 1.0, 5, M(DH.x + 6.5, gy + p + h + 1.6, DH.z + 3.9), K.steel, 11);
      var e;
      [[0, -d / 2 + 0.2, w / 2, 0.5], [-(w / 2 - 0.2), 0, 0.5, d / 2], [w / 2 - 0.2, 0, 0.5, d / 2]].forEach(function (q) { e = Wp(b, q[0], 0, q[1]); c.blk({ box: true, x: e.x, z: e.z, hw: q[2], hd: q[3], cs: 1, sn: 0, h: p + h + 2.6 }); });
      e = Wp(b, -w / 2, 0, -d / 2 + 0.2); var e2 = Wp(b, w / 2, 0, -d / 2 + 0.2); col(e.x, e.z, 0.4, e2.x, e2.z);
      [-1, 1].forEach(function (s) { e = Wp(b, s * (w / 2 - 0.2), 0, -d / 2); e2 = Wp(b, s * (w / 2 - 0.2), 0, d / 2); col(e.x, e.z, 0.4, e2.x, e2.z); e = Wp(b, s * (w / 2 - 2.6), 0, d / 2 - 0.2); col(e2.x, e2.z, 0.4, e.x, e.z); });
      // the plaza in front: bollards, a cable drum, a sign
      for (i = 0; i < 6; i++) cy(0.09, 0.1, 0.7, 6, M(DH.x - 7.5 + i * 3, 0.35, DH.z - d / 2 - 2.6), i % 2 ? 0xd9b23a : 0x2a2a2a, 11);
      cy(0.55, 0.55, 0.08, 14, M(DH.x - 10.2, 0.55, DH.z - d / 2 - 1.6, PI / 2, 0, 0), K.woodPale, 2); cy(0.55, 0.55, 0.08, 14, M(DH.x - 10.2, 0.55, DH.z - d / 2 - 0.9, PI / 2, 0, 0), K.woodPale, 2); cy(0.3, 0.3, 0.7, 10, M(DH.x - 10.2, 0.55, DH.z - d / 2 - 1.25, PI / 2, 0, 0), 0x2a2a2a, 10); col(DH.x - 10.2, DH.z - d / 2 - 1.25, 0.6);
      sign(new T.Vector3(DH.x, gy + p + h - 0.45, DH.z - d / 2 - 0.02), PI, '算力', 1.5, 0.75, false);
    })();

    // ================================================================ the airstrip
    var rotors = [];
    var RW = { z: -32, x0: 80, x1: 232 }, JET_Y = 1.75;
    var jet = (function () {
      var i, gy = groundY(150, RW.z);
      for (i = 0; i < 19; i++) bx(8.05, 0.14, 16, M(RW.x0 + 4 + i * 8, gy + 0.04, RW.z), tint(0x4f5356, rnd, 0.04), 12);
      for (i = 0; i < 15; i++) bx(4.2, 0.02, 0.4, M(RW.x0 + 12 + i * 9.4, gy + 0.12, RW.z), 0xe6e2d6, 10);
      [RW.x0 + 3, RW.x1 - 3].forEach(function (x) { for (i = 0; i < 6; i++) bx(5, 0.02, 0.9, M(x, gy + 0.12, RW.z - 5.6 + i * 2.24), 0xe6e2d6, 10); });
      for (i = 0; i < 20; i++) [-8.6, 8.6].forEach(function (d) { WB.add(PW.sphereGeo(5, 4), M(RW.x0 + i * 8, gy + 0.25, RW.z + d, 0, 0, 0, 0.16, 0.16, 0.16), 0xffffff); });
      // apron and taxi link, down to the hall's forecourt
      bx(34, 0.13, 20, M(108, gy + 0.035, -15), 0x8f918c, 12); bx(16, 0.13, 10, M(128, gy + 0.03, -24, 0, 0.6, 0), 0x8f918c, 12);
      [[134, -30, 126, -22], [126, -22, 116, -17], [116, -17, 100, -17]].forEach(function (q) { var len = Math.hypot(q[2] - q[0], q[3] - q[1]); bx(len, 0.02, 0.22, M((q[0] + q[2]) / 2, gy + 0.115, (q[1] + q[3]) / 2, 0, Math.atan2(-(q[3] - q[1]), q[2] - q[0]), 0), 0xd9b23a, 11); });
      bx(9, 0.1, 12, M(DH.x, gy + 0.03, DH.z - 9.5), 0x9d9c96, 12);
      // windsock, a fuel bowser, landing lights
      cy(0.05, 0.07, 5, 6, M(86, gy + 2.5, -22), 0xd8d2c0, 10); B.add(new T.ConeGeometry(0.32, 1.6, 8, 1, true), M(86.8, gy + 4.9, -22, 0, 0, -PI / 2 + 0.25), 0xd9662a, { mat: 6, sway: 0.4 }); col(86, -22, 0.2);
      bx(4.4, 1.7, 2.0, M(94, gy + 1.25, -23.2), 0xc9cbc6, 10); bx(1.8, 1.9, 2.0, M(97.1, gy + 1.15, -23.2), 0x9a2f2a, 11); [[92.6, -22.2], [96.6, -22.2], [92.6, -24.2], [96.6, -24.2]].forEach(function (q) { cy(0.42, 0.42, 0.3, 10, M(q[0], gy + 0.42, q[1], PI / 2, 0, 0), 0x1c1c1e, 10); }); col(92.4, -23.2, 1.3, 97.4, -23.2);
      c.blk({ box: true, x: 95, z: -23.2, hw: 3.2, hd: 1.3, cs: 1, sn: 0, h: 2.6 });

      // the jet itself: white, a red stripe, engines on the tail
      var jb = new PW.Builder(), white = 0xf1eee6, grey = 0xb9bcc0, dark = 0x1c1d20, red = 0x9a2f2a;
      function J(geo, m, color, mat) { jb.add(geo, m, color, { mat: mat === undefined ? 10 : mat }); }
      var fus = new T.CylinderGeometry(1.0, 1.0, 8.4, 18, 1); fus.rotateX(PI / 2); J(fus, M(0, 0, 0.3), white);
      J(PW.sphereGeo(18, 12), M(0, -0.06, 4.5, 0, 0, 0, 1.0, 0.94, 2.6), white);                       // nose
      J(PW.sphereGeo(18, 12), M(0, 0.12, -3.9, 0, 0, 0, 1.0, 0.9, 3.6), white);                        // tail cone
      J(PW.sphereGeo(14, 8), M(0, 0.33, 4.55, 0.25, 0, 0, 0.78, 0.42, 1.25), dark);                    // windscreen
      J(new T.BoxGeometry(2.04, 0.16, 10.5), M(0, -0.12, -0.2), red);                                  // cheat line
      for (i = 0; i < 6; i++) [-1, 1].forEach(function (s) { if (s > 0 && i === 5) return; J(PW.sphereGeo(8, 6), M(s * 0.98, 0.28, 2.9 - i * 0.95, 0, 0, 0, 0.06, 0.2, 0.15), dark); });
      [-1, 1].forEach(function (s) {
        var wg = new T.BoxGeometry(6.6, 0.2, 2.5, 6, 1, 1); wg.translate(3.3, 0, 0);
        (function (pa) { for (var q = 0; q < pa.count; q++) { var f = pa.getX(q) / 6.6; pa.setZ(q, pa.getZ(q) * lerp(1, 0.36, f)); pa.setY(q, pa.getY(q) * lerp(1, 0.4, f)); } })(wg.attributes.position); wg.computeVertexNormals();
        J(wg, M(s * 0.7, -0.62, -0.3, 0, s > 0 ? 0.36 : PI - 0.36, 0.06), white);
        J(new T.BoxGeometry(0.1, 1.0, 0.9), M(s * 6.8, -0.02, -2.75, 0, 0, s * -0.25), white);             // winglet
        var eg = new T.CylinderGeometry(0.46, 0.4, 2.6, 14, 1); eg.rotateX(PI / 2); J(eg, M(s * 1.55, 0.45, -3.3), grey);
        J(new T.TorusGeometry(0.44, 0.06, 6, 14), M(s * 1.55, 0.45, -2.0), 0x8f9498); J(new T.CylinderGeometry(0.36, 0.36, 0.05, 12).rotateX(PI / 2), M(s * 1.55, 0.45, -2.1), dark);
        J(new T.BoxGeometry(0.7, 0.14, 1.2), M(s * 1.05, 0.42, -3.3), white);
        J(new T.BoxGeometry(2.7, 0.1, 1.05), M(s * 1.35, 2.72, -6.1, 0, s * -0.3, 0), white);             // tailplane
        J(new T.CylinderGeometry(0.06, 0.06, 1.1, 6), M(s * 1.25, -1.2, -0.5), 0x8f9498); J(new T.CylinderGeometry(0.34, 0.34, 0.24, 12).rotateZ(PI / 2), M(s * 1.25, -1.72 + 0.34, -0.5), dark, 10);
      });
      var fin = new T.BoxGeometry(0.16, 2.9, 2.2); J(fin, M(0, 1.5, -5.3, -0.5, 0, 0), white); J(new T.BoxGeometry(0.18, 0.5, 2.3), M(0, 2.3, -5.72, -0.5, 0, 0), red);
      J(new T.CylinderGeometry(0.05, 0.05, 1.2, 6), M(0, -1.15, 3.6), 0x8f9498); J(new T.CylinderGeometry(0.26, 0.26, 0.2, 12).rotateZ(PI / 2), M(0, -1.72 + 0.26, 3.6), dark, 10);
      var mesh = propMesh(jb), g = new T.Group();
      g.add(mesh); scene.add(g);
      // the door and its steps, only out once he has parked (his left side)
      var sb = new PW.Builder();
      sb.add(new T.BoxGeometry(0.06, 1.5, 0.9), M(1.02, -0.05, 2.9), 0x16181a, { mat: 10 });
      for (i = 0; i < 6; i++) sb.add(new T.BoxGeometry(0.34, 0.06, 0.8), M(1.25 + i * 0.3, -0.72 - i * 0.2, 2.9), grey, { mat: 10 });
      [-1, 1].forEach(function (s) { var r = new T.BoxGeometry(2.1, 0.04, 0.04); sb.add(r, M(2.05, -0.55, 2.9 + s * 0.4, 0, 0, -0.59), 0x8f9498, { mat: 10 }); });
      sb.add(new T.BoxGeometry(0.7, 1.45, 0.06), M(1.45, 0.25, 3.36, 0, 0.3, 0), white, { mat: 10 });
      var steps = propMesh(sb); steps.visible = false; g.add(steps);
      var fmat = new T.MeshLambertMaterial({ map: c.plate(96, 96, '羊', false) });
      [-1, 1].forEach(function (s) { var p = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), fmat); p.position.set(s * 0.1, 1.45, -5.25); p.rotation.set(0, s * PI / 2, 0); g.add(p); });
      var navL = sprite(0xff3b2f, true), navR = sprite(0x4dff7a, true), beacon = sprite(0xffffff, true), land = sprite(0xfff2d0, true);
      var pts = [[650, 196, -78], [480, 112, -44], [340, 48, -32], [222, 5.2, -32], [198, JET_Y, -32], [156, JET_Y, -32], [136, JET_Y, -30.4], [125, JET_Y, -21.6], [116, JET_Y, -17], [105.5, JET_Y, -17]].map(function (q) { return new T.Vector3(q[0], gy + q[1], q[2]); });
      var curve = new T.CatmullRomCurve3(pts, false, 'centripetal'), _p = new T.Vector3(), _tg = new T.Vector3(), _e = new T.Euler(0, 0, 0, 'YXZ'), yawS = -PI / 2, lastYaw = -PI / 2;
      var api = {
        pos: new T.Vector3(), yaw: -PI / 2, group: g,
        door: new T.Vector3(105.5 - 2.9, 0, -17 + 1.3), foot: new T.Vector3(105.5 - 2.9, 0, -17 + 3.2), stepY: 1.05,
        set: function (k, t, dt) {                     // k: 0 far out, 1 parked
          var u = 1 - Math.pow(1 - clamp(k, 0, 1), 2.5);
          curve.getPointAt(u, _p); curve.getTangentAt(Math.min(u, 0.9995), _tg);
          var yaw = Math.atan2(_tg.x, _tg.z), air = smooth((_p.y - gy - JET_Y) / 6);
          var turn = dt > 0 ? PW.wrapAngle(yaw - lastYaw) / dt : 0; lastYaw = yaw;
          _e.set(-Math.asin(clamp(_tg.y, -1, 1)) - 0.09 * air * smooth((0.86 - u) * 9), yaw, clamp(-turn * 0.25, -0.3, 0.3) * air);
          g.position.copy(_p); g.quaternion.setFromEuler(_e);
          api.pos.copy(_p); api.yaw = yaw; api.k = k;
          steps.visible = k >= 0.995;
          var bl = 0.5 + 0.5 * Math.sin(t * 9);
          navL.position.set(-6.8, 0.3, -2.6).applyMatrix4(g.matrixWorld.compose(g.position, g.quaternion, g.scale)); navR.position.set(6.8, 0.3, -2.6).applyMatrix4(g.matrixWorld);
          beacon.position.set(0, 3.1, -5.9).applyMatrix4(g.matrixWorld); land.position.set(0, -1.0, 3.9).applyMatrix4(g.matrixWorld);
          var far = 1 + _p.distanceTo(c.camPos || _p) * 0.012;
          navL.scale.setScalar(0.5 * far); navR.scale.setScalar(0.5 * far); beacon.scale.setScalar(0.9 * far * bl); land.scale.setScalar(1.3 * far);
          var on = k < 0.995 ? 1 : 0;                  // lights down once he has parked
          navL.material.opacity = navR.material.opacity = lerp(0.3, 0.9, on); beacon.material.opacity = (bl > 0.8 ? 1 : 0.15) * on; land.material.opacity = k < 0.96 ? 0.95 : 0.25 * on;
          if (!on) { navL.scale.multiplyScalar(0.45); navR.scale.multiplyScalar(0.45); }
        }
      };
      api.set(1, 0, 0);
      c.blk({ box: true, x: 105.5, z: -17, hw: 7.4, hd: 1.4, cs: 1, sn: 0, h: 4.6 });
      col(100.2, -17, 0.9, 111, -17); col(105.9, -18, 0.6, 108.2, -23.4); col(105.9, -16, 0.6, 108.2, -10.6);
      return api;
    })();
    out.jet = jet;

    // ============================================================= corners of the town
    var EM = { x: 5.0, z: 6.6 };
    (function () {
      var i;
      // the sweet-potato drum on its tricycle
      var tb = trike(EM.x + 0.4, EM.z - 0.6, -0.5), q = Wp(tb, 0, 0.5, -0.4);
      cy(0.36, 0.36, 0.86, 14, M(q.x, q.y + 0.43, q.z), K.rust, 11); cy(0.38, 0.38, 0.05, 14, M(q.x, q.y + 0.88, q.z), 0x3a3d40, 11);
      cy(0.05, 0.05, 0.8, 6, M(q.x + 0.2, q.y + 1.3, q.z - 0.15), K.steel, 11);
      var eq = Wp(tb, 0, 0.72, -0.03); EB.add(new T.BoxGeometry(0.3, 0.16, 0.06), M(eq.x, eq.y, eq.z, 0, -0.5, 0), 0xffffff);
      for (i = 0; i < 6; i++) { var a = i * 1.05; bl(q.x + Math.cos(a) * 0.2, q.y + 0.95, q.z + Math.sin(a) * 0.2, 0.1, 0.06, 0.06, tint(0x7a4a2c, rnd, 0.1), 1, a); }
      // a little charcoal brazier he lies beside
      var bz = { x: EM.x - 2.0, z: EM.z + 2.1 }, bgy = groundY(bz.x, bz.z);
      cy(0.26, 0.17, 0.2, 12, M(bz.x, bgy + 0.24, bz.z), 0x3a3432, 11); [[1, 0], [-0.5, 0.87], [-0.5, -0.87]].forEach(function (q) { bx(0.04, 0.16, 0.04, M(bz.x + q[0] * 0.16, bgy + 0.08, bz.z + q[1] * 0.16), 0x2a2624, 11); });
      EB.add(new T.CylinderGeometry(0.21, 0.21, 0.03, 10), M(bz.x, bgy + 0.34, bz.z), 0xffffff);
      for (i = 0; i < 5; i++) bl(bz.x + Math.cos(i * 1.3) * 0.11, bgy + 0.36, bz.z + Math.sin(i * 1.3) * 0.11, 0.05, 0.035, 0.04, K.coal, 1, i);
      col(bz.x, bz.z, 0.3);
      out.embers = new T.Vector3(bz.x, bgy + 0.3, bz.z); puff(new T.Vector3(q.x + 0.2, q.y + 1.75, q.z - 0.15), 3, 1.8, 0.5, 0.25, 0.5);
      // breakfast stall
      var sx = 9.2, sz = 5.4, sb = M(sx, groundY(sx, sz), sz, 0, -PI / 2 - 0.2, 0), A = at(sb);
      [[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.7], [1.1, 0.7]].forEach(function (p) { cy(0.04, 0.05, 2.2, 6, A(M(p[0], 1.1, p[1])), K.steel, 11); });
      for (i = 0; i < 7; i++) bx(0.37, 0.04, 2.0, A(M(-1.11 + i * 0.37, 2.2, 0.1, 0.18, 0, 0)), i % 2 ? 0x4a6288 : 0xd9cfbc, 6, { sway: 0.05 });
      bx(2.2, 0.85, 0.7, A(M(0, 0.43, 0.35)), K.wood, 2); bx(2.3, 0.05, 0.8, A(M(0, 0.88, 0.35)), 0xb9bcc0, 10);
      [-0.6, 0.15].forEach(function (dx, k) { for (var u = 0; u < 3 - k; u++) { cy(0.24, 0.24, 0.1, 12, A(M(dx, 0.96 + u * 0.115, 0.35)), 0xcda968, 5); cy(0.25, 0.25, 0.02, 12, A(M(dx, 1.01 + u * 0.115, 0.35)), 0xa9824a, 5); } puff(Wp(sb, dx, 1.35, 0.35), 2, 1.2, 0.5, 0.3); });
      cy(0.09, 0.09, 0.32, 8, A(M(0.8, 1.07, 0.3)), 0xb3322a, 10); WB.add(PW.sphereGeo(6, 4), A(M(0, 1.95, 0.9, 0, 0, 0, 0.06, 0.06, 0.06)), 0xffffff);
      var e1 = Wp(sb, -0.9, 0, 0.2), e2 = Wp(sb, 0.9, 0, 0.2); col(e1.x, e1.z, 0.7, e2.x, e2.z);
      stool(7.2, 8.6, 0x4a6288); stool(8.1, 9.3, K.rust); bx(0.8, 0.04, 0.6, M(7.7, 0.52, 9.9), K.woodPale, 2); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (p) { bx(0.04, 0.5, 0.04, M(7.7 + p[0] * 0.34, 0.25, 9.9 + p[1] * 0.24), K.steel, 11); });
      // the straw shed by the gate
      var hx = 9.2, hz = -24.6, hb = M(hx, groundY(hx, hz), hz, 0, 0.0, 0), HA = at(hb);
      [[-2, -1.3], [2, -1.3], [-2, 1.3], [2, 1.3]].forEach(function (p) { cy(0.1, 0.11, 2.4, 6, HA(M(p[0], 1.2, p[1])), K.wood, 2); col(hx + p[0], hz + p[1], 0.16); });
      bx(4.2, 2.3, 0.14, HA(M(0, 1.15, -1.35)), K.woodPale, 2); bx(0.14, 2.3, 2.7, HA(M(2.05, 1.15, 0)), K.woodPale, 2);
      tileRoof(hb, 4.4, 2.8, 0.9, 2.4, { over: 0.5 });
      for (i = 0; i < 26; i++) bl(hx - 1.5 + rnd() * 3.0, groundY(hx, hz) + 0.1 + rnd() * 0.12, hz - 0.9 + rnd() * 1.8, 0.4 + rnd() * 0.3, 0.12, 0.3 + rnd() * 0.2, tint(K.straw, rnd, 0.1), 8, rnd() * 3);
      [[1.3, -0.8, 0], [1.3, -0.8, 0.52], [0.7, -0.85, 0]].forEach(function (p) { bx(0.9, 0.5, 0.55, HA(M(p[0], 0.27 + p[2], p[1], 0, rnd() * 0.2, 0)), tint(K.straw, rnd, 0.06), 8); });
      rod(B, Wp(hb, -1.9, 0, -1.1), Wp(hb, -1.75, 1.9, -1.25), 0.02, K.woodPale, { mat: 2 });
      redLantern(hx - 1.2, 2.15, hz + 1.5, 0.8, 0.2);
      c.blk({ box: true, x: hx, z: hz - 1.4, hw: 2.4, hd: 0.5, cs: 1, sn: 0, h: 3.4 });
      // grass by the wall where he grazes, a barrow, some poplars
      tufts(-12.5, WZ + 3.6, 3.2, 1.0, 46); tufts(-22, WZ + 3.4, 5, 0.9, 30); tufts(18, WZ + 3.3, 8, 0.8, 30);
      bx(0.8, 0.3, 1.1, M(-16.2, 0.5, WZ + 4.4, 0.12, 0.4, 0), K.rust, 11); B.add(new T.TorusGeometry(0.2, 0.04, 5, 12), M(-16.5, 0.22, WZ + 3.8, 0, 0.4 + PI / 2, 0), 0x2c2d30, { mat: 10 }); col(-16.2, WZ + 4.4, 0.6);
      bareTree(-8.4, WZ + 4.6, 6.5, { depth: 4 }); bareTree(-21.5, WZ + 4.4, 7.5, { depth: 4 }); bareTree(-28, -22.5, 6, { depth: 4 });
      // more of the town: houses west and south, and a pagoda
      hall(-30, -8, PI / 2, 8, 4.4, 2.8, { wall: K.plaster, wallMat: 3 }); hall(-30, 3, PI / 2, 7, 4.4, 3.0, {}); hall(-18, 4.4, 0, 8.4, 4.2, 2.9, { ac: 2 }); hall(-27, 9, 0.1, 6.6, 4.0, 2.7, { wall: K.plaster, wallMat: 3 });
      hall(-16, 21.6, PI, 8, 4.4, 2.9, { sign: '茶' }); hall(-27, 22.6, PI + 0.06, 7, 4.2, 2.7, {}); hall(-15, 33, 0, 8, 4.4, 3.0, { wall: K.plaster, wallMat: 3 }); hall(-33, 33, 0.2, 7, 4.2, 2.8, {});
      hall(15.5, 6.5, PI, 6, 4.2, 2.8, { ac: -1.2 }); hall(24.5, 4.6, PI, 7.6, 4.4, 3.0, { wall: K.plaster, wallMat: 3 }); hall(36.5, -6, -PI / 2, 8, 4.4, 2.9, {}); hall(37, 6, -PI / 2, 7, 4.2, 2.7, {});
      hall(12, 38.2, 0, 7, 4.2, 2.8, {}); hall(38, 37, -0.3, 7.4, 4.2, 2.9, { wall: K.plaster, wallMat: 3 }); hall(-38, -20, PI / 2, 8, 4.4, 2.8, {}); hall(40, -20, -PI / 2, 8, 4.4, 3.0, {});
      [[-46, -20, PI / 2, 8, 4.4, 2.9, 0], [-47, -8, PI / 2, 7, 4.4, 3.0, '当'], [-46, 4, PI / 2, 8, 4.4, 2.8, 0], [-46, 27, PI / 2, 7.6, 4.4, 3.0, 0], [-47, 39, PI / 2, 7, 4.2, 2.8, 0],
        [47, -20, -PI / 2, 7.6, 4.4, 2.9, 0], [46, 4, -PI / 2, 8, 4.4, 3.1, '盐'], [47, 41, -PI / 2, 7.4, 4.4, 2.9, 0],
        [-36, 46, 0, 8, 4.4, 2.9, 0], [-22, 46.4, 0, 9, 4.4, 3.1, '客'], [-9, 46, 0, 7, 4.2, 2.8, 0], [10, 46.2, 0, 8, 4.4, 3.0, 0], [24, 46.6, 0, 9, 4.4, 2.9, '铁'], [38, 46, 0, 7.4, 4.2, 2.8, 0],
        [-44, -27, 0, 7, 4, 2.6, 0], [44, 14.5 - 9, PI, 6.6, 4, 2.7, 0], [-38, 21.5, PI, 7, 4.2, 2.8, 0]
      ].forEach(function (h, k) { hall(h[0], h[1], h[2], h[3], h[4], h[5], { sign: h[6] || undefined, wall: k % 3 === 0 ? K.plaster : K.brick, wallMat: k % 3 === 0 ? 3 : 9, ac: k % 2 ? 1.5 : 0 }); });
      // the drum tower on the east side
      (function () {
        var dx = 47.5, dz = 28.5, gy2 = groundY(dx, dz);
        bx(8, 5.2, 7, M(dx, gy2 + 2.6, dz), K.brick, 9); bx(8.5, 1.2, 7.5, M(dx, gy2 + 0.6, dz), K.brickDark, 9); bx(2.2, 3.0, 0.3, M(dx - 4.02, gy2 + 1.5, dz), 0x1a1614, 10);
        bx(6.4, 2.6, 5.4, M(dx, gy2 + 6.5, dz), K.redDark, 11); c.eaveRoof(dx, gy2 + 7.8, dz, 0, 9.6, 8.6, 1.4); bx(5, 1.6, 4, M(dx, gy2 + 9.9, dz), K.redDark, 11); c.eaveRoof(dx, gy2 + 10.7, dz, 0, 7.6, 6.6, 1.9);
        col(dx - 2, dz, 3.7, dx + 2, dz); c.blk({ box: true, x: dx, z: dz, hw: 4.6, hd: 4.2, cs: 1, sn: 0, h: 13 });
      })();
      bareTree(-40, 33, 6.5, {}); bareTree(41, -13, 6, {}); bareTree(-52, 12, 7, {}); bareTree(52, 33, 6.5, {}); bareTree(31, 50.5, 6, {}); bareTree(-30, 50.6, 6.5, {}); cypress(-52, -25, 1.3); cypress(52.5, -3, 1.2);
      [[-40, 12], [40, -4], [0, 44], [-52, 44], [52, 46]].forEach(function (p) { lampPost(p[0], p[1], 0); });
      hall(18, 26.4, PI, 8, 4.4, 3.0, { sign: '车' }); hall(29, 30.5, PI, 7, 4.2, 2.8, { wall: K.plaster, wallMat: 3 }); bareTree(24, 22.6, 5.5, {});
      var px = -25, pz = 31.5, pg = groundY(px, pz);
      bx(5.4, 0.7, 5.4, M(px, pg + 0.35, pz), K.stone, 4);
      for (i = 0; i < 5; i++) { var s = 1 - i * 0.14, y = pg + 0.7 + i * 2.5; cy(1.7 * s, 1.85 * s, 2.0, 8, M(px, y + 1.0, pz, 0, PI / 8, 0), i % 2 ? K.plaster : 0xcfc5b0, 3); c.eaveRoof(px, y + 2.0, pz, 0, 5.6 * s, 5.6 * s, 0.7);
        for (var k2 = 0; k2 < 4; k2++) bx(0.5 * s, 0.9, 0.06, M(px + Math.sin(k2 * PI / 2) * 1.78 * s, y + 1.0, pz + Math.cos(k2 * PI / 2) * 1.78 * s, 0, k2 * PI / 2, 0), K.redDark, 11); }
      cy(0.05, 0.12, 2.2, 6, M(px, pg + 0.7 + 12.5 + 1.6, pz), K.bronze, 10); col(px, pz, 2.9); c.blk({ x: px, z: pz, r: 3.2, h: 15 });
      cypress(-21, 28, 1.2); cypress(-29.5, 35.4, 1.3); bareTree(-9.6, 27, 6, {}); bareTree(33, 12, 6.5, {}); bareTree(-34.5, 15.6, 7, {}); bareTree(30.5, 38.5, 6, {});
      tufts(-36, 12, 6, 5, 40); tufts(34, 30, 5, 6, 30); tufts(0, 40, 20, 3, 40);
    })();
    // beyond the wall: the road north, poplars, fields, far hills
    (function () {
      var i;
      for (i = 0; i < 16; i++) [-1, 1].forEach(function (s) { bareTree(s * (4.2 + rnd() * 0.6), WZ - 6 - i * 3.6, 8 + rnd() * 3, { poplar: 1, depth: 3 }); });
      for (i = 0; i < 30; i++) { var a = rnd() * 6.28, r = 72 + rnd() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r; if ((Math.abs(x) < 64 && z > -36 && z < 60) || Math.abs(z - c.canalZ(x)) < 9 || (Math.abs(x) < 9 && z < 0)) continue; bareTree(x, z, 6 + rnd() * 4, { poplar: rnd() < 0.6, depth: 3 }); }
      tufts(0, WZ - 14, 30, 8, 120); tufts(-52, 0, 6, 30, 90); tufts(52, 0, 6, 30, 90); tufts(0, 52, 34, 6, 90);
      var pp = [[-9, WZ - 10], [-10, WZ - 26], [-11, WZ - 42]].map(function (p) { return pole(p[0], p[1], 7); });
      for (i = 0; i < 2; i++) for (var j = 0; j < 3; j++) wire(pp[i].clone().add(new T.Vector3((j - 1) * 0.6, 0, 0)), pp[i + 1].clone().add(new T.Vector3((j - 1) * 0.6, 0, 0)), 0.7, 7);
      for (i = 0; i < 26; i++) {
        var a2 = i / 26 * 6.28 + rnd() * 0.2, r2 = 330 + rnd() * 90, hx = 60 + rnd() * 60, hy = 34 + rnd() * 44;
        if (Math.cos(a2) > 0.8) { r2 += 330; hy *= 0.55; }
        blob(Math.cos(a2) * r2, 20, Math.sin(a2) * r2, hx, hy, hx * (0.7 + rnd() * 0.5), tint(i % 2 ? 0x8a7d6a : 0x77705f, rnd, 0.06), { yaw: rnd() * 3, ws: 10, hs: 7, mat: 1 });
      }
      // roads out of the four gates, lined with trees
      var crownGeo = PW.sphereGeo(6, 4);
      function airfield(x, z) { return x > 58 && x < 250 && z > -62 && z < 22; }
      function farTree(x, z, sc2) { if (airfield(x, z)) return; var gy = groundY(x, z); cy(0.12 * sc2, 0.2 * sc2, 3 * sc2, 4, M(x, gy + 1.5 * sc2, z), 0x5a4a3e, 7); B.add(crownGeo, M(x, gy + 4.6 * sc2, z, 0, rnd() * 3, 0, 1.5 * sc2, 2.6 * sc2, 1.5 * sc2), tint(0x8d806c, rnd, 0.12), { mat: 8 }); }
      function road(x0, z0, x1, z1, w, trees) {
        var len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 9), yaw = Math.atan2(-(z1 - z0), x1 - x0);
        for (var k = 0; k < n; k++) {
          var t0 = (k + 0.5) / n, x = lerp(x0, x1, t0), z = lerp(z0, z1, t0);
          if (Math.abs(z - c.canalZ(x)) < 7) { bx(9.4, 0.5, w + 0.6, M(x, 0.9, z, 0, yaw, 0), K.stone, 4); continue; }
          bx(9.3, 0.1, w, M(x, groundY(x, z) + 0.07, z, 0, yaw, 0), tint(0xc6b697, rnd, 0.04), 1);
          if (trees && k % 2 === 0 && k > 1) [-1, 1].forEach(function (sd) { farTree(x + Math.sin(yaw) * sd * (w / 2 + 2.5), z + Math.cos(yaw) * sd * (w / 2 + 2.5), 0.9 + rnd() * 0.5); });
        }
      }
      road(0, WZ - 3, -10, -330, 5, false); road(0, c.WALL_S + 3, 14, 330, 5, true);
      road(-c.WALL_X - 3, c.GATE_Z, -330, -40, 5, true); road(c.WALL_X + 3, c.GATE_Z, 90, c.GATE_Z, 5, false); road(72, c.GATE_Z - 3, 70, -58, 4.5, true); road(70, -58, 330, -96, 4.5, true);
      road(-150, -24, -190, -250, 3.5, true); road(170, 26, 230, 180, 3.5, true); road(6, 150, -220, 230, 3.5, true); road(-4, -150, 210, -250, 3.5, true);
      // villages, drawn simply
      function cottage(x, z, yaw) {
        if (airfield(x, z)) return;
        var w = 6 + rnd() * 4, d = 4.4 + rnd() * 1.4, h = 2.8 + rnd() * 0.6, gy = groundY(x, z), b = M(x, gy, z, 0, yaw, 0);
        bx(w, h, d, b.clone().multiply(M(0, h / 2, 0)), rnd() < 0.5 ? tint(K.brick, rnd, 0.06) : tint(K.plaster, rnd, 0.05), rnd() < 0.5 ? 9 : 3);
        B.add(gableGeo, b.clone().multiply(M(0, h, 0, 0, 0, 0, w + 0.8, 1.9, d + 1.5)), tint(K.tile, rnd, 0.08), { mat: 4 });
      }
      [[-140, -40, 14], [150, -70, 16], [30, 170, 15], [-70, 150, 12], [120, 110, 13], [-190, 70, 12], [-120, -170, 14], [80, -190, 13], [230, 30, 12], [-240, -110, 10], [200, -200, 10], [-60, -250, 9], [-210, 200, 10], [240, 200, 9]].forEach(function (v) {
        for (var k = 0; k < v[2]; k++) {
          var a3 = rnd() * 6.28, r3 = 6 + Math.sqrt(rnd()) * 30, x = v[0] + Math.cos(a3) * r3, z = v[1] + Math.sin(a3) * r3 * 0.7;
          if (Math.abs(z - c.canalZ(x)) < 10) continue;
          cottage(x, z, (rnd() < 0.5 ? 0 : PI / 2) + (rnd() - 0.5) * 0.3);
          if (k % 3 === 0) farTree(x + 6, z + 4, 0.8 + rnd() * 0.5);
        }
      });
      for (i = 0; i < 260; i++) { var a4 = rnd() * 6.28, r4 = 125 + Math.sqrt(rnd()) * 190, tx = Math.cos(a4) * r4, tz = Math.sin(a4) * r4; if (Math.abs(tz - c.canalZ(tx)) < 8) continue; farTree(tx, tz, 0.8 + rnd() * 0.7); }
      // ---------------------------------------------- the worked land: every plot of the patchwork gets something
      var lr = (function () { var sd = 90210; return function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })();
      var hedgeGeo = PW.sphereGeo(5, 3), tunnelGeo = (function () { var g = new T.CylinderGeometry(1, 1, 1, 8, 1, true, 0, PI); g.rotateZ(PI / 2); return g; })(), stackGeo = new T.CylinderGeometry(0.25, 1.3, 2.0, 7, 1);
      var E1 = { x: 0.958, z: 0.287 }, E2 = { x: -0.33, z: 0.944 }, YAW1 = Math.atan2(-E1.z, E1.x), YAW2 = Math.atan2(-E2.z, E2.x);
      function worked(x, z) {
        if (Math.abs(x) < 76 && z > -48 && z < 72) return false;
        if (x > 44 && x < 258 && z > -66 && z < 30) return false;
        if (Math.abs(z - c.canalZ(x)) < 15) return false;
        if (!(Math.hypot(x, z) < 335 || (x > 200 && x < 665 && z > -255 && z < 135))) return false;
        return groundY(x, z) < 7;
      }
      for (var iu = -13; iu <= 21; iu++) for (var iv = -17; iv <= 17; iv++) {
        var cu = iu + 0.5, cv = iv + 0.5 - (iu % 2) * 0.5, cx0 = (34 * cu - 7.35 * cv) / 1.105, cz0 = 21 * cv + 0.3 * cx0;
        if (!worked(cx0, cz0)) continue;
        var Pt = function (a, b2) { return { x: cx0 + E1.x * a + E2.x * b2, z: cz0 + E1.z * a + E2.z * b2 }; }, q, j, kk2, gyq;
        for (j = -2; j <= 2; j++) if (lr() < 0.66) {                                          // a hedge down one side
          q = Pt(-16.05, j * 4 + lr() * 1.5); gyq = groundY(q.x, q.z);
          B.add(hedgeGeo, M(q.x, gyq + 0.5, q.z, 0, lr() * 3, 0, 1.5 + lr(), 0.9 + lr() * 0.9, 1.3 + lr()), tint(lr() < 0.5 ? 0x7c7558 : 0x6b684f, lr, 0.08), { mat: 8 });
        }
        for (j = -1; j <= 1; j += 2) { q = Pt(j * 8, -10.05); bx(16.1, 0.14, 0.9, M(q.x, groundY(q.x, q.z) + 0.03, q.z, 0, YAW1, 0), 0x66716c, 10); }   // a ditch along the foot
        if (lr() < 0.13) { q = Pt(-15.5, -9.5); farTree(q.x, q.z, 0.8 + lr() * 0.5); }
        var what = lr();
        if (what < 0.075) {                                                                   // plastic tunnels
          for (j = 0; j < 4; j++) { q = Pt(0, (j - 1.5) * 4.5); B.add(tunnelGeo, M(q.x, groundY(q.x, q.z) - 0.1, q.z, 0, YAW1, 0, 25, 1.9, 2.0), tint(0xc4c8c0, lr, 0.04), { mat: 6 }); }
        } else if (what < 0.19) {                                                             // an orchard, in rows
          for (j = 0; j < 4; j++) for (kk2 = 0; kk2 < 3; kk2++) {
            q = Pt((j - 1.5) * 6.6, (kk2 - 1) * 5.6); gyq = groundY(q.x, q.z);
            cy(0.09, 0.13, 1.5, 4, M(q.x, gyq + 0.75, q.z), 0x5a4a3e, 7); B.add(hedgeGeo, M(q.x, gyq + 2.3, q.z, 0, lr() * 3, 0, 1.5, 1.5, 1.5), tint(0x86795a, lr, 0.1), { mat: 8 });
          }
        } else if (what < 0.31) {                                                             // stooks left out to dry
          for (j = 0, kk2 = 5 + Math.floor(lr() * 5); j < kk2; j++) { q = Pt((lr() - 0.5) * 26, (lr() - 0.5) * 15); B.add(stackGeo, M(q.x, groundY(q.x, q.z) + 0.95, q.z, 0, lr() * 3, 0), tint(K.straw, lr, 0.07), { mat: 8 }); }
        } else if (what < 0.36) {                                                             // a pond
          var pr = 5.5 + lr() * 3; gyq = Math.min(groundY(cx0 + pr, cz0), groundY(cx0 - pr, cz0), groundY(cx0, cz0 + pr), groundY(cx0, cz0 - pr));
          cy(pr, pr + 0.8, 0.5, 16, M(cx0, gyq - 0.12, cz0, 0, 0, 0, 1.3, 1, 1), 0x7c9a97, 10);
          for (j = 0; j < 5; j++) { var pa = lr() * 6.28; B.add(hedgeGeo, M(cx0 + Math.cos(pa) * (pr * 1.3 + 1), gyq + 0.5, cz0 + Math.sin(pa) * (pr + 1), 0, 0, 0, 1.2, 1.4, 1.2), tint(0x8a8460, lr, 0.08), { mat: 8 }); }
        } else if (what < 0.52) {                                                             // ploughed in bands
          for (j = 0; j < 5; j++) for (kk2 = -1; kk2 <= 1; kk2 += 2) { q = Pt(kk2 * 6.9, (j - 2) * 3.5); bx(13.7, 0.2, 1.8, M(q.x, groundY(q.x, q.z) + 0.02, q.z, 0, YAW1, 0), tint(0x77664f, lr, 0.05), 1); }
        } else if (what < 0.64) {                                                             // winter greens in rows
          for (j = 0; j < 7; j++) for (kk2 = -1; kk2 <= 1; kk2 += 2) { q = Pt(kk2 * 6.9, (j - 3) * 2.6); bx(13.7, 0.26, 1.0, M(q.x, groundY(q.x, q.z) + 0.03, q.z, 0, YAW1, 0), tint(0x8c9767, lr, 0.07), 8); }
        } else if (what < 0.69) {                                                             // a farmstead of its own
          cottage(cx0, cz0, YAW1 + (lr() < 0.5 ? 0 : PI / 2)); q = Pt(8, 5); cottage(q.x, q.z, YAW1); q = Pt(-9, -5); farTree(q.x, q.z, 1.1);
          q = Pt(9, -5); B.add(stackGeo, M(q.x, groundY(q.x, q.z) + 1.4, q.z, 0, 0, 0, 1.6, 1.5, 1.6), tint(K.straw, lr, 0.05), { mat: 8 });
        }
      }
      // villages strung along the valley the planes come in over
      [[300, -150, 13], [372, -24, 12], [462, -122, 12], [518, 44, 11], [428, -208, 10], [592, -64, 11], [326, 78, 10], [270, -98, 9], [600, 80, 8], [540, -180, 8]].forEach(function (v) {
        for (var k = 0; k < v[2]; k++) {
          var a3 = lr() * 6.28, r3 = 5 + Math.sqrt(lr()) * 26, x = v[0] + Math.cos(a3) * r3, z = v[1] + Math.sin(a3) * r3 * 0.7;
          if (groundY(x, z) > 8) continue;
          cottage(x, z, YAW1 + (lr() < 0.5 ? 0 : PI / 2) + (lr() - 0.5) * 0.2);
          if (k % 2 === 0) farTree(x + 5 + lr() * 3, z + 4, 0.8 + lr() * 0.6);
        }
      });
      // a branch line crossing the valley, with a goods train waiting on it
      (function () {
        function ry(x, z) { var d = Math.abs(z - c.canalZ(x)); return d < 12 ? Math.max(groundY(x, z), 0.75) : groundY(x, z); }
        var x0 = 266, z0 = -128, x1 = 256, z1 = 126, len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 8), yaw = Math.atan2(-(z1 - z0), x1 - x0), sx = Math.sin(yaw), sz = Math.cos(yaw), k, x, z, gy;
        for (k = 0; k < n; k++) {
          x = lerp(x0, x1, (k + 0.5) / n); z = lerp(z0, z1, (k + 0.5) / n); gy = ry(x, z);
          if (gy > groundY(x, z) + 0.4) { bx(8.2, 0.5, 4.2, M(x, gy + 0.05, z, 0, yaw, 0), K.stone, 4); if (k % 2) bx(1.2, 3, 3.4, M(x, gy - 1.4, z, 0, yaw, 0), K.stoneDark, 4); }
          bx(8.2, 0.7, 3.6, M(x, gy + 0.15, z, 0, yaw, 0), tint(0x8b8579, lr, 0.03), 4);
          [-1, 1].forEach(function (sd) { bx(8.2, 0.14, 0.14, M(x + sx * sd * 0.75, gy + 0.57, z + sz * sd * 0.75, 0, yaw, 0), 0x4a4d50, 10); });
          for (var s2 = -1; s2 <= 1; s2++) bx(0.32, 0.1, 2.5, M(x + (x1 - x0) / len * s2 * 2.6, gy + 0.52, z + (z1 - z0) / len * s2 * 2.6, 0, yaw, 0), K.woodDark, 2);
        }
        for (k = 0; k < 11; k++) {
          var f = 0.2 + k * 12.2 / len; x = lerp(x0, x1, f); z = lerp(z0, z1, f); gy = ry(x, z) + 0.64;
          bx(10.6, 0.5, 2.0, M(x, gy + 0.45, z, 0, yaw, 0), 0x232427, 10);
          if (k === 0) { bx(11.2, 2.5, 2.7, M(x, gy + 1.95, z, 0, yaw, 0), 0x35503f, 11); bx(3.2, 0.9, 2.7, M(x + (x1 - x0) / len * 3.4, gy + 3.6, z + (z1 - z0) / len * 3.4, 0, yaw, 0), 0x2c4234, 11); bx(11.3, 0.3, 2.74, M(x, gy + 1.3, z, 0, yaw, 0), 0xc9b23a, 11); }
          else if (k % 3 === 1) bx(10.8, 2.7, 2.6, M(x, gy + 2.05, z, 0, yaw, 0), tint(k % 2 ? K.rust : K.red, lr, 0.06), 11);
          else if (k % 3 === 2) { bx(10.8, 1.5, 2.6, M(x, gy + 1.45, z, 0, yaw, 0), 0x3b3d40, 11); bl(x, gy + 2.2, z, 4.8, 0.7, 1.1, K.coal, 4, yaw); }
          else B.add(new T.CylinderGeometry(1.25, 1.25, 10.4, 10), M(x, gy + 1.95, z, 0, yaw, PI / 2), tint(0xb6b2a6, lr, 0.04), { mat: 10 });
        }
        bx(7, 2.6, 4.5, M(x1 + 9, groundY(x1 + 9, 30) + 1.3, 30, 0, yaw, 0), tint(K.brick, lr, 0.05), 9); B.add(gableGeo, M(x1 + 9, groundY(x1 + 9, 30) + 2.6, 30, 0, yaw, 0, 7.8, 1.7, 6), K.tile, { mat: 4 });   // the halt
      })();
      // a field of solar panels that helps keep the racks lit
      (function () {
        for (var r = 0; r < 12; r++) for (var k = 0; k < 7; k++) {
          var x = 272 + k * 9.4, z = 12 + r * 5.2, gy = groundY(x, z);
          bx(9.0, 0.12, 2.9, M(x, gy + 1.35, z, 0.5, 0, 0), k % 2 ? 0x24344d : 0x293a55, 10); bx(0.14, 1.3, 0.14, M(x, gy + 0.65, z), 0x8f9498, 10);
        }
        bx(4, 2.6, 3, M(266, groundY(266, 40) + 1.3, 40), 0xc9cbc6, 12);
      })();
      // wind turbines up on the shoulders of the valley
      [[452, -262], [508, -300], [566, -276], [438, 246], [508, 280], [386, -300]].forEach(function (w3, wi) {
        var gy = groundY(w3[0], w3[1]);
        cy(0.9, 1.7, 54, 8, M(w3[0], gy + 27, w3[1]), 0xe4e2da, 12); bx(5.5, 2.2, 2.2, M(w3[0], gy + 54.6, w3[1]), 0xe4e2da, 12);
        var rb = new PW.Builder();
        for (var k = 0; k < 3; k++) { var bg = new T.BoxGeometry(1.5, 23, 0.35); bg.translate(0, 12.2, 0); rb.add(bg, M(0, 0, 0, 0, 0, k * 2.094), 0xe9e7e0, { mat: 12 }); }
        rb.add(PW.sphereGeo(8, 6), M(0, 0, 0, 0, 0, 0, 1.3, 1.3, 1.6), 0xe4e2da, { mat: 12 });
        var rm = propMesh(rb); rm.position.set(w3[0] - 3.2, gy + 54.6, w3[1]); rm.rotation.set(0, PI / 2, wi * 1.3); rm.castShadow = false; scene.add(rm); rotors.push(rm);
      });
      // the airfield's own buildings, north of the runway: a hangar, a tower, fuel, a fence, approach lights
      (function () {
        var gy = groundY(150, -32), hx = 126, hz = -51, i;
        bx(26, 7, 15, M(hx, gy + 3.5, hz), tint(0xa8aba6, lr, 0.03), 12);
        var arch = new T.CylinderGeometry(1, 1, 1, 12, 1, false, 0, PI); arch.rotateZ(PI / 2);
        B.add(arch, M(hx, gy + 7, hz, 0, 0, 0, 26.4, 3.4, 7.7), 0x7f8588, { mat: 10 });
        bx(18, 5.6, 0.3, M(hx, gy + 2.8, hz + 7.5), 0x3c4043, 10); for (i = -3; i <= 3; i++) bx(0.12, 5.6, 0.36, M(hx + i * 2.57, gy + 2.8, hz + 7.52), 0x5b6066, 10);
        bx(6, 0.9, 0.2, M(hx, gy + 6.3, hz + 7.56), 0x8e3b2e, 11);
        col(hx - 12, hz, 7.6, hx + 12, hz); c.blk({ box: true, x: hx, z: hz, hw: 13.4, hd: 7.8, cs: 1, sn: 0, h: 10.6 });
        var tx = 152, tz = -49;
        cy(1.7, 2.1, 11, 8, M(tx, gy + 5.5, tz), tint(0xb9b6ab, lr, 0.03), 12);
        cy(3.4, 2.5, 2.6, 8, M(tx, gy + 12.3, tz), 0x35505a, 10); cy(3.7, 3.7, 0.3, 8, M(tx, gy + 13.75, tz), 0xd8d5cb, 12); cy(2.9, 2.9, 0.3, 8, M(tx, gy + 10.9, tz), 0xd8d5cb, 12);
        cy(0.05, 0.05, 4, 5, M(tx, gy + 15.9, tz), 0x8e3b2e, 11); EB.add(PW.sphereGeo(6, 4), M(tx, gy + 18, tz, 0, 0, 0, 0.22, 0.22, 0.22), 0xffffff);
        for (i = 0; i < 6; i++) WB.add(new T.BoxGeometry(0.9, 0.7, 0.05), M(tx + Math.sin(i * 1.047 + 0.52) * 2.96, gy + 12.3, tz + Math.cos(i * 1.047 + 0.52) * 2.96, 0, i * 1.047 + 0.52, 0), 0xffffff);
        col(tx, tz, 2.2); c.blk({ x: tx, z: tz, r: 3.6, h: 18 });
        bx(9, 3.2, 6, M(tx - 9, gy + 1.6, tz - 1), tint(K.plaster, lr, 0.04), 3); bx(9.6, 0.3, 6.6, M(tx - 9, gy + 3.3, tz - 1), K.tileDark, 4); col(tx - 13, tz - 1, 3.2, tx - 5, tz - 1);
        [[100, -50], [106, -50]].forEach(function (q) { cy(2.4, 2.4, 4.4, 12, M(q[0], gy + 2.6, q[1]), 0xd4d2c8, 10); cy(2.4, 0.4, 0.9, 12, M(q[0], gy + 5.25, q[1]), 0xc5c3b9, 10); col(q[0], q[1], 2.5); });
        bx(8, 0.3, 4, M(103, gy + 0.3, -50), K.concrete, 12);
        for (i = 0; i < 27; i++) {                                                             // the fence along the north side
          var fx2 = 80 + i * 6; if (Math.abs(fx2 - hx) < 16 || Math.abs(fx2 - 147) < 12 || Math.abs(fx2 - 103) < 8) continue;
          cy(0.05, 0.05, 1.8, 5, M(fx2, gy + 0.9, -43.6), 0x8f9498, 10); bx(6, 0.04, 0.04, M(fx2 + 3, gy + 1.7, -43.6), 0x8f9498, 10); bx(6, 0.04, 0.04, M(fx2 + 3, gy + 1.0, -43.6), 0x8f9498, 10);
        }
        for (i = 0; i < 7; i++) {                                                              // lights leading in from the east
          var ax2 = 240 + i * 10; if (Math.abs(ax2 - 261) < 7) continue; var ay = groundY(ax2, -32);
          cy(0.06, 0.06, 1.2, 5, M(ax2, ay + 0.6, -32), 0x8f9498, 10); bx(0.1, 0.1, 7, M(ax2, ay + 1.2, -32), 0x8f9498, 10);
          for (var j = -2; j <= 2; j++) WB.add(PW.sphereGeo(5, 4), M(ax2, ay + 1.35, -32 + j * 1.6, 0, 0, 0, 0.2, 0.2, 0.2), 0xffffff);
        }
        [-1, 1].forEach(function (sd) { for (i = 0; i < 4; i++) EB.add(PW.sphereGeo(5, 4), M(212, gy + 0.3, -32 + sd * (10.2 + i * 0.9), 0, 0, 0, 0.18, 0.18, 0.18), 0xffffff); });   // the glide-path lights
        // a tug and two baggage carts on the apron, a second small aeroplane by the hangar
        bx(2.0, 0.9, 1.2, M(117, gy + 0.75, -9.2, 0, 0.3, 0), 0xd9b23a, 11); bx(0.9, 0.7, 1.1, M(116.6, gy + 1.4, -9.3, 0, 0.3, 0), 0x2a2c2f, 10);
        [[120.3, -10.2], [123.2, -11.1]].forEach(function (q) { bx(2.4, 0.2, 1.4, M(q[0], gy + 0.55, q[1], 0, 0.3, 0), 0x6f7377, 10); bx(1.0, 0.7, 0.9, M(q[0] - 0.4, gy + 1.0, q[1], 0, 0.5, 0), tint(K.wood, lr, 0.1), 2); bx(0.8, 0.5, 0.7, M(q[0] + 0.6, gy + 0.9, q[1] + 0.1, 0, 0.1, 0), tint(0x4a6288, lr, 0.1), 6); });
        col(116.4, -9.2, 0.9, 123.8, -11.2);
        var pm = M(140, gy + 1.3, -42.5, 0, 2.2, 0), pl = function (l) { return pm.clone().multiply(l); };
        var pf = new T.CylinderGeometry(0.62, 0.3, 6.4, 10, 1); pf.rotateX(PI / 2); B.add(pf, pl(M(0, 0, 0)), 0xe9e6dc, { mat: 10 });
        bx(9.6, 0.14, 1.4, pl(M(0, 0.62, 0.9)), 0xe9e6dc, 10); bx(3.2, 0.1, 0.9, pl(M(0, 0.2, -2.9)), 0xe9e6dc, 10); bx(0.1, 1.2, 1.0, pl(M(0, 0.7, -2.9)), 0x8e3b2e, 11);
        bx(0.1, 1.9, 0.2, pl(M(0, 0, 3.3, 0, 0, 0.6)), 0x2a2c2f, 10); [-1, 1].forEach(function (sd) { bx(0.08, 1.0, 0.08, pl(M(sd * 1.0, -0.7, 0.8, 0, 0, sd * 0.3)), 0x8f9498, 10); cy(0.26, 0.26, 0.16, 8, pl(M(sd * 1.25, -1.05, 0.8, 0, 0, PI / 2)), 0x1c1c1e, 10); });
        col(140, -42.5, 2.6);
      })();
      // the power station that feeds the data hall: two cooling towers and a chimney
      [[176, 96], [196, 118]].forEach(function (t2) {
        var gy = groundY(t2[0], t2[1]);
        var pts = [[11, 0], [8.6, 8], [7.2, 16], [7.0, 20], [7.6, 26], [8.4, 30], [7.9, 30], [7.0, 26]].map(function (q) { return new T.Vector2(q[0], q[1]); });
        B.add(new T.LatheGeometry(pts, 20), M(t2[0], gy, t2[1]), tint(0xa9a69c, rnd, 0.04), { mat: 12 });
        puff(new T.Vector3(t2[0], gy + 31, t2[1]), 4, 26, 16, 0.5, 14);
      });
      cy(1.4, 2.2, 44, 10, M(214, groundY(214, 92) + 22, 92), 0x9a8f86, 12); bx(30, 10, 16, M(204, groundY(204, 100) + 5, 100), 0x8f8f8a, 12); bx(14, 14, 12, M(188, groundY(188, 84) + 7, 84), 0x99978f, 12);
      puff(new T.Vector3(214, groundY(214, 92) + 45, 92), 3, 18, 7, 0.4, 12);
      // pylons marching from the power station to the town
      var prevTop = null;
      for (i = 0; i < 7; i++) {
        var kx = lerp(170, 114, i / 6), kz = lerp(96, 16, i / 6), gy3 = groundY(kx, kz), top = new T.Vector3(kx, gy3 + 17, kz);
        [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(function (q) { rod(B, new T.Vector3(kx + q[0], gy3, kz + q[1]), top, 0.09, 0x6f7377, { mat: 11 }); });
        bx(7, 0.18, 0.18, M(kx, gy3 + 15.2, kz, 0, 0.5, 0), 0x6f7377, 11); bx(5, 0.16, 0.16, M(kx, gy3 + 12.6, kz, 0, 0.5, 0), 0x6f7377, 11);
        if (prevTop) [-1, 1].forEach(function (sd) { wire(prevTop.clone().add(new T.Vector3(sd * 2.8, -1.8, sd * 1.4)), top.clone().add(new T.Vector3(sd * 2.8, -1.8, sd * 1.4)), 2.2, 6); });
        prevTop = top; if (Math.hypot(kx, kz) < 150) col(kx, kz, 1.9);
      }
    })();

    // ======================================================================== the spots
    function qYaw(y) { return new T.Quaternion().setFromAxisAngle(UP, y); }
    function sit(p, h) { p.py = (h || 0.4) - 0.9; p.lL = -1.5; p.lR = -1.45; p.kL = 1.5; p.kR = 1.5; }
    function carry(p) { p.aLx = -0.05; p.eL = -0.32; p.aLz = 0.1; }
    function prop(geo, color) { var m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: color })); m.position.set(0, -0.375, 0.05); m.visible = false; m.castShadow = true; pog.handR.add(m); return m; }
    function simple(id, x, y, z, yaw, ax, az, o) {
      var pS = new T.Vector3(x, y, z), qS = qYaw(yaw);
      return Object.assign({ id: id, approach: { x: ax, z: az }, approachYaw: yaw, focus: { x: x, z: z, r: 1.4 }, radius: 1.3, hop: 0.2, wS: 0, breathe: 1.4,
        settle: function (p, q) { p.copy(pS); q.copy(qS); }, update: function (dt, t, w) { this.wS = damp(this.wS, w, 4, dt); } }, o);
    }
    var dhb = M(DH.x, groundY(DH.x, DH.z), DH.z, 0, PI, 0);
    var hp0 = Wp(dhb, 0.5, 0.36, 2.7), hp1 = Wp(dhb, 1.6, 0, 3.9);
    var hallS = simple('hall', hp0.x, hp0.y, hp0.z, PI, hp1.x, hp1.z, {
      pose: function (p, t) {                                    // one hand in his pocket; now and then he lifts the card and looks it over
        var show = smooth(Math.sin(t * 0.36 - 1.2) * 5 - 2.2);
        p.aLx = lerp(-0.3, -0.62, show); p.eL = lerp(-1.25, -1.62, show); p.aLz = -0.1; p.gpu = show;
        p.aRx = 0.1; p.aRz = -0.1; p.eR = -0.5;
        p.hp = 0.02 + 0.3 * show; p.hy = Math.sin(t * 0.23) * 0.14 * (1 - show) + 0.2 * show; p.hr = 0.05 * show;
        p.eyes = 0.82; p.ear = Math.sin(t * 2.1) * 0.03; p.lR = -0.05; p.roll = 0.015;
      }
    });
    var rp0 = Wp(dhb, 1.02, 0.36, -1.96), rp1 = Wp(dhb, 2.2, 0, -0.4);
    var racks = simple('racks', rp0.x, rp0.y, rp0.z, PI / 2, rp1.x, rp1.z, {
      pose: function (p, t) {                                    // lines the card up, pushes it home, taps the rack twice
        var cyc = t % 7, push = smooth((cyc - 2.0) / 0.9) * (1 - smooth((cyc - 4.6) / 1.2)), tap = smooth((cyc - 3.2) / 0.3) * (1 - smooth((cyc - 4.4) / 0.3));
        p.aLx = lerp(-0.6, -1.3, push); p.eL = lerp(-1.5, -0.45, push); p.aLz = -0.05; p.gpu = 0;
        p.aRx = lerp(-0.3, -1.25, tap); p.eR = lerp(-0.9, -0.7 + Math.sin(t * 14) * 0.25, tap); p.aRz = 0.05;
        p.pitch = 0.1 * push; p.hp = 0.12 + 0.1 * push; p.hy = -0.1; p.eyes = 0.9; p.ear = Math.sin(t * 2.4) * 0.06; p.kL = 0.1; p.lL = -0.08;
      }
    });
    var graze = simple('taichi', -12.4, groundY(-12.4, WZ + 4.6), WZ + 4.6, -1.25, -10.6, WZ + 5.6, {
      breathe: 0.8,
      pose: function (p, t) {                                    // slow morning exercises, card and all
        var a = t * 0.55, sw = Math.sin(a), cw = Math.cos(a);
        p.py = -0.07 - 0.03 * cw; p.lL = -0.3 - 0.1 * sw; p.lR = -0.3 + 0.1 * sw; p.kL = 0.55 + 0.1 * sw; p.kR = 0.55 - 0.1 * sw; p.roll = sw * 0.05;
        p.aLx = -0.95 + 0.45 * sw; p.eL = -0.75 - 0.25 * cw; p.aLz = 0.3 + 0.2 * cw; p.gpu = 0.5 + 0.5 * sw;
        p.aRx = -0.95 - 0.45 * sw; p.eR = -0.75 + 0.25 * cw; p.aRz = 0.3 - 0.2 * cw;
        p.hy = sw * 0.25; p.hp = 0.02; p.eyes = 0.35; p.ear = 0.05 * cw;
      }
    });
    var cup = prop(new T.CylinderGeometry(0.036, 0.028, 0.055, 10), 0xf1eee6);
    var stX = CY.x + 0.5, stZ = CY.z - 0.6;
    stool(stX, stZ, K.woodPale);
    var nap = simple('tea', stX, groundY(stX, stZ) + 0.02, stZ, 0.35, stX - 1.3, stZ + 1.4, {
      breathe: 1.1,
      pose: function (p, t) {                                    // tea by the stove, the card on his knee
        sit(p, 0.4);
        var cyc = t % 8, sip = smooth((cyc - 4.2) / 0.8) * (1 - smooth((cyc - 6.4) / 0.8));
        p.aRx = lerp(-0.55, -1.0, sip); p.eR = lerp(-1.55, -2.25, sip); p.aRz = lerp(0.05, -0.12, sip);
        p.aLx = -0.5; p.eL = -1.2; p.aLz = -0.02; p.gpu = 1;
        p.hp = lerp(0.1, -0.12, sip); p.hy = Math.sin(t * 0.25) * 0.25 * (1 - sip); p.eyes = 1 - 0.75 * sip; p.mouth = sip * 0.3; p.ear = Math.sin(t * 1.9) * 0.05; p.pitch = 0.06;
      },
      update: function (dt, t, w) { this.wS = damp(this.wS, w, 4, dt); cup.visible = this.wS > 0.5; }
    });
    var bell = (function () {
      var z0 = BELL.z + 3.9, z1 = BELL.z + 1.2, tau = 0, zc = z0, swing = 0, sv = 0, hit = false, gy = groundY(BELL.x, z0), dust = [0, 1, 2].map(function () { return sprite(0xd9cdb6); }), hitT = -9;
      return {
        id: 'bell', track: true, approach: { x: BELL.x + 1.2, z: z0 + 0.6 }, approachYaw: PI, focus: { x: BELL.x, z: z0 - 0.6, r: 1.8 }, radius: 1.3, hop: 0.2, wS: 0, breathe: 1.6,
        settle: function (p, q) { p.set(BELL.x, groundY(BELL.x, zc) + (zc < BELL.z + 1.75 ? 0.3 * smooth((BELL.z + 1.75 - zc) / 0.5) : 0), zc); q.setFromAxisAngle(UP, PI); },
        pose: function (p, t) {
          carry(p);
          if (tau < 1.6) { var w0 = smooth(tau / 1.2); p.pitch = -0.1 * w0; p.lR = 0.3 * w0; p.kR = 0.5 * w0 + 0.3 * Math.sin(t * 9) * smooth(tau - 0.6); p.aRx = -0.5 * w0; p.eR = -1.6 * w0; p.hp = 0.1; p.eyes = 0.8; }
          else if (tau < 2.5) { var s = Math.sin(t * 15), c2 = Math.cos(t * 15); p.lL = s * 0.8; p.lR = -s * 0.8; p.kL = Math.max(0, -c2) * 1.2; p.kR = Math.max(0, c2) * 1.2; p.aRx = 0.7; p.eR = -0.5; p.aLx = 0.45; p.pitch = 0.62; p.hp = 0.35; p.ear = -0.3; }
          else if (tau < 3.4) { p.pitch = 0.2; p.hp = -0.3; p.eyes = 0.15; p.ear = -0.5; p.hr = Math.sin(t * 30) * 0.09 * (3.4 - tau); p.aRz = 0.5; p.kL = p.kR = 0.25; p.lL = p.lR = -0.12; }
          else { var rub = 1 - smooth((tau - 5.4) / 0.8); p.aRx = -2.5 * rub; p.eR = -1.9 * rub - 0.15; p.aRz = 0.25 * rub; p.hy = Math.sin(t * 2.2) * 0.2 * rub; p.hp = 0.05; p.eyes = 0.5; }
        },
        update: function (dt, t, w) {
          this.wS = damp(this.wS, w, 4, dt);
          tau = w > 0.97 ? tau + dt : 0;
          if (tau > 8.5) tau = 0;
          var run = smooth((tau - 1.6) / 0.9), back = smooth((tau - 4.6) / 2.6);
          zc = lerp(lerp(z0, z1, run * run), z0, back);
          if (tau > 2.46 && tau < 2.6 && !hit) { hit = true; sv = -3.2; hitT = t; }
          if (tau < 1) hit = false;
          sv += (-swing * 9 - sv * 0.5) * dt; swing += sv * dt;
          bellMesh.rotation.x = swing * 0.32;
          for (var i = 0; i < 3; i++) { var a = (t - hitT) / 0.9; dust[i].position.set(BELL.x + (i - 1) * 0.3, gy + 0.3 + a * 0.4, z1 + 0.3 + a * 0.5); dust[i].scale.setScalar(0.4 + a * 0.8); dust[i].material.opacity = a < 1 ? (1 - a) * 0.4 : 0; }
        }
      };
    })();
    var rs = out.roofShop;
    var roof = simple('roof', rs.x, rs.top + 0.14, rs.z, PI / 2, rs.x + 3.5, rs.z + 0.8, {
      hop: 2.6, radius: 1.2,
      pose: function (p, t) {                                    // one hand in his pocket, watching the sun go
        carry(p); p.aRx = 0.1; p.aRz = -0.1; p.eR = -0.5;
        p.hp = -0.06; p.hy = Math.sin(t * 0.22) * 0.3 + 0.2; p.ear = -0.1 + Math.sin(t * 6) * 0.05; p.eyes = 0.8; p.lR = -0.07; p.roll = 0.02;
      }
    });
    var spud = prop(PW.ellipsoid(0.042, 0.065, 0.04, 8, 6), 0x8a5530);
    var embers = simple('embers', EM.x - 0.9, groundY(EM.x, EM.z) + 0.02, EM.z + 1.3, -0.7, EM.x - 2.0, EM.z + 0.4, {
      breathe: 1.2,
      pose: function (p, t) {                                    // a hot sweet potato, eaten standing by the coals
        var cyc = t % 6, bite = smooth((cyc - 1.4) / 0.5) * (1 - smooth((cyc - 2.6) / 0.5));
        p.aRx = lerp(-0.75, -1.15, bite); p.eR = lerp(-1.5, -2.3, bite); p.aRz = -0.08 * bite;
        p.aLx = -0.42; p.eL = -0.7; p.aLz = 0.18; p.gpu = 0.3;
        p.hp = 0.12 - 0.1 * bite; p.mouth = bite * 0.9 + (cyc > 2.6 && cyc < 5 ? 0.2 + 0.2 * Math.sin(t * 9) : 0); p.eyes = 0.4; p.hy = 0.2 * (1 - bite); p.ear = 0.05; p.lL = -0.06; p.kL = 0.12;
      },
      update: function (dt, t, w) { this.wS = damp(this.wS, w, 4, dt); spud.visible = this.wS > 0.5; }
    });
    var straw = simple('straw', 10.15, groundY(10.15, -25.3) + 0.02, -25.1, -0.6, 8.0, -22.6, {
      breathe: 0.9, hop: 0.3,
      pose: function (p, t) {                                    // asleep on a straw bale, the card safe on his lap
        sit(p, 0.62); p.pitch = 0.2; p.hp = 0.62; p.hr = 0.22; p.hy = 0.15; p.eyes = 0; p.ear = -0.3;
        p.aLx = -0.45; p.eL = -1.2; p.aLz = -0.05; p.gpu = 1; p.aRx = -0.4; p.eR = -1.1; p.aRz = -0.12; p.lL = -1.35; p.lR = -1.3; p.kL = 1.35; p.kR = 1.4;
      },
      update: function (dt, t, w) { this.wS = damp(this.wS, w, 4, dt); if (w > 0.95) c.zzz(t, 1); }
    });
    out.spots = [hallS, racks, graze, nap, bell, roof, embers, straw];
    out.nav = [[0, -26.5], [0, -20], [0, -12], [0, -2.4], [0, 5], [0, 10.5], [0, 15], [0, 19.6], [0, 27], [0, 34], [-9, -2.4], [-17.5, -2.4], [-17.5, -6.2], [-16.5, -9.5],
      [8, -1.2], [14, -1.2], [20, -1.2], [20, -6], [14, -6.5], [-5, -25.2], [-10.6, -24.8], [5.5, -22], [3.6, 8.6], [10, 20.9], [20, 20.9], [27, 20.9], [27, 15], [27, 9.3], [12, 9.3], [DH.x, DH.z - 8],
      [-3.2, 4.2], [-9.5, 20.9], [0, -33.5], [hp1.x, hp1.z], [rp1.x, rp1.z], [DH.x - 2.8, DH.z - 2.0], [DH.x - 2.8, DH.z + 1.8], [36, 2], [40, 2], [64, -8], [76, -8], [88, -8], [DH.x + 4, -12], [0, 42], [0, 50], [0, 57.5], [-34, 9.3], [-34, 20.9], [40, -8], [52, -8], [-40, -8], [-52, -8], [-40, 9.3], [40, 9.3], [40, 20.9], [-40, 20.9]
      ].map(function (p) { return { x: p[0], z: p[1] }; });

    // -------------------------------------------------------------------- lights, env
    var sparks = [0, 1, 2, 3, 4, 5, 6].map(function () { return sprite(0xff8a3a, true); });
    var lights = [[EM.x - 1.95, 0.75, EM.z + 2.0, 0xff7a30, 9, 9], [DH.x, 3.6, DH.z + 1.2, 0x6dffa0, 7, 18], [DH.x + 1.5, 3.2, DH.z - 6.6, 0xffe9d0, 5, 14], [TP.x, 2.2, -11.2, 0xffb070, 0, 12], [8.6, 2.0, -23.2, 0xffa860, 0, 9], [CY.x, 2.4, CY.z, 0xffb070, 0, 11]].map(function (l) {
      var pl = new T.PointLight(l[3], 0, l[5], 1.6); pl.position.set(l[0], l[1], l[2]); pl.userData = { day: l[4] }; scene.add(pl); return pl;
    });
    out.warmMesh = new T.Mesh(WB.build(), warmMat); scene.add(out.warmMesh);
    scene.add(new T.Mesh(GB.build(), ledMat)); scene.add(new T.Mesh(EB.build(), emberMat));
    var _w = new T.Color(), _w2 = new T.Color(), nightK = 0, lampK = 0;
    out.setEnv = function (e, on, amb) {
      nightK = e.night; lampK = on;
      warmMat.color.setRGB(0.78, 0.72, 0.58).multiplyScalar(amb).lerp(_w.setRGB(4.6, 2.8, 1.2), on);
      lights[0].intensity = 2 + on * 4.2; lights[1].intensity = 3.2 + on * 4; lights[2].intensity = 3.5 + on * 3;
      lights[3].intensity = on * 10; lights[4].intensity = on * 9; lights[5].intensity = on * 8;
      _w.copy(e.hemiS).multiplyScalar(0.55 + e.hemiI * 0.4).add(_w2.copy(e.sunCol).multiplyScalar(e.sunI * 0.12));
      for (var i = 0; i < puffs.length; i++) puffs[i].s.material.color.copy(_w);
    };
    out.update = function (dt, t, st) {
      var i;
      c.camPos = st.camera.position;
      ledMat.color.setRGB(0.25, 1.0, 0.42).multiplyScalar(1.7 + 1.1 * Math.sin(t * 5) * Math.sin(t * 1.7) + nightK * 1.2);
      emberMat.color.setRGB(1.0, 0.38, 0.1).multiplyScalar(2.2 + 0.9 * Math.sin(t * 3.1) * Math.sin(t * 1.3) + nightK * 1.5);
      lights[0].intensity *= 1;
      for (i = 0; i < fans.length; i++) fans[i].rotateY(dt * (7 + i));
      for (i = 0; i < rotors.length; i++) rotors[i].rotation.z = t * 0.85 + i * 1.3;
      for (i = 0; i < puffs.length; i++) {
        var o = puffs[i], tau = (t * 0.16 + o.o) % 1;
        o.s.position.set(o.p.x + tau * o.d + Math.sin(tau * 6 + i) * 0.1, o.p.y + tau * o.rise, o.p.z + tau * o.d * 0.4);
        o.s.scale.setScalar(o.size * (0.5 + tau * 1.6));
        o.s.material.opacity = Math.sin(PI * tau) * o.a;
      }
      for (i = 0; i < sparks.length; i++) {
        var ts = (t * 0.33 + i / sparks.length) % 1;
        sparks[i].position.set(out.embers.x + Math.sin(i * 2.4 + ts * 4) * 0.25 * ts, out.embers.y + 0.3 + ts * 2.2, out.embers.z + Math.cos(i * 1.7 + ts * 3) * 0.25 * ts);
        sparks[i].scale.setScalar(0.07 * (1 - ts * 0.5));
        sparks[i].material.opacity = Math.sin(PI * ts) * (0.4 + 0.6 * nightK);
      }
    };
    return out;
  };
})();
