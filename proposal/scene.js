/* Mijdaf Al Arabia proposal: procedural 3D world for the hero and the system explorer (Three.js r128). */
(function () {
  const C = { sand: 0xD9BC8C, sand2: 0xCDAE7C, road: 0x4A4F5A, line: 0xF1E7D0, steel: 0xC9D2DE, steelDark: 0x7D8797,
    navy: 0x13306B, orange: 0xEE6A22, white: 0xF4F6FA, glass: 0x22324F, water: 0x3FB6F0, green: 0x37D38D, red: 0xFF5A4D, concrete: 0xB9B4AA, glow: 0x5FE3D4 };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7, metalness: .1 }, o));
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 28) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  const add = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const STATION_X = -13.15, SITE_X = 12.2, GATE_X = -20.6, GATE_STOP = -29.3;

  /* ---- Tank side livery: "potable water" in Arabic and English, and the fleet number ----
     Drawn once on a canvas and wrapped round the tank. The canvas is rotated because the cylinder's
     texture runs around the tank (u) and along it (v). */
  const LIVERY = { w: 2048, h: 620, tex: {}, ready: false };
  function drawLivery(ctx, frontRight) {
    const W = LIVERY.w, H = LIVERY.h;
    ctx.clearRect(-W, -W, 3 * W, 3 * W);
    // navy stripe and orange pin-line along the lower edge of the panel
    ctx.fillStyle = '#13306B'; ctx.fillRect(0, H - 78, W, 34);
    ctx.fillStyle = '#EE6A22'; ctx.fillRect(0, H - 96, W, 9);
    const textX = W / 2;
    ctx.textAlign = 'center'; ctx.fillStyle = '#0B1D40';
    ctx.font = '800 190px Cairo, "Segoe UI", Arial, sans-serif'; ctx.direction = 'rtl';
    ctx.fillText('مياه صالحة للشرب', textX, 300);
    ctx.direction = 'ltr'; ctx.fillStyle = '#13306B';
    ctx.font = '700 84px Montserrat, "Segoe UI", Arial, sans-serif'; ctx.fillText('POTABLE WATER', textX, 420);
    ctx.fillStyle = '#4D5E80'; ctx.font = '600 50px "IBM Plex Mono", Consolas, monospace';
    ctx.textAlign = frontRight ? 'right' : 'left'; ctx.fillText('TNK-07', frontRight ? W - 60 : 60, 500);
  }
  function liveryTexture(side) { // side: +1 faces +z (cab on the right), -1 faces -z (cab on the left)
    if (LIVERY.tex[side]) return LIVERY.tex[side].tex;
    const c = document.createElement('canvas'); c.width = LIVERY.h; c.height = LIVERY.w;
    const ctx = c.getContext('2d');
    const paint = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
      if (side > 0) ctx.setTransform(0, 1, -1, 0, LIVERY.h, 0); else ctx.setTransform(0, -1, 1, 0, 0, LIVERY.w);
      drawLivery(ctx, side > 0); tex.needsUpdate = true;
    };
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    LIVERY.tex[side] = { tex, paint }; paint();
    if (!LIVERY.ready) {
      LIVERY.ready = true;
      if (document.fonts) Promise.all(['800 190px Cairo', '700 84px Montserrat', '600 50px "IBM Plex Mono"'].map(f => document.fonts.load(f))).then(() => Object.values(LIVERY.tex).forEach(t => t.paint())).catch(() => { });
    }
    return tex;
  }
  // Name board on the control centre
  function signTexture() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 154; const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const paint = () => {
      ctx.clearRect(0, 0, 1024, 154); ctx.fillStyle = '#13306B'; ctx.fillRect(0, 0, 1024, 154); ctx.fillStyle = '#EE6A22'; ctx.fillRect(0, 140, 1024, 14);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 52px Montserrat, "Segoe UI", Arial, sans-serif'; ctx.fillText('CONTROL CENTRE', 300, 92);
      ctx.direction = 'rtl'; ctx.font = '800 58px Cairo, "Segoe UI", Arial, sans-serif'; ctx.fillText('مركز التحكم', 780, 94); tex.needsUpdate = true;
    };
    paint(); if (document.fonts) document.fonts.ready.then(paint).catch(() => { });
    return tex;
  }

  /* ---- Procedural surface textures (made once, shared by every 3D view) ---- */
  const TEX = {};
  function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function canvasTex(key, size, draw, rep) {
    const id = key + rep.join('x'); if (TEX[id]) return TEX[id];
    if (!TEX[key]) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size, seeded(key.length * 977 + 13)); TEX[key] = c; }
    const tx = new THREE.CanvasTexture(TEX[key]); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep[0], rep[1]); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8;
    return (TEX[id] = tx);
  }
  const speckle = (ctx, n, s, rnd, cols, r0, r1) => { for (let i = 0; i < n; i++) { ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]; const r = r0 + rnd() * (r1 - r0); ctx.fillRect(rnd() * s, rnd() * s, r, r); } };
  const sandTex = rep => canvasTex('sand', 512, (ctx, s, rnd) => {
    ctx.fillStyle = '#D6B98A'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) { const x = rnd() * s, y = rnd() * s, r = 30 + rnd() * 90, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rnd() < .5 ? 'rgba(170,130,80,.16)' : 'rgba(240,215,170,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, s, s); }
    ctx.strokeStyle = 'rgba(160,120,70,.10)'; ctx.lineWidth = 2; for (let y = 0; y < s; y += 9) { ctx.beginPath(); for (let x = 0; x <= s; x += 16) ctx.lineTo(x, y + Math.sin(x / 40 + y) * 3); ctx.stroke(); }
    speckle(ctx, 14000, s, rnd, ['#C8A877', '#E3C99C', '#B9966A', '#EBD6AE', '#A88A62'], .6, 2.2);
  }, rep);
  const asphaltTex = rep => canvasTex('asphalt', 512, (ctx, s, rnd) => {
    ctx.fillStyle = '#4A4D53'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, 26000, s, rnd, ['#3A3D42', '#5A5D63', '#2F3236', '#666970', '#55524C'], .6, 2);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(25,25,28,.18)'; ctx.fillRect(rnd() * s, 0, 30 + rnd() * 60, s); }
    ctx.strokeStyle = 'rgba(30,30,32,.5)'; ctx.lineWidth = 1.2; for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = rnd() * s, y = rnd() * s; ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - .5) * 40; y += (rnd() - .5) * 40; ctx.lineTo(x, y); } ctx.stroke(); }
  }, rep);
  const concreteTex = rep => canvasTex('concrete', 512, (ctx, s, rnd) => {
    ctx.fillStyle = '#C2BCB1'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, 16000, s, rnd, ['#B3ADA2', '#CFC9BF', '#A9A398', '#D8D3CA'], .6, 1.8);
    for (let i = 0; i < 12; i++) { const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 60, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(90,80,70,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, s, s); }
    ctx.strokeStyle = 'rgba(80,76,70,.55)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, s - 2, s - 2);
  }, rep);
  const paint = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: .26, metalness: .05, clearcoat: 1, clearcoatRoughness: .12 }, o));

  /* ---- The tanker: cab-over truck with a glossy white tank, real wheels and fittings ---- */
  function makeTanker(tint) {
    const g = new THREE.Group();
    const white = paint(tint || 0xF7F8FA), dark = mat(0x1C1F25, { roughness: .7 }), rubber = mat(0x141518, { roughness: .92 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0E1622, roughness: .04, metalness: .3, clearcoat: 1, transparent: true, opacity: .92 });
    const chrome = mat(0xDDE3EA, { roughness: .12, metalness: 1 }), steelM = mat(0xA9B1BC, { roughness: .35, metalness: .9 });
    const amber = mat(0xFFB347, { emissive: 0xFF9A1F, emissiveIntensity: .8 }), redL = mat(0xFF3B30, { emissive: 0xE0261C, emissiveIntensity: .7 }), head = mat(0xFFFBEF, { emissive: 0xFFF1C9, emissiveIntensity: .9, roughness: .1 });
    // Chassis: frame rails, cross-members, fuel and air tanks, battery box, side underrun guards
    for (const z of [-.45, .45]) add(g, box(9.6, .32, .16, dark), -.1, .95, z);
    add(g, cyl(.32, .32, 1.1, chrome, 24), 1.65, 1.05, 1.0).rotation.z = Math.PI / 2;
    add(g, cyl(.2, .2, .9, steelM, 16), 1.6, 1.05, -.95).rotation.z = Math.PI / 2;
    add(g, box(.7, .5, .45, dark), .5, 1.05, -.95);
    for (const z of [-1.16, 1.16]) { add(g, box(4.0, .1, .05, steelM), -1.0, .82, z); add(g, box(4.0, .1, .05, steelM), -1.0, 1.08, z); }
    // Cab: extruded side profile with a raked windscreen and rounded roof
    const cab = new THREE.Group(); cab.position.set(3.75, 0, 0); g.add(cab);
    const sh = new THREE.Shape(); sh.moveTo(-1.05, 1.15); sh.lineTo(1.0, 1.15); sh.quadraticCurveTo(1.1, 1.15, 1.1, 1.3); sh.lineTo(1.08, 2.3); sh.lineTo(.96, 3.5); sh.quadraticCurveTo(.92, 3.78, .7, 3.8); sh.lineTo(-.95, 3.8); sh.quadraticCurveTo(-1.05, 3.8, -1.05, 3.65); sh.lineTo(-1.05, 1.15);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: 2.38, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 3, curveSegments: 8 }); cg.translate(0, 0, -1.19);
    add(cab, new THREE.Mesh(cg, white), 0, 0, 0);
    const ws = add(cab, box(.04, 1.12, 2.24, glass), 1.07, 2.92, 0); ws.rotation.z = .1;
    add(cab, box(.05, .06, 2.3, dark), 1.11, 2.32, 0);
    for (const z of [-.5, .5]) { const wp = add(cab, box(.03, .03, .9, dark), 1.12, 2.4, z); wp.rotation.x = z * .5; }
    add(cab, box(.06, .62, 1.9, dark), 1.15, 1.78, 0);
    for (let k = 0; k < 5; k++) add(cab, box(.07, .04, 1.86, chrome), 1.19, 1.55 + k * .12, 0);
    add(cab, box(.34, .42, 2.56, mat(0x2A2E35, { roughness: .5 })), 1.06, 1.08, 0);
    for (const z of [-.98, .98]) { add(cab, box(.07, .2, .5, head), 1.18, 1.42, z); add(cab, box(.07, .12, .18, amber), 1.18, 1.42, z + (z > 0 ? .36 : -.36)); add(cab, cyl(.08, .08, .06, head, 14), 1.24, 1.08, z * .82).rotation.z = Math.PI / 2; }
    for (const z of [-1.26, 1.26]) {
      add(cab, box(1.0, .8, .03, glass), .38, 3.0, z);
      add(cab, box(1.5, .02, .02, dark), .1, 2.5, z * 1.003); add(cab, box(.02, 1.4, .02, dark), -.6, 2.4, z * 1.003);
      add(cab, box(.02, .3, .02, dark), .65, 2.25, z * 1.003);
      for (let k = 0; k < 2; k++) add(cab, box(.42, .06, .28, dark), .55, .72 + k * .32, z * .98);
      const arm = add(cab, box(.05, .05, .42, chrome), .95, 3.25, z * 1.12); add(cab, box(.12, .7, .26, dark), .98, 3.05, z * 1.3);
    }
    add(cab, box(.5, .14, 2.5, white), .95, 3.86, 0);
    add(cab, box(1.3, .5, 2.1, white), -.25, 4.05, 0);
    for (let k = 0; k < 5; k++) add(cab, box(.08, .07, .16, amber), 1.0, 3.94, -.8 + k * .4);
    for (const z of [-.5, .5]) add(cab, cyl(.05, .05, .5, chrome, 10), .3, 4.36, z).rotation.z = Math.PI / 2;
    add(g, cyl(.11, .11, 2.6, chrome, 14), 2.55, 2.7, -1.0);
    add(g, cyl(.14, .14, .3, chrome, 14), 2.55, 4.05, -1.0);
    // Tank: glossy white with stainless straps, livery on both sides, hose tubes and marker lights
    const tank = new THREE.Group(); tank.position.set(-.95, 2.6, 0); tank.scale.set(1, .9, 1.04); g.add(tank);
    const R = 1.3, LEN = 6.2;
    add(tank, cyl(R, R, LEN, white, 64), 0, 0, 0).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const cap = add(tank, new THREE.Mesh(new THREE.SphereGeometry(R, 40, 20), white), s * LEN / 2, 0, 0); cap.scale.set(.32, 1, 1); }
    for (const x of [-2.98, 2.98]) add(tank, cyl(R + .03, R + .03, .1, chrome, 64), x, 0, 0).rotation.z = Math.PI / 2;
    for (const side of [1, -1]) {
      const a0 = side > 0 ? -.78 : Math.PI - .78;
      const decal = new THREE.Mesh(new THREE.CylinderGeometry(R + .014, R + .014, LEN - .5, 64, 1, true, a0, 1.56), new THREE.MeshPhysicalMaterial({ map: liveryTexture(side), transparent: true, roughness: .3, clearcoat: 1, depthWrite: false }));
      decal.rotation.z = Math.PI / 2; tank.add(decal);
    }
    for (const z of [-1.24, 1.24]) {
      add(g, cyl(.13, .13, 4.4, steelM, 14), -1.3, 1.42, z).rotation.z = Math.PI / 2;
      for (let k = 0; k < 4; k++) add(g, box(.08, .08, .08, amber), -3.6 + k * 1.6, 1.66, z * 1.02);
    }
    for (let k = 0; k < 3; k++) add(g, box(.16, .1, .5, dark), -3.4 + k * 1.6, 1.62, 0);
    // Walkway rails, rear ladder, rear bumper with lights
    for (const z of [-.62, .62]) { add(g, box(5.6, .05, .05, chrome), -.95, 4.25, z); for (let i = 0; i < 5; i++) add(g, box(.05, .42, .05, chrome), -3.5 + i * 1.3, 4.04, z); }
    for (const z of [-.3, .3]) add(g, box(.06, 2.4, .06, chrome), -4.45, 2.5, z);
    for (let i = 0; i < 6; i++) add(g, box(.05, .05, .6, chrome), -4.45, 1.5 + i * .38, 0);
    add(g, box(.2, .3, 2.4, dark), -4.62, .95, 0);
    for (const z of [-1.0, 1.0]) { add(g, box(.06, .18, .34, redL), -4.73, 1.0, z); add(g, box(.06, .12, .16, amber), -4.73, 1.0, z * .68); }
    // Manhole hatch on top (it opens under the filling chute)
    add(g, cyl(.42, .42, .18, mat(C.steel, { metalness: .8, roughness: .3 })), -.85, 3.82, 0);
    const hatch = new THREE.Group(); hatch.position.set(-.85 - .42, 3.93, 0); g.add(hatch);
    add(hatch, cyl(.44, .44, .08, mat(C.steelDark, { metalness: .8, roughness: .35 })), .42, 0, 0);
    // Rear outlet: meter and lock valve
    add(g, box(.5, .5, .5, mat(C.steelDark, { metalness: .6, roughness: .4 })), -4.3, 1.45, .55);
    add(g, cyl(.16, .16, .6, mat(C.orange)), -4.3, 1.45, -.45).rotation.x = Math.PI / 2;
    // Fenders and mud flaps
    for (const z of [-1.12, 1.12]) {
      add(g, box(2.4, .08, .62, dark), -2.7, 1.25, z);
      add(g, box(.05, .6, .55, rubber), -4.0, .62, z);
      const arch = add(g, new THREE.Mesh(new THREE.CylinderGeometry(.66, .66, .5, 20, 1, true, -Math.PI / 2, Math.PI), dark), 3.6, .58, z * 1.02); arch.rotation.x = Math.PI / 2; arch.material.side = THREE.DoubleSide;
    }
    // Wheels: tyre, rim, hub and lug nuts; twin tyres on the rear axles (they spin while driving)
    const wheels = [], tyreGeo = new THREE.CylinderGeometry(.55, .55, .34, 32); tyreGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(.32, .32, .36, 24); rimGeo.rotateX(Math.PI / 2);
    const wheel = (x, z, twin) => {
      const w = new THREE.Group(); w.position.set(x, .55, z); g.add(w); wheels.push(w);
      const zs = twin ? [-.19, .19] : [0];
      for (const dz of zs) { add(w, new THREE.Mesh(tyreGeo, rubber), 0, 0, dz); add(w, new THREE.Mesh(rimGeo, steelM), 0, 0, dz); }
      const out = Math.sign(z) * (twin ? .38 : .19);
      add(w, cyl(.12, .12, .06, chrome, 16), 0, 0, out).rotation.x = Math.PI / 2;
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add(w, cyl(.025, .025, .05, chrome, 6), Math.cos(a) * .22, Math.sin(a) * .22, out * .98).rotation.x = Math.PI / 2; }
    };
    for (const x of [-3.3, -2.1]) for (const z of [-.98, .98]) wheel(x, z, true);
    for (const z of [-1.08, 1.08]) wheel(3.6, z, false);
    g.userData = { hatch, wheels };
    return g;
  }

  function buildWorld(scene, opts = {}) {
    const HAZE = 0xDCDCD4, sky = new THREE.Color(HAZE); scene.background = sky;
    scene.fog = new THREE.Fog(HAZE, 90, 360);
    const SUN = V(-20, 34, 18).normalize();
    // Physical sky with the sun where the light comes from, and its reflection on paint, glass and steel
    let skyMesh = null, env = null;
    if (THREE.Sky) {
      const mkSky = () => { const s = new THREE.Sky(); s.scale.setScalar(380); const u = s.material.uniforms; u.turbidity.value = 7; u.rayleigh.value = 1.4; u.mieCoefficient.value = .006; u.mieDirectionalG.value = .82; u.sunPosition.value.copy(SUN); return s; };
      skyMesh = mkSky(); scene.add(skyMesh);
      if (opts.renderer) { const pm = new THREE.PMREMGenerator(opts.renderer), es = new THREE.Scene(); es.add(mkSky()); env = pm.fromScene(es).texture; pm.dispose(); scene.environment = env; }
    }
    const hemi = new THREE.HemisphereLight(0xDCE8F5, 0x9C7A50, env ? .35 : .85); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xFFF0D8, env ? 2.4 : 1.15); sun.position.copy(SUN).multiplyScalar(60);
    if (opts.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 35, bottom: -35, far: 160 }); }
    scene.add(sun);
    const bayLight = new THREE.PointLight(0xFFE2B8, 0, 22); bayLight.position.set(-14, 5.8, 0); scene.add(bayLight);

    const rnd = seeded(4242);
    const flat = (w, d, m, x, y, z) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); f.receiveShadow = true; scene.add(f); return f; };
    // Desert floor with ripples and grain, low dunes, scattered scrub and stones
    flat(760, 760, mat(0xFFFFFF, { map: sandTex([95, 95]), roughness: 1 }), 0, 0, 0);
    const duneM = mat(0xFFFFFF, { map: sandTex([6, 6]), roughness: 1 });
    for (let i = 0; i < 34; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(8 + rnd() * 14, 24, 12), duneM);
      d.scale.y = .12 + rnd() * .1; d.position.set(-150 + rnd() * 300, -.6, (rnd() < .5 ? -1 : 1) * (26 + rnd() * 70)); d.receiveShadow = true; scene.add(d);
    }
    const scrubM = mat(0x7C7A4A, { roughness: 1 }), stoneM = mat(0x9E8B72, { roughness: 1, flatShading: true });
    for (let i = 0; i < 70; i++) {
      const x = -90 + rnd() * 180, z = (rnd() < .5 ? -1 : 1) * (6.5 + rnd() * 45); if (Math.abs(z - 37) < 10) continue;
      if (rnd() < .6) { const s = add(scene, new THREE.Mesh(new THREE.IcosahedronGeometry(.35 + rnd() * .45, 0), scrubM), x, .2, z); s.scale.y = .6; }
      else add(scene, new THREE.Mesh(new THREE.DodecahedronGeometry(.2 + rnd() * .35, 0), stoneM), x, .1, z);
    }
    // Service road: asphalt with gravel shoulders and solid white edge lines
    const gravel = mat(0xFFFFFF, { map: concreteTex([60, 1]), color: 0xC9B79A, roughness: 1 });
    for (const z of [-3.4, 3.4]) flat(150, 1.4, gravel, 2, .015, z);
    flat(150, 5.4, mat(0xFFFFFF, { map: asphaltTex([30, 1]), roughness: .92 }), 2, .025, 0);
    const lineM = mat(0xF4F1E8, { roughness: .6 });
    for (const z of [-2.5, 2.5]) flat(150, .14, lineM, 2, .035, z);
    // Highway behind the houses: two carriageways, a concrete median, lane dashes, street lights and traffic
    flat(420, 17, mat(0xFFFFFF, { map: asphaltTex([70, 3]), roughness: .9 }), 0, .02, 37);
    add(scene, box(420, .8, .5, mat(0xFFFFFF, { map: concreteTex([80, 1]), roughness: .9 })), 0, .4, 37);
    for (const z of [29.2, 44.8]) flat(420, .16, lineM, 0, .03, z);
    for (let x = -205; x < 205; x += 7) for (const z of [33, 41]) flat(3, .14, lineM, x, .03, z);
    const lampM = mat(0x9AA0A8, { metalness: .7, roughness: .4 });
    for (let x = -150; x <= 150; x += 30) { add(scene, cyl(.1, .14, 9, lampM, 8), x, 4.5, 37); for (const s of [-1, 1]) add(scene, box(.2, .12, 2.6, lampM), x, 8.9, 37 + s * 1.3); }
    const carCols = [0xF3F4F6, 0x1F2937, 0xB91C1C, 0x9CA3AF, 0xE5E7EB, 0x1E3A8A, 0xD1D5DB, 0x4B5563], cars = [];
    for (let i = 0; i < 14; i++) {
      const lane = [31, 35, 39, 43][i % 4], dir = lane < 37 ? -1 : 1, c = new THREE.Group(), body = paint(carCols[i % carCols.length]);
      const big = i % 5 === 0;
      if (big) { add(c, box(7, 2.6, 2.3, mat(0xEDEDED, { roughness: .6 })), -1.2, 1.8, 0); add(c, box(2.2, 2.2, 2.3, body), 3.2, 1.6, 0); }
      else { add(c, box(4.4, .8, 1.8, body), 0, .75, 0); add(c, box(2.3, .7, 1.6, new THREE.MeshPhysicalMaterial({ color: 0x111827, roughness: .05, clearcoat: 1 })), -.2, 1.45, 0); }
      for (const x of big ? [-3.8, -2.6, 3.2] : [-1.4, 1.4]) for (const z of [-.85, .85]) add(c, cyl(.36, .36, .26, mat(0x111111, { roughness: .9 }), 14), x, .36, z * (big ? 1.2 : 1)).rotation.x = Math.PI / 2;
      c.rotation.y = dir > 0 ? 0 : Math.PI; c.position.set(-200 + rnd() * 400, 0, lane); scene.add(c);
      cars.push({ g: c, v: dir * (big ? 16 : 22 + rnd() * 10) });
    }
    // Mountains on the horizon, softened by the haze
    const mtM = mat(0xA88E6C, { roughness: 1, flatShading: true }), mtM2 = mat(0x96806A, { roughness: 1, flatShading: true });
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * Math.PI * 2 + rnd() * .15, Rr = 215 + rnd() * 60, h = 22 + rnd() * 38;
      const m = new THREE.Mesh(new THREE.ConeGeometry(28 + rnd() * 34, h, 5 + (i % 3), 1), i % 2 ? mtM : mtM2);
      m.position.set(Math.cos(a) * Rr, h / 2 - 3, Math.sin(a) * Rr); m.rotation.y = rnd() * 3; scene.add(m);
    }

    // Filling station
    const st = new THREE.Group(); st.position.set(-14, 0, 0); scene.add(st);
    add(st, box(12, .25, 9, mat(0xFFFFFF, { map: concreteTex([3, 2.2]), roughness: .95 })), 0, .12, 0);
    // Black-and-white painted kerbs around the forecourt
    const kerbW = mat(0xF2F2F0, { roughness: .8 }), kerbB = mat(0x1E1F22, { roughness: .8 });
    for (const z of [-4.62, 4.62]) for (let k = 0; k < 12; k++) add(st, box(1, .32, .25, k % 2 ? kerbB : kerbW), -5.5 + k, .16, z);
    // Lights under the canopy
    for (const x of [-3, 0, 3]) for (const z of [-2.4, 2.4]) add(st, box(1.6, .06, .5, mat(0xFFFFFF, { emissive: 0xFFF6E0, emissiveIntensity: 1.2 })), x, 6.03, z);
    for (const x of [-4.5, 4.5]) for (const z of [-3.6, 3.6]) add(st, box(.45, 6.4, .45, mat(C.navy)), x, 3.3, z);
    add(st, box(10.6, .5, 8.4, mat(C.white, { roughness: .5 })), 0, 6.65, 0);
    add(st, box(10.7, .35, 8.5, mat(C.orange)), 0, 6.3, 0);
    add(st, box(.6, .6, 5.2, mat(C.steel, { metalness: .6 })), 0, 5.6, -1);
    add(st, box(.7, .7, .9, mat(C.steelDark, { metalness: .5 })), 0, 5.6, -2.2);
    add(st, cyl(.3, .3, .5, mat(C.orange)), 0, 5.6, -.6).rotation.x = Math.PI / 2;
    add(st, box(.26, .26, .26, mat(C.green, { emissive: C.green, emissiveIntensity: .3 })), .42, 5.85, -.6);
    // Filling chute: orange, telescopic. It lowers into the tanker hatch and turns see-through while water runs.
    const chuteMat = mat(C.orange, { transparent: true, opacity: 1, roughness: .45 });
    const chute = add(st, cyl(.24, .24, 1, chuteMat, 24), 0, 5.25, 0);
    add(st, cyl(.32, .32, .14, mat(C.orange)), 0, 5.62, 0);
    const stream = add(st, cyl(.13, .13, 1, mat(C.water, { transparent: true, opacity: .8, roughness: .1 })), 0, 4.4, 0); stream.visible = false;
    const puddle = add(st, new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(C.water, { transparent: true, opacity: .6, roughness: .05 })), 0, .27, 0); puddle.rotation.x = -Math.PI / 2; puddle.scale.setScalar(.01); puddle.visible = false;
    const drip = add(st, cyl(.05, .05, 4.2, mat(C.water, { transparent: true, opacity: .7 })), 0, 2.2, 0); drip.visible = false;
    add(st, box(1.4, 2.6, .9, mat(C.white)), 3.2, 1.45, -4.6);
    add(st, box(1.42, .25, .92, mat(C.orange)), 3.2, 2.85, -4.6);
    add(st, box(.6, .25, .4, mat(C.navy)), 3.2, 3.1, -4.6);
    add(st, cyl(.1, .1, 4.6, mat(C.steelDark)), -7.5, 2.3, -4.5);
    add(st, box(.8, .4, .45, mat(C.white)), -7.5, 4.5, -4.2);
    add(st, box(.5, .3, .35, mat(C.navy)), -4.5, 6.0, 3.9);
    add(st, box(.35, .35, .2, mat(C.navy)), -4.5, 5.9, 0);
    add(st, box(.5, 1.2, .5, mat(C.orange)), -6.6, .6, 3.4);
    const barrier = new THREE.Group(); barrier.position.set(-6.6, 1.15, 3.4); st.add(barrier);
    add(barrier, box(.16, .16, 5.2, mat(C.white)), 0, 0, -2.6);
    for (let i = 0; i < 4; i++) add(barrier, box(.18, .18, .5, mat(C.red)), 0, 0, -1 - i * 1.2);
    add(scene, cyl(2.6, 2.6, 5.2, mat(C.white, { roughness: .5 })), -22, 2.6, -9);
    add(scene, cyl(2.65, 2.65, .5, mat(C.navy)), -22, 4.6, -9);

    // Client site
    const site = new THREE.Group(); site.position.set(17, 0, 0); scene.add(site);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) add(site, box(.25, 3, .25, mat(C.steelDark)), x, 1.5, -5 + z);
    add(site, cyl(2.1, 2.1, 2.6, mat(0xF1F3F7, { roughness: .5 })), 0, 4.3, -5);
    add(site, cyl(2.12, 2.12, .3, mat(C.navy)), 0, 5.3, -5);
    add(site, box(6, 3.4, 5, mat(0xEDE4D3)), 3.5, 1.7, 4.2);
    add(site, box(6.2, .3, 5.2, mat(C.navy)), 3.5, 3.5, 4.2);
    const fenceMat = new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: .35, side: THREE.DoubleSide });
    const fence = new THREE.Mesh(new THREE.RingGeometry(8.6, 9, 64), fenceMat); fence.rotation.x = -Math.PI / 2; fence.position.set(17, .06, 0); scene.add(fence);

    // Control centre: the office that hosts the platform, with the server beacon on the roof
    const hq = new THREE.Group(); hq.position.set(4, 0, -17); scene.add(hq);
    add(hq, box(12, .3, 8, mat(C.concrete, { roughness: .95 })), 0, .15, 0);
    add(hq, box(10, 4.2, 6, mat(C.white, { roughness: .45 })), 0, 2.4, 0);
    for (let i = 0; i < 6; i++) add(hq, box(1.15, 1.3, .06, mat(C.glass, { roughness: .1, metalness: .6 })), -4 + i * 1.6, 2.6, 3.02);
    add(hq, box(10.2, .35, 6.2, mat(C.navy)), 0, 4.65, 0);
    add(hq, box(2.4, 2.2, .06, mat(C.glass, { roughness: .1, metalness: .6 })), 0, 1.4, 3.03);
    add(hq, box(3.2, 1.1, 2.2, mat(C.steelDark, { metalness: .4 })), -2.6, 5.4, -.8);
    for (let i = 0; i < 3; i++) add(hq, box(.5, .9, 1.8, mat(0x2B2F38)), -3.4 + i * .8, 5.35, -.8);
    add(hq, cyl(.08, .08, 3.4, mat(C.steelDark)), 3.6, 6.5, -1.6);
    const dish = add(hq, new THREE.Mesh(new THREE.SphereGeometry(.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), mat(C.white, { side: THREE.DoubleSide })), 2.2, 5.6, 1.4); dish.rotation.x = Math.PI * .7;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, .9), new THREE.MeshStandardMaterial({ map: signTexture(), transparent: true, roughness: .5 })); sign.position.set(0, 3.7, 3.04); hq.add(sign);
    const plat = new THREE.Group(); plat.position.set(4, 8.6, -17); scene.add(plat);
    add(plat, cyl(.12, .12, 2.2, mat(C.steelDark)), 0, -1.4, 0);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(.9, 0), mat(C.navy, { emissive: C.navy, emissiveIntensity: .6, metalness: .4, roughness: .3 })); plat.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, .06, 8, 64), new THREE.MeshBasicMaterial({ color: C.orange })); ring.rotation.x = Math.PI / 2; plat.add(ring);

    // Background: palms along the road, power poles, low houses and a distant town
    const trunkM = mat(0x8A6A45, { roughness: 1 }), leafM = mat(0x4E8A3E, { roughness: .9 }), leafM2 = mat(0x3F7533, { roughness: .9 });
    const palm = (x, z, s = 1) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
      add(g, cyl(.14, .24, 5, trunkM, 8), 0, 2.5, 0);
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, l = add(g, box(2.4, .06, .5, i % 2 ? leafM : leafM2), Math.cos(a) * 1.05, 5, Math.sin(a) * 1.05); l.rotation.y = -a; l.rotation.z = -.35; }
    };
    for (const [x, z, s] of [[-40, 22, 1], [-34, -22, .9], [-12, 23, 1.1], [-6, 22, .9], [2, -23, 1], [26, 22, 1], [36, -22, .95], [44, 23, 1.1], [-48, -23, 1.05], [52, -22, .9], [12, 24, .9], [18, -24, 1], [-24, -24, 1], [-60, 22, 1], [60, 23, 1]]) palm(x, z, s);
    const poleM = mat(0x9A8F80);
    for (let x = -66; x < 70; x += 16) { add(scene, cyl(.09, .12, 7, poleM, 8), x, 3.5, -5.2); add(scene, box(.12, .12, 1.4, poleM), x, 6.6, -5.2); }
    const houseM = [mat(0xEDE4D3), mat(0xE4D6BD), mat(0xF2ECE0)], roofM = mat(0xC9B28E);
    for (const [x, z, w, d, h] of [[34, 26, 6, 5, 3.2], [42, 27, 5, 6, 4], [50, 25, 7, 5, 3.4], [38, -28, 6, 6, 3.6], [47, -27, 5, 5, 3], [-36, 26, 6, 5, 3.4], [-44, 27, 5, 5, 4.2], [-58, -27, 7, 6, 3], [-30, -30, 6, 5, 3.2]]) {
      add(scene, box(w, h, d, houseM[(x + z) & 1 ? 1 : 0]), x, h / 2, z); add(scene, box(w + .3, .3, d + .3, roofM), x, h + .15, z);
    }
    for (let i = 0; i < 16; i++) { const h = 6 + (i * 37 % 11) * 1.6; const b = box(6 + i % 3 * 2, h, 6, houseM[i % 3]); b.position.set(-75 + i * 10, h / 2, -62 - (i % 4) * 6); scene.add(b); }
    const linkMat = new THREE.LineDashedMaterial({ color: C.navy, dashSize: .6, gapSize: .4, transparent: true, opacity: .7 });
    const mkLink = () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), linkMat); scene.add(l); return l; };
    const links = [mkLink(), mkLink(), mkLink()];

    const tanker = makeTanker(); tanker.position.set(STATION_X, 0, 0); scene.add(tanker);
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1, 12), mat(C.water, { transparent: true, opacity: .85, roughness: .15 })); hose.visible = false; scene.add(hose);
    const siteWater = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 1, 32), mat(C.water, { transparent: true, opacity: .55, roughness: .1 }));
    siteWater.position.set(17, 3.2, -5); siteWater.scale.y = .4; scene.add(siteWater);
    const packets = []; for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), new THREE.MeshBasicMaterial({ color: i % 3 === 1 ? C.glow : C.orange })); p.visible = false; scene.add(p); packets.push(p); }
    // The sky is very bright; keep its reflection subtle on matte surfaces and stronger on metal and paint
    if (env) scene.traverse(o => { const m = o.material; if (m && 'envMapIntensity' in m && !m.userData.envSet) { m.envMapIntensity = m.metalness > .5 ? .55 : m.clearcoat ? .4 : .12; m.userData.envSet = true; } });
    return { skyMesh, env, cars, sky, hemi, sun, bayLight, st, site, plat, core, ring, links, tanker, stream, puddle, drip, barrier, fence, fenceMat, hose, siteWater, packets, chute, chuteMat, fill: false, chuteK: 0, gateK: 0 };
  }

  function setLink(line, a, b) { const p = line.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; line.computeLineDistances(); }
  function renderer(canvas, shadows) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .62; r.physicallyCorrectLights = false;
    r.shadowMap.enabled = !!shadows; r.shadowMap.type = THREE.PCFSoftShadowMap; return r;
  }
  function fit(r, cam, canvas) { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function whenVisible(el, cb) { new IntersectionObserver(e => cb(e[0].isIntersecting)).observe(el); }

  /* Shared per-world animation helpers: hose, site tank, links, wheels */
  const hoseB = V(15.4, 3.4, -3.9), UP = V(0, 1, 0);
  function tickWorld(w, now, dt, siteGoal) {
    for (const c of w.cars) { c.g.position.x += c.v * dt; if (c.g.position.x > 210) c.g.position.x = -210; if (c.g.position.x < -210) c.g.position.x = 210; }
    w.core.rotation.y = now / 1600; w.ring.rotation.z = now / 3000;
    const sy = w.siteWater.scale.y + (siteGoal * 2.3 - w.siteWater.scale.y) * Math.min(1, dt * 1.2); w.siteWater.scale.y = sy; w.siteWater.position.y = 3.0 + sy / 2;
    if (w.hose.visible) {
      const a = w.tanker.localToWorld(V(-4.35, 1.45, -.6)), mid = a.clone().add(hoseB).multiplyScalar(.5);
      w.hose.position.copy(mid); w.hose.scale.set(1, a.distanceTo(hoseB), 1); w.hose.quaternion.setFromUnitVectors(UP, hoseB.clone().sub(a).normalize());
    }
    // Chute: lowers into the hatch when filling, see-through while water runs
    const atBay = Math.abs(w.tanker.position.x - STATION_X) < .3;
    w.chuteK += ((w.fill && atBay ? 1 : 0) - w.chuteK) * Math.min(1, dt * 3);
    const len = .7 + 1.0 * w.chuteK; w.chute.scale.y = len; w.chute.position.y = 5.6 - len / 2;
    w.chuteMat.opacity = 1 - .45 * w.chuteK; w.chuteMat.depthWrite = w.chuteK < .5;
    w.stream.visible = w.fill && w.chuteK > .85;
    const sl = 5.6 - 3.95 - .1; w.stream.scale.set(1, sl * (.94 + Math.sin(now / 50) * .04), 1); w.stream.position.y = 5.55 - sl / 2;
    w.tanker.userData.hatch.rotation.z = atBay ? w.chuteK * 1.9 : 0;
    // Gate: opens while the tanker drives through it, stays down otherwise
    const x = w.tanker.position.x, through = x + 4.8 > GATE_X - 3 && x - 4.6 < GATE_X + 1.2;
    w.gateK += ((through ? 1 : 0) - w.gateK) * Math.min(1, dt * 5); w.barrier.rotation.x = -Math.PI / 2.2 * w.gateK;
    const sp = w.st.localToWorld(V(0, 6, -1)), tp = w.tanker.localToWorld(V(3.6, 3.3, 0)), xp = w.site.localToWorld(V(3.5, 3.7, 4.2));
    setLink(w.links[0], w.plat.position, sp); setLink(w.links[1], w.plat.position, tp); setLink(w.links[2], w.plat.position, xp);
    return [sp, tp, xp];
  }
  function roll(w, from, to) { const d = from.distanceTo(to); w.tanker.userData.wheels.forEach(wh => wh.rotation.z -= d / .55); }

  /* ---------------- Hero: a slow cinematic orbit around a tanker that runs its trip on a loop ---------------- */
  function hero(canvas, onState, opts = {}) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 700);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true, renderer: r });
    const offset = () => {
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      if (opts.centred) cam.clearViewOffset();
      else if (W > 820) cam.setViewOffset(W, H, (document.documentElement.dir === 'rtl' ? 1 : -1) * W * .2, -H * .04, W, H);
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
      w.fill = ph.s === 'fill';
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

  /* ---------------- Film: one trip told chapter by chapter, from the client's order to the receipt ----------------
     Every chapter sets the world from scratch at its start, so the viewer can jump to any chapter or scrub. */
  function film(canvas, hooks) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, 700);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true, renderer: r });
    new ResizeObserver(() => fit(r, cam, canvas)).observe(canvas); fit(r, cam, canvas);
    let visible = false; whenVisible(canvas, v => visible = v);
    const T = () => w.tanker.position, at = (x, y, z) => V(x, y, z);
    const chase = (dx, dy, dz, ty = 2.4) => () => ({ pos: T().clone().add(V(dx, dy, dz)), tgt: V(T().x + 1, ty, T().z) });
    const still = (pos, tgt) => () => ({ pos, tgt });
    const orbit = (c, R, h, a0, a1) => p => { const a = a0 + (a1 - a0) * p; return { pos: V(c.x + Math.cos(a) * R, h, c.z + Math.sin(a) * R), tgt: c }; };
    const rd = { station: 0, level: 0, outlet: 0, speed: 0 };
    const drive = (x0, x1, top) => p => { const prev = T().clone(); T().x = x0 + (x1 - x0) * ease(p); roll(w, prev, T()); rd.speed = Math.round(Math.sin(p * Math.PI) * top); };
    const base = () => {
      T().set(STATION_X, 0, 0); w.tanker.rotation.y = 0; w.fill = false; w.hose.visible = false;
      w.fenceMat.color.set(C.water); w.fenceMat.opacity = .35; Object.assign(rd, { station: 0, level: 0, outlet: 0, speed: 0 });
    };
    const CH = [
      { id: 'order', d: 7, set: () => { T().x = -52; goal = .3; }, cam: orbit(at(17, 3, -1), 24, 12, .35, .8) },
      { id: 'dispatch', d: 6, set: () => { goal = .3; }, u: drive(-52, GATE_STOP, 60), cam: chase(9, 6, 15) },
      { id: 'gate', d: 8, set: () => { goal = .3; T().x = GATE_STOP; }, u: p => { if (p < .45) { T().x = GATE_STOP; rd.speed = 0; } else drive(GATE_STOP, STATION_X, 18)((p - .45) / .55); }, cam: p => p < .45 ? { pos: V(-22, 7.5, 17), tgt: V(-24, 2.4, 0) } : { pos: V(-20, 8, 17), tgt: V(-15, 2.8, 0) } },
      { id: 'fill', d: 11, set: () => { goal = .3; w.fill = true; }, u: p => { rd.station = rd.level = 18 * p; if (p >= 1) w.fill = false; }, cam: orbit(at(-14, 4.2, 0), 13, 6.2, 1.15, 1.55) },
      { id: 'road', d: 11, set: () => { goal = .3; rd.station = rd.level = 18; }, u: drive(STATION_X, SITE_X, 55), cam: chase(5, 6, 15) },
      { id: 'arrive', d: 6, set: () => { goal = .3; rd.station = rd.level = 18; T().x = SITE_X; w.fenceMat.color.set(C.green); w.fenceMat.opacity = .7; }, cam: still(at(28, 10, 15), at(15, 2.6, -1.5)) },
      { id: 'drop', d: 11, set: () => { goal = 1; rd.station = 18; T().x = SITE_X; w.hose.visible = true; w.fenceMat.color.set(C.green); w.fenceMat.opacity = .7; }, u: p => { rd.outlet = 17.99 * p; rd.level = 18 * (1 - p); if (p >= 1) w.hose.visible = false; }, cam: orbit(at(15, 3, -2.5), 13, 7, .55, 1.0) },
      { id: 'receipt', d: 8, set: () => { goal = 1; Object.assign(rd, { station: 18, level: 0, outlet: 17.99 }); T().x = SITE_X; }, cam: p => ({ pos: V(26 - 6 * p, 14 + 6 * p, 22 + 6 * p), tgt: V(5, 4, -9) }) },
    ];
    const starts = []; let total = 0; for (const c of CH) { starts.push(total); total += c.d; }
    let t = 0, ci = -1, playing = true, snap = true, goal = .3, last = performance.now();
    function enter(i) { ci = i; base(); CH[i].set(); snap = true; hooks.chapter && hooks.chapter(i); }
    function seek(sec) {
      t = ((sec % total) + total) % total; const i = starts.findLastIndex ? starts.findLastIndex(s => s <= t) : starts.filter(s => s <= t).length - 1;
      // replay the chapter from its start so its state is right
      enter(i); const c = CH[i]; c.u && c.u(Math.min(1, (t - starts[i]) / c.d));
    }
    seek(0);
    (function frame(now) {
      requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!visible) return;
      if (playing) {
        t += dt; if (t >= total) { t = 0; enter(0); }
        let i = ci; while (i < CH.length - 1 && t >= starts[i + 1]) i++;
        if (i !== ci) enter(i);
        const c = CH[ci]; c.u && c.u(Math.min(1, (t - starts[ci]) / c.d));
        if (!c.u || !c.id.match(/dispatch|gate|road/)) rd.speed = 0;
      }
      const c = CH[ci], p = Math.min(1, (t - starts[ci]) / c.d), s = c.cam(p);
      if (snap) { cam.position.copy(s.pos); cam.userData.tgt = s.tgt.clone(); snap = false; }
      else { const k = 1 - Math.exp(-dt * 2.2); cam.position.lerp(s.pos, k); cam.userData.tgt.lerp(s.tgt, k); }
      cam.lookAt(cam.userData.tgt);
      tickWorld(w, now, dt, goal);
      hooks.tick && hooks.tick({ t, total, chapter: ci, p, readings: rd, playing });
      r.render(scene, cam);
    })(last);
    return {
      play() { playing = true; }, pause() { playing = false; }, toggle() { playing = !playing; return playing; },
      get playing() { return playing; }, seek, chapter: i => seek(starts[(i + CH.length) % CH.length] + .001),
      get index() { return ci; }, total, starts, count: CH.length,
    };
  }

  /* ---------------- Explorer ---------------- */
  function explorer(canvas, pinsEl, parts, hooks) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 700);
    const r = renderer(canvas, true), w = buildWorld(scene, { shadows: true, renderer: r });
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
    const VIEWS = { all: HOME, station: { pos: V(-3, 14, 20), tgt: V(-14, 3, 0) }, tanker: { pos: V(-6, 8, 12), tgt: V(-14.5, 2.4, 0) }, site: { pos: V(26, 14, 22), tgt: V(18, 2.5, -1) }, platform: { pos: V(20, 13, 4), tgt: V(4, 4, -17) } };
    function filter(g) { pins.forEach((b, i) => b.classList.toggle('hid', g !== 'all' && parts[i].group !== g)); const v = VIEWS[g] || HOME; flyTo(v.pos, v.tgt); }
    function setInstalled(ids) { pins.forEach((b, i) => b.classList.toggle('dim', !!ids && !ids.includes(parts[i].id))); }

    // Live readings the panel shows
    const st = { station: 0, tanker: 0, speed: 0 };
    let siteGoal = .35, flowOn = false, run = null, flash = false, night = 0, nightGoal = 0;
    const glow = (obj, color) => obj.traverse(o => { if (o.isMesh && o.material.emissive) { o.material.emissive.set(color || 0); o.material.emissiveIntensity = color ? .4 : 0; } });
    const pulse = ids => pins.forEach((b, i) => b.classList.toggle('pulse', !!ids && ids.includes(parts[i].id)));
    const drive = (x0, z0, x1, z1) => p => { const prev = w.tanker.position.clone(); const e = ease(p); w.tanker.position.set(x0 + (x1 - x0) * e, 0, z0 + (z1 - z0) * e); roll(w, prev, w.tanker.position); st.speed = Math.round(Math.sin(p * Math.PI) * 55); };

    function resetWorld() {
      w.tanker.position.set(STATION_X, 0, 0); w.tanker.rotation.y = 0; w.tanker.userData.hatch.rotation.z = 0;
      w.fill = false; w.hose.visible = false; w.puddle.visible = false; w.drip.visible = false; w.puddle.scale.setScalar(.01);
      w.fenceMat.color.set(C.water); w.fenceMat.opacity = .35; glow(w.tanker, null); flash = false; nightGoal = 0; siteGoal = .35;
      Object.assign(st, { station: 0, tanker: 0, speed: 0 }); pulse(null);
    }
    const SCN = {
      trip: [
        { d: 3.2, on: () => { follow = 'chase'; w.tanker.position.set(-48, 0, 0); pulse(['geofence']); }, u: drive(-48, 0, GATE_STOP, 0) },
        { d: 4.2, on: () => { follow = null; flyTo(V(-28, 8, 16), V(-21, 2.5, 0), 1.2); st.speed = 0; pulse(['anpr', 'rfid', 'tag', 'driverid', 'barrier']); }, u: p => { if (p > .45) drive(GATE_STOP, 0, STATION_X, 0)((p - .45) / .55); } },
        { d: 5, on: () => { w.fill = true; pulse(['meter', 'valve', 'vsens', 'seat', 'panel']); }, u: p => { st.station = Math.round(18000 * p); }, off: () => { w.fill = false; } },
        { d: 6.5, on: () => { follow = 'chase'; pulse(['gps', 'radar', 'outsens', 'gw4g']); }, u: drive(STATION_X, 0, SITE_X, 0) },
        { d: 2.2, on: () => { follow = null; st.speed = 0; w.fenceMat.color.set(C.green); w.fenceMat.opacity = .7; flyTo(V(27, 10, 14), V(15, 2.6, -1.5), 1.2); pulse(['geofence', 'lock', 'receipt']); } },
        { d: 5, on: () => { w.hose.visible = true; siteGoal = 1; pulse(['dn80', 'outsens', 'geofence']); }, u: p => { st.tanker = Math.round(17990 * p); }, off: () => { w.hose.visible = false; } },
        { d: 3, on: () => { flyTo(V(14, 24, 32), V(3, 6, -2), 1.5); pulse(['platform', 'receipt']); } },
      ],
      theft: [
        { d: 3.4, on: () => { st.station = 18000; follow = 'chase'; pulse(['gps']); }, u: drive(STATION_X, 0, 0, 0) },
        { d: 3, on: () => { pulse(['gps', 'geofence']); }, u: p => { const prev = w.tanker.position.clone(); w.tanker.position.set(5 * ease(p), 0, 11 * ease(p)); w.tanker.rotation.y = -.6 * ease(p); roll(w, prev, w.tanker.position); st.speed = Math.round(Math.sin(p * Math.PI) * 30); } },
        { d: 2.4, on: () => { st.speed = 0; follow = null; flyTo(V(14, 9, 22), V(4.5, 2, 10), 1); flash = true; pulse(['outsens', 'dn80', 'gps']); hooks.alert('theft'); } },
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

    const day = { sky: new THREE.Color(0xDCDCD4), nightSky: new THREE.Color(0x0E1A33) };
    let last = performance.now(), hudT = 0;
    (function frame(now) {
      requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!visible) return;
      if (run) { const s = run.steps[run.i]; run.t += dt; const p = Math.min(1, run.t / s.d); s.u && s.u(p); if (p >= 1) next(); }
      night += (nightGoal - night) * Math.min(1, dt * 2);
      w.sky.copy(day.sky).lerp(day.nightSky, night); scene.fog.color.copy(w.sky);
      if (w.skyMesh) { w.skyMesh.visible = night < .35; scene.environment = night < .35 ? w.env : null; }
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

  window.MScene = { hero, explorer, film };
})();
