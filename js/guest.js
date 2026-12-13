/* The visitor: she steps off the jet with the graphics card and hands it over.
   A light rig of her own; she only ever walks from point to point, carries, gives, and waits. */
(function () {
  'use strict';
  if (!window.THREE) return;
  var T = THREE, PW = window.PW;
  var clamp = PW.clamp, lerp = PW.lerp, damp = PW.damp;
  var HIP = 0.86, Y_AXIS = new T.Vector3(0, 1, 0), PI = Math.PI;

  function ell(rx, ry, rz, ws, hs) { return PW.ellipsoid(rx, ry, rz, ws || 18, hs || 12); }

  PW.Guest = function () {
    var self = this;
    var M = {
      skin: PW.makeFelt({ color: 0xf2d5c0, freq: 7, amt: 0.022, rim: 0.5 }),
      top: PW.makeFelt({ color: 0xdc8fa6, freq: 30, amt: 0.2, rim: 0.6, tex: 5 }),
      lace: PW.makeFelt({ color: 0xf0c3cf, freq: 30, amt: 0.12, rim: 0.5, tex: 5 }),
      trouser: PW.makeFelt({ color: 0xefe7d8, freq: 12, amt: 0.05, rim: 0.5, tex: 6 }),
      hair: PW.makeFelt({ color: 0x7c3423, freq: 22, amt: 0.2, rim: 0.7 }),
      lip: PW.makeFelt({ color: 0xc46a6f, freq: 10, amt: 0.05, rim: 0.3 }),
      brow: PW.makeFelt({ color: 0x4a2a1f, freq: 10, amt: 0.05, rim: 0.2 }),
      eye: new T.MeshStandardMaterial({ color: 0x1b1412, roughness: 0.25, metalness: 0 }),
      pearl: new T.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.22, metalness: 0.15 }),
      shoe: new T.MeshStandardMaterial({ color: 0xd9c3a8, roughness: 0.4, metalness: 0.05 })
    };
    var hairF = PW.makeFelt({ color: 0x7c3423, freq: 22, amt: 0.2, rim: 0.7, shell: true, shells: 5, fuzzLen: 0.011, density: 90 });
    this.fuzz = [];
    function part(geo, mat, parent, x, y, z, fuzzMat) {
      var m = new T.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true; m.receiveShadow = true;
      parent.add(m);
      if (fuzzMat) self.fuzz.push(PW.addFuzz(m, fuzzMat));
      return m;
    }
    function group(parent, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; }
    function tube(rt, rb, len, mat, parent) { var g = new T.CylinderGeometry(rt, rb, len, 12, 1); g.translate(0, -len / 2, 0); return part(g, mat, parent); }

    var root = (this.root = new T.Group());
    root.name = 'guest';
    root.scale.setScalar(1.06);
    var pivot = (this.pivot = group(root, 0, HIP, 0));

    // ---- a pink sleeveless top over wide cream trousers
    var torso = (this.torso = group(pivot));
    part(PW.loft([[-0.05, 0.157, 0.1, 2.5, 0], [0.05, 0.153, 0.098, 2.4, 0], [0.17, 0.127, 0.086, 2.3, 0.002], [0.3, 0.15, 0.1, 2.4, 0.012],
      [0.4, 0.156, 0.088, 2.6, 0.004], [0.452, 0.15, 0.074, 2.8, -0.002], [0.486, 0.085, 0.06, 2.3, -0.002], [0.505, 0.05, 0.048, 2.2, 0]], 28), M.top, torso);
    part(new T.TorusGeometry(0.052, 0.009, 6, 18), M.lace, torso, 0, 0.502, 0).rotation.x = PI / 2;      // neckline trim
    part(PW.loft([[-0.14, 0.168, 0.113, 2.5, 0], [-0.05, 0.162, 0.105, 2.5, 0], [0.0, 0.15, 0.095, 2.4, 0]], 24), M.trouser, torso);
    part(new T.CylinderGeometry(0.036, 0.042, 0.09, 12, 1), M.skin, pivot, 0, 0.54, 0);

    this.arms = [1, -1].map(function (s) {
      var sh = group(pivot, s * 0.16, 0.442, 0);
      part(ell(0.047, 0.047, 0.047, 12, 8), M.skin, sh);
      tube(0.042, 0.035, 0.265, M.skin, sh);
      var el = group(sh, 0, -0.26, 0);
      part(ell(0.036, 0.036, 0.036, 10, 8), M.skin, el);
      tube(0.035, 0.027, 0.235, M.skin, el);
      part(ell(0.028, 0.044, 0.02, 10, 8), M.skin, el, 0, -0.27, 0.003);
      return { sh: sh, el: el };
    });

    this.legs = [1, -1].map(function (s) {
      var hip = group(pivot, s * 0.085, -0.02, 0);
      tube(0.09, 0.084, 0.42, M.trouser, hip);
      var knee = group(hip, 0, -0.41, 0);
      part(ell(0.084, 0.07, 0.084, 12, 8), M.trouser, knee);
      tube(0.084, 0.102, 0.385, M.trouser, knee);
      part(ell(0.04, 0.03, 0.1, 10, 6), M.shoe, knee, 0, -0.4, 0.055);
      part(new T.CylinderGeometry(0.012, 0.009, 0.05, 6), M.shoe, knee, 0, -0.405, -0.02);
      return { hip: hip, knee: knee };
    });

    // ---- head: long auburn hair with a side parting, pearls at the ears
    var head = (this.head = group(pivot, 0, 0.572, 0.008));
    part(ell(0.097, 0.118, 0.104), M.skin, head, 0, 0.1, 0);
    part(ell(0.0105, 0.017, 0.009, 8, 6), M.skin, head, 0, 0.082, 0.099);
    [-1, 1].forEach(function (s) {
      var e = part(ell(0.0125, 0.0125, 0.007, 10, 8), M.eye, head, s * 0.037, 0.11, 0.0955); e.castShadow = false;
      var la = part(new T.BoxGeometry(0.031, 0.0045, 0.005), M.brow, head, s * 0.039, 0.1235, 0.0975); la.rotation.set(0, s * 0.3, s * -0.12); la.castShadow = false;
      var b = part(new T.BoxGeometry(0.03, 0.0045, 0.006), M.brow, head, s * 0.039, 0.143, 0.0895); b.rotation.set(0, s * 0.3, s * -0.1); b.castShadow = false;
      part(new T.SphereGeometry(0.014, 10, 8), M.pearl, head, s * 0.099, 0.052, 0.02).castShadow = false;
      part(new T.CylinderGeometry(0.002, 0.002, 0.03, 4), M.pearl, head, s * 0.099, 0.072, 0.02).castShadow = false;
    });
    this.eyes = head.children.filter(function (m) { return m.material === M.eye; });
    part(ell(0.02, 0.0075, 0.008, 10, 6), M.lip, head, 0, 0.047, 0.093).castShadow = false;
    [-1, 1].forEach(function (s) { part(ell(0.02, 0.014, 0.006, 8, 6), PW.makeFelt({ color: 0xeebfb0, freq: 8, amt: 0.02, rim: 0.3 }), head, s * 0.055, 0.075, 0.083).castShadow = false; });
    part(ell(0.109, 0.1, 0.116), M.hair, head, 0, 0.152, -0.03, hairF);                          // the crown
    var sweep = part(ell(0.07, 0.035, 0.06, 12, 8), M.hair, head, 0.045, 0.2, 0.05, hairF); sweep.rotation.z = -0.5;   // the parting, swept across
    [-1, 1].forEach(function (s) { part(ell(0.03, 0.13, 0.075, 10, 8), M.hair, head, s * 0.098, 0.07, -0.02, hairF); });
    // the lengths lie on her shoulders and back, so they stay put when she turns her head
    part(ell(0.116, 0.27, 0.05, 14, 10), M.hair, pivot, 0, 0.4, -0.082, hairF);
    [-1, 1].forEach(function (s) { var l = part(ell(0.034, 0.2, 0.034, 10, 8), M.hair, pivot, s * 0.1, 0.42, 0.042, hairF); l.rotation.set(-0.1, 0, s * 0.1); });

    // ---- a long string of pearls
    (function () {
      var n = 34, im = new T.InstancedMesh(new T.SphereGeometry(0.0085, 8, 6), M.pearl, n), d = new T.Object3D();
      var tab = [[0.17, 0.09], [0.3, 0.113], [0.4, 0.093], [0.452, 0.073], [0.486, 0.059], [0.51, 0.048]];
      function surf(y) { for (var q = 0; q < tab.length - 1; q++) if (y <= tab[q + 1][0]) return lerp(tab[q][1], tab[q + 1][1], clamp((y - tab[q][0]) / (tab[q + 1][0] - tab[q][0]), 0, 1)); return 0.048; }
      for (var i = 0; i < n; i++) {
        var a = i / n * PI * 2, drop = (1 - Math.cos(a)) / 2, y = 0.5 - drop * 0.26;
        var z = drop < 0.22 ? lerp(-0.052, surf(0.5 - 0.22 * 0.26) + 0.007, drop / 0.22) : surf(y) + 0.007;
        d.position.set(Math.sin(a) * lerp(0.056, 0.04, drop), y, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      }
      im.castShadow = false; torso.add(im);
    })();

    // ---- the card, carried flat in both hands
    var made = PW.buildGpu();
    this.card = group(pivot, 0, 0.17, 0.3);
    made.group.rotation.set(0, PI / 2, PI / 2);
    this.card.add(made.group);
    this.cardGlow = made.glow;

    this.x = 0; this.z = 0; this.yaw = 0; this.yOff = 0;
    this.path = []; this.speed = 2.2; this.faceYaw = null;
    this.carry = 1; this.give = 0; this.carryW = 1; this.giveW = 0; this.nod = 0;
    this.phase = 0; this.moving = 0; this.look = null; this.hy = 0;
    this.blinkAt = 2; this.blinkT = 0;
  };

  var P = PW.Guest.prototype;
  P.place = function (x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.path = []; this.moving = 0; };
  P.walk = function (pts, speed, faceYaw) { this.path = pts.slice(); this.speed = speed || 2.2; this.faceYaw = faceYaw === undefined ? null : faceYaw; };
  P.busy = function () { return this.path.length > 0; };

  P.update = function (dt, t, env) {
    var want = 0, tyaw = this.yaw;
    if (this.path.length) {
      var p = this.path[0], dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), stp = this.speed * dt;
      if (d <= stp + 0.02) { this.x = p.x; this.z = p.z; this.path.shift(); }
      else { this.x += dx / d * stp; this.z += dz / d * stp; tyaw = Math.atan2(dx, dz); want = 1; this.phase += stp * 3.3; }
    }
    if (!this.path.length && this.faceYaw !== null) tyaw = this.faceYaw;
    this.yaw += PW.wrapAngle(tyaw - this.yaw) * (1 - Math.exp(-7 * dt));
    this.moving = damp(this.moving, want, 9, dt);
    this.carryW = damp(this.carryW, this.carry, 6, dt);
    this.giveW = damp(this.giveW, this.give, 5, dt);
    this.nod = damp(this.nod, 0, 3, dt);

    var s = Math.sin(this.phase), c = Math.cos(this.phase), m = this.moving, cw = this.carryW, gw = this.giveW;
    var gyT = env.groundY(this.x, this.z);
    if (this.gy === undefined || Math.abs(gyT - this.gy) > 1.2) this.gy = gyT;
    this.gy = damp(this.gy, gyT, 18, dt);
    this.root.position.set(this.x, this.gy + this.yOff, this.z);
    this.root.quaternion.setFromAxisAngle(Y_AXIS, this.yaw);
    this.pivot.position.y = HIP + Math.abs(s) * 0.03 * m;
    this.pivot.rotation.set(0.03 * m + 0.1 * this.nod, 0, s * 0.025 * m);
    var br = Math.sin(t * 1.5);
    this.torso.scale.set(1 + br * 0.006, 1 + br * 0.005, 1 + br * 0.018);

    this.legs[0].hip.rotation.x = s * 0.44 * m; this.legs[1].hip.rotation.x = -s * 0.44 * m;
    this.legs[0].knee.rotation.x = (Math.max(0, -c) * 0.8 + 0.06) * m; this.legs[1].knee.rotation.x = (Math.max(0, c) * 0.8 + 0.06) * m;

    // arms: hanging and swinging, or bent to carry, or stretched out to give
    for (var i = 0; i < 2; i++) {
      var sg = i === 0 ? 1 : -1, sw = -sg * s * 0.3 * m;
      var ax = lerp(lerp(sw - 0.06, -0.32, cw), -0.78, gw), ez = lerp(lerp(-0.16 - Math.max(0, sg * s) * 0.2 * m, -1.18, cw), -0.5, gw), az = lerp(lerp(0.07, -0.2, cw), -0.16, gw);
      this.arms[i].sh.rotation.set(ax, 0, sg * az);
      this.arms[i].el.rotation.set(ez, 0, sg * lerp(0, -0.22, cw));
    }
    this.card.position.set(0, lerp(0.17, 0.3, gw), lerp(0.3, 0.5, gw));
    this.card.rotation.x = lerp(0, -0.15, gw);
    this.cardGlow.color.setRGB(0.3, 1.0, 0.5).multiplyScalar(1.6 + 0.8 * Math.sin(t * 3));

    // she looks at whoever she is told to, within reason
    var hy = 0;
    if (this.look) hy = clamp(PW.wrapAngle(Math.atan2(this.look.x - this.x, this.look.z - this.z) - this.yaw), -1.0, 1.0) * (1 - m * 0.6);
    this.hy = damp(this.hy, hy, 4, dt);
    this.head.rotation.set(0.04 * m + 0.28 * this.nod + Math.sin(t * 0.5) * 0.02, this.hy * 0.8, 0);
    if (t > this.blinkAt) { this.blinkT = 0.12; this.blinkAt = t + 2.5 + (Math.sin(t * 91.7) * 0.5 + 0.5) * 3.5; }
    if (this.blinkT > 0) this.blinkT -= dt;
    for (i = 0; i < this.eyes.length; i++) this.eyes[i].scale.y = this.blinkT > 0 ? 0.15 : 1;
  };
})();
