/* Mijdaf proposal: procedural 3D world for the hero and the system explorer (Three.js r128). */
(function () {
  const C = { sand: 0xD9BC8C, sand2: 0xCDAE7C, road: 0x4A4F5A, line: 0xF1E7D0, steel: 0xC9D2DE, steelDark: 0x7D8797,
    navy: 0x13306B, orange: 0xEE6A22, white: 0xF4F6FA, glass: 0x22324F, water: 0x3FB6F0, green: 0x37D38D, red: 0xFF5A4D, concrete: 0xB9B4AA, glow: 0x5FE3D4 };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7, metalness: .1 }, o));
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 28) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const add = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const STATION_X = -14.85, SITE_X = 12.2;

  function makeTanker(tint) {
    const g = new THREE.Group();
    const body = mat(tint || C.white, { roughness: .35, metalness: .25 });
    add(g, box(9.2, .5, 2.3, mat(0x2B2F38)), 0, .95, 0);
    add(g, box(2.3, 2.3, 2.5, mat(C.white, { roughness: .4 })), 3.65, 2.1, 0);
    add(g, box(.08, 1.1, 2.2, mat(C.glass, { roughness: .1, metalness: .6 })), 4.82, 2.55, 0);
    add(g, box(2.32, .5, 2.52, mat(C.navy)), 3.65, 1.25, 0);
    add(g, cyl(1.3, 1.3, 6.4, body, 36), -.85, 2.55, 0).rotation.z = Math.PI / 2;
    add(g, cyl(1.32, 1.32, .5, mat(C.navy), 36), -.85, 2.55, 0).rotation.z = Math.PI / 2;
    add(g, cyl(1.32, 1.32, .25, mat(C.orange), 36), .9, 2.55, 0).rotation.z = Math.PI / 2;
    add(g, cyl(.42, .42, .18, mat(C.steel, { metalness: .6 })), -.85, 3.92, 0);
    const hatch = new THREE.Group(); hatch.position.set(-.85 - .42, 4.02, 0); g.add(hatch);
    add(hatch, cyl(.44, .44, .08, mat(C.steelDark, { metalness: .6 })), .42, 0, 0);
    add(g, box(.5, .5, .5, mat(C.steelDark, { metalness: .5 })), -4.35, 1.45, .55);
    add(g, cyl(.16, .16, .6, mat(C.orange)), -4.35, 1.45, -.45).rotation.x = Math.PI / 2;
    const wheels = [], wheelGeo = new THREE.CylinderGeometry(.55, .55, .45, 20); wheelGeo.rotateX(Math.PI / 2);
    for (const x of [-3.4, -2.2, 3.4]) for (const z of [-1.15, 1.15]) {
      const w = add(g, new THREE.Mesh(wheelGeo, mat(0x1C1E24)), x, .55, z); wheels.push(w);
      add(w, box(.5, .12, .47, mat(0x8B93A3)), 0, 0, 0);
    }
    g.userData = { hatch, wheels };
    return g;
  }

  function buildWorld(scene, opts = {}) {
    const sky = new THREE.Color(0xE8D7B4); scene.background = sky;
    scene.fog = new THREE.Fog(0xE8D7B4, 60, 150);
    const hemi = new THREE.HemisphereLight(0xFFF4E0, 0x8A6A40, .85); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xFFF1D6, 1.15); sun.position.set(-20, 34, 18);
    if (opts.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 120 }); }
    scene.add(sun);
    const bayLight = new THREE.PointLight(0xFFE2B8, 0, 22); bayLight.position.set(-14, 5.8, 0); scene.add(bayLight);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 220), mat(C.sand, { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    for (let i = 0; i < 30; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 10, 16, 10), mat(C.sand2, { roughness: 1 }));
      d.scale.y = .18; d.position.set(-110 + Math.random() * 220, -.5, (Math.random() < .5 ? -1 : 1) * (22 + Math.random() * 40)); scene.add(d);
    }
    const road = new THREE.Mesh(new THREE.PlaneGeometry(150, 5.4), mat(C.road, { roughness: .95 }));
    road.rotation.x = -Math.PI / 2; road.position.set(2, .02, 0); road.receiveShadow = true; scene.add(road);
    for (let x = -70; x < 74; x += 3.2) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .16), mat(C.line)); l.rotation.x = -Math.PI / 2; l.position.set(x, .04, 0); scene.add(l); }

    // Filling station
    const st = new THREE.Group(); st.position.set(-14, 0, 0); scene.add(st);
    add(st, box(12, .25, 9, mat(C.concrete, { roughness: .95 })), 0, .12, 0);
    for (const x of [-4.5, 4.5]) for (const z of [-3.6, 3.6]) add(st, box(.45, 6.4, .45, mat(C.navy)), x, 3.3, z);
    add(st, box(10.6, .5, 8.4, mat(C.white, { roughness: .5 })), 0, 6.65, 0);
    add(st, box(10.7, .35, 8.5, mat(C.orange)), 0, 6.3, 0);
    add(st, box(.6, .6, 5.2, mat(C.steel, { metalness: .6 })), 0, 5.6, -1);
    add(st, box(.7, .7, .9, mat(C.steelDark, { metalness: .5 })), 0, 5.6, -2.2);
    add(st, cyl(.3, .3, .5, mat(C.orange)), 0, 5.6, -.6).rotation.x = Math.PI / 2;
    add(st, cyl(.18, .18, 1.6, mat(C.steel, { metalness: .6 })), 0, 4.8, 0);
    const stream = add(st, cyl(.13, .13, 1, mat(C.water, { transparent: true, opacity: .75, roughness: .1 })), -.85, 4.4, 0); stream.visible = false;
    const puddle = add(st, new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(C.water, { transparent: true, opacity: .6, roughness: .05 })), 0, .27, 0); puddle.rotation.x = -Math.PI / 2; puddle.scale.setScalar(.01); puddle.visible = false;
    const drip = add(st, cyl(.05, .05, 4.2, mat(C.water, { transparent: true, opacity: .7 })), 0, 2.2, 0); drip.visible = false;
    add(st, box(1.4, 2.6, .9, mat(C.white)), 3.2, 1.45, -4.6);
    add(st, box(1.42, .25, .92, mat(C.orange)), 3.2, 2.85, -4.6);
    add(st, box(.6, .25, .4, mat(C.navy)), 3.2, 3.1, -4.6);
    add(st, cyl(.1, .1, 4.6, mat(C.steelDark)), 6, 2.3, -4.5);
    add(st, box(.8, .4, .45, mat(C.white)), 6, 4.5, -4.2);
    add(st, box(.5, .3, .35, mat(C.navy)), -4.5, 6.0, 3.9);
    add(st, box(.35, .35, .2, mat(C.navy)), 4.5, 5.9, 0);
    add(st, box(.5, 1.2, .5, mat(C.orange)), 5.6, .6, 3.4);
    const barrier = new THREE.Group(); barrier.position.set(5.6, 1.15, 3.4); st.add(barrier);
    add(barrier, box(.16, .16, 5.2, mat(C.white)), 0, 0, -2.6);
    for (let i = 0; i < 4; i++) add(barrier, box(.18, .18, .5, mat(C.red)), 0, 0, -1 - i * 1.2);
    add(scene, cyl(2.6, 2.6, 5.2, mat(C.white, { roughness: .5 })), -22, 2.6, -6);
    add(scene, cyl(2.65, 2.65, .5, mat(C.navy)), -22, 4.6, -6);

    // Client site
    const site = new THREE.Group(); site.position.set(17, 0, 0); scene.add(site);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) add(site, box(.25, 3, .25, mat(C.steelDark)), x, 1.5, -5 + z);
    add(site, cyl(2.1, 2.1, 2.6, mat(0xF1F3F7, { roughness: .5 })), 0, 4.3, -5);
    add(site, cyl(2.12, 2.12, .3, mat(C.navy)), 0, 5.3, -5);
    add(site, box(.3, .3, .3, mat(C.orange)), 0, 5.75, -5);
    add(site, box(6, 3.4, 5, mat(0xEDE4D3)), 3.5, 1.7, 4.2);
    add(site, box(6.2, .3, 5.2, mat(C.navy)), 3.5, 3.5, 4.2);
    const fenceMat = new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: .35, side: THREE.DoubleSide });
    const fence = new THREE.Mesh(new THREE.RingGeometry(8.6, 9, 64), fenceMat); fence.rotation.x = -Math.PI / 2; fence.position.set(17, .06, 0); scene.add(fence);

    // Platform node in the sky
    const plat = new THREE.Group(); plat.position.set(1.5, 12, -3); scene.add(plat);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), mat(C.navy, { emissive: C.navy, emissiveIntensity: .6, metalness: .4, roughness: .3 })); plat.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .07, 8, 64), new THREE.MeshBasicMaterial({ color: C.orange })); ring.rotation.x = Math.PI / 2; plat.add(ring);
    const linkMat = new THREE.LineDashedMaterial({ color: C.navy, dashSize: .6, gapSize: .4, transparent: true, opacity: .7 });
    const mkLink = () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), linkMat); scene.add(l); return l; };
    const links = [mkLink(), mkLink(), mkLink()];

    const tanker = makeTanker(); tanker.position.set(STATION_X, 0, 0); scene.add(tanker);
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1, 12), mat(C.water, { transparent: true, opacity: .85, roughness: .15 })); hose.visible = false; scene.add(hose);
    const siteWater = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 1, 32), mat(C.water, { transparent: true, opacity: .55, roughness: .1 }));
    siteWater.position.set(17, 3.2, -5); siteWater.scale.y = .4; scene.add(siteWater);
    const packets = []; for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), new THREE.MeshBasicMaterial({ color: i % 3 === 1 ? C.glow : C.orange })); p.visible = false; scene.add(p); packets.push(p); }
    return { sky, hemi, sun, bayLight, st, site, plat, core, ring, links, tanker, stream, puddle, drip, barrier, fence, fenceMat, hose, siteWater, packets };
  }

  function setLink(line, a, b) { const p = line.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; line.computeLineDistances(); }
  function renderer(canvas, shadows) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputEncoding = THREE.sRGBEncoding;
    r.shadowMap.enabled = !!shadows; r.shadowMap.type = THREE.PCFSoftShadowMap; return r;
  }
  function fit(r, cam, canvas) { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function whenVisible(el, cb) { new IntersectionObserver(e => cb(e[0].isIntersecting)).observe(el); }

  /* Shared per-world animation helpers: hose, site tank, links, wheels */
  const hoseB = V(15.4, 3.4, -3.9), UP = V(0, 1, 0);
  function tickWorld(w, now, dt, siteGoal) {
    w.core.rotation.y = now / 1600; w.ring.rotation.z = now / 3000;
    const sy = w.siteWater.scale.y + (siteGoal * 2.3 - w.siteWater.scale.y) * Math.min(1, dt * 1.2); w.siteWater.scale.y = sy; w.siteWater.position.y = 3.0 + sy / 2;
    if (w.hose.visible) {
      const a = w.tanker.localToWorld(V(-4.35, 1.45, -.6)), mid = a.clone().add(hoseB).multiplyScalar(.5);
      w.hose.position.copy(mid); w.hose.scale.set(1, a.distanceTo(hoseB), 1); w.hose.quaternion.setFromUnitVectors(UP, hoseB.clone().sub(a).normalize());
    }
    w.stream.scale.y = .85 + Math.sin(now / 50) * .08;
    const sp = w.st.localToWorld(V(0, 6, -1)), tp = w.tanker.localToWorld(V(3.6, 3.3, 0)), xp = w.site.localToWorld(V(0, 5.8, -5));
    setLink(w.links[0], w.plat.position, sp); setLink(w.links[1], w.plat.position, tp); setLink(w.links[2], w.plat.position, xp);
    return [sp, tp, xp];
  }
  function roll(w, from, to) { const d = from.distanceTo(to); w.tanker.userData.wheels.forEach(wh => wh.rotation.z -= d / .55); }

  /* ---------------- Hero: a slow cinematic orbit around a tanker that runs its trip on a loop ---------------- */
  function hero(canvas, onState) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 400);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true });
    const offset = () => {
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      if (W > 820) cam.setViewOffset(W, H, (document.documentElement.dir === 'rtl' ? 1 : -1) * W * .2, -H * .04, W, H);
      else cam.setViewOffset(W, H, 0, -H * .18, W, H);
    };
    new ResizeObserver(() => { fit(r, cam, canvas); offset(); }).observe(canvas); fit(r, cam, canvas); offset();
    new MutationObserver(offset).observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    let visible = true; whenVisible(canvas, v => visible = v);
    // The ambient trip: arrive, fill, wait, drive, discharge, leave, and around again
    const P = [
      { s: 'road', d: 7, from: -52, to: STATION_X },
      { s: 'fill', d: 13 },
      { s: 'idle', d: 3 },
      { s: 'road', d: 11, from: STATION_X, to: SITE_X },
      { s: 'drop', d: 9 },
      { s: 'idle', d: 2.5 },
      { s: 'road', d: 7, from: SITE_X, to: 52 },
    ];
    let i = 1, t = 0, a = .6, siteGoal = .35, last = performance.now();
    w.tanker.position.x = STATION_X;
    (function loop(now) {
      requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!visible) return;
      const ph = P[i]; t += dt; const k = Math.min(1, t / ph.d);
      const prev = w.tanker.position.clone();
      if (ph.s === 'road') { w.tanker.position.x = ph.from + (ph.to - ph.from) * ease(k); roll(w, prev, w.tanker.position); }
      w.stream.visible = ph.s === 'fill';
      w.hose.visible = ph.s === 'drop'; if (ph.s === 'drop') siteGoal = Math.min(1, .35 + .65 * k); else if (i === 0) siteGoal = .35;
      if (onState) onState(ph.s, ph.s === 'fill' ? k : ph.s === 'drop' ? 1 - k : null);
      if (k >= 1) { i = (i + 1) % P.length; t = 0; }
      tickWorld(w, now, dt, siteGoal);
      a += dt * .05;
      const tg = V(w.tanker.position.x + 1.5, 2.2, w.tanker.position.z), R = 19;
      cam.position.set(tg.x + Math.cos(a) * R, 6.5 + Math.sin(a * .7) * 1.5, tg.z + Math.sin(a) * R); cam.lookAt(tg);
      r.render(scene, cam);
    })(last);
  }

  /* ---------------- Explorer ---------------- */
  function explorer(canvas, pinsEl, parts, hooks) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 400);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true });
    const ctl = new THREE.OrbitControls(cam, canvas);
    ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI / 2.15; ctl.minDistance = 6; ctl.maxDistance = 90;
    const HOME = { pos: V(-6, 30, 42), tgt: V(1, 2, 0) };
    cam.position.copy(HOME.pos); ctl.target.copy(HOME.tgt); ctl.update();
    new ResizeObserver(() => fit(r, cam, canvas)).observe(canvas); fit(r, cam, canvas);
    let visible = true; whenVisible(canvas, v => visible = v);

    const anchor = p => { const v = V(...p.at); if (p.on === 'tanker') return w.tanker.localToWorld(v); if (p.on === 'station') return w.st.localToWorld(v); if (p.on === 'site') return w.site.localToWorld(v); return v; };
    const pins = parts.map((p, i) => { const b = document.createElement('button'); b.className = 'pin'; b.textContent = i + 1; b.addEventListener('click', () => hooks.pick(p.id)); pinsEl.appendChild(b); return b; });
    const pinIndex = id => parts.findIndex(p => p.id === id);

    let fly = null, follow = null;
    function flyTo(pos, tgt, dur = 1.1) { follow = null; fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p: pos.clone(), t: tgt.clone(), k: 0, dur }; }
    function focus(id) {
      const p = parts.find(x => x.id === id); if (!p) return;
      const a = anchor(p), dist = p.on === 'platform' ? 16 : 11;
      flyTo(a.clone().add(V(.55, .55, 1).normalize().multiplyScalar(dist)), a);
      pins.forEach((b, i) => b.classList.toggle('on', parts[i].id === id));
    }
    const VIEWS = { all: HOME, station: { pos: V(-3, 14, 20), tgt: V(-14, 3, 0) }, tanker: { pos: V(-6, 8, 12), tgt: V(-14.5, 2.4, 0) }, site: { pos: V(26, 14, 22), tgt: V(18, 2.5, -1) }, platform: { pos: V(14, 18, 22), tgt: V(1.5, 10, -3) } };
    function filter(g) { pins.forEach((b, i) => b.classList.toggle('hid', g !== 'all' && parts[i].group !== g)); const v = VIEWS[g] || HOME; flyTo(v.pos, v.tgt); }
    function setInstalled(ids) { pins.forEach((b, i) => b.classList.toggle('dim', !!ids && !ids.includes(parts[i].id))); }

    // Live readings the panel shows
    const st = { station: 0, tanker: 0, speed: 0 };
    let siteGoal = .35, flowOn = false, run = null, flash = false, night = 0, nightGoal = 0;
    const glow = (obj, color) => obj.traverse(o => { if (o.isMesh && o.material.emissive) { o.material.emissive.set(color || 0); o.material.emissiveIntensity = color ? .4 : 0; } });
    const pulse = ids => pins.forEach((b, i) => b.classList.toggle('pulse', !!ids && ids.includes(parts[i].id)));
    const drive = (x0, z0, x1, z1) => p => { const prev = w.tanker.position.clone(); const e = ease(p); w.tanker.position.set(x0 + (x1 - x0) * e, 0, z0 + (z1 - z0) * e); roll(w, prev, w.tanker.position); st.speed = Math.round(Math.sin(p * Math.PI) * 55); };

    function resetWorld() {
      w.tanker.position.set(STATION_X, 0, 0); w.tanker.rotation.y = 0; w.tanker.userData.hatch.rotation.z = 0; w.barrier.rotation.x = 0;
      w.stream.visible = false; w.hose.visible = false; w.puddle.visible = false; w.drip.visible = false; w.puddle.scale.setScalar(.01);
      w.fenceMat.color.set(C.water); w.fenceMat.opacity = .35; glow(w.tanker, null); flash = false; nightGoal = 0; siteGoal = .35;
      Object.assign(st, { station: 0, tanker: 0, speed: 0 }); pulse(null);
    }
    const SCN = {
      trip: [
        { d: 3.2, on: () => { follow = 'chase'; w.tanker.position.set(-44, 0, 0); pulse(['geofence']); }, u: drive(-44, 0, STATION_X, 0) },
        { d: 2.4, on: () => { follow = null; flyTo(V(-3, 11, 17), V(-14, 3, 0), 1.2); st.speed = 0; pulse(['anpr', 'rfid', 'tag', 'driverid']); } },
        { d: 5, on: () => { w.stream.visible = true; pulse(['meter', 'valve', 'seat', 'panel']); }, u: p => { st.station = Math.round(15000 * p); }, off: () => { w.stream.visible = false; } },
        { d: 6.5, on: () => { w.barrier.rotation.x = -Math.PI / 2.2; follow = 'chase'; pulse(['gps', 'radar', 'tds', 'hatch', 'gw4g']); }, u: drive(STATION_X, 0, SITE_X, 0) },
        { d: 2.2, on: () => { follow = null; st.speed = 0; w.fenceMat.color.set(C.green); w.fenceMat.opacity = .7; flyTo(V(27, 10, 14), V(15, 2.6, -1.5), 1.2); pulse(['geofence', 'lock', 'receipt']); } },
        { d: 5, on: () => { w.hose.visible = true; siteGoal = 1; pulse(['dn80', 'lock', 'nbiot']); }, u: p => { st.tanker = Math.round(14994 * p); }, off: () => { w.hose.visible = false; } },
        { d: 3, on: () => { flyTo(V(14, 24, 32), V(3, 6, -2), 1.5); pulse(['platform', 'receipt']); } },
      ],
      theft: [
        { d: 3.4, on: () => { st.station = 15000; follow = 'chase'; w.barrier.rotation.x = -Math.PI / 2.2; pulse(['gps']); }, u: drive(STATION_X, 0, 0, 0) },
        { d: 3, on: () => { pulse(['gps', 'geofence']); }, u: p => { const prev = w.tanker.position.clone(); w.tanker.position.set(5 * ease(p), 0, 11 * ease(p)); w.tanker.rotation.y = -.6 * ease(p); roll(w, prev, w.tanker.position); st.speed = Math.round(Math.sin(p * Math.PI) * 30); } },
        { d: 2.4, on: () => { st.speed = 0; follow = null; flyTo(V(14, 9, 22), V(4.5, 2, 10), 1); flash = true; pulse(['lock', 'dn80']); hooks.alert('theft'); } },
        { d: 3.2, on: () => { pulse(['platform']); flyTo(V(16, 20, 30), V(3, 7, 3), 1.4); } },
      ],
      leak: [
        { d: 3, on: () => { nightGoal = 1; w.tanker.position.set(SITE_X, 0, 0); follow = null; flyTo(V(-4, 10, 16), V(-14, 2.5, 0), 1.4); pulse(null); } },
        { d: 3.4, on: () => { w.drip.visible = true; w.puddle.visible = true; pulse(['meter', 'panel']); }, u: p => { st.station = Math.round(420 * p); w.puddle.scale.setScalar(.2 + p * 1.8); } },
        { d: 3.4, on: () => { flash = true; pulse(['meter', 'gw5g', 'platform']); hooks.alert('leak'); }, u: p => { st.station = 420 + Math.round(120 * p); } },
      ],
    };
    function play(name) {
      if (run && run.name === name) return stop();
      resetWorld(); hooks.alert(null);
      run = { name, i: 0, t: 0, steps: SCN[name] }; run.steps[0].on && run.steps[0].on();
      hooks.run(name, 0, run.steps.length);
    }
    function stop() { if (!run) return; const s = run.steps[run.i]; s.off && s.off(); run = null; resetWorld(); hooks.alert(null); hooks.run(null); flyTo(HOME.pos, HOME.tgt); }
    function next() {
      const s = run.steps[run.i]; s.off && s.off(); run.i++; run.t = 0;
      if (run.i >= run.steps.length) { const name = run.name; run = null; hooks.run(null, 0, 0, name); return; }
      run.steps[run.i].on && run.steps[run.i].on(); hooks.run(run.name, run.i, run.steps.length);
    }
    function reset() { if (run) { run = null; hooks.run(null); } resetWorld(); hooks.alert(null); setFlow(false); flyTo(HOME.pos, HOME.tgt); }
    function setFlow(on) { flowOn = on; w.packets.forEach(p => p.visible = on); }

    const day = { sky: new THREE.Color(0xE8D7B4), nightSky: new THREE.Color(0x0E1A33) };
    let last = performance.now(), hudT = 0;
    (function frame(now) {
      requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!visible) return;
      if (run) { const s = run.steps[run.i]; run.t += dt; const p = Math.min(1, run.t / s.d); s.u && s.u(p); if (p >= 1) next(); }
      night += (nightGoal - night) * Math.min(1, dt * 2);
      w.sky.copy(day.sky).lerp(day.nightSky, night); scene.fog.color.copy(w.sky);
      w.hemi.intensity = .85 - .62 * night; w.sun.intensity = 1.15 - 1.0 * night; w.bayLight.intensity = 2.2 * night;
      if (flash) glow(w.tanker, Math.floor(now / 400) % 2 ? C.red : null);
      const src = tickWorld(w, now, dt, siteGoal);
      if (flowOn) w.packets.forEach((p, i) => { const k = ((now / 1500) + (i % 3) / 3) % 1, from = src[Math.floor(i / 3)]; p.position.lerpVectors(from, w.plat.position, k); });
      if (fly) { fly.k = Math.min(1, fly.k + dt / fly.dur); const e = 1 - Math.pow(1 - fly.k, 3); cam.position.lerpVectors(fly.p0, fly.p, e); ctl.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; }
      else if (follow === 'chase') {
        const tg = V(w.tanker.position.x + 1, 2, w.tanker.position.z), want = tg.clone().add(V(-12, 8, 16));
        cam.position.lerp(want, Math.min(1, dt * 3)); ctl.target.lerp(tg, Math.min(1, dt * 4));
      }
      ctl.update();
      const W = canvas.clientWidth, H = canvas.clientHeight;
      parts.forEach((p, i) => {
        const v = anchor(p).project(cam), b = pins[i], off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        b.style.display = off ? 'none' : ''; b.style.left = ((v.x + 1) / 2 * W) + 'px'; b.style.top = ((1 - v.y) / 2 * H) + 'px';
      });
      hudT += dt; if (hudT > .1) { hudT = 0; hooks.hud(Object.assign({}, st)); }
      r.render(scene, cam);
    })(last);
    canvas.addEventListener('pointerdown', () => { if (follow) follow = null; });

    return { focus, filter, play, stop, reset, setFlow, setInstalled, get flow() { return flowOn; } };
  }

  window.MScene = { hero, explorer };
})();
