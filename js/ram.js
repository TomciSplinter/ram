/* Pog: a small felted creature. Rig, poses, and the little brain that walks him
   between places and settles him into whatever there is to do there. */
(function () {
  'use strict';
  if (!window.THREE) return;
  var T = THREE, PW = window.PW;
  var clamp = PW.clamp, lerp = PW.lerp, damp = PW.damp;

  var COL = { wool: 0xefe6d3, face: 0xf4ecdc, nose: 0xdf8f96, hoof: 0x4a4038, eye: 0x17120f, pcb: 0x3f7f3c, chip: 0x2a2a2d, gold: 0xd6a544, suit: 0x33323b, lapel: 0x45444f, shirt: 0xf1eee6, tie: 0x1c1b20 };
  var HIP = 0.9, SCALE = 1.0, RADIUS = 0.3;
  var Y_AXIS = new T.Vector3(0, 1, 0), PI2 = Math.PI / 2;

  /* a body lofted through superellipse sections [y, half-width, half-depth, squareness, z-centre] */
  PW.loft = function (secs, seg) {
    seg = seg || 28;
    var pos = [], uv = [], idx = [], i, j, n = secs.length, ring = seg + 1;
    for (i = 0; i < n; i++) {
      var s = secs[i], e = 2 / (s[3] || 2.4);
      for (j = 0; j <= seg; j++) {
        var a = j / seg * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
        pos.push(s[1] * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), e), s[0], (s[4] || 0) + s[2] * (sn < 0 ? -1 : 1) * Math.pow(Math.abs(sn), e));
        uv.push(j / seg, i / (n - 1));
      }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < seg; j++) { var a0 = i * ring + j, b0 = a0 + ring; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
    var bc = pos.length / 3; pos.push(0, secs[0][0], secs[0][4] || 0); uv.push(0.5, 0);
    var tc = bc + 1; pos.push(0, secs[n - 1][0], secs[n - 1][4] || 0); uv.push(0.5, 1);
    for (j = 0; j < seg; j++) { idx.push(bc, j, j + 1); idx.push(tc, (n - 1) * ring + j + 1, (n - 1) * ring + j); }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  /* the graphics card: three fans, a steel backplate, gold fingers, a green strip of light */
  PW.buildGpu = function () {
    var g = new T.Group();
    var dark = new T.MeshStandardMaterial({ color: 0x17181b, roughness: 0.55, metalness: 0.3 }), steel = new T.MeshStandardMaterial({ color: 0x9a9fa5, roughness: 0.35, metalness: 0.7 });
    function part(geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; g.add(m); return m; }
    part(new T.BoxGeometry(0.046, 0.13, 0.31), dark, 0, 0, 0);
    part(new T.BoxGeometry(0.006, 0.124, 0.3), steel, -0.027, 0, 0);
    part(new T.BoxGeometry(0.058, 0.15, 0.008), steel, 0, -0.005, -0.16);
    part(new T.BoxGeometry(0.006, 0.024, 0.13), new T.MeshStandardMaterial({ color: COL.gold, roughness: 0.4, metalness: 0.6 }), 0, -0.075, -0.04);
    [-0.1, 0, 0.1].forEach(function (z) {
      var ring = part(new T.TorusGeometry(0.043, 0.007, 6, 16), steel, 0.025, 0, z); ring.rotation.y = Math.PI / 2;
      var hub = part(new T.CylinderGeometry(0.016, 0.016, 0.008, 10), steel, 0.025, 0, z); hub.rotation.z = Math.PI / 2;
      for (var k = 0; k < 5; k++) { var bl = part(new T.BoxGeometry(0.004, 0.036, 0.014), dark, 0.024, Math.sin(k * 1.257) * 0.024, z + Math.cos(k * 1.257) * 0.024); bl.rotation.x = -k * 1.257; bl.castShadow = false; }
    });
    var glow = new T.Mesh(new T.BoxGeometry(0.03, 0.008, 0.26), new T.MeshBasicMaterial({ color: 0x55ff88 }));
    glow.position.set(0.004, 0.068, 0.0); g.add(glow);
    return { group: g, glow: glow.material };
  };

  PW.POSE0 = { py: 0, pitch: 0, roll: 0, hp: 0, hy: 0, hr: 0, aLx: 0, aLz: 0.08, aRx: 0, aRz: 0.08, eL: -0.3, eR: -0.15, lL: 0, lR: 0, kL: 0, kR: 0, ear: 0, eyes: 1, hat: 0, mouth: 0, gpu: 0 };
  var KEYS = Object.keys(PW.POSE0);

  function ell(rx, ry, rz, ws, hs) { return PW.ellipsoid(rx, ry, rz, ws || 22, hs || 16); }

  function ptSeg(px, pz, x0, z0, x1, z1) {
    var dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    var t = l2 > 0 ? clamp(((px - x0) * dx + (pz - z0) * dz) / l2, 0, 1) : 0;
    return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
  }
  function segDist(ax, az, bx, bz, cx, cz, dx, dz) {
    var rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
    if (Math.abs(den) > 1e-9) {
      var t = ((cx - ax) * sz - (cz - az) * sx) / den, u = ((cx - ax) * rz - (cz - az) * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
    }
    return Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz));
  }
  /* is the straight walk from a to b blocked by water or by something solid? */
  function blocked(env, ax, az, bx, bz) {
    var len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.35), i;
    for (i = 1; i < n; i++) {
      var k = i / n;
      if (!env.canWalk(ax + (bx - ax) * k, az + (bz - az) * k)) return true;
    }
    for (i = 0; i < env.colliders.length; i++) {
      var c = env.colliders[i];
      if (segDist(ax, az, bx, bz, c.ax, c.az, c.bx, c.bz) < c.r + RADIUS * 0.8) return true;
    }
    return false;
  }
  PW.blocked = blocked;

  PW.Pog = function (opts) {
    opts = opts || {};
    var shells = opts.shells || 8;
    var self = this;

    var M = {
      wool: PW.makeFelt({ color: COL.wool, freq: 6, amt: 0.1, rim: 0.7 }),
      face: PW.makeFelt({ color: COL.face, freq: 8, amt: 0.07, rim: 0.6 }),
      nose: PW.makeFelt({ color: COL.nose, freq: 10, amt: 0.08, rim: 0.5 }),
      shin: PW.makeFelt({ color: COL.shin, freq: 9, amt: 0.1, rim: 0.5 }),
      hoof: PW.makeFelt({ color: COL.hoof, freq: 10, amt: 0.1, rim: 0.4 }),
      eye: new T.MeshStandardMaterial({ color: COL.eye, roughness: 0.22, metalness: 0 }),
      horn: PW.makeFelt({ vertexColors: true, attr: true, freq: 11, amt: 0.07, rim: 0.5, bump: 0.01, tex: 6 })
    };
    var F = {
      wool: PW.makeFelt({ color: COL.wool, freq: 6, amt: 0.11, rim: 0.9, shell: true, shells: shells, fuzzLen: 0.07, density: 52 }),
      face: PW.makeFelt({ color: COL.face, freq: 8, amt: 0.07, rim: 0.7, shell: true, shells: shells, fuzzLen: 0.03, density: 64 })
    };
    this.fuzz = [];
    function part(geo, mat, fuzzMat, parent, x, y, z) {
      var m = new T.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      if (fuzzMat) self.fuzz.push(PW.addFuzz(m, fuzzMat));
      return m;
    }
    function group(parent, x, y, z) {
      var g = new T.Group();
      g.position.set(x || 0, y || 0, z || 0);
      parent.add(g);
      return g;
    }

    var root = (this.root = new T.Group());
    root.name = 'ram';
    var sc = group(root);
    sc.scale.setScalar(SCALE);
    var pivot = (this.pivot = group(sc, 0, HIP, 0));
    M.suit = PW.makeFelt({ color: COL.suit, freq: 14, amt: 0.06, rim: 0.9, bump: 0.008, tex: 6 });
    M.lapel = PW.makeFelt({ color: COL.lapel, freq: 14, amt: 0.05, rim: 0.9, tex: 6 });
    M.shirt = PW.makeFelt({ color: COL.shirt, freq: 12, amt: 0.04, rim: 0.4, tex: 6 });
    M.tie = PW.makeFelt({ color: COL.tie, freq: 16, amt: 0.05, rim: 0.6, tex: 6 });
    M.shoe = new T.MeshStandardMaterial({ color: 0x0d0c0e, roughness: 0.28, metalness: 0.1 });
    function tube(rt, rb, len, mat, parent) { var g = new T.CylinderGeometry(rt, rb, len, 12, 1); g.translate(0, -len / 2, 0); return part(g, mat, null, parent, 0, 0, 0); }

    // ---- a dark suit, cut close: the jacket is lofted from tailor's sections so it has shoulders, a waist and a hem
    var torso = (this.torso = group(pivot, 0, 0, 0));
    this.body = part(PW.loft([
      [-0.135, 0.204, 0.126, 2.8, 0.0], [-0.02, 0.208, 0.132, 2.8, -0.002], [0.14, 0.186, 0.119, 2.6, 0.003], [0.3, 0.21, 0.13, 2.7, 0.005],
      [0.46, 0.234, 0.126, 2.8, -0.009], [0.565, 0.248, 0.112, 3.2, -0.008], [0.612, 0.2, 0.097, 2.7, -0.004], [0.648, 0.1, 0.078, 2.2, 0.0]], 32), M.suit, null, torso);
    part(ell(0.176, 0.11, 0.116), M.suit, null, torso, 0, -0.07, 0);                                   // the seat of the trousers, under the hem
    // shirt front, tie and lapels sit on one sloping panel that follows the chest
    var front = group(torso, 0, 0.3, 0.139); front.rotation.x = -0.108;
    function flat(pts, depth, mat, z) {
      var sh = new T.Shape(); pts.forEach(function (q, i) { if (i) sh.lineTo(q[0], q[1]); else sh.moveTo(q[0], q[1]); });
      var g = depth ? new T.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false }) : new T.ShapeGeometry(sh);
      var m = part(g, mat, null, front, 0, 0, z || 0); m.castShadow = false; return m;
    }
    flat([[-0.066, 0.345], [0.066, 0.345], [0.0, -0.005]], 0, M.shirt, 0.0005);
    flat([[-0.019, 0.3], [0.019, 0.3], [0.03, 0.06], [0, 0.02], [-0.03, 0.06]], 0.006, M.tie, 0.001);
    flat([[-0.024, 0.335], [0.024, 0.335], [0.016, 0.292], [-0.016, 0.292]], 0.014, M.tie, 0.001);       // the knot
    [1, -1].forEach(function (s) {
      var l = flat([[0.0, -0.02], [0.058, 0.11], [0.103, 0.228], [0.076, 0.238], [0.104, 0.292], [0.074, 0.352], [0.05, 0.338]], 0.009, M.lapel, 0.003);
      l.scale.x = s; l.rotation.y = s * 0.2;
      var cw = flat([[0.004, 0.31], [0.05, 0.345], [0.058, 0.3], [0.03, 0.272]], 0.008, M.shirt, 0.004); cw.scale.x = s; cw.rotation.y = s * 0.15;   // collar points
      part(new T.BoxGeometry(0.078, 0.02, 0.008), M.lapel, null, torso, s * 0.128, 0.035, 0.113).rotation.y = s * 0.42;                                // pocket flaps
    });
    part(new T.BoxGeometry(0.005, 0.43, 0.006), M.lapel, null, torso, 0.008, 0.075, 0.134).castShadow = false;                                        // where the jacket closes
    [0.25, 0.15].forEach(function (y) { var bt = part(new T.CylinderGeometry(0.013, 0.013, 0.008, 10), M.tie, null, torso, -0.012, y, 0.139); bt.rotation.x = PI2; bt.castShadow = false; });
    var sq = part(new T.BoxGeometry(0.058, 0.024, 0.008), M.shirt, null, torso, 0.128, 0.468, 0.106); sq.rotation.set(-0.1, 0.36, 0.06); sq.castShadow = false;   // pocket square
    part(new T.CylinderGeometry(0.076, 0.084, 0.05, 14, 1), M.shirt, null, torso, 0, 0.664, 0.004);
    part(new T.CylinderGeometry(0.058, 0.068, 0.1, 12, 1), M.face, null, pivot, 0, 0.705, 0.008);

    // ---- arms in sleeves, bent at the elbow; index 0 is his left (+x)
    this.arms = [1, -1].map(function (s) {
      var sh = group(pivot, s * 0.262, 0.552, -0.004);
      part(ell(0.079, 0.074, 0.08, 14, 10), M.suit, null, sh, 0, -0.012, 0);
      tube(0.073, 0.061, 0.3, M.suit, sh);
      var el = group(sh, 0, -0.29, 0);
      part(ell(0.062, 0.062, 0.062, 12, 8), M.suit, null, el, 0, 0, 0);
      tube(0.061, 0.05, 0.265, M.suit, el);
      part(new T.CylinderGeometry(0.047, 0.047, 0.03, 12, 1), M.shirt, null, el, 0, -0.272, 0);
      part(ell(0.04, 0.056, 0.03, 12, 8), M.face, F.face, el, 0, -0.335, 0.004);
      part(ell(0.016, 0.03, 0.017, 8, 6), M.face, null, el, -s * 0.03, -0.325, 0.022);
      return { sh: sh, el: el };
    });
    this.handL = this.arms[0].el; this.handR = this.arms[1].el;

    // ---- the graphics card: it arrives by jet
    (function () {
      var made = PW.buildGpu();
      self.gpu = made.group; self.gpuGlow = made.glow;
      made.group.position.set(-0.02, -0.4, 0.07);
      self.arms[0].el.add(made.group);
    })();

    // ---- legs in pressed trousers, bent at the knee, black shoes
    this.legs = [1, -1].map(function (s) {
      var hip = group(pivot, s * 0.098, 0.02, 0);
      tube(0.1, 0.078, 0.455, M.suit, hip);
      var knee = group(hip, 0, -0.44, 0);
      part(ell(0.077, 0.07, 0.077, 12, 8), M.suit, null, knee, 0, 0, 0);
      tube(0.077, 0.064, 0.415, M.suit, knee);
      part(new T.BoxGeometry(0.004, 0.4, 0.004), M.lapel, null, knee, 0, -0.2, 0.071).castShadow = false;      // the crease
      part(ell(0.057, 0.042, 0.128, 12, 8), M.shoe, null, knee, 0, -0.436, 0.052);
      part(new T.BoxGeometry(0.104, 0.02, 0.25), M.shoe, null, knee, 0, -0.47, 0.05);
      part(new T.BoxGeometry(0.09, 0.03, 0.07), M.shoe, null, knee, 0, -0.465, -0.045);
      return { hip: hip, knee: knee };
    });

    // ---- head: woolly, pink-nosed, on a white collar
    var headPivot = (this.head = group(pivot, 0, 0.73, 0.02));
    var head = group(headPivot, 0, 0, 0);
    head.scale.setScalar(0.98);
    part(ell(0.215, 0.21, 0.23), M.face, F.face, head, 0, 0.13, 0.1);
    part(ell(0.18, 0.13, 0.17), M.wool, F.wool, head, 0, 0.29, 0.0);
    part(ell(0.22, 0.17, 0.18), M.wool, F.wool, head, 0, 0.1, -0.07);
    part(ell(0.145, 0.125, 0.19, 18, 12), M.face, F.face, head, 0, 0.045, 0.27);
    // a level, unimpressed look: heavy brows, a flat mouth
    var browM = PW.makeFelt({ color: 0xa8998a, freq: 12, amt: 0.12, rim: 0.2 });
    [-1, 1].forEach(function (s) { var b = part(ell(0.066, 0.02, 0.03, 10, 6), browM, null, head, s * 0.122, 0.218, 0.262); b.rotation.z = s * 0.46; b.castShadow = false; });
    part(new T.BoxGeometry(0.1, 0.007, 0.01), M.hoof, null, head, 0, -0.005, 0.447).castShadow = false;
    part(new T.BoxGeometry(0.007, 0.05, 0.01), M.hoof, null, head, 0, 0.022, 0.452).castShadow = false;
    part(ell(0.085, 0.052, 0.045, 14, 10), M.nose, null, head, 0, 0.075, 0.44);
    var jaw = (this.jaw = group(head, 0, 0.0, 0.2));
    part(ell(0.1, 0.04, 0.1, 14, 8), M.face, F.face, jaw, 0, -0.035, 0.1);
    this.gob = part(ell(0.07, 0.03, 0.06, 10, 6), PW.makeFelt({ color: 0xc9626c, freq: 10, amt: 0.08, rim: 0.3 }), null, head, 0, -0.012, 0.31);
    this.gob.castShadow = false; this.gob.visible = false;
    this.eyes = [-1, 1].map(function (s) {
      var bead = part(ell(0.026, 0.024, 0.026, 12, 10), M.eye, null, head, s * 0.128, 0.168, 0.272);
      bead.castShadow = false;
      var lid = part(ell(0.036, 0.009, 0.012, 8, 6), M.hoof, null, head, s * 0.128, 0.165, 0.28);
      lid.rotation.z = s * -0.25; lid.visible = false; lid.castShadow = false;
      var hood = part(ell(0.04, 0.02, 0.03, 10, 6), M.face, F.face, head, s * 0.13, 0.192, 0.272);   // a heavy upper lid: unimpressed
      hood.rotation.z = s * 0.3; hood.castShadow = false;
      return { bead: bead, lid: lid };
    });
    this.ears = [-1, 1].map(function (s) {
      var g = group(head, s * 0.2, 0.15, 0.04);
      part(ell(0.14, 0.045, 0.075, 14, 8), M.face, F.face, g, s * 0.13, 0, 0);
      part(ell(0.1, 0.02, 0.05, 10, 6), M.nose, null, g, s * 0.135, 0.0, 0.035);
      g.rotation.z = s * -0.25;
      return g;
    });

    // ---- horns: two memory modules, curled
    (function () {
      var hb = new PW.Builder(), mm = PW.mat;
      [-1, 1].forEach(function (s) {
        var pre = mm(s * 0.13, 0, 0, 0, s * 0.62, 0).multiply(mm(-s * 0.13, 0, 0));
        function mh(x, y, z, rot) { return pre.clone().multiply(mm(x, y, z, 0, 0, rot)); }
        var n = 30, cx = s * 0.37, cy = 0.17, th0 = 2.5, sweep = 7.2, r0 = 0.3;
        for (var i = 0; i < n; i++) {
          var k0 = i / n, k1 = (i + 1) / n, km = (k0 + k1) / 2;
          var a0 = th0 - sweep * k0, a1 = th0 - sweep * k1, am = (a0 + a1) / 2;
          var rr = r0 * Math.exp(-1.45 * km), w = 0.118 * Math.exp(-1.25 * km) + 0.012;
          var len = rr * (a0 - a1) * 1.08, px = cx + s * Math.cos(am) * rr, py = cy + Math.sin(am) * rr;
          var rot = s * (am - Math.PI / 2), zz = -0.02 - km * 0.03;
          hb.add(new T.BoxGeometry(len, w, 0.024), mh(px, py, zz, rot), COL.pcb, { mat: 6 });
          var ox = s * Math.cos(am), oy = Math.sin(am);                                  // outward, towards the gold edge
          for (var tI = 0; tI < 3; tI++) {
            var tt = (tI - 1) * len / 3.1;
            hb.add(new T.BoxGeometry(len / 4.6, w * 0.2, 0.03), mh(px + ox * w * 0.42 - s * Math.sin(am) * tt * -1, py + oy * w * 0.42 + Math.cos(am) * tt * -1, zz, rot), COL.gold, { mat: 10 });
          }
          if (i % 2 === 0 && i < n - 2) {
            hb.add(new T.BoxGeometry(len * 1.25, w * 0.5, 0.04), mh(px - ox * w * 0.09 - s * Math.sin(am) * -len * 0.3, py - oy * w * 0.09 + Math.cos(am) * -len * 0.3, zz, rot), COL.chip, { mat: 10 });
          } else if (i < n - 2) {
            hb.add(new T.BoxGeometry(len * 0.16, w * 0.1, 0.034), mh(px - ox * w * 0.3, py - oy * w * 0.3, zz, rot), 0xb9b5a8, { mat: 10 });
            hb.add(new T.BoxGeometry(len * 0.16, w * 0.1, 0.034), mh(px + ox * w * 0.12, py + oy * w * 0.12, zz, rot), 0x6b5a3a, { mat: 10 });
          }
        }
      });
      var hm = new T.Mesh(hb.build(), M.horn);
      hm.castShadow = true; hm.receiveShadow = true;
      hm.position.set(0, 0.0, 0.03);
      hm.scale.setScalar(1.16);
      headPivot.add(hm);
      self.horns = hm;
    })();

    this.hat = new T.Group();      // (kept so shared code that tips a hat has something to hold)

    // ---- state
    this.x = 0; this.z = 0; this.yaw = 0;
    this.state = 'free';          // free | enter | in | exit
    this.w = 0;                   // how far into an activity he is (0..1)
    this.spot = null;             // activity he is entering / in / leaving
    this.goal = null;             // spot he is heading for
    this.path = [];               // waypoints to pass on the way
    this.target = null;           // plain walk target
    this.targetSpeed = 3;
    this.input = { x: 0, z: 0 };
    this.phase = 0; this.speedSm = 0; this.idleT = 0; this.stuckT = 0;
    this.userMoved = false; this.sitIdle = false;
    this.wanderWait = 1.5;
    this.ax = 0; this.az = 0; this.ayaw = 0;
    this.hopT = 0;
    this.blinkAt = 2; this.blinkT = 0;
    this.cur = Object.assign({}, PW.POSE0);
    this.tp = Object.assign({}, PW.POSE0);
    this.rnd = PW.rng(4242);
    this.moved = 0;
  };

  var P = PW.Pog.prototype;

  P.setShells = function (n) { this.fuzz.forEach(function (f) { f.count = n; }); };

  P.place = function (x, z, yaw) { this.x = x; this.z = z; if (yaw !== undefined) this.yaw = yaw; };

  /* shortest clear route to (tx, tz) over the island's waypoints (Dijkstra on a small visibility graph) */
  P.plan = function (tx, tz) {
    var env = this.env, free = this.state === 'free';
    var sx = free ? this.x : this.ax, sz = free ? this.z : this.az;
    if (!env || !blocked(env, sx, sz, tx, tz)) return [];
    var nodes = [{ x: sx, z: sz }].concat(env.nav, [{ x: tx, z: tz }]);
    var n = nodes.length, dist = [], prev = [], done = [], i, j;
    for (i = 0; i < n; i++) { dist.push(i === 0 ? 0 : 1e9); prev.push(-1); done.push(false); }
    for (;;) {
      var u = -1, best = 1e9;
      for (i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === n - 1) break;
      done[u] = true;
      for (j = 1; j < n; j++) {
        if (done[j]) continue;
        var d = dist[u] + Math.hypot(nodes[j].x - nodes[u].x, nodes[j].z - nodes[u].z);
        if (d < dist[j] && !blocked(env, nodes[u].x, nodes[u].z, nodes[j].x, nodes[j].z)) { dist[j] = d; prev[j] = u; }
      }
    }
    var path = [];
    if (prev[n - 1] < 0) return path;
    for (i = prev[n - 1]; i > 0; i = prev[i]) path.unshift(nodes[i]);
    return path;
  };

  P.goToSpot = function (spot) {
    if (!spot) { this.release(); return; }
    if (this.spot === spot && (this.state === 'in' || this.state === 'enter')) { this.goal = spot; return; }
    this.goal = spot;
    this.target = null;
    this.sitIdle = false;
    this.userMoved = false;
    this.path = this.plan(spot.approach.x, spot.approach.z);
  };

  P.walkTo = function (x, z, speed) {
    this.goal = null;
    this.target = { x: x, z: z };
    this.targetSpeed = speed || 3.3;
    this.userMoved = !speed;
    this.sitIdle = false;
    this.path = this.plan(x, z);
  };

  P.release = function () { this.goal = null; this.path = []; this.userMoved = false; };

  /* drop him straight into an activity (used when the page opens mid-scroll) */
  P.snapInto = function (spot) {
    this.goal = spot; this.spot = spot; this.state = 'in'; this.w = 1;
    this.ax = spot.approach.x; this.az = spot.approach.z; this.ayaw = spot.approachYaw || 0;
    this.x = this.ax; this.z = this.az; this.yaw = this.ayaw;
    this.target = null; this.path = [];
  };

  /* put him down somewhere else entirely, standing and free */
  P.warp = function (x, z, yaw) {
    this.goal = null; this.spot = null; this.state = 'free'; this.w = 0;
    this.x = x; this.z = z; if (yaw !== undefined) this.yaw = yaw;
    this.target = null; this.path = []; this.userMoved = false; this.sitIdle = false; this.idleT = 0;
  };

  P.poke = function () { if (this.hopT <= 0) { this.hopT = this.hopDur = 0.5; this.hopH = 0.32; } };
  P.jump = function () { if (this.hopT <= 0 && this.state === 'free') { this.hopT = this.hopDur = 0.62; this.hopH = 0.85; } };

  P._collide = function (px, pz, env) {
    var cs = env.colliders;
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      var abx = c.bx - c.ax, abz = c.bz - c.az, l2 = abx * abx + abz * abz;
      var tt = l2 > 0 ? clamp(((px - c.ax) * abx + (pz - c.az) * abz) / l2, 0, 1) : 0;
      var cx = c.ax + abx * tt, cz = c.az + abz * tt;
      var dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz), R = c.r + RADIUS;
      if (d < R) {
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        px = cx + (dx / d) * R; pz = cz + (dz / d) * R;
      }
    }
    return [px, pz];
  };

  P._move = function (dx, dz, speed, dt, env) {
    var nx = this.x + dx * speed * dt, nz = this.z + dz * speed * dt;
    var r = this._collide(nx, nz, env);
    nx = r[0]; nz = r[1];
    if (!env.canWalk(nx, nz)) {
      if (env.canWalk(nx, this.z)) nz = this.z;
      else if (env.canWalk(this.x, nz)) nx = this.x;
      else { nx = this.x; nz = this.z; }
    }
    var dist = Math.hypot(nx - this.x, nz - this.z);
    this.x = nx; this.z = nz;
    this.phase += dist * 3.4;
    this.moved = dist;
    this.yaw = PW.dampAngle(this.yaw, Math.atan2(dx, dz), 11, dt);
    return dist;
  };

  P._beginEnter = function (spot) {
    this.spot = spot; this.state = 'enter'; this.w = 0;
    this.ax = this.x; this.az = this.z; this.ayaw = this.yaw;
    this.sitIdle = false;
  };

  P._think = function (dt, t, env) {
    var inp = this.input, mag = Math.hypot(inp.x, inp.z);
    var user = mag > 0.08;
    this.moved = 0;

    if (this.state === 'free') {
      if (user) {
        this.goal = null; this.path = []; this.target = null;
        this._move(inp.x / mag, inp.z / mag, 3.1 * Math.min(1, mag) * (this.boost || 1), dt, env);
        this.idleT = 0; this.userMoved = true; this.sitIdle = false;
        return;
      }
      var tgt = null, speed = this.stroll ? 2.9 : 4.0, way = this.path.length > 0;
      if (this.goal) tgt = way ? this.path[0] : this.goal.approach;
      else if (this.target) { tgt = way ? this.path[0] : this.target; speed = this.targetSpeed; }
      if (tgt) {
        var dx = tgt.x - this.x, dz = tgt.z - this.z, d = Math.hypot(dx, dz);
        if (d < (way ? 0.4 : 0.14)) {
          if (way) this.path.shift();
          else if (this.goal) this._beginEnter(this.goal);
          else this.target = null;
        } else {
          if (this.goal && !this.stroll) {              // hurry a little when it is a long way
            var far = Math.hypot(this.goal.approach.x - this.x, this.goal.approach.z - this.z);
            speed += clamp((far - 7) / 7, 0, 1) * 2.4;
          }
          var sp = speed * (way ? 1 : Math.min(1, 0.3 + d * 0.9));
          var got = this._move(dx / d, dz / d, sp, dt, env);
          if (got < sp * dt * 0.25) {
            this.stuckT += dt;
            if (this.stuckT > 0.7) {
              this.stuckT = 0;
              this.stuckN = (this.stuckN || 0) + 1;
              var fin = this.goal ? this.goal.approach : this.target;
              if (this.stuckN === 1) this.path = this.plan(fin.x, fin.z);       // look for another way round
              else if (this.goal) {                                              // squeeze past
                var side = this.rnd() < 0.5 ? 1 : -1;
                var sx = this.x + (-dz / d) * 0.6 * side, sz = this.z + (dx / d) * 0.6 * side;
                if (env.canWalk(sx, sz)) { this.x = sx; this.z = sz; }
              } else { this.target = null; this.path = []; }
            }
          } else { this.stuckT = 0; this.stuckN = 0; }
          this.idleT = 0;
        }
        return;
      }
      // standing about
      this.idleT += dt;
      if (this.userMoved && this.idleT > 0.55) {
        this.userMoved = false;
        var best = null, bd = 1e9;
        for (var i = 0; i < env.spots.length; i++) {
          var s = env.spots[i];
          var ds = Math.hypot(s.approach.x - this.x, s.approach.z - this.z);
          if (ds < (s.radius || 1.25) && ds < bd) { bd = ds; best = s; }
        }
        if (best) { this.goToSpot(best); return; }
      }
      if (env.wander) {
        if (this.idleT > this.wanderWait) {
          var a = this.rnd() * Math.PI * 2, rr = 0.6 + this.rnd() * 2.6;
          this.walkTo(env.wanderC.x + Math.cos(a) * rr, env.wanderC.z + Math.sin(a) * rr, 1.45);
          this.wanderWait = 2.2 + this.rnd() * 4;
        }
      } else if (env.chapterSpot && this.idleT > 11) {
        this.goToSpot(env.chapterSpot);
      } else if (this.idleT > 3.5) {
        this.sitIdle = true;
      }
      return;
    }

    if (user) { this.goal = null; this.userMoved = true; }
    var leaving = this.goal !== this.spot || !!this.target;
    if (this.state === 'enter') {
      this.w = Math.min(1, this.w + dt / 0.95);
      if (leaving) this.state = 'exit';
      else if (this.w >= 1) this.state = 'in';
    } else if (this.state === 'in') {
      if (leaving) this.state = 'exit';
    } else if (this.state === 'exit') {
      this.w = Math.max(0, this.w - dt / 0.62);
      if (this.w <= 0) {
        this.x = this.ax; this.z = this.az; this.yaw = this.ayaw;
        this.spot = null; this.state = 'free'; this.idleT = 0;
      }
    }
  };

  var _sp = new T.Vector3(), _sq = new T.Quaternion(), _ap = new T.Vector3(), _aq = new T.Quaternion();

  P.update = function (dt, t) {
    var env = this.env;
    this._think(dt, t, env);

    // ---- root transform
    var root = this.root;
    var hop = 0;
    if (this.hopT > 0) { this.hopT -= dt; hop = Math.sin(Math.PI * clamp(1 - this.hopT / (this.hopDur || 0.5), 0, 1)) * (this.hopH || 0.32); }
    if (this.state === 'free') {
      var gyT = env.groundY(this.x, this.z);                        // steps and kerbs are taken smoothly, not snapped
      if (this.gy === undefined || Math.abs(gyT - this.gy) > 1.2) this.gy = gyT;
      this.gy = damp(this.gy, gyT, 18, dt);
      root.position.set(this.x, this.gy + hop, this.z);
      root.quaternion.setFromAxisAngle(Y_AXIS, this.yaw);
    } else {
      var e = PW.smoother(this.w), sp = this.spot;
      sp.settle(_sp, _sq, t);
      _ap.set(this.ax, env.groundY(this.ax, this.az), this.az);
      _aq.setFromAxisAngle(Y_AXIS, this.ayaw);
      root.position.lerpVectors(_ap, _sp, e);
      root.position.y += Math.sin(Math.PI * e) * (sp.hop === undefined ? 0.4 : sp.hop) + hop;
      root.quaternion.slerpQuaternions(_aq, _sq, e);
      this.x = root.position.x; this.z = root.position.z;
    }

    // ---- pose
    var speed = dt > 0 ? this.moved / dt : 0;
    this.speedSm = damp(this.speedSm, speed, 10, dt);
    var tp = this.tp, k;
    for (var i = 0; i < KEYS.length; i++) tp[KEYS[i]] = PW.POSE0[KEYS[i]];
    var bob = 0, breathe = 1.7, quick = 10;

    if (this.state !== 'free' && this.w > 0.22) {
      this.spot.pose(tp, t, this);
      if (this.spot.breathe) breathe = this.spot.breathe;
    } else if (this.speedSm > 0.2) {
      k = clamp(this.speedSm / 3.0, 0.35, 1.2);
      var s = Math.sin(this.phase), c = Math.cos(this.phase);
      tp.lL = s * 0.5 * k; tp.lR = -s * 0.5 * k;
      tp.kL = Math.max(0, -c) * 0.95 * k + 0.08; tp.kR = Math.max(0, c) * 0.95 * k + 0.08;
      tp.aLx = -s * 0.14 * k - 0.05; tp.aRx = s * 0.42 * k;
      tp.eL = -0.5; tp.eR = -0.3 - Math.max(0, s) * 0.25;
      tp.roll = s * 0.03 * k;
      tp.pitch = 0.05 * k;
      tp.hp = c * 0.03 * k;
      tp.hr = -s * 0.03 * k;
      tp.ear = Math.abs(c) * 0.14 * k;
      bob = Math.abs(s) * 0.05 * k;
      quick = 18;
    } else if (this.poseFn) {
      this.poseFn(tp, t);
    } else if (this.sitIdle) {
      tp.aRx = 0.1; tp.aRz = -0.1; tp.eR = -0.5; tp.aLx = -0.04; tp.eL = -0.32; tp.lR = -0.06; tp.roll = 0.02;   // one hand in his pocket
      tp.hy = Math.sin(t * 0.33) * 0.45 + Math.sin(t * 0.14 + 1.3) * 0.2;
      tp.hp = -0.06 + Math.sin(t * 0.5) * 0.04;
      tp.ear = Math.sin(t * 0.9) * 0.04;
    } else {
      tp.hy = Math.sin(t * 0.37) * 0.36 + Math.sin(t * 0.15 + 1.3) * 0.22;
      tp.hp = Math.sin(t * 0.6) * 0.035;
      tp.aLx = Math.sin(t * 0.8) * 0.04; tp.aRx = -tp.aLx;
      tp.ear = Math.sin(t * 0.9) * 0.04;
    }
    if (this.hopT > 0) { tp.ear = -0.5; tp.aRz = 0.9; tp.aLz = 0.45; tp.lL = tp.lR = -0.35; tp.kL = tp.kR = 0.75; }

    // blinking (unless the pose already shut his eyes)
    if (t > this.blinkAt) { this.blinkT = 0.13; this.blinkAt = t + 2.2 + this.rnd() * 4.5; }
    if (this.blinkT > 0) { this.blinkT -= dt; tp.eyes = Math.min(tp.eyes, 0); }

    var cur = this.cur;
    for (i = 0; i < KEYS.length; i++) {
      var key = KEYS[i];
      cur[key] = damp(cur[key], tp[key], key === 'eyes' ? 32 : quick, dt);
    }

    var br = Math.sin(t * breathe);
    this.pivot.position.y = HIP + cur.py + bob;
    this.pivot.rotation.set(cur.pitch, 0, cur.roll);
    this.torso.scale.set(1 + br * 0.008, 1 + br * 0.006, 1 + br * 0.02);
    this.head.rotation.set(cur.hp, cur.hy, cur.hr);
    this.ears[0].rotation.z = 0.38 - cur.ear * 0.9 + Math.sin(t * 1.3) * 0.02;
    this.ears[1].rotation.z = -0.38 + cur.ear * 0.9 - Math.sin(t * 1.3) * 0.02;
    this.arms[0].sh.rotation.set(cur.aLx, 0, cur.aLz); this.arms[0].el.rotation.x = cur.eL;
    this.arms[1].sh.rotation.set(cur.aRx, 0, -cur.aRz); this.arms[1].el.rotation.x = cur.eR;
    this.legs[0].hip.rotation.x = cur.lL; this.legs[0].knee.rotation.x = cur.kL;
    this.legs[1].hip.rotation.x = cur.lR; this.legs[1].knee.rotation.x = cur.kR;
    this.gpu.rotation.set(0, cur.gpu * Math.PI / 2, 0);
    this.gpuGlow.color.setRGB(0.3, 1.0, 0.5).multiplyScalar(1.6 + 0.8 * Math.sin(t * 3));
    var mo = clamp(cur.mouth, 0, 1);
    this.jaw.rotation.x = mo * 0.55;
    this.gob.visible = mo > 0.12;
    this.gob.scale.set(1, 0.4 + mo * 1.2, 1);
    var open = cur.eyes > 0.28;
    for (i = 0; i < 2; i++) {
      this.eyes[i].bead.visible = open;
      this.eyes[i].lid.visible = !open;
      this.eyes[i].bead.scale.y = clamp(cur.eyes * 0.86, 0.3, 1.1);
    }
  };

  PW.POG_SCALE = SCALE;
})();
