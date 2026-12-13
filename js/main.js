/* Scroll-driven camera and daylight, input, and the frame loop. */
(function () {
  'use strict';
  if (!window.THREE) return;
  var T = THREE, PW = window.PW;
  var clamp = PW.clamp, lerp = PW.lerp, damp = PW.damp, smooth = PW.smooth;

  var TEST = !!window.__POG_TEST;
  var stage = document.getElementById('stage');
  var scroller = document.getElementById('scroller');
  var canvas = document.getElementById('world');
  var elClock = document.getElementById('clock');
  var elLoading = document.getElementById('loading');
  var elNoGl = document.getElementById('nogl');
  var elHint = document.getElementById('hint-move');
  var stick = document.getElementById('stick'), knob = document.getElementById('knob');
  var btnSound = document.getElementById('sound'), btnAgain = document.getElementById('again');
  var elCue = document.getElementById('cue'), elShi = document.getElementById('shi');
  var railBtns = Array.prototype.slice.call(document.querySelectorAll('#rail button'));
  var SHICHEN = '子丑寅卯辰巳午未申酉戌亥';
  var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var coarse = mq('(pointer: coarse)');

  function fail() {
    elLoading.hidden = true;
    elNoGl.hidden = false;
    document.documentElement.classList.add('no-gl');
  }

  var renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch (err) { fail(); return; }
  if (!renderer.capabilities.isWebGL2) { fail(); return; }
  PW.texOK = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  renderer.shadowMap.autoUpdate = false;        // refreshed every other frame; nothing here moves fast
  canvas.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { applySize(); });

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(36, 1, 0.3, 1600);
  var pog = new PW.Pog({ shells: coarse ? 7 : 9 });
  scene.add(pog.root);
  var guest = new PW.Guest();
  scene.add(guest.root);
  var world = new PW.World(scene, pog, { shadowSize: coarse ? 1536 : 2048 });
  PW.loadSurfaces('tex/surfaces.jpg');
  var fx = new PW.Fx(renderer);
  var penv = pog.env = { groundY: world.groundY, canWalk: world.canWalk, colliders: world.colliders, spots: world.spotList, nav: world.nav, wander: false, wanderC: world.wanderC, chapterSpot: null };
  var audio = PW.Audio ? new PW.Audio() : null;

  if (coarse) document.documentElement.classList.add('touch');
  if (elHint) elHint.textContent = coarse ? 'Drag sideways to look around. Tap the ground or use the stick to move ram.' : 'Drag to look around. Click the ground or use the arrow keys to move ram.';

  // -------------------------------------------------------------- chapters
  /* cam: az/el are where the camera sits relative to its target (compass degrees), o = target offset from
     the place Pog settles, pm = how much further back the camera stands on a tall phone screen.
     env: one lighting keyframe; colours are hex, *I keys scale them into HDR. */
  var CH = [
    { id: 'hall', spot: 'hall', clock: 430,
      cam: { az: 8, el: 3, dist: 5.9, fov: 38, o: [0, 1.12, 0], pm: 1.3, follow: 1, dofK: 5 },
      env: { top: '#9fb3c8', hor: '#f0c79e', fog: '#e6c6a6', fogD: 0.0068, sunAz: 108, sunEl: 15, sunCol: '#ffbe82', sunI: 3.0,
        hemiS: '#d5dbe6', hemiG: '#b39f84', hemiI: 1.2, glowCol: '#ffae6e', glowI: 1.0, discCol: '#fff0cc', discI: 7, discCos: 0.9987,
        stars: 0, night: 0.2, lamps: 0.4, deep: '#3b4636', shallow: '#6f7a58', glit: 0.5, fire: 0, mist: 0, snow: 0.25,
        exposure: 1.16, glow: 0.95, haze: 0.2, sat: 0.94, lift: '#1e2222', warm: '#f6f4ea' } },
    { id: 'racks', spot: 'racks', clock: 520,
      cam: { az: 348, el: 6, dist: 4.7, fov: 40, o: [0.35, 1.12, 0], pm: 1.12, follow: 1, dofK: 4.5 },
      env: { top: '#8fb0d2', hor: '#e9dcc6', fog: '#e0d4c0', fogD: 0.0075, sunAz: 122, sunEl: 21, sunCol: '#ffe0b8', sunI: 3.0,
        hemiS: '#dfe6ee', hemiG: '#b8a78c', hemiI: 1.2, glowCol: '#ffe0b4', glowI: 0.6, discCol: '#fff6dd', discI: 6, discCos: 0.9987,
        stars: 0, night: 0.2, lamps: 0.45, deep: '#3b4636', shallow: '#6f7a58', glit: 0.5, fire: 0, mist: 0, snow: 0.15,
        exposure: 1.2, glow: 1.0, haze: 0.14, sat: 0.97, lift: '#1c2020', warm: '#f4f6ee' } },
    { id: 'wall', spot: 'taichi', clock: 600,
      cam: { az: 254, el: 4, dist: 6.0, fov: 36, o: [0, 1.05, 0], pm: 1.2, follow: 1, dofK: 6 },
      env: { top: '#8fb0d2', hor: '#e9dcc6', fog: '#e0d4c0', fogD: 0.0075, sunAz: 138, sunEl: 26, sunCol: '#ffe6c2', sunI: 3.0,
        hemiS: '#dfe6ee', hemiG: '#b8a78c', hemiI: 1.3, glowCol: '#ffe0b4', glowI: 0.6, discCol: '#fff6dd', discI: 6, discCos: 0.9987,
        stars: 0, night: 0, lamps: 0, deep: '#3b4636', shallow: '#6f7a58', glit: 0.5, fire: 0, mist: 0, snow: 0.2,
        exposure: 1.1, glow: 0.7, haze: 0.17, sat: 0.96, lift: '#221f1c', warm: '#fff4e2' } },
    { id: 'courtyard', spot: 'tea', clock: 690,
      cam: { az: 150, el: 9, dist: 4.9, fov: 38, o: [0, 0.82, 0], pm: 1.2, follow: 1, dofK: 6 },
      env: { top: '#7fa6d6', hor: '#dfe2dc', fog: '#dcd8cc', fogD: 0.007, sunAz: 168, sunEl: 33, sunCol: '#fff0d6', sunI: 3.2,
        hemiS: '#dde6f2', hemiG: '#b8a78c', hemiI: 1.25, glowCol: '#ffffff', glowI: 0.4, discCol: '#fffbee', discI: 7, discCos: 0.9987,
        stars: 0, night: 0, lamps: 0, deep: '#3b4636', shallow: '#6f7a58', glit: 0.5, fire: 0, mist: 0, snow: 0.15,
        exposure: 1.08, glow: 0.65, haze: 0.13, sat: 1.0, lift: '#201f20', warm: '#fff8ea' } },
    { id: 'bell', spot: 'bell', clock: 870,
      cam: { az: 62, el: 3, dist: 6.6, fov: 36, o: [0, 1.25, -0.6], pm: 1.3, follow: 0.8, dofK: 8 },
      env: { top: '#88a6cc', hor: '#e6d6ba', fog: '#dfcfb4', fogD: 0.0082, sunAz: 216, sunEl: 27, sunCol: '#ffe2b4', sunI: 3.0,
        hemiS: '#d9dfe8', hemiG: '#b8a384', hemiI: 1.2, glowCol: '#ffd9a0', glowI: 0.7, discCol: '#fff3d4', discI: 6, discCos: 0.9987,
        stars: 0, night: 0, lamps: 0, deep: '#3b4636', shallow: '#6f7a58', glit: 0.5, fire: 0, mist: 0, snow: 0.2,
        exposure: 1.1, glow: 0.75, haze: 0.18, sat: 0.97, lift: '#231f1b', warm: '#fff2dc' } },
    { id: 'roof', spot: 'roof', clock: 1040,
      cam: { az: 76, el: -4, dist: 5.6, fov: 38, o: [0, 1.15, 0], pm: 1.25, follow: 1, dofK: 5, cd: 0, ce: 0 },
      env: { top: '#55283a', hor: '#e0523a', fog: '#b54f3e', fogD: 0.0085, sunAz: 250, sunEl: 3.5, sunCol: '#ff7a3a', sunI: 2.7,
        hemiS: '#c98a84', hemiG: '#6a4a44', hemiI: 1.25, glowCol: '#ff5a2a', glowI: 1.9, discCol: '#ffd9a0', discI: 10, discCos: 0.9982,
        stars: 0.05, night: 0.3, lamps: 0.7, deep: '#3a2a30', shallow: '#a8553e', glit: 1.4, fire: 0, mist: 0, snow: 0.3,
        exposure: 1.15, glow: 1.15, haze: 0.22, sat: 1.03, lift: '#2a1418', warm: '#ffe6d0' } },
    { id: 'embers', spot: 'embers', clock: 1240,
      cam: { az: 228, el: 3, dist: 5.4, fov: 38, o: [0.2, 1.05, -0.2], pm: 1.25, follow: 1, dofK: 6 },
      env: { top: '#131a36', hor: '#4c2f46', fog: '#33283a', fogD: 0.0105, sunAz: 282, sunEl: 6, sunCol: '#8a86c8', sunI: 0.4,
        hemiS: '#474f88', hemiG: '#3a2f38', hemiI: 0.42, glowCol: '#b9503e', glowI: 0.5, discCol: '#000000', discI: 0, discCos: 0.9999,
        stars: 0.5, night: 0.85, lamps: 1, deep: '#141d30', shallow: '#2a3044', glit: 0.25, fire: 0, mist: 0, snow: 0.35,
        exposure: 1.32, glow: 1.15, haze: 0.14, sat: 1.0, lift: '#161420', warm: '#fff0de' } },
    { id: 'goodnight', spot: 'straw', clock: 1445,
      cam: { az: 200, el: 21, dist: 31, fov: 36, o: [-7.5, 0, 13], pm: 1.35, follow: 0.1, dofK: 12 },
      env: { top: '#090f2a', hor: '#232a52', fog: '#191f40', fogD: 0.0085, sunAz: 150, sunEl: 34, sunCol: '#a6bcff', sunI: 0.85,
        hemiS: '#39478a', hemiG: '#221f2e', hemiI: 0.55, glowCol: '#6f86d8', glowI: 0.7, discCol: '#f2f1e4', discI: 3.6, discCos: 0.99926,
        stars: 1, night: 1, lamps: 1, deep: '#0a1126', shallow: '#172248', glit: 0.35, fire: 0, mist: 0, snow: 0.3,
        exposure: 1.35, glow: 1.1, haze: 0.14, sat: 0.95, lift: '#131728', warm: '#f6f0ff' } }
  ];
  var COLOR_KEYS = ['top', 'hor', 'fog', 'sunCol', 'hemiS', 'hemiG', 'glowCol', 'discCol', 'deep', 'shallow', 'lift', 'warm'];
  var NUM_KEYS = ['fogD', 'sunAz', 'sunEl', 'sunI', 'hemiI', 'discCos', 'stars', 'night', 'lamps', 'glit', 'exposure', 'glow', 'haze', 'sat', 'fire', 'mist', 'snow'];
  var _p = new T.Vector3(), _q = new T.Quaternion();
  CH.forEach(function (c, i) {
    COLOR_KEYS.forEach(function (k) { c.env[k] = new T.Color(c.env[k]); });
    c.env.glowCol.multiplyScalar(c.env.glowI);
    c.env.discCol.multiplyScalar(c.env.discI);
    c.spotObj = c.spot ? world.spots[c.spot] : null;
    if (c.spotObj) { c.spotObj.settle(_p, _q, 0); c.home = _p.clone(); }
    else c.home = new T.Vector3(world.wanderC.x, 0, world.wanderC.z);
    c.target = c.home.clone().add(new T.Vector3(c.cam.o[0], c.cam.o[1], c.cam.o[2]));
    c.azU = i === 0 ? c.cam.az : CH[i - 1].azU + PW.wrapAngle((c.cam.az - CH[i - 1].azU) * PW.D2R) / PW.D2R;
  });
  var N = CH.length;
  var env = {};
  COLOR_KEYS.forEach(function (k) { env[k] = new T.Color(); });

  // ---------------------------------------------------------------- sizing
  var W = 1, H = 1, aspect = 1;
  var Q = { cap: coarse ? 1.5 : 1.75, scale: 1 };
  function applySize() {
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    aspect = W / H;
    var pr = Math.min(window.devicePixelRatio || 1, Q.cap) * Q.scale;
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    fx.setSize(W * pr, H * pr);
    fx.u.uGrainSize.value = Math.max(1, pr * 1.25);
    camera.aspect = aspect;
    measure();
  }
  var tops = [];
  function measure() {
    tops = Array.prototype.map.call(scroller.querySelectorAll('.chapter'), function (el) { return el.offsetTop; });
    // if the opening text cannot fit above the scroll cue, drop the cue: the line above it already says to scroll
    var hero = document.getElementById('morning'), hint = hero && hero.querySelector('.hints');
    if (hint && elCue) {
      document.documentElement.classList.remove('tight');
      var hb = hint.getBoundingClientRect(), cb = elCue.getBoundingClientRect(), sb = scroller.getBoundingClientRect();
      var atTop = hb.bottom - (hero.getBoundingClientRect().top - sb.top);
      document.documentElement.classList.toggle('tight', !coarse && cb.height > 0 && atTop > cb.top - 6);
    }
  }

  // ---------------------------------------------------------------- scroll
  function readScroll() {
    var y = scroller.scrollTop, i = 0;
    while (i < tops.length - 2 && y >= tops[i + 1]) i++;
    var span = Math.max(1, tops[i + 1] - tops[i]);
    return clamp(i + (y - tops[i]) / span, 0, N - 1);
  }

  // ----------------------------------------------------------------- input
  var keys = {}, joy = { x: 0, y: 0, on: false };
  var movedOnce = false;
  function markMoved() { if (!movedOnce) { movedOnce = true; document.documentElement.classList.add('moved'); } }
  var MOVE_KEYS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, w: 1, a: 1, s: 1, d: 1 };
  window.addEventListener('keydown', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (MOVE_KEYS[k]) { keys[k] = true; markMoved(); if (ev.key.indexOf('Arrow') === 0) ev.preventDefault(); }
    else if (k === 'Shift' || k === 'q' || k === 'e') keys[k] = true;
    else if (k === ' ' && !(ev.target.closest && ev.target.closest('button, a'))) { if (intro >= 1) pog.jump(); ev.preventDefault(); }
    else if (k === '=' || k === '+') zoomBy(0.87);
    else if (k === '-' || k === '_') zoomBy(1.15);
    else if (k === 'Escape') setRoam(false);
  });
  window.addEventListener('keyup', function (ev) {
    var k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    delete keys[k];
  });
  window.addEventListener('blur', function () { keys = {}; });

  // ------------------------------------------------- looking around, exploring
  var orb = { az: 0, el: 0, zoom: 1, idle: 99 };
  var roam = false, roamAz = 0, roamEl = 16, roamDist = 8.5, rewrap = false, lift = 0;
  var btnRoam = document.getElementById('roam'), btnJump = document.getElementById('jump'), elTip = document.getElementById('tip');
  function zoomBy(f) {
    if (roam) roamDist = clamp(roamDist * f, 3.2, 32);
    else { orb.zoom = clamp(orb.zoom * f, 0.5, 2.4); orb.idle = 0; }
  }
  function setRoam(on) {
    if (on === roam) return;
    roam = on;
    document.documentElement.classList.toggle('roam', on);
    if (btnRoam) { btnRoam.setAttribute('aria-pressed', on ? 'true' : 'false'); btnRoam.textContent = on ? 'Back' : 'Explore'; }
    if (on) {
      roamAz = sm.az + orb.az; roamEl = clamp(sm.el + orb.el + lift, 8, 38); roamDist = clamp(sm.dist * orb.zoom, 6.5, 12);
      orb.az = orb.el = 0; orb.zoom = 1;
      pog.goal = null;
    } else {
      orb.idle = 99; rewrap = true;
      if (active >= 0) setChapter(active, false);
    }
  }
  if (btnRoam) btnRoam.addEventListener('click', function () { setRoam(!roam); });
  if (btnJump) btnJump.addEventListener('click', function () { pog.jump(); });
  if (elTip) elTip.textContent = coarse ? 'Drag to look around, pinch to zoom, use the stick to walk. Push it all the way to run.'
    : 'Drag to look around, scroll to zoom. WASD or arrows to walk, Shift to run, Space to hop.';
  var ptrs = {}, nPtr = 0, dragged = false, pinch0 = 1, zoom0 = 1;
  function ptrList() { return Object.keys(ptrs).map(function (k) { return ptrs[k]; }); }
  scroller.addEventListener('pointerdown', function (ev) {
    if (ev.target.closest && ev.target.closest('button, a')) return;
    ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, mouse: ev.pointerType === 'mouse' };
    var l = ptrList(); nPtr = l.length;
    if (nPtr === 1) dragged = false;
    if (nPtr === 2) { pinch0 = Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)); zoom0 = roam ? roamDist : orb.zoom; dragged = true; }
  });
  window.addEventListener('pointermove', function (ev) {
    var p = ptrs[ev.pointerId];
    if (!p) return;
    var dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    p.x = ev.clientX; p.y = ev.clientY;
    if (nPtr >= 2) {
      var l = ptrList(), f = pinch0 / Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y));
      if (roam) roamDist = clamp(zoom0 * f, 3.2, 32); else { orb.zoom = clamp(zoom0 * f, 0.5, 2.4); orb.idle = 0; }
      return;
    }
    var free = p.mouse || roam;
    if (!dragged) {
      var mx = Math.abs(ev.clientX - p.sx), my = Math.abs(ev.clientY - p.sy);
      if (Math.max(mx, my) < 7) return;
      if (!free && my > mx) { delete ptrs[ev.pointerId]; nPtr = ptrList().length; return; }   // a vertical swipe scrolls the day
      dragged = true;
    }
    if (roam) { roamAz += dx * 0.3; roamEl = clamp(roamEl + dy * 0.22, 2, 72); }
    else { orb.az += dx * 0.3; if (free) orb.el = clamp(orb.el + dy * 0.2, -30, 60); orb.idle = 0; }
  });
  function ptrEnd(ev) { if (ptrs[ev.pointerId]) { delete ptrs[ev.pointerId]; nPtr = ptrList().length; } }
  window.addEventListener('pointerup', ptrEnd);
  window.addEventListener('pointercancel', ptrEnd);
  // One turn of the wheel, or one swipe, moves exactly one scene on: nobody scrolls past a place by accident.
  var wLocked = false, wLast = 0, wAcc = 0, wUntil = 0;
  if (!TEST) document.documentElement.classList.add('snap');
  scroller.addEventListener('wheel', function (ev) {
    if (roam) { zoomBy(Math.exp(ev.deltaY * 0.0012)); ev.preventDefault(); return; }
    if (ev.ctrlKey) return;                                  // leave pinch-zoom of the page alone
    ev.preventDefault();
    if (intro < 1) return;
    var now = ev.timeStamp || performance.now(), gap = now - wLast; wLast = now;    // the event's own time, so a slow frame cannot split one gesture in two
    if (wLocked) { if (gap < 170 || now < wUntil) return; wLocked = false; }      // the same gesture, or its momentum
    if (gap > 260) wAcc = 0;
    wAcc += ev.deltaY * (ev.deltaMode === 1 ? 32 : ev.deltaMode === 2 ? 400 : 1);
    if (Math.abs(wAcc) >= 30) { goTo(Math.round(readScroll()) + (wAcc > 0 ? 1 : -1)); wAcc = 0; wLocked = true; wUntil = now + 900; }
  }, { passive: false });

  function stickMove(ev) {
    var r = stick.getBoundingClientRect();
    var dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
    var max = r.width / 2 - 14, d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    joy.x = dx / max; joy.y = -dy / max;
    knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  }
  function stickEnd() {
    joy.on = false; joy.x = joy.y = 0;
    knob.style.transform = '';
    stick.classList.remove('held');
  }
  stick.addEventListener('pointerdown', function (ev) {
    joy.on = true;
    stick.classList.add('held');
    try { stick.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    stickMove(ev);
    ev.preventDefault();
  });
  stick.addEventListener('pointermove', function (ev) { if (joy.on) stickMove(ev); });
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  // tap the world: walk there, or start whatever lives at that spot
  var ray = new T.Raycaster(), ndc = new T.Vector2(), _hit = new T.Vector3(), _c = new T.Vector3();
  var groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  var mgeo = new T.RingGeometry(0.17, 0.24, 28);
  mgeo.rotateX(-Math.PI / 2);
  var marker = new T.Mesh(mgeo, new T.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0, depthWrite: false }));
  marker.visible = false;
  scene.add(marker);
  var markT = 0;
  function tap(clientX, clientY) {
    var r = stage.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    _c.copy(pog.root.position); _c.y += 0.65;
    if (ray.ray.distanceSqToPoint(_c) < 0.62 * 0.62) { pog.poke(); return; }
    var hits = ray.intersectObject(world.ground, false);
    if (hits.length) _hit.copy(hits[0].point);
    else if (!ray.ray.intersectPlane(groundPlane, _hit)) return;
    for (var i = 0; i < world.spotList.length; i++) {
      var s = world.spotList[i];
      if (Math.hypot(_hit.x - s.focus.x, _hit.z - s.focus.z) < s.focus.r) {
        pog.goToSpot(s);
        pog.userMoved = false;
        showMarker(s.approach.x, s.approach.z);
        return;
      }
    }
    if (intro < 1) return;
    markMoved();
    var x = _hit.x, z = _hit.z, guard = 0;
    while (!world.canWalk(x, z) && guard++ < 200) { x *= 0.97; z *= 0.97; }
    pog.walkTo(x, z);
    showMarker(x, z);
  }
  function showMarker(x, z) {
    marker.position.set(x, world.groundY(x, z) + 0.04, z);
    marker.visible = true;
    markT = 0.8;
  }
  scroller.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('button, a')) return;
    if (dragged) { dragged = false; return; }
    tap(ev.clientX, ev.clientY);
  });

  function goTo(i) {
    i = clamp(i, 0, N - 1);
    scroller.scrollTo({ top: tops[i] || 0, behavior: reduce ? 'auto' : 'smooth' });
  }
  if (btnAgain) btnAgain.addEventListener('click', function () { goTo(0); });
  if (elCue) elCue.addEventListener('click', function () { goTo(Math.floor(readScroll() + 0.02) + 1); });
  railBtns.forEach(function (b) { b.addEventListener('click', function () { setRoam(false); goTo(parseInt(b.getAttribute('data-i'), 10)); }); });
  if (btnSound) btnSound.addEventListener('click', function () {
    if (!audio) return;
    var on = audio.toggle();
    btnSound.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnSound.textContent = on ? 'Sound on' : 'Sound off';
  });

  // ---------------------------------------------------------------- state
  var time = 0, first = true;
  var sm = { target: new T.Vector3(), az: 0, el: 0, dist: 10, fov: 36, follow: new T.Vector3(), focus: 10, dofK: 8 };
  var active = -1, pending = -1, pendingT = 0;
  var _f = new T.Vector3(), _r = new T.Vector3(), _t = new T.Vector3(), _dir = new T.Vector3(), _off = new T.Vector3(), _home = new T.Vector3();
  var st = { night: 0, camera: camera, px: 600 };
  var _vel = new T.Vector3(), _prev = new T.Vector3();
  var lastClock = '', railAt = 0;

  var camHigh = 0;
  var blink = 0, blinkTo = null;        // a short dip to black while he is carried somewhere far away
  function arrive(c) {
    if (c.spotObj) pog.snapInto(c.spotObj);
    else { pog.warp(world.wanderC.x, world.wanderC.z, 2.2); pog.release(); }
  }
  function setChapter(i, instant) {
    active = i;
    var c = CH[i];
    orb.idle = 99;
    if (roam && !instant) return;
    var far = Math.hypot(pog.root.position.x - c.home.x, pog.root.position.z - c.home.z) > 9;
    if (instant) { arrive(c); blinkTo = null; }
    else if (far) { if (camHigh > 16) arrive(c); else blinkTo = c; }
    else if (c.spotObj) pog.goToSpot(c.spotObj);
    else pog.release();
  }

  function clockText(min) {
    min = Math.round(min) % 1440;
    var h = Math.floor(min / 60), m = min % 60, ap = h >= 12 ? 'pm' : 'am';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }

  var _cp = new T.Vector3();
  function liftFor(t, az, el, dist, line) {
    for (var k = 0; k <= 14; k++) {
      var e2 = Math.min(86, el + k * 6);
      PW.dirFromAzEl(az, e2, _dir);
      _cp.copy(_dir).multiplyScalar(dist).add(t);
      if (world.sightClear(t.x, t.y, t.z, _cp.x, _cp.y, _cp.z, line)) return e2 - el;
      if (e2 >= 86) break;
    }
    return 86 - el;
  }

  // in explore mode the camera first tries stepping closer, then rising
  var CANDS = [[0, 1], [8, 1], [0, 0.75], [8, 0.75], [16, 1], [16, 0.75], [0, 0.55], [8, 0.55], [26, 0.75], [16, 0.55], [26, 0.55], [0, 0.4], [10, 0.4], [40, 0.7], [40, 0.5], [60, 0.6], [80, 0.6]];
  var squeeze = 1, needSq = 1, azNudge = 0;
  function fitRoam(t, az, el, dist) {
    for (var k = 0; k < CANDS.length; k++) {
      var e2 = Math.min(86, el + CANDS[k][0]);
      PW.dirFromAzEl(az, e2, _dir);
      _cp.copy(_dir).multiplyScalar(dist * CANDS[k][1]).add(t);
      if (world.sightClear(t.x, t.y, t.z, _cp.x, _cp.y, _cp.z, true)) { needSq = CANDS[k][1]; return e2 - el; }
    }
    needSq = 0.6;
    return 86 - el;
  }
  // boxed in (an alley, a wall behind him): look for an open side and swing round to it
  function openSide(t, az, el, dist) {
    var offs = [35, -35, 70, -70, 110, -110, 150, -150];
    for (var k = 0; k < offs.length; k++) {
      PW.dirFromAzEl(az + offs[k], Math.min(86, el + 8), _dir);
      _cp.copy(_dir).multiplyScalar(dist * 0.75).add(t);
      if (world.sightClear(t.x, t.y, t.z, _cp.x, _cp.y, _cp.z, true)) return offs[k];
    }
    return 0;
  }

  // the opening: a jet comes in over the plain and lands by the data hall. She steps off with the card,
  // he is waiting on the forecourt, she hands it over, and his day begins.
  var FLY_T = 9.6, intro = (reduce || window.__POG_TEST) ? 1 : 0, introPhase = 0, introK = 0, introHold = 0, introWalk = false, introBlend = 0, introFast = false, handT = 0;
  var IC = { t: new T.Vector3(), az: 250, el: 50, dist: 430, dof: 40 };
  var RED_FOG = new T.Color(0xc8302a), RED_SKY = new T.Color(0x7c2626);
  var MEET = { x: 100.3, z: -5.6 }, GUEST_MEET = { x: 100.1, z: -6.68 }, GUEST_STAY = { x: 103.7, z: -5.0, yaw: -0.64 };
  world.colliders.push({ ax: GUEST_STAY.x, az: GUEST_STAY.z, bx: GUEST_STAY.x, bz: GUEST_STAY.z, r: 0.26 });
  function waitPose(p) {                               // both hands in his pockets, watching her come in
    var w = introPhase === 0 ? world.jet.pos : guest;
    p.aRx = 0.1; p.aRz = -0.1; p.eR = -0.5; p.aLx = 0.1; p.aLz = -0.1; p.eL = -0.5;
    p.hy = clamp(PW.wrapAngle(Math.atan2(w.x - pog.x, w.z - pog.z) - pog.yaw), -0.95, 0.95); p.hp = introPhase === 0 ? -0.12 : -0.02; p.eyes = 0.82;
  }
  function reachPose(p) { p.aLx = -0.8; p.eL = -0.55; p.aLz = -0.04; p.gpu = 1; p.aRx = 0.1; p.aRz = -0.1; p.eR = -0.5; p.hp = 0.16; p.eyes = 0.8; }
  function nodPose(p) { p.aLx = -0.3; p.eL = -1.25; p.aLz = -0.1; p.gpu = 1; p.aRx = 0.1; p.aRz = -0.1; p.eR = -0.5; p.hp = 0.26; p.eyes = 0.7; }
  function introSetup() {
    var jet = world.jet;
    pog.warp(MEET.x, MEET.z, Math.PI); pog.root.visible = true; pog.gpu.visible = false; pog.poseFn = waitPose; pog.stroll = false;
    guest.root.visible = false; guest.place(jet.door.x, jet.door.z, 0); guest.yOff = jet.stepY;
    guest.carry = 1; guest.carryW = 1; guest.give = 0; guest.giveW = 0; guest.card.visible = true; guest.look = null;
    introPhase = 0; introK = 0; introBlend = 0; introWalk = false; handT = 0; IC.dof = 40;
  }
  function introSkip() {                               // no opening: she has already handed it over and is waiting outside
    guest.root.visible = true; guest.place(GUEST_STAY.x, GUEST_STAY.z, GUEST_STAY.yaw); guest.yOff = 0;
    guest.carry = 0; guest.carryW = 0; guest.card.visible = false; guest.look = pog;
  }
  if (intro < 1) { document.documentElement.classList.add('intro'); introSetup(); } else introSkip();
  ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { if (intro < 1 && introK > 0.04) introFast = true; }, { passive: true }); });

  function step(dt) {
    time += dt;
    PW.U.uTime.value = time;
    PW.U.uWind.value = reduce ? 0.35 : 1;

    // where we are in the day
    var s = readScroll();
    var i = Math.min(N - 2, Math.floor(s)), f = s - i;
    var e = PW.smooth(clamp((f - 0.27) / 0.46, 0, 1));
    var a = CH[i], b = CH[i + 1];
    var near = Math.round(s);
    if (first) { setChapter(near, true); if (intro < 1) introSetup(); }
    else if (near !== active) {
      if (near !== pending) { pending = near; pendingT = 0; }
      pendingT += dt;
      if (pendingT > 0.22) setChapter(near, false);
    } else pending = -1;

    // light
    COLOR_KEYS.forEach(function (k) { env[k].copy(a.env[k]).lerp(b.env[k], e); });
    NUM_KEYS.forEach(function (k) { env[k] = lerp(a.env[k], b.env[k], e); });
    // the opening: a long look at the whole plain, then down to the data hall
    var ik = 1, jet = world.jet;
    if (intro < 1) {
      var isp = introFast ? 4 : 1;
      if (introPhase === 0) {                          // the jet comes in
        introK = Math.min(1, introK + dt * isp / FLY_T);
        jet.set(introK, PW.U.uTime.value, dt);
        if (introK >= 1) { introPhase = 1; introHold = 0.6; }
      } else if (introPhase === 1) {                   // the door opens and she comes down the steps
        introHold -= dt * isp;
        if (introHold <= 0 && !introWalk) { introWalk = true; guest.root.visible = true; guest.walk([jet.foot], 1.45, 0); }
        if (introWalk) guest.yOff = jet.stepY * clamp((jet.foot.z - guest.z) / (jet.foot.z - jet.door.z), 0, 1);
        if (introWalk && !guest.busy()) { introPhase = 2; guest.yOff = 0; guest.look = pog; guest.walk([GUEST_MEET], 2.35, 0); }
      } else if (introPhase === 2) {                   // across the apron to where he is waiting
        if (!guest.busy()) { introPhase = 3; handT = 0; }
      } else if (introPhase === 3) {                   // the card changes hands
        handT += dt * isp;
        guest.give = handT > 0.15 && handT < 1.45 ? 1 : 0;
        if (handT > 0.4) pog.poseFn = handT < 1.5 ? reachPose : handT < 2.1 ? nodPose : null;
        if (handT >= 1.15 && guest.card.visible) { guest.card.visible = false; pog.gpu.visible = true; guest.carry = 0; guest.nod = 1; }
        if (handT >= 2.3) { introPhase = 4; pog.poseFn = null; pog.stroll = true; pog.goToSpot(CH[0].spotObj); guest.walk([GUEST_STAY], 1.5, GUEST_STAY.yaw); }
      } else {                                         // he takes it inside while the shot settles in behind him
        introBlend = Math.min(1, introBlend + dt * isp / 3.4);
        if (introBlend > 0.55) document.documentElement.classList.remove('intro');
        if (introBlend >= 1) { intro = 1; rewrap = true; }
        if (pog.stroll && (pog.state !== 'free' || pog.userMoved)) pog.stroll = false;
      }
      ik = PW.smoother(introBlend);
      var zf = clamp((sm.dist - 30) / 260, 0, 1);
      env.fogD *= lerp(1, 0.1, Math.sqrt(zf)); env.haze *= lerp(1, 0.3, zf);
      // a red cast in the haze while the jet is in the air, draining away once it is down
      var redK = (introPhase === 0 ? smooth(introK * 5) * (1 - 0.55 * smooth((introK - 0.62) / 0.38)) : introPhase < 4 ? 0.45 * Math.max(0, 1 - (introPhase - 1 + (introPhase === 3 ? handT / 2.3 : 0.5)) / 3) : 0) * (1 - ik);
      env.fog.lerp(RED_FOG, 0.6 * redK); env.hor.lerp(RED_FOG, 0.5 * redK); env.top.lerp(RED_SKY, 0.3 * redK); env.glowCol.lerp(RED_FOG, 0.35 * redK);
      env.haze *= 1 + 0.5 * redK;
    }
    if (intro >= 1 && !roam) { var up = smooth((camHigh - 9) / 22); env.fogD *= lerp(1, 0.3, up); env.haze *= lerp(1, 0.55, up); }
    world.setEnv(env);
    st.night = env.night;
    var mins = lerp(a.clock, b.clock, e);
    var ct = clockText(mins);
    if (ct !== lastClock) {
      elClock.textContent = ct; lastClock = ct;
      if (elShi) elShi.textContent = SHICHEN.charAt(Math.floor(((Math.round(mins) + 60) % 1440) / 120));
    }
    if (elCue) elCue.classList.toggle('gone', s > 0.3);
    if (near !== railAt) {
      railAt = near;
      railBtns.forEach(function (b, k) { if (k === near) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }

    // input, relative to where the camera is looking
    var ix = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0) + joy.x;
    var iy = (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0) + joy.y;
    camera.getWorldDirection(_f); _f.y = 0;
    if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1);
    _f.normalize(); _r.set(-_f.z, 0, _f.x);
    if (intro < 1) ix = iy = 0;
    pog.input.x = _r.x * ix + _f.x * iy;
    pog.input.z = _r.z * ix + _f.z * iy;

    if (blinkTo) {
      blink = Math.min(1, blink + dt / (reduce ? 0.01 : 0.16));
      if (blink >= 1) { if (blinkTo === CH[active]) arrive(blinkTo); blinkTo = null; }
    } else blink = Math.max(0, blink - dt / 0.3);
    var cur = CH[active];
    penv.chapterSpot = (roam || (intro < 1 && introPhase < 4)) ? null : cur.spotObj;
    penv.wander = !roam && !cur.spotObj;
    pog.boost = (roam ? 1.4 : 1) * ((keys.Shift || Math.hypot(joy.x, joy.y) > 0.93) ? 1.65 : 1);
    var rot = (keys.e ? 1 : 0) - (keys.q ? 1 : 0);
    if (rot) { if (roam) roamAz += rot * 85 * dt; else { orb.az += rot * 85 * dt; orb.idle = 0; } }
    orb.idle += dt;
    if (!roam && orb.idle > 3.5 && nPtr === 0) {          // the shot drifts back to where the story wants it
      if (Math.abs(orb.az) > 180) orb.az = PW.wrapAngle(orb.az * PW.D2R) / PW.D2R;
      var kd = reduce ? 30 : 1.5;
      orb.az = damp(orb.az, 0, kd, dt); orb.el = damp(orb.el, 0, kd, dt); orb.zoom = damp(orb.zoom, 1, kd, dt);
    }
    st.px = renderer.domElement.height / (2 * Math.tan(camera.fov * PW.D2R / 2));
    world.update(dt, time, st);
    pog.update(dt, time);
    guest.update(dt * (intro < 1 && introFast ? 4 : 1), time, penv);

    // camera: blended shot, nudged to keep Pog in frame when he is away from his spot
    var portrait = clamp((1 - aspect) / 0.55, 0, 1);
    var ca = a.cam, cb = b.cam;
    var span = a.home.distanceTo(b.home), longHop = smooth((span - 8) / 5);
    _t.copy(a.target).lerp(b.target, lerp(e, smooth((e - 0.2) / 0.6), longHop));
    _home.copy(cur.home);
    var follow = lerp(ca.follow, cb.follow, e);
    var settled = (pog.spot && pog.spot === cur.spotObj) ? PW.smoother(pog.w) : 0;
    var track = cur.spotObj && cur.spotObj.track ? 1 : 0;
    // only chase him while the shot is (nearly) on his chapter
    var onCh = cur === a ? 1 - e : (cur === b ? e : 0);
    var chase = span > 14 ? smooth((onCh - 0.55) / 0.4) : 1;
    _off.copy(pog.root.position).sub(_home).multiplyScalar(follow * (1 - settled * (1 - track)) * chase);
    if (_off.lengthSq() > 900) _off.setLength(30);
    if (dt > 0) {                      // lead a fast-moving subject so the shot does not trail behind him
      _vel.copy(pog.root.position).sub(_prev).multiplyScalar(1 / dt);
      if (track && !reduce && _vel.lengthSq() < 144) _off.addScaledVector(_vel, settled / 7);
    }
    _prev.copy(pog.root.position);
    _off.y *= track ? 1 : 0.5;
    var az = lerp(a.azU, b.azU, e), el = lerp(ca.el, cb.el, e);
    var dist = lerp(ca.dist, cb.dist, e) * lerp(1, lerp(ca.pm, cb.pm, e), portrait);
    // while he is out and about, crane up and back so the shot clears the furniture
    var dHome = Math.hypot(pog.root.position.x - _home.x, pog.root.position.z - _home.z);
    var away = smooth((dHome - 0.6) / 3.5) * (1 - settled) * clamp((follow - 0.3) / 0.7, 0, 1);
    el += away * lerp(ca.ce === undefined ? 20 : ca.ce, cb.ce === undefined ? 20 : cb.ce, e);
    dist += away * lerp(ca.cd === undefined ? 4.5 : ca.cd, cb.cd === undefined ? 4.5 : cb.cd, e);
    // long hops between places: rise and pull back so the valley passes underneath
    // Between far-apart places the camera climbs clear of every roof and tower, crosses high, and comes down
    // on the far side. It does the same when a flick of the scroll leaves it a long way from where it should be.
    var farT = first ? 0 : Math.hypot(sm.target.x - _t.x, sm.target.z - _t.z);
    var hop = (roam || intro < 1) ? 0 : Math.max(Math.pow(Math.sin(Math.PI * e), 0.45) * longHop, smooth((farT - 5) / 6));
    var reach = Math.max(farT, span * Math.sin(Math.PI * e) * longHop);
    el = lerp(el, 60, hop); dist = lerp(dist, clamp(30 + reach * 0.55, 34, 115), hop);
    var fov = lerp(ca.fov, cb.fov, e) + portrait * 5;
    var dofK = lerp(lerp(ca.dofK, cb.dofK, e), 40, hop);
    if (rewrap) { sm.az = az + PW.wrapAngle((sm.az - az) * PW.D2R) / PW.D2R; rewrap = false; }
    if (roam) {                                           // third-person: the camera simply stays with him
      _t.copy(pog.root.position); _t.y += 0.75; _off.set(0, 0, 0);
      az = roamAz; el = roamEl; dist = roamDist * (1 + 0.2 * portrait); fov = 38 + portrait * 5; dofK = 13; hop = 0;
    }
    if (intro < 1) {
      if (introPhase === 0) {                          // start high over the whole plain, close in on the jet as it lands
        var wj = smooth(introK * 3.6 - 0.12);
        IC.t.set(lerp(40, jet.pos.x, wj), lerp(0, jet.pos.y, wj), lerp(-6, jet.pos.z, wj));
        IC.az = lerp(250, 204, smooth(introK * 2.1)) + 46 * smooth((introK - 0.5) / 0.2); IC.el = lerp(50, 7, smooth(introK * 1.25)); IC.dist = Math.exp(lerp(Math.log(430), Math.log(25), smooth(introK * 1.3)));
      } else if (introPhase < 4) {                     // the door, then her walk, then the two of them side-on
        var gx = jet.door.x, gz = jet.door.z + 1.5, td = 13, taz = 236;
        var close = introPhase === 3 || (introPhase === 2 && Math.hypot(guest.x - pog.x, guest.z - pog.z) < 4.2);
        if (introPhase === 2 && !close) { gx = guest.x; gz = guest.z; td = 7.5; taz = 266; }
        else if (close) { gx = (guest.x + pog.x) / 2; gz = (guest.z + pog.z) / 2; td = Math.max(3.9, 1.15 / (Math.tan(camera.fov * PW.D2R / 2) * camera.aspect)); taz = 271; }
        IC.t.x = damp(IC.t.x, gx, 2.2, dt); IC.t.y = damp(IC.t.y, 1.2, 2, dt); IC.t.z = damp(IC.t.z, gz, 2.2, dt);
        IC.dist = damp(IC.dist, td, 2.4, dt); IC.az = damp(IC.az, taz, 2.6, dt); IC.el = damp(IC.el, 5, 1.4, dt); IC.dof = damp(IC.dof, 5, 2, dt);
      }
      _t.set(lerp(IC.t.x, _t.x, ik), lerp(IC.t.y, _t.y, ik), lerp(IC.t.z, _t.z, ik)); _off.multiplyScalar(ik);
      az = IC.az + PW.wrapAngle((az - IC.az) * PW.D2R) / PW.D2R * ik; el = lerp(IC.el, el, ik);
      dist = Math.exp(lerp(Math.log(IC.dist), Math.log(dist), ik)); dofK = lerp(IC.dof, dofK, ik); hop = 0;
    }
    var lam = reduce ? 30 : (roam ? 9 : 3.6), lf = reduce ? 30 : (track || roam ? 7 : 2.6);
    if (first || intro < 1) {
      sm.target.copy(_t); sm.follow.copy(_off); sm.az = az; sm.el = el; sm.dist = dist; sm.fov = fov; sm.dofK = dofK;
    } else {
      var camH = sm.dist * Math.sin(clamp(sm.el, 0, 89) * PW.D2R), high = roam ? 0 : smooth((camH - 5) / 7);
      var gate = lerp(1, clamp((camH - 10) / 12, 0.02, 1), smooth((farT - 5) / 6) * (roam ? 0 : 1));       // no crossing the town until it is above the roofs
      camHigh = camH;
      sm.target.x = damp(sm.target.x, _t.x, lam * gate, dt); sm.target.y = damp(sm.target.y, _t.y, lam, dt); sm.target.z = damp(sm.target.z, _t.z, lam * gate, dt);
      sm.follow.x = damp(sm.follow.x, _off.x, lf, dt); sm.follow.y = damp(sm.follow.y, _off.y, lf, dt); sm.follow.z = damp(sm.follow.z, _off.z, lf, dt);
      sm.az = damp(sm.az, az, lam * gate, dt); sm.el = damp(sm.el, el, lerp(lam, el > sm.el ? 6.5 : 2.4, high), dt);
      sm.dist = damp(sm.dist, dist, lerp(lam, dist > sm.dist ? 2.6 : 5.5, high), dt); sm.fov = damp(sm.fov, fov, lam, dt); sm.dofK = damp(sm.dofK, dofK, lam, dt);
    }
    if ((world.fade || 0) > 0.9 || blink > 0.9) sm.follow.copy(_off);
    _t.copy(sm.target).add(sm.follow);
    var azF = sm.az + (roam ? 0 : orb.az), elF = clamp(sm.el + (roam ? 0 : orb.el), -4, 80), distF = sm.dist * (roam ? 1 : orb.zoom);
    // never look through a wall, a tree or a hillside: rise until the view of him is clear
    needSq = 1;
    var need = intro < 1 ? 0 : roam ? fitRoam(_t, azF, elF, distF) : liftFor(_t, azF, elF, distF, span <= 14 || onCh > 0.92);
    azNudge = (roam && need > 20) ? openSide(_t, azF, elF, distF) : 0;
    if (azNudge) roamAz += clamp(azNudge, -1, 1) * 110 * dt;
    squeeze = (first || needSq < squeeze) ? lerp(squeeze, needSq, first ? 1 : 0.45) : damp(squeeze, needSq, 1.4, dt);
    distF *= squeeze;
    lift = (first || need > lift) ? lerp(lift, need, first ? 1 : 0.45) : damp(lift, need, 1.4, dt);
    PW.dirFromAzEl(azF, Math.min(86, elF + lift), _dir);
    camera.position.copy(_dir).multiplyScalar(distF).add(_t);
    var floor = Math.max(world.groundY(camera.position.x, camera.position.z), world.WATER_Y) + 0.35;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(_t);
    if (Math.abs(camera.fov - sm.fov) > 0.01) { camera.fov = sm.fov; }
    camera.updateProjectionMatrix();
    st.target = _t;
    world.shadowAt(_t.x, world.groundY(_t.x, _t.z), _t.z, clamp(sm.dist * 0.95, 13, 46));

    // film
    var u = fx.u;
    _c.copy(pog.root.position); _c.y += 0.6;
    var fd = camera.position.distanceTo(_c);
    if (intro < 1 && introPhase < 4) fd = camera.position.distanceTo(_t);
    sm.focus = (first || intro < 1) ? fd : damp(sm.focus, fd, 4, dt);
    u.uFocus.value = sm.focus;
    u.uDofK.value = sm.dofK;
    u.uExposure.value = env.exposure * (1 - Math.max(smooth(blink), world.fade || 0));
    u.uGlow.value = env.glow;
    u.uHaze.value = env.haze;
    u.uSat.value = env.sat;
    u.uLift.value.copy(env.lift).multiplyScalar(1.0);
    u.uWarm.value.copy(env.warm);
    if (reduce) { u.uSeed.value.set(3.1, 7.7); u.uFlick.value = 1; u.uWeave.value.set(0, 0); }
    else {
      var tick = Math.floor(time * 24);
      u.uSeed.value.set((tick * 12.9898) % 289, (tick * 78.233) % 173);
      u.uFlick.value = 1 + Math.sin(tick * 91.7) * 0.012;
      u.uWeave.value.set(Math.sin(time * 5.3) * 0.00035, Math.sin(time * 4.1 + 1.3) * 0.00045);
    }

    if (markT > 0) {
      markT -= dt;
      var k = 1 - markT / 0.8;
      marker.scale.setScalar(0.7 + k * 1.3);
      marker.material.opacity = (1 - k) * 0.75;
      if (markT <= 0) marker.visible = false;
    }
    if (audio) audio.update(dt, { night: env.night, dock: 1 - smooth((Math.abs(pog.z - 15) - 3) / 6), film: 1 - smooth((Math.hypot(pog.x - 100, pog.z - 4) - 5) / 8), lamps: env.lamps });
    first = false;
  }

  var tick = 0;
  function render() {
    if (TEST || (tick++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
    fx.ao = Q.scale >= 0.72;            // drop the contact-shadow pass when the device is struggling
    fx.render(scene, camera);
  }

  // ---------------------------------------------------------- frame loop
  var last = 0, slowT = 0, frames = 0, acc = 0, shown = false;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    var raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    step(dt);
    render();
    if (!shown) { shown = true; elLoading.hidden = true; document.documentElement.classList.add('ready'); }
    // ease the resolution down if this device is struggling
    frames++; acc += Math.min(raw, 0.1);
    if (frames >= 45) {
      var avg = acc / frames;
      frames = 0; acc = 0;
      if (avg > 0.026 && time > 2) {
        slowT++;
        if (slowT >= 2 && Q.scale > 0.56) {
          Q.scale = Math.max(0.55, Q.scale * 0.84);
          if (Q.scale < 0.75) { pog.setShells(5); world.setShadowSize(1024); tick = 0; }
          if (Q.scale < 0.6) pog.setShells(3);
          applySize();
          slowT = 0;
        }
      } else slowT = 0;
    }
  }

  if (window.ResizeObserver) new ResizeObserver(applySize).observe(stage);
  window.addEventListener('resize', applySize);
  applySize();

  if (TEST) {
    window.__pog = {
      introAt: function (k) { intro = 0; introSetup(); introK = k; document.documentElement.classList.add('intro'); },
      guest: guest, fx: fx,
      introState: function () { return [introPhase, +introK.toFixed(3), +introBlend.toFixed(2), +handT.toFixed(2), 'ram', +pog.x.toFixed(1), +pog.z.toFixed(1), pog.state, 'guest', +guest.x.toFixed(1), +guest.z.toFixed(1)].join(' '); },
      orb: orb, setRoam: setRoam, lift: function () { return lift; }, roam: function () { return { on: roam, az: roamAz, el: roamEl, dist: roamDist }; },
      step: function (n, dt) { for (var i = 0; i < n; i++) step(dt || 1 / 30); },
      render: function () { render(); elLoading.hidden = true; document.documentElement.classList.add('ready'); },
      scrollTo: function (s) {
        var i = Math.min(N - 2, Math.floor(s));
        scroller.scrollTop = tops[i] + (tops[i + 1] - tops[i]) * (s - i);
      },
      snap: function () { first = true; },
      project: function (x, y, z) { var v = new T.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; },
      tap: tap, joy: joy, keys: keys, pog: pog, world: world, camera: camera, fx: fx, scene: scene, renderer: renderer, CH: CH, sm: sm, Q: Q, applySize: applySize,
      info: function () { return JSON.stringify(fx.sceneInfo) + ' progs:' + renderer.info.programs.length; }
    };
  } else {
    requestAnimationFrame(frame);
  }
})();
