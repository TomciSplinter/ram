/* The island: terrain, felt props, the places Pog spends his day, sky, water and lights. */
(function () {
  'use strict';
  if (!window.THREE) return;
  var T = THREE, PW = window.PW;
  var clamp = PW.clamp, lerp = PW.lerp, smooth = PW.smooth, damp = PW.damp, M = PW.mat, tint = PW.tint;
  var PI = Math.PI, D2R = PW.D2R;
  var WATER_Y = -0.32;
  var UP = new T.Vector3(0, 1, 0), XA = new T.Vector3(1, 0, 0);

  // ------------------------------------------------------------ terrain
  // A wide snowy valley: the old island is now the village green, the lake lies to the west,
  // the night market and paddies to the south-east, the sledging hill to the north-east.
  // An old walled town on a dry winter plain. North is -z. The city wall runs along z = WALL_Z,
  // a canal crosses east-west at CANAL.z with two humpbacked bridges.
  var WALL_Z = -30, WALL_S = 54, WALL_X = 58, GATE_Z = -8, CANAL = { z: 15, w: 2.6 };
  var BRIDGES = [{ x: 0, hw: 2.3 }, { x: 27, hw: 1.6 }, { x: -34, hw: 1.6 }];
  function rectSoft(x, z, x0, x1, z0, z1, m) {
    return smooth((x - x0) / m) * smooth((x1 - x) / m) * smooth((z - z0) / m) * smooth((z1 - z) / m);
  }
  /* the canal runs straight through the town and wanders as a river outside it */
  function canalZ(x) { var a = Math.abs(x) - 72; return CANAL.z + (a > 0 ? 18 * Math.sin(a / 42) * smooth(a / 25) : 0); }
  function groundY(x, z) {
    var r = Math.hypot(x, z);
    var town = Math.max(rectSoft(x, z, -66, 66, -38, 62, 7), rectSoft(x, z, 62, 232, -48, 14, 7));     // the city, and the airfield east of it
    var y = (1 - town) * (0.8 * Math.sin(x * 0.045 + 1.0) * Math.cos(z * 0.04 - 0.5) + 0.7 + 0.18 * Math.sin(x * 0.6 + 1.4 * Math.sin(z * 0.3)) * Math.sin(z * 0.55 + x * 0.2));
    y += 0.035 * Math.sin(x * 0.9 + 0.3) * Math.cos(z * 0.8 + 1.1);
    var dc = Math.abs(z - canalZ(x)), ce = smooth((430 - Math.abs(x)) / 20), wide = CANAL.w + 3.5 * smooth((Math.abs(x) - 70) / 30);
    if (ce > 0) y = lerp(y, Math.min(y, -1.45), ce * smooth((wide + 0.9 - dc) / 1.1));
    var rim = smooth((r - 250) / 110), gap = x > 0 ? smooth((x / (r + 1e-3) - 0.86) / 0.09) : 0;      // the hills open to the east, where the planes come in
    return y + rim * rim * 55 * (1 - 0.9 * gap);
  }
  function bridgeAt(x, z) {
    var dc = Math.abs(z - CANAL.z), span = CANAL.w + 2.2;
    if (dc > span) return 0;
    for (var i = 0; i < BRIDGES.length; i++) if (Math.abs(x - BRIDGES[i].x) < BRIDGES[i].hw) return 0.12 + 1.05 * (1 - (dc / span) * (dc / span));
    return 0;
  }
  function onLand(x, z, margin) { return Math.hypot(x, z) < 160 - (margin || 0); }
  function canWalk(x, z) {
    if (Math.hypot(x, z) > 158) return false;
    if (Math.abs(z - canalZ(x)) < CANAL.w + 0.35 + 3.5 * smooth((Math.abs(x) - 70) / 30) && !bridgeAt(x, z)) return false;
    var ax = Math.abs(x);
    if ((Math.abs(z - WALL_Z) < 2.5 || Math.abs(z - WALL_S) < 2.5) && ax > 1.7 && ax < WALL_X + 2.5) return false;
    if (Math.abs(ax - WALL_X) < 2.5 && z > WALL_Z - 2.5 && z < WALL_S + 2.5 && Math.abs(z - GATE_Z) > 1.7) return false;
    return true;
  }
  /* paving, plinths and slabs that stand proud of the earth: he walks on top of them, not through them */
  var PLATS = {}, PCELL = 6;
  function addPlat(cx, cz, hw, hd, ax, az, top) {
    var r = Math.hypot(hw, hd), p = { x: cx, z: cz, hw: hw + 0.04, hd: hd + 0.04, ax: ax, az: az, top: top };
    for (var i = Math.floor((cx - r) / PCELL); i <= Math.floor((cx + r) / PCELL); i++) for (var j = Math.floor((cz - r) / PCELL); j <= Math.floor((cz + r) / PCELL); j++) {
      var k = i + ',' + j; (PLATS[k] || (PLATS[k] = [])).push(p);
    }
  }
  function floorY(x, z) {
    var g = groundY(x, z), b = bridgeAt(x, z), l = PLATS[Math.floor(x / PCELL) + ',' + Math.floor(z / PCELL)];
    if (b > g) g = b;
    if (l) for (var i = 0; i < l.length; i++) {
      var p = l[i]; if (p.top <= g) continue;
      var dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx * p.ax + dz * p.az) <= p.hw && Math.abs(dz * p.ax - dx * p.az) <= p.hd) g = p.top;
    }
    return g;
  }
  /* winter fields in strips and patches, seen from far above */
  var FIELDS = [0xb5a063, 0x94805f, 0xa6a06c, 0x8c7a5c, 0xbdb08a, 0x9a9a6e, 0xa88f66].map(function (h) { return new THREE.Color(h); });
  function fieldTint(c, x, z, fine) {
    var out = 1 - rectSoft(x, z, -66, 66, -38, 62, 5);
    if (out < 0.01) return;
    var u = (x + 0.35 * z) / 34, v = (z - 0.3 * x) / 21, iu = Math.floor(u), iv = Math.floor(v + (iu % 2) * 0.5);
    var h = Math.abs(Math.sin(iu * 127.1 + iv * 311.7) * 43758.5453) % 1;
    var edge = Math.min(Math.abs(u - iu - 0.5), 0.5) , ev = Math.abs((v + (iu % 2) * 0.5) - iv - 0.5);
    c.lerp(FIELDS[Math.floor(h * FIELDS.length) % FIELDS.length], out * 0.85);
    if (fine) c.multiplyScalar(1 - 0.08 * out * (0.5 + 0.5 * Math.sin((x * Math.cos(h * 3) + z * Math.sin(h * 3)) * 2.6)));
    c.multiplyScalar(1 - 0.22 * out * Math.max(smooth((edge - 0.44) / 0.05), smooth((ev - 0.42) / 0.06)));   // hedges and ditches between plots
    var dcz = Math.abs(z - canalZ(x));
    c.lerp(MUD, smooth((CANAL.w + 5.5 - dcz) / 2.5) * 0.9);
  }
  var MUD = new THREE.Color(0x6f6252);
  function snowAt() { return 0; }
  var SNOW = 0xe3e9f0;

  var C = {
    grass: [0x86a155, 0x7a9650, 0x97ad60, 0xa8b468],
    sand: 0xdccba5, wet: 0xb9a780,
    bark: 0x7b5b45, barkDark: 0x66493a,
    leaf: [0x5e7f3f, 0x6b8b45, 0x7a994c, 0x8ba655],
    pine: [0x4d6e48, 0x567a4e, 0x466443],
    wood: 0xa57b51, woodDark: 0x4c3125, woodPale: 0xc39a6b,
    soil: 0x6a4a36, terracotta: 0xc8714d,
    velvet: 0x8d1d2b, velvetDark: 0x6c1421,
    cream: 0xf1e6cf, white: 0xf5f1e6, butter: 0xe9c768, mustard: 0xd7a84a,
    pink: 0xe59a9a, rose: 0xd98d86, roseDark: 0xb9534f,
    blue: 0x6f93ad, teal: 0x4f8a8b, stone: 0x9a968c, metal: 0x3b3a3d,
    stripeRed: 0xb9564e, stripeBlue: 0x6f8fb0, popRed: 0xc23a36,
    red: 0xb9302a, gold: 0xd8a63f, tile: 0x566462, tileDark: 0x434e4d, bamboo: 0x86b25a, bambooDark: 0x5f8c44, clay: 0x9a5a40, blossom: [0xe35a74, 0xf090a6]
  };

  PW.World = function (scene, pog, opts) {
    opts = opts || {};
    var self = this;
    var rnd = PW.rng(20261212);
    this.groundY = floorY;
    this.canWalk = canWalk;
    this.colliders = [];
    this.spots = {};
    this.spotList = [];
    this.wanderC = { x: 0.3, z: -9 };
    this.night = 0;

    var updaters = [];
    // things the camera must not pass through: {x,z,r,h} posts and cones, or {box,x,z,hw,hd,cs,sn,h}
    this.blockers = [];
    function blk(b) { self.blockers.push(b); }
    function col(ax, az, r, bx, bz) {
      self.colliders.push({ ax: ax, az: az, bx: bx === undefined ? ax : bx, bz: bz === undefined ? az : bz, r: r });
    }

    var worldMat = PW.makeFelt({ vertexColors: true, attr: true, freq: 9, amt: 0.1, rim: 0.55, bump: 0.014, tex: 0 });
    var B = new PW.Builder();

    function blob(x, y, z, rx, ry, rz, color, o) {
      o = o || {};
      B.add(PW.sphereGeo(o.ws || 9, o.hs || 6), M(x, y, z, o.tx || 0, o.yaw || 0, o.tz || 0, rx, ry, rz), color, o);
    }
    function cyl(rt, rb, h, seg, m, color, o) { B.add(new T.CylinderGeometry(rt, rb, h, seg || 8, 1), m, color, o); }
    function box(w, h, d, r, m, color, o) { B.add(PW.rbox(w, h, d, r), m, color, o); }
    function propMesh(builder) {
      var m = new T.Mesh(builder.build(), worldMat);
      m.castShadow = true; m.receiveShadow = true;
      return m;
    }
    function rodBetween(builder, a, b, r, color, o) {
      var d = new T.Vector3().subVectors(b, a), len = d.length();
      var q = new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
      var m = new T.Matrix4().compose(new T.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1));
      builder.add(new T.CylinderGeometry(r, r, len, 6, 1), m, color, o);
    }

    // red paper lanterns: caps and tassels are felt, the glowing bodies share one mesh
    var LB = new PW.Builder();
    var redLampMat = new T.MeshBasicMaterial({ color: 0xffffff });
    function redLantern(x, y, z, s, cord) {
      s = s || 1;
      LB.add(PW.sphereGeo(12, 8), M(x, y, z, 0, 0, 0, 0.17 * s, 0.145 * s, 0.17 * s), 0xffffff);
      cyl(0.075 * s, 0.075 * s, 0.045 * s, 8, M(x, y + 0.15 * s, z), C.gold, { felt: 0.3 });
      cyl(0.075 * s, 0.075 * s, 0.045 * s, 8, M(x, y - 0.15 * s, z), C.gold, { felt: 0.3 });
      cyl(0.016 * s, 0.022 * s, 0.2 * s, 5, M(x, y - 0.27 * s, z), C.red, { felt: 0.8 });
      if (cord) cyl(0.008, 0.008, cord, 4, M(x, y + 0.17 * s + cord / 2, z), C.metal, { felt: 0.2 });
    }
    // tiled hip roof with upturned corners
    function eaveRoof(cx, y, cz, yaw, w, d, h, snow) {
      var base = M(cx, y, cz, 0, yaw, 0);
      function at(l) { return base.clone().multiply(l); }
      var g = new T.CylinderGeometry(0.2, 0.7071, 1, 4, 1);
      g.rotateY(PI / 4);
      B.add(g, at(M(0, h / 2, 0, 0, 0, 0, w, h, d)), C.tile, { felt: 0.7 });
      box(Math.max(0.3, w * 0.26), 0.09, 0.11, 0.035, at(M(0, h + 0.02, 0)), C.tileDark, { felt: 0.6 });
      B.add(PW.sphereGeo(8, 6), at(M(0, h + 0.13, 0, 0, 0, 0, 0.07, 0.09, 0.07)), C.gold, { felt: 0.3 });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
        B.add(new T.ConeGeometry(0.07, 0.42, 6, 1), at(M(c[0] * w * 0.5, 0.1, c[1] * d * 0.5, 0.95, Math.atan2(c[0], c[1]), 0)), C.tile, { felt: 0.7 });
      });
      if (snow) B.add(g, at(M(0, h / 2 + 0.1, 0, 0, 0, 0, w * 0.965, h, d * 0.965)), SNOW);
    }
    function bamboo(x, z, n, s) {
      var gy = groundY(x, z);
      var sw = function (v) { return clamp((v.y - gy) / 4.2, 0, 1) * 0.9; };
      for (var i = 0; i < n; i++) {
        var a = rnd() * PI * 2, r = 0.1 + rnd() * 0.5;
        var h = (2.8 + rnd() * 1.6) * s;
        var m = M(x + Math.cos(a) * r, gy, z + Math.sin(a) * r, (rnd() - 0.5) * 0.16, rnd() * 6.28, 0);
        B.add(new T.CylinderGeometry(0.03, 0.05, h, 6, 1), m.clone().multiply(M(0, h / 2, 0)), tint(C.bamboo, rnd, 0.08), { sway: sw, felt: 0.5 });
        for (var k = 1; k < 5; k++) B.add(new T.CylinderGeometry(0.056, 0.056, 0.03, 6, 1), m.clone().multiply(M(0, h * k / 5, 0)), C.bambooDark, { sway: sw, felt: 0.5 });
        for (k = 0; k < 7; k++) {
          var ly = h * (0.5 + rnd() * 0.5), la = rnd() * 6.28;
          B.add(PW.sphereGeo(6, 4), m.clone().multiply(M(Math.sin(la) * 0.2, ly, Math.cos(la) * 0.2, 0.5 + rnd() * 0.5, la, 0, 0.05, 0.02, 0.26)), tint(0x7aa650, rnd, 0.1), { sway: sw });
        }
      }
      col(x, z, 0.55);
    }
    // a winter plum: dark crooked branches, pink blossom, a little snow
    function plumTree(x, z) {
      var base = new T.Vector3(x, groundY(x, z), z);
      [[[0, 0, 0], [0.15, 1.1, 0.05], 0.13], [[0.15, 1.1, 0.05], [-0.25, 1.9, -0.1], 0.1],
        [[0.15, 1.1, 0.05], [0.95, 1.75, 0.3], 0.075], [[-0.25, 1.9, -0.1], [-0.95, 2.45, 0.25], 0.06],
        [[-0.25, 1.9, -0.1], [0.3, 2.75, -0.45], 0.06], [[0.95, 1.75, 0.3], [1.5, 2.3, -0.1], 0.045],
        [[0.3, 2.75, -0.45], [0.9, 3.15, -0.2], 0.04], [[-0.95, 2.45, 0.25], [-1.35, 3.0, -0.15], 0.04]].forEach(function (p) {
        var a = new T.Vector3(p[0][0], p[0][1], p[0][2]).add(base), b = new T.Vector3(p[1][0], p[1][1], p[1][2]).add(base);
        rodBetween(B, a, b, p[2], 0x4a3a34, { felt: 0.8 });
        if (p[2] > 0.11) return;
        var n = Math.round(a.distanceTo(b) * 8);
        for (var i = 0; i < n; i++) {
          var q = new T.Vector3().lerpVectors(a, b, 0.2 + rnd() * 0.8);
          blob(q.x + (rnd() - 0.5) * 0.24, q.y + (rnd() - 0.2) * 0.2, q.z + (rnd() - 0.5) * 0.24, 0.08, 0.065, 0.08, C.blossom[i % 2], { ws: 6, hs: 5, sway: 0.25 });
        }
        var mid = new T.Vector3().lerpVectors(a, b, 0.55);
        blob(mid.x, mid.y + p[2] + 0.03, mid.z, 0.2, 0.05, 0.11, SNOW, { ws: 8, hs: 4, yaw: Math.atan2(b.x - a.x, b.z - a.z) + PI / 2 });
      });
      col(x, z, 0.3);
    }

    // ------------------------------------------------------------- ground
    (function () {
      var g = new T.PlaneGeometry(2, 2, 210, 210);
      g.rotateX(-PI / 2);
      var P = g.attributes.position, cols = new Float32Array(P.count * 3);
      var dust = new T.Color(0xb39f84), dark = new T.Color(0x8d7c66), straw = new T.Color(0xb5a063), pale = new T.Color(0xc9b99c), mud = new T.Color(0x6f6252), field = new T.Color(0x94805f);
      var c = new T.Color();
      for (var i = 0; i < P.count; i++) {
        var ux = P.getX(i), uz = P.getZ(i);
        var x = 130 * ux * Math.abs(ux), z = 130 * uz * Math.abs(uz), y = groundY(x, z);
        P.setXYZ(i, x, y, z);
        var n1 = Math.sin(x * 0.31 + 1.7 * Math.sin(z * 0.23)) * Math.sin(z * 0.37 + 0.4), n2 = Math.sin(x * 1.3 + z * 0.7) * Math.sin(z * 1.7 - x * 0.4);
        c.copy(dust).lerp(pale, clamp(0.5 + n1 * 0.5, 0, 1) * 0.5).lerp(dark, clamp(n2 * 0.5 + 0.2, 0, 1) * 0.35);
        fieldTint(c, x, z, true);
        c.multiplyScalar(1 - 0.12 * (Math.sin(x * 0.09 + z * 0.06) * 0.5 + 0.5));
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T.BufferAttribute(cols, 3));
      g.computeVertexNormals();
      var mesh = new T.Mesh(g, PW.makeFelt({ vertexColors: true, freq: 5, amt: 0.1, rim: 0.25, bump: 0.04, tex: 1 }));
      mesh.receiveShadow = true;
      scene.add(mesh);
      self.ground = mesh;
      // the wider plain, coarse: only ever seen from far above or at the horizon
      var g2 = new T.PlaneGeometry(1400, 1400, 220, 220);
      g2.rotateX(-PI / 2);
      var P2 = g2.attributes.position, cols2 = new Float32Array(P2.count * 3);
      for (i = 0; i < P2.count; i++) {
        x = P2.getX(i); z = P2.getZ(i);
        var inner = Math.max(Math.abs(x), Math.abs(z)) < 124;
        P2.setY(i, groundY(x, z) - (inner ? 2.5 : 0.12));
        n1 = Math.sin(x * 0.031 + 1.7 * Math.sin(z * 0.023)) * Math.sin(z * 0.037 + 0.4);
        c.copy(dust).lerp(pale, clamp(0.5 + n1 * 0.5, 0, 1) * 0.5);
        fieldTint(c, x, z, false);
        var rr2 = Math.hypot(x, z), hill = smooth((rr2 - 270) / 90) * (1 - 0.9 * (x > 0 ? smooth((x / (rr2 + 1e-3) - 0.86) / 0.09) : 0));
        c.lerp(dark, hill * 0.7);
        cols2[i * 3] = c.r; cols2[i * 3 + 1] = c.g; cols2[i * 3 + 2] = c.b;
      }
      g2.setAttribute('color', new T.BufferAttribute(cols2, 3));
      g2.computeVertexNormals();
      var far = new T.Mesh(g2, mesh.material);
      far.receiveShadow = true;
      scene.add(far);
    })();

    // -------------------------------------------------------------- trees
    function bigTree(x, z) {
      var gy = groundY(x, z);
      cyl(0.3, 0.48, 4.1, 10, M(x, gy + 2.0, z, 0.03, 0, -0.03), C.bark, { felt: 0.8 });
      var i, a;
      for (i = 0; i < 5; i++) {
        a = i * 1.3 + 0.4;
        blob(x + Math.cos(a) * 0.42, gy + 0.08, z + Math.sin(a) * 0.42, 0.24, 0.2, 0.3, C.barkDark, { yaw: -a, felt: 0.8 });
      }
      cyl(0.11, 0.2, 2.6, 7, M(x + 0.9, gy + 4.2, z + 0.5, 0, 0.5, -1.05), C.bark, { felt: 0.8 });
      cyl(0.1, 0.18, 2.4, 7, M(x - 0.7, gy + 4.3, z - 0.7, 0, 2.4, -1.0), C.bark, { felt: 0.8 });
      cyl(0.09, 0.16, 2.2, 7, M(x + 0.2, gy + 4.4, z - 0.9, 0, -1.4, -0.9), C.bark, { felt: 0.8 });
      for (i = 0; i < 34; i++) {
        a = rnd() * PI * 2;
        var rho = Math.sqrt(rnd()) * 3.7;
        var h = 4.25 + (1 - (rho / 3.7) * (rho / 3.7)) * 1.5 + (rnd() - 0.5) * 0.7;
        var rx = 0.42 + rnd() * 0.45, ry = 0.24 + rnd() * 0.16;
        blob(x + 0.2 + Math.cos(a) * rho, gy + h, z + 0.3 + Math.sin(a) * rho, rx, ry, rx * (0.75 + rnd() * 0.5),
          tint(C.leaf[i % 4], rnd, 0.1), { yaw: rnd() * 6, tx: (rnd() - 0.5) * 0.5, tz: (rnd() - 0.5) * 0.5, sway: 0.8 });
      }
      col(x, z, 0.5);
      blk({ x: x, z: z, r: 0.55, h: 4.3 });
    }
    function roundTree(x, z, s) {
      var gy = groundY(x, z);
      cyl(0.11 * s, 0.19 * s, 1.7 * s, 8, M(x, gy + 0.85 * s, z, 0, 0, 0.03), C.bark, { felt: 0.8 });
      var pts = [[0, 2.35, 0, 1.0], [0.6, 2.0, 0.2, 0.75], [-0.55, 2.05, 0.3, 0.72], [0.1, 2.0, -0.6, 0.78], [-0.2, 2.75, -0.1, 0.7], [0.3, 2.65, 0.35, 0.6], [-0.3, 1.8, -0.4, 0.6]];
      pts.forEach(function (p, i) {
        blob(x + p[0] * s, gy + p[1] * s, z + p[2] * s, p[3] * s, p[3] * 0.88 * s, p[3] * s, tint(C.leaf[(i + 1) % 4], rnd, 0.08), { ws: 12, hs: 8, sway: 0.5 });
        if (snowAt(x, z) > 0.5 && i < 5) blob(x + p[0] * s, gy + (p[1] + p[3] * 0.52) * s, z + p[2] * s, p[3] * 0.82 * s, p[3] * 0.42 * s, p[3] * 0.82 * s, SNOW, { ws: 12, hs: 7, sway: 0.5 });
      });
      col(x, z, 0.32 * s);
    }
    function bough(r, h, hs) {                     // a cone with drooping, uneven tips, like a snow-laden fir
      var g = new T.ConeGeometry(r, h, 14, hs), P = g.attributes.position;
      for (var i = 0; i < P.count; i++) {
        var x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        if (Math.hypot(x, z) < 1e-4) continue;
        var k = Math.round(Math.atan2(z, x) / (PI / 7)), long = (k & 1) === 1, low = (h / 2 - y) / h;
        var sc = (long ? 1.12 : 0.74) * low + (1 - low);
        P.setXYZ(i, x * sc, y - (long ? 0.12 * h * low * low : 0), z * sc);
      }
      g.computeVertexNormals();
      return g;
    }
    function pine(x, z, s) {
      var gy = groundY(x, z);
      cyl(0.1 * s, 0.16 * s, 1.0 * s, 7, M(x, gy + 0.5 * s, z), C.barkDark, { felt: 0.8 });
      var tiers = [[1.05, 1.5, 1.35], [0.82, 1.3, 2.2], [0.58, 1.15, 3.0], [0.34, 0.9, 3.7]];
      tiers.forEach(function (t, i) {
        var yaw = rnd() * 3;
        B.add(bough(t[0] * s, t[1] * s, 2), M(x, gy + t[2] * s, z, 0, yaw, 0), tint(C.pine[i % 3], rnd, 0.07), { sway: 0.12 + i * 0.12 });
        B.add(bough(t[0] * s * 0.78, t[1] * s * 0.62, 1), M(x, gy + (t[2] + t[1] * 0.21) * s, z, 0, yaw, 0), SNOW, { sway: 0.12 + i * 0.12 });
      });
      col(x, z, 0.34 * s);
      blk({ x: x, z: z, r: 1.08 * s, h: 4.25 * s, cone: true });
    }
    function bush(x, z, s, berries) {
      var gy = groundY(x, z);
      [[0, 0.3, 0, 0.5], [0.38, 0.24, 0.1, 0.36], [-0.34, 0.24, -0.08, 0.38], [0.05, 0.22, 0.34, 0.33]].forEach(function (p, i) {
        blob(x + p[0] * s, gy + p[1] * s, z + p[2] * s, p[3] * s, p[3] * 0.8 * s, p[3] * s, tint(C.leaf[(i + 2) % 4], rnd, 0.08), { sway: 0.25 });
      });
      if (berries) for (var i = 0; i < 6; i++) {
        var a = rnd() * 6.28, e = 0.3 + rnd() * 0.9;
        blob(x + Math.cos(a) * Math.cos(e) * 0.5 * s, gy + (0.3 + Math.sin(e) * 0.42) * s, z + Math.sin(a) * Math.cos(e) * 0.5 * s, 0.05, 0.05, 0.05, C.popRed, { ws: 6, hs: 4, felt: 0.4 });
      }
    }
    var tuftGeo = new T.ConeGeometry(0.035, 0.26, 4, 1);
    function tuft(x, z, s) {
      var gy = groundY(x, z);
      for (var i = 0; i < 3; i++) {
        var a = rnd() * 6.28;
        B.add(tuftGeo, M(x + Math.cos(a) * 0.05, gy + 0.11 * s, z + Math.sin(a) * 0.05, 0.22 + rnd() * 0.3, a, 0, s),
          tint(C.grass[2 + (i & 1)], rnd, 0.1), { sway: function (v, l) { return (l.y + 0.13) * 2.4; } });
      }
    }
    function flower(x, z, color, h) {
      var gy = groundY(x, z);
      h = h || 0.3;
      cyl(0.012, 0.016, h, 4, M(x, gy + h / 2, z), 0x6f8f48, { sway: function (v, l) { return (l.y + h / 2) * 1.6; } });
      blob(x, gy + h + 0.03, z, 0.06, 0.05, 0.06, color, { ws: 7, hs: 5, sway: h * 1.7 });
      blob(x, gy + h + 0.055, z, 0.026, 0.02, 0.026, C.butter, { ws: 5, hs: 4, sway: h * 1.7 });
    }
    function rock(x, z, s, y) {
      var gy = y === undefined ? groundY(x, z) : y;
      blob(x, gy + 0.12 * s, z, 0.42 * s, 0.26 * s, 0.34 * s, tint(C.stone, rnd, 0.1), { yaw: rnd() * 3, ws: 8, hs: 6, felt: 0.7 });
    }


    var lampMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var glowTex = PW.softDot(64, 0.2);
    var lanternMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var places = PW.buildPlaces({ B: B, LB: LB, C: C, rnd: rnd, scene: scene, pog: pog, groundY: groundY, floorY: floorY, plat: addPlat, col: col, blob: blob, cyl: cyl, box: box,
      rodBetween: rodBetween, redLantern: redLantern, eaveRoof: eaveRoof, propMesh: propMesh, bamboo: bamboo, plate: plate, blk: blk, colliders: self.colliders,
      WATER_Y: WATER_Y, CANAL: CANAL, BRIDGES: BRIDGES, WALL_Z: WALL_Z, WALL_S: WALL_S, WALL_X: WALL_X, GATE_Z: GATE_Z, canalZ: canalZ, lampMat: lampMat, glowTex: glowTex, zzz: updateZzz, canWalk: canWalk });

    // ------------------------------------------- static world: one mesh
    var clouds = (function () {
      var cb = new PW.Builder(), cr = PW.rng(99);
      for (var i = 0; i < 9; i++) {
        var a = (i / 9) * PI * 2 + cr() * 0.4, r = 80 + cr() * 80, y = 34 + cr() * 18, s = 4.5 + cr() * 4.5;
        var cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        if (cx > 30) continue;                           // the eastern sky is kept clear for the jet's way in
        [[0, 0, 0, 1], [1.1, -0.15, 0.2, 0.75], [-1.15, -0.1, -0.1, 0.8], [0.4, 0.35, -0.3, 0.7], [-0.5, 0.3, 0.3, 0.62], [1.9, -0.3, 0, 0.5], [-2.0, -0.28, 0.1, 0.52]].forEach(function (p) {
          cb.add(PW.sphereGeo(12, 8), M(cx + p[0] * s, y + p[1] * s, cz + p[2] * s, 0, cr() * 3, 0, p[3] * s, p[3] * s * 0.62, p[3] * s * 0.9), 0xf7f2e8);
        });
      }
      var m = new T.Mesh(cb.build(), worldMat);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    })();

    scene.add(new T.Mesh(LB.build(), redLampMat));

    var staticMesh = new T.Mesh(B.build(), worldMat);
    staticMesh.castShadow = true;
    staticMesh.receiveShadow = true;
    staticMesh.frustumCulled = false;
    staticMesh.customDepthMaterial = PW.makeSwayDepth();
    scene.add(staticMesh);

    // -------------------------------------- painted plaques: couplets and 福
    function plate(w, h, text, vertical) {
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var g = c.getContext('2d');
      var tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      var fam = '"Ma Shan Zheng", "Kaiti SC", "STKaiti", "KaiTi", "PingFang SC", "Noto Sans SC", serif';
      function draw() {
        g.fillStyle = '#b9302a'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#e2b24c'; g.lineWidth = Math.max(3, w * 0.05);
        g.strokeRect(w * 0.08, w * 0.08, w - w * 0.16, h - w * 0.16);
        g.fillStyle = '#f3cd6a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        var n = text.length, size = vertical ? Math.min(w * 0.62, (h * 0.84) / n) : w * 0.62;
        g.font = Math.round(size) + 'px ' + fam;
        for (var i = 0; i < n; i++) g.fillText(text.charAt(i), w / 2, vertical ? h * 0.08 + (h * 0.84) * (i + 0.5) / n : h / 2 + size * 0.04);
        tex.needsUpdate = true;
      }
      draw();
      if (document.fonts && document.fonts.load) document.fonts.load('32px "Ma Shan Zheng"', text).then(draw, function () {});
      return tex;
    }

    // ------------------------------------------------ shared small things
    var zTex = (function () {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.font = 'italic 700 54px Georgia, serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('z', 32, 30);
      var t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      return t;
    })();
    var zzz = [0, 1, 2].map(function () {
      var s = new T.Sprite(new T.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false, color: 0xfff3d6, opacity: 0 }));
      s.visible = false;
      scene.add(s);
      return s;
    });
    var _hv = new T.Vector3();
    var zAmt = 0;
    function updateZzz(t, amt) {
      zAmt = Math.max(zAmt, amt);
    }
    function drawZzz(t) {
      pog.head.getWorldPosition(_hv);
      for (var i = 0; i < 3; i++) {
        var tau = (t * 0.2 + i / 3) % 1, s = zzz[i];
        s.visible = zAmt > 0.02;
        s.position.set(_hv.x + 0.25 + tau * 0.45 + Math.sin(tau * 7 + i) * 0.06, _hv.y + 0.5 + tau * 0.95, _hv.z + 0.1);
        s.material.opacity = Math.sin(PI * tau) * zAmt * 0.95;
        s.scale.setScalar(0.16 + tau * 0.2);
      }
      zAmt = 0;
    }

    places.spots.forEach(function (s) { self.spots[s.id] = s; self.spotList.push(s); });
    this.jet = places.jet;
    this.nav = places.nav || [];

    // ----------------------------------------------------------- snowfall
    var snowU = { uTime: PW.U.uTime, uPx: { value: 600 }, uCol: { value: new T.Color(1, 1, 1) }, uA: { value: 1 } };
    (function () {
      var n = 700, pos = [], ph = [];
      for (var i = 0; i < n; i++) {
        var a = rnd() * PI * 2, r = Math.sqrt(rnd()) * 17;
        pos.push(Math.cos(a) * r, rnd() * 8, Math.sin(a) * r);
        ph.push(rnd() * 100);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('aPh', new T.Float32BufferAttribute(ph, 1));
      var pts = new T.Points(g, new T.ShaderMaterial({
        uniforms: snowU, transparent: true, depthWrite: false,
        vertexShader: [
          'attribute float aPh; uniform float uTime; uniform float uPx; varying float vA;',
          'void main(){',
          '  vec3 p = position;',
          '  p.y = mod(p.y - uTime * (0.45 + fract(aPh) * 0.35), 8.0);',
          '  p.x += sin(uTime * 0.6 + aPh) * 0.35; p.z += cos(uTime * 0.47 + aPh * 1.7) * 0.35;',
          '  vA = smoothstep(0.0, 0.6, p.y) * smoothstep(8.0, 6.8, p.y);',
          '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
          '  gl_Position = projectionMatrix * mv;',
          '  gl_PointSize = clamp((0.05 + fract(aPh * 7.3) * 0.05) * uPx / -mv.z, 1.5, uPx * 0.03);',
          '}'
        ].join('\n'),
        fragmentShader: 'varying float vA; uniform vec3 uCol; uniform float uA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.15, d) * vA * 0.9 * uA; gl_FragColor = vec4(uCol, a); }'
      }));
      pts.frustumCulled = false;
      scene.add(pts);
      self.snowPts = pts;
    })();

    // ---------------------------------------------------------------- sky
    var skyU = {
      uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, 1, 0) },
      uGlowCol: { value: new T.Color() }, uDiscCol: { value: new T.Color() }, uDiscCos: { value: 0.9985 },
      uStars: { value: 0 }, uTime: PW.U.uTime
    };
    var sky = new T.Mesh(new T.SphereGeometry(420, 32, 20), new T.ShaderMaterial({
      uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
      fragmentShader: [
        'varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uGlowCol; uniform vec3 uDiscCol;',
        'uniform float uDiscCos; uniform float uStars; uniform float uTime;',
        PW.NOISE_GLSL,
        'void main(){',
        '  vec3 d = normalize(vDir);',
        '  float h = d.y;',
        '  vec3 col = mix(uHor, uTop, pow(smoothstep(-0.03, 0.72, h), 0.75));',
        '  float sd = max(dot(d, uSunDir), 0.0);',
        '  col += uGlowCol * (pow(sd, 5.0) * 0.32 + pow(sd, 48.0) * 0.55);',
        '  col += uDiscCol * smoothstep(uDiscCos, uDiscCos + 0.0006, sd);',
        '  if (uStars > 0.003) {',
        '    vec3 p = d * 90.0; vec3 id = floor(p); vec3 f = fract(p) - 0.5;',
        '    float r = pwHash(id);',
        '    float s = step(0.955, r) * smoothstep(0.34, 0.0, length(f));',
        '    s *= 0.55 + 0.45 * sin(uTime * (0.8 + r * 2.5) + r * 60.0);',
        '    col += vec3(1.0, 0.96, 0.88) * s * uStars * (1.2 + 7.0 * pwHash(id + 9.0)) * smoothstep(0.02, 0.22, h);',
        '  }',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    }));
    sky.renderOrder = 50;          // drawn last at the far plane, so hidden sky costs nothing
    sky.frustumCulled = false;
    scene.add(sky);
    this.sky = sky;

    // -------------------------------------------------------------- water
    var waterU = T.UniformsUtils.merge([T.UniformsLib.fog, {
      uDeep: { value: new T.Color() }, uShallow: { value: new T.Color() }, uSkyTop: { value: new T.Color() }, uSkyHor: { value: new T.Color() },
      uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color() }, uFoam: { value: new T.Color() }
    }]);
    waterU.uTime = PW.U.uTime;
    var wgeo = new T.CircleGeometry(300, 72);
    wgeo.rotateX(-PI / 2);
    var water = new T.Mesh(wgeo, new T.ShaderMaterial({
      uniforms: waterU, fog: true,
      vertexShader: [
        'varying vec3 vW;',
        '#include <fog_pars_vertex>',
        'void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;',
        '#include <fog_vertex>',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uFoam; uniform float uTime;',
        'varying vec3 vW;',
        '#include <fog_pars_fragment>',
        PW.NOISE_GLSL,
        'float edgeR(float th){ return 12.3 + 0.8 * cos(2.0 * (th + 0.7853982)) + 0.35 * sin(5.0 * th + 1.0) + 0.25 * sin(9.0 * th + 2.0); }',
        'float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float wn(vec2 x){ vec2 i = floor(x); vec2 f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
        '  return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }',
        'float wv(vec2 p, float t){ return wn(p * 0.9 + vec2(t * 0.12, t * 0.07)) + 0.5 * wn(p * 2.3 - vec2(t * 0.15, -t * 0.1)) + 0.22 * wn(p * 5.1 + vec2(-t * 0.2, t * 0.16)); }',
        'void main(){',
        '  vec2 p = vW.xz; float t = uTime;',
        '  vec3 V = normalize(cameraPosition - vW);',
        '  float dist = length(cameraPosition - vW);',
        '  float e = 0.22; float n0 = wv(p, t);',
        '  float chop = 0.75 / (1.0 + dist * 0.035);',
        '  vec3 N = normalize(vec3((n0 - wv(p + vec2(e, 0.0), t)) * chop, 1.0, (n0 - wv(p + vec2(0.0, e), t)) * chop));',
        '  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
        '  vec3 R = reflect(-V, N);',
        '  vec3 skyc = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.7, R.y));',
        '  float th = atan(p.y, p.x); float r = length(p);',
        '  float shore = -40.0;',
        '  vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 2.8, shore));',
        '  vec3 col = mix(base, skyc, 0.2 + 0.8 * fres);',
        '  float sp = max(dot(R, uSunDir), 0.0);',
        '  col += uSunCol * (pow(sp, 220.0) * 3.2 + pow(sp, 20.0) * 0.12);',
        '  float foam = smoothstep(0.2, 0.0, abs(shore + 0.06 * sin(t * 0.8 + p.y * 1.3)));',
        '  col = mix(col, uFoam, foam * 0.5);',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <fog_fragment>',
        '}'
      ].join('\n')
    }));
    water.position.y = WATER_Y;
    if (places.paddy) places.paddy.material = water.material;
    water.frustumCulled = false;
    scene.add(water);

    // ------------------------------------------------------------- lights
    var sun = new T.DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    var smap = opts.shadowSize || 2048;
    sun.shadow.mapSize.set(smap, smap);
    sun.shadow.camera.left = -17.5; sun.shadow.camera.right = 17.5; sun.shadow.camera.top = 17.5; sun.shadow.camera.bottom = -17.5;
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.0007;
    sun.shadow.normalBias = 0.03;
    sun.target.position.set(-2.5, 0, 0);
    scene.add(sun);
    scene.add(sun.target);
    var hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
    scene.add(hemi);
    scene.fog = new T.FogExp2(0xffffff, 0.008);
    this.sun = sun;

    var _c = new T.Color(), _d = new T.Vector3(), _d2 = new T.Color();
    var warmOn = new T.Color(1.0, 0.66, 0.3), paper = new T.Color(0.86, 0.8, 0.66);

    /* e: one blended lighting keyframe (see CHAPTERS in main.js) */
    var sunDir = new T.Vector3(0, 1, 0);
    this.shadowAt = function (x, y, z, half) {
      sun.target.position.set(x, y, z);
      sun.position.copy(sunDir).multiplyScalar(90).add(sun.target.position);
      var sc = sun.shadow.camera;
      if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
    };
    this.setEnv = function (e) {
      PW.dirFromAzEl(e.sunAz, e.sunEl, _d);
      sunDir.copy(_d);
      sun.position.copy(_d).multiplyScalar(90).add(sun.target.position);
      sun.color.copy(e.sunCol); sun.intensity = e.sunI;
      hemi.color.copy(e.hemiS); hemi.groundColor.copy(e.hemiG); hemi.intensity = e.hemiI;
      scene.fog.color.copy(e.fog); scene.fog.density = e.fogD;
      skyU.uTop.value.copy(e.top); skyU.uHor.value.copy(e.hor); skyU.uSunDir.value.copy(_d);
      skyU.uGlowCol.value.copy(e.glowCol); skyU.uDiscCol.value.copy(e.discCol); skyU.uDiscCos.value = e.discCos;
      skyU.uStars.value = e.stars;
      waterU.uDeep.value.copy(e.deep); waterU.uShallow.value.copy(e.shallow);
      waterU.uSkyTop.value.copy(e.top); waterU.uSkyHor.value.copy(e.hor);
      waterU.uSunDir.value.copy(_d); waterU.uSunCol.value.copy(e.sunCol).multiplyScalar(e.glit);
      waterU.uFoam.value.copy(e.hemiS).multiplyScalar(0.3 + e.hemiI * 0.35);
      self.night = e.night;
      var on = e.lamps, amb = 0.22 + (1 - e.night) * 0.6;
      _c.copy(paper).multiplyScalar(amb).lerp(_d2.copy(warmOn).multiplyScalar(4.2), on);
      lampMat.color.copy(_c);
      lanternMat.color.copy(_c);
      redLampMat.color.setRGB(0.74, 0.15, 0.12).multiplyScalar(amb * 1.15).lerp(_d2.setRGB(3.6, 0.62, 0.3), on);
      places.setEnv(e, on, amb);
      snowU.uA.value = e.snow === undefined ? 1 : e.snow;
      snowU.uCol.value.copy(e.hemiS).multiplyScalar(0.55 + e.hemiI * 0.5).add(_d2.copy(e.sunCol).multiplyScalar(e.sunI * 0.14)).add(_d2.copy(warmOn).multiplyScalar(on * 0.45));
    };

    this.update = function (dt, t, st) {
      for (var i = 0; i < self.spotList.length; i++) {
        var s = self.spotList[i];
        s.update(dt, t, pog.spot === s ? pog.w : 0, st);
      }
      drawZzz(t);
      clouds.rotation.y = t * 0.004;
      sky.position.copy(st.camera.position);
      places.update(dt, t, st);
      self.fade = places.fade;
      if (self.snowPts) { var sk = st.target ? 0.6 : 0, tg = st.target || st.camera.position; self.snowPts.position.set(lerp(st.camera.position.x, tg.x, sk), Math.max(0, Math.min(st.camera.position.y, tg.y) - 3.2), lerp(st.camera.position.z, tg.z, sk)); }
      snowU.uPx.value = st.px;
    };

    /* true when nothing solid lies between the subject (t) and the camera (c), and the camera itself is in the open */
    function inside(b, dx, dz, y, m) {
      if (y > b.h + m) return false;
      if (b.box) return Math.abs(dx * b.cs - dz * b.sn) < b.hw + m && Math.abs(dx * b.sn + dz * b.cs) < b.hd + m;
      var r = (b.cone ? b.r * clamp(1 - y / b.h, 0, 1) : b.r) + m;
      return dx * dx + dz * dz < r * r;
    }
    this.sightClear = function (tx, ty, tz, cx, cy, cz, line) {
      var bs = self.blockers, n = bs.length, len = Math.hypot(cx - tx, cy - ty, cz - tz);
      var steps = Math.max(5, Math.min(44, Math.ceil(len / 0.8)));
      for (var s = line ? 1 : steps; s <= steps; s++) {
        var k = s / steps;
        if (k * len < 1.3) continue;
        var x = tx + (cx - tx) * k, y = ty + (cy - ty) * k, z = tz + (cz - tz) * k, last = s === steps;
        var m = last ? 0.5 : 0.12;
        if (!last && y < Math.max(floorY(x, z), WATER_Y) + 0.12) return false;
        for (var i = 0; i < n; i++) {
          var b = bs[i];
          if (y > b.h + m) continue;
          var dx = x - b.x, dz = z - b.z;
          if (!last && inside(b, tx - b.x, tz - b.z, ty, 0.3)) continue;      // he is standing in or under it
          if (b.box) {
            if (Math.abs(dx * b.cs - dz * b.sn) < b.hw + m && Math.abs(dx * b.sn + dz * b.cs) < b.hd + m) return false;
          } else {
            var r = (b.cone ? b.r * clamp(1 - y / b.h, 0, 1) : b.r) + m;
            if (dx * dx + dz * dz < r * r) return false;
          }
        }
      }
      return true;
    };
    this.setShadowSize = function (n) {
      sun.shadow.mapSize.set(n, n);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    };
    this.WATER_Y = WATER_Y;
  };
})();
