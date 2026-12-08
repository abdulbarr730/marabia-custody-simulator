/* Mijdaf proposal: procedural 3D world for the hero and the system explorer (Three.js r128). */
(function () {
  const C = { sand: 0xD9BC8C, sand2: 0xCDAE7C, road: 0x4A4F5A, line: 0xF1E7D0, steel: 0xC9D2DE, steelDark: 0x7D8797,
    navy: 0x13306B, orange: 0xEE6A22, white: 0xF4F6FA, glass: 0x22324F, water: 0x3FB6F0, green: 0x37D38D, red: 0xFF5A4D, concrete: 0xB9B4AA };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7, metalness: .1 }, o));
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 28) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const add = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; };

  function makeTanker(tint) {
    const g = new THREE.Group();
    const body = mat(tint || C.white, { roughness: .35, metalness: .25 });
    add(g, box(9.2, .5, 2.3, mat(0x2B2F38)), 0, .95, 0);                       // chassis
    add(g, box(2.3, 2.3, 2.5, mat(C.white, { roughness: .4 })), 3.65, 2.1, 0); // cab
    add(g, box(.08, 1.1, 2.2, mat(C.glass, { roughness: .1, metalness: .6 })), 4.82, 2.55, 0); // windscreen
    add(g, box(2.32, .5, 2.52, mat(C.navy)), 3.65, 1.25, 0);                   // cab stripe
    const tank = add(g, cyl(1.3, 1.3, 6.4, body, 36), -.85, 2.55, 0); tank.rotation.z = Math.PI / 2;
    const band = add(g, cyl(1.32, 1.32, .5, mat(C.navy), 36), -.85, 2.55, 0); band.rotation.z = Math.PI / 2;
    const band2 = add(g, cyl(1.32, 1.32, .25, mat(C.orange), 36), .9, 2.55, 0); band2.rotation.z = Math.PI / 2;
    const hatchBase = add(g, cyl(.42, .42, .18, mat(C.steel, { metalness: .6 })), -.85, 3.92, 0);
    const hatch = new THREE.Group(); hatch.position.set(-.85 - .42, 4.02, 0); g.add(hatch);
    add(hatch, cyl(.44, .44, .08, mat(C.steelDark, { metalness: .6 })), .42, 0, 0);
    add(g, box(.5, .5, .5, mat(C.steelDark, { metalness: .5 })), -4.35, 1.45, .55);  // outlet meter
    add(g, cyl(.16, .16, .6, mat(C.orange)), -4.35, 1.45, -.45).rotation.x = Math.PI / 2; // outlet valve
    const wheels = [], wheelGeo = new THREE.CylinderGeometry(.55, .55, .45, 20); wheelGeo.rotateX(Math.PI / 2);
    for (const x of [-3.4, -2.2, 3.4]) for (const z of [-1.15, 1.15]) {
      const w = add(g, new THREE.Mesh(wheelGeo, mat(0x1C1E24)), x, .55, z); wheels.push(w);
      add(w, box(.5, .12, .47, mat(0x8B93A3)), 0, 0, 0); // hub bar, makes the spin visible
    }
    g.userData = { hatch, hatchBase, wheels };
    return g;
  }

  function buildWorld(scene, opts = {}) {
    scene.background = new THREE.Color(0xE8D7B4);
    scene.fog = new THREE.Fog(0xE8D7B4, 60, 140);
    scene.add(new THREE.HemisphereLight(0xFFF4E0, 0x8A6A40, .85));
    const sun = new THREE.DirectionalLight(0xFFF1D6, 1.15); sun.position.set(-20, 34, 18);
    if (opts.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, far: 120 }); }
    scene.add(sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), mat(C.sand, { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    for (let i = 0; i < 26; i++) { // dunes
      const d = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 10, 16, 10), mat(C.sand2, { roughness: 1 }));
      d.scale.y = .18; d.position.set(-90 + Math.random() * 180, -.5, (Math.random() < .5 ? -1 : 1) * (22 + Math.random() * 40)); scene.add(d);
    }
    const road = new THREE.Mesh(new THREE.PlaneGeometry(64, 5.4), mat(C.road, { roughness: .95 }));
    road.rotation.x = -Math.PI / 2; road.position.set(2, .02, 0); road.receiveShadow = true; scene.add(road);
    for (let x = -28; x < 34; x += 3.2) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .16), mat(C.line)); l.rotation.x = -Math.PI / 2; l.position.set(x, .04, 0); scene.add(l); }

    // Filling station
    const st = new THREE.Group(); st.position.set(-14, 0, 0); scene.add(st);
    add(st, box(12, .25, 9, mat(C.concrete, { roughness: .95 })), 0, .12, 0);
    for (const x of [-4.5, 4.5]) for (const z of [-3.6, 3.6]) add(st, box(.45, 6.4, .45, mat(C.navy)), x, 3.3, z);
    add(st, box(10.6, .5, 8.4, mat(C.white, { roughness: .5 })), 0, 6.65, 0);
    add(st, box(10.7, .35, 8.5, mat(C.orange)), 0, 6.3, 0);
    add(st, box(.6, .6, 5.2, mat(C.steel, { metalness: .6 })), 0, 5.6, -1);   // header pipe
    add(st, box(.7, .7, .9, mat(C.steelDark, { metalness: .5 })), 0, 5.6, -2.2); // meter
    add(st, cyl(.3, .3, .5, mat(C.orange)), 0, 5.6, -.6).rotation.x = Math.PI / 2; // valve
    const arm = add(st, cyl(.18, .18, 1.6, mat(C.steel, { metalness: .6 })), 0, 4.8, 0);
    const stream = add(st, cyl(.13, .13, 1, mat(C.water, { transparent: true, opacity: .75, roughness: .1 })), -.85, 4.4, 0); stream.visible = false;
    add(st, box(1.4, 2.6, .9, mat(C.white)), 3.2, 1.45, -4.6);               // panel
    add(st, box(1.42, .25, .92, mat(C.orange)), 3.2, 2.85, -4.6);
    add(st, box(.6, .25, .4, mat(C.navy)), 3.2, 3.1, -4.6);                   // gateway on panel
    const pole = add(st, cyl(.1, .1, 4.6, mat(C.steelDark)), 6, 2.3, -4.5);
    add(st, box(.8, .4, .45, mat(C.white)), 6, 4.5, -4.2);                    // ANPR camera
    add(st, box(.5, .3, .35, mat(C.navy)), -4.5, 6.0, 3.9);                   // CV camera
    add(st, box(.35, .35, .2, mat(C.navy)), 4.5, 5.9, 0);                     // RFID reader
    const barrierPost = add(st, box(.5, 1.2, .5, mat(C.orange)), 5.6, .6, 3.4);
    const barrier = new THREE.Group(); barrier.position.set(5.6, 1.15, 3.4); st.add(barrier);
    add(barrier, box(.16, .16, 5.2, mat(C.white)), 0, 0, -2.6);
    for (let i = 0; i < 4; i++) add(barrier, box(.18, .18, .5, mat(C.red)), 0, 0, -1 - i * 1.2);
    const src = add(scene, cyl(2.6, 2.6, 5.2, mat(C.white, { roughness: .5 })), -22, 2.6, -6);
    add(scene, cyl(2.65, 2.65, .5, mat(C.navy)), -22, 4.6, -6);

    // Client site
    const site = new THREE.Group(); site.position.set(17, 0, 0); scene.add(site);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) add(site, box(.25, 3, .25, mat(C.steelDark)), x, 1.5, -5 + z);
    add(site, cyl(2.1, 2.1, 2.6, mat(0xF1F3F7, { roughness: .5 })), 0, 4.3, -5);
    add(site, cyl(2.12, 2.12, .3, mat(C.navy)), 0, 5.3, -5);
    add(site, box(.3, .3, .3, mat(C.orange)), 0, 5.75, -5);                   // NB-IoT sensor
    add(site, box(6, 3.4, 5, mat(0xEDE4D3)), 3.5, 1.7, 4.2);                  // building
    add(site, box(6.2, .3, 5.2, mat(C.navy)), 3.5, 3.5, 4.2);
    const fenceMat = new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: .35, side: THREE.DoubleSide });
    const fence = new THREE.Mesh(new THREE.RingGeometry(8.6, 9, 64), fenceMat); fence.rotation.x = -Math.PI / 2; fence.position.set(17, .06, 0); scene.add(fence);

    // Platform node in the sky
    const plat = new THREE.Group(); plat.position.set(1.5, 12, -3); scene.add(plat);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), mat(C.navy, { emissive: C.navy, emissiveIntensity: .6, metalness: .4, roughness: .3 }));
    plat.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .07, 8, 64), new THREE.MeshBasicMaterial({ color: C.orange })); ring.rotation.x = Math.PI / 2; plat.add(ring);
    const linkMat = new THREE.LineDashedMaterial({ color: C.navy, dashSize: .6, gapSize: .4, transparent: true, opacity: .7 });
    const mkLink = () => { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]); const l = new THREE.Line(geo, linkMat); scene.add(l); return l; };
    const links = [mkLink(), mkLink(), mkLink()];

    const tanker = makeTanker(); tanker.position.set(-14.85, 0, 0); scene.add(tanker);
    tanker.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    // Delivery hose, client-tank water level, and data packets travelling to the platform
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1, 12), mat(C.water, { transparent: true, opacity: .85, roughness: .15 })); hose.visible = false; scene.add(hose);
    const siteWater = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 1, 32), mat(C.water, { transparent: true, opacity: .55, roughness: .1 }));
    siteWater.position.set(17, 3.05, -5); siteWater.scale.y = .4; siteWater.position.y = 3.0 + .2; scene.add(siteWater);
    const packets = [0, 1, 2].map(() => { const p = new THREE.Mesh(new THREE.SphereGeometry(.26, 12, 10), new THREE.MeshBasicMaterial({ color: C.orange })); scene.add(p); return p; });
    return { st, site, plat, core, ring, links, tanker, stream, barrier, fence, fenceMat, src, makeTanker, hose, siteWater, packets };
  }

  function setLink(line, a, b) { const p = line.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; line.computeLineDistances(); }

  function renderer(canvas, shadows) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputEncoding = THREE.sRGBEncoding;
    r.shadowMap.enabled = !!shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    return r;
  }
  function fit(r, cam, canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function whenVisible(el, cb) { let vis = true; new IntersectionObserver(e => { vis = e[0].isIntersecting; cb(vis); }).observe(el); return () => vis; }

  /* ---------------- Hero ---------------- */
  function hero(canvas, onFill) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 400);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true });
    const shift = () => { // push the scene to the side opposite the headline
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      const rtl = document.documentElement.dir === 'rtl', k = W > 900 ? .24 : 0;
      cam.setViewOffset(W, H, (rtl ? 1 : -1) * W * k, 0, W, H);
    };
    const ro = new ResizeObserver(() => { fit(r, cam, canvas); shift(); }); ro.observe(canvas); fit(r, cam, canvas); shift();
    new MutationObserver(shift).observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    let visible = true; whenVisible(canvas, v => visible = v);
    const t0 = performance.now(), base = new THREE.Vector3(-12, 2.6, 0);
    (function loop(now) {
      requestAnimationFrame(loop); if (!visible) return;
      const t = (now - t0) / 1000, a = -.55 + Math.sin(t * .07) * .55;
      cam.position.set(base.x + Math.cos(a) * 30, 10 + Math.sin(t * .11), base.z + Math.sin(a) * 30 + 6); cam.lookAt(base.x + 4, 3.2, 0);
      const cyc = (t % 16) / 13, fill = Math.min(1, cyc); // fill for 13 s, then hold 3 s
      w.stream.visible = fill < 1; w.stream.scale.y = .8 + Math.sin(t * 20) * .05;
      w.core.rotation.y = t * .6; w.ring.rotation.z = t * .3;
      const sp = w.st.localToWorld(new THREE.Vector3(0, 6, -1)), tp = w.tanker.localToWorld(new THREE.Vector3(3.6, 3.3, 0)), xp = w.site.localToWorld(new THREE.Vector3(0, 5.8, -5));
      setLink(w.links[0], w.plat.position, sp); setLink(w.links[1], w.plat.position, tp); setLink(w.links[2], w.plat.position, xp);
      if (onFill) onFill(fill);
      r.render(scene, cam);
    })(t0);
  }

  /* ---------------- Explorer ---------------- */
  function explorer(canvas, pinsEl, parts, hooks) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 400);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true });
    const ctl = new THREE.OrbitControls(cam, canvas);
    ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI / 2.15; ctl.minDistance = 6; ctl.maxDistance = 90;
    const HOME = { pos: new THREE.Vector3(-6, 30, 42), tgt: new THREE.Vector3(1, 2, 0) };
    cam.position.copy(HOME.pos); ctl.target.copy(HOME.tgt); ctl.update();
    const ro = new ResizeObserver(() => fit(r, cam, canvas)); ro.observe(canvas); fit(r, cam, canvas);
    let visible = true; whenVisible(canvas, v => { visible = v; if (hooks.visible) hooks.visible(v); });

    // Clone tanker for the cloned-plate scenario
    const clone = w.makeTanker(0xE9EDF3); clone.visible = false; scene.add(clone);

    const anchor = p => {
      const v = new THREE.Vector3(...p.at);
      if (p.on === 'tanker') return w.tanker.localToWorld(v);
      if (p.on === 'station') return w.st.localToWorld(v);
      if (p.on === 'site') return w.site.localToWorld(v);
      return v;
    };
    const pins = parts.map((p, i) => {
      const b = document.createElement('button'); b.className = 'pin'; b.textContent = i + 1; b.title = p.name.en;
      b.addEventListener('click', () => hooks.pick(p.id)); pinsEl.appendChild(b); return b;
    });

    let tween = null; const tasks = [];
    function fly(pos, tgt, dur = 1100) {
      tween = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: pos.clone(), t1: tgt.clone(), s: performance.now(), d: dur };
    }
    function focus(id) {
      const p = parts.find(x => x.id === id); if (!p) return;
      const a = anchor(p), dist = p.on === 'platform' ? 16 : 11;
      const dir = new THREE.Vector3(.55, .55, 1).normalize();
      fly(a.clone().add(dir.multiplyScalar(dist)), a);
      pins.forEach((b, i) => b.classList.toggle('on', parts[i].id === id));
    }
    function filter(g) {
      pins.forEach((b, i) => b.classList.toggle('hid', g !== 'all' && parts[i].group !== g));
      const views = { all: HOME, station: { pos: new THREE.Vector3(-3, 14, 20), tgt: new THREE.Vector3(-14, 3, 0) }, tanker: { pos: new THREE.Vector3(-6, 8, 12), tgt: new THREE.Vector3(-14.5, 2.4, 0) },
        site: { pos: new THREE.Vector3(26, 14, 22), tgt: new THREE.Vector3(18, 2.5, -1) }, platform: { pos: new THREE.Vector3(14, 18, 22), tgt: new THREE.Vector3(1.5, 10, -3) } };
      const v = views[g] || HOME; fly(v.pos, v.tgt);
    }

    // Scenario engine: a queue of timed steps, plus smooth "goals" the loop eases towards
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function run(steps) { tasks.length = 0; let at = performance.now(); for (const s of steps) { at += s.wait || 0; tasks.push({ at, fn: s.fn }); } }
    let move = null, follow = null, flashing = null, barrierGoal = 0, hatchGoal = 0, rotGoal = 0, siteGoal = .35;
    const moveTo = (obj, to, d, wait) => ({ wait, fn: () => { move = { obj, from: obj.position.clone(), to: V(...to), s: performance.now(), d }; } });
    const mark = ids => pins.forEach((b, i) => b.classList.toggle('pulse', !!ids && ids.includes(parts[i].id)));
    const step = (key, ids) => { hooks.alert(key); mark(ids); };
    const finish = name => ({ wait: 0, fn: () => hooks.done && hooks.done(name) });
    const glow = (obj, color) => obj.traverse(o => { if (o.isMesh && o.material.emissive) { o.material.emissive.set(color || 0); o.material.emissiveIntensity = color ? .4 : 0; } });
    function setHighlight(color) { glow(w.tanker, color); }
    function reset(keepView) {
      tasks.length = 0; move = null; follow = null; flashing = null; hooks.alert(null); mark(null);
      w.tanker.position.set(-14.85, 0, 0); w.tanker.rotation.y = 0; rotGoal = 0; hatchGoal = 0; barrierGoal = 0; siteGoal = .35;
      w.tanker.userData.hatch.rotation.z = 0; w.barrier.rotation.x = 0;
      clone.visible = false; glow(clone, null); w.stream.visible = false; w.hose.visible = false;
      w.fenceMat.color.set(C.water); w.fenceMat.opacity = .35; setHighlight(null);
      if (!keepView) fly(HOME.pos, HOME.tgt);
    }
    const scenarios = {
      trip() {
        reset(true);
        run([
          { wait: 200, fn: () => { fly(V(-3, 11, 17), V(-14, 3, 0), 1400); step('gate', ['anpr', 'rfid', 'tag', 'barrier']); } },
          { wait: 1900, fn: () => { w.stream.visible = true; step('fill', ['meter', 'valve', 'seat', 'panel']); } },
          { wait: 3000, fn: () => { w.stream.visible = false; step('sealed', ['hatch', 'radar']); } },
          { wait: 1500, fn: () => { barrierGoal = -Math.PI / 2.2; tween = null; follow = V(-10, 9, 15); step('road', ['gps', 'radar', 'tds', 'gw4g', 'platform']); } },
          moveTo(w.tanker, [12.2, 0, 0], 5600, 600),
          { wait: 5800, fn: () => { follow = null; w.fenceMat.color.set(C.green); w.fenceMat.opacity = .7; fly(V(27, 10, 14), V(15, 2.6, -1.5), 1400); step('geofence', ['geofence', 'lock', 'receipt']); } },
          { wait: 1900, fn: () => { w.hose.visible = true; siteGoal = 1; step('deliver', ['dn80', 'lock', 'nbiot']); } },
          { wait: 3400, fn: () => { w.hose.visible = false; fly(V(14, 24, 32), V(3, 6, -2), 1700); step('receipt', ['platform', 'receipt', 'nbiot']); } },
          { wait: 3800, fn: () => {} }, finish('trip'),
        ]);
      },
      hatch() {
        reset(true);
        run([
          { wait: 100, fn: () => { tween = null; follow = V(-9, 8, 13); step('road', ['gps', 'radar', 'hatch']); } },
          moveTo(w.tanker, [-1, 0, 0], 3200, 100),
          { wait: 3400, fn: () => { follow = null; fly(V(5, 8.5, 11), V(-1.5, 3, 0), 900); hatchGoal = 1.25; flashing = C.red; step('hatch', ['hatch', 'radar', 'gps']); } },
          { wait: 4600, fn: () => {} }, finish('hatch'),
        ]);
      },
      offsite() {
        reset(true);
        run([
          { wait: 100, fn: () => { tween = null; follow = V(-9, 9, 14); step('road', ['gps', 'lock']); } },
          moveTo(w.tanker, [0, 0, 0], 2800, 100),
          { wait: 2900, fn: () => { rotGoal = -.6; move = { obj: w.tanker, from: w.tanker.position.clone(), to: V(5, 0, 11), s: performance.now(), d: 2600 }; follow = V(9, 10, 15); } },
          { wait: 2800, fn: () => { follow = null; flashing = C.red; step('offsite', ['lock', 'gps', 'geofence']); } },
          { wait: 4400, fn: () => {} }, finish('offsite'),
        ]);
      },
      clone() {
        reset(true);
        clone.visible = true; clone.position.set(-38, 0, 0); w.tanker.position.set(10, 0, 0);
        run([
          { wait: 100, fn: () => { fly(V(-13, 10, 22), V(-16, 2, 0), 1300); step('approach', ['anpr', 'rfid']); } },
          moveTo(clone, [-21, 0, 0], 3000, 200),
          { wait: 3100, fn: () => { flashing = 'clone'; step('clone', ['anpr', 'rfid', 'gps', 'barrier']); } },
          { wait: 4600, fn: () => {} }, finish('clone'),
        ]);
      },
      reset: () => reset(false),
    };
    canvas.addEventListener('pointerdown', () => hooks.user && hooks.user());
    canvas.addEventListener('wheel', () => hooks.user && hooks.user(), { passive: true });

    const tmp = new THREE.Vector3(), hoseA = new THREE.Vector3(), hoseB = V(15.4, 3.4, -3.9), up = V(0, 1, 0);
    (function loop(now) {
      requestAnimationFrame(loop); if (!visible) return;
      while (tasks.length && tasks[0].at <= now) tasks.shift().fn();
      if (move) {
        const k = Math.min(1, (now - move.s) / move.d), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, prev = move.obj.position.clone();
        move.obj.position.lerpVectors(move.from, move.to, e);
        const d = prev.distanceTo(move.obj.position); (move.obj.userData.wheels || []).forEach(wh => wh.rotation.z -= d / .55);
        if (k >= 1) move = null;
      }
      if (follow) { const tgt = w.tanker.position.clone().add(V(0, 2.5, 0)); cam.position.lerp(tgt.clone().add(follow), .06); ctl.target.lerp(tgt, .1); }
      else if (tween) { const k = Math.min(1, (now - tween.s) / tween.d), e = 1 - Math.pow(1 - k, 3); cam.position.lerpVectors(tween.p0, tween.p1, e); ctl.target.lerpVectors(tween.t0, tween.t1, e); if (k >= 1) tween = null; }
      w.barrier.rotation.x += (barrierGoal - w.barrier.rotation.x) * .06;
      const hz = w.tanker.userData.hatch; hz.rotation.z += (hatchGoal - hz.rotation.z) * .08;
      w.tanker.rotation.y += (rotGoal - w.tanker.rotation.y) * .05;
      const sy = w.siteWater.scale.y + (siteGoal * 2.3 - w.siteWater.scale.y) * .02; w.siteWater.scale.y = sy; w.siteWater.position.y = 3.0 + sy / 2;
      if (w.hose.visible) {
        w.tanker.localToWorld(hoseA.set(-4.35, 1.45, -.6)); const mid = hoseA.clone().add(hoseB).multiplyScalar(.5), len = hoseA.distanceTo(hoseB);
        w.hose.position.copy(mid); w.hose.scale.set(1, len, 1); w.hose.quaternion.setFromUnitVectors(up, hoseB.clone().sub(hoseA).normalize());
      }
      w.stream.scale.y = .85 + Math.sin(now / 50) * .08;
      if (flashing) {
        const on = Math.floor(now / 400) % 2 === 0;
        if (flashing === 'clone') glow(clone, on ? C.red : null); else setHighlight(on ? flashing : null);
      }
      w.core.rotation.y = now / 1600; w.ring.rotation.z = now / 3000; w.ring.scale.setScalar(1 + Math.sin(now / 500) * .06);
      const sp = w.st.localToWorld(tmp.set(0, 6, -1)).clone(), tp = w.tanker.localToWorld(tmp.set(3.6, 3.3, 0)).clone(), xp = w.site.localToWorld(tmp.set(0, 5.8, -5)).clone();
      setLink(w.links[0], w.plat.position, sp); setLink(w.links[1], w.plat.position, tp); setLink(w.links[2], w.plat.position, xp);
      [sp, tp, xp].forEach((src, i) => { const t = ((now / 1700) + i / 3) % 1; w.packets[i].position.lerpVectors(src, w.plat.position, t); w.packets[i].scale.setScalar(.6 + Math.sin(t * Math.PI) * .7); });
      ctl.update();
      const W = canvas.clientWidth, H = canvas.clientHeight;
      parts.forEach((p, i) => {
        const v = anchor(p).project(cam), b = pins[i];
        const off = v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05;
        b.style.display = off ? 'none' : ''; b.style.left = ((v.x + 1) / 2 * W) + 'px'; b.style.top = ((1 - v.y) / 2 * H) + 'px';
      });
      r.render(scene, cam);
    })(performance.now());

    return { focus, filter, scenarios, stop: () => reset(true) };
  }

  window.MScene = { hero, explorer };
})();
