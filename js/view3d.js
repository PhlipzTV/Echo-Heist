// 3D-Ansicht mit three.js. Kennt keine Regeln, zeigt nur den Spielstand.
// Eine Kachel ist eine Einheit: Spiel-x wird x, Spiel-y wird z, y zeigt nach oben.
// fail(grund) wird gerufen, wenn das Gerät kein 3D-Bild zustande bringt.
function View3D(cv, fail) {
  const COL = { a: '#ffd447', b: '#5fe0d0', c: '#c9a0ff' }, WALL = .85;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  cv.addEventListener('webglcontextlost', () => fail('Kontext verloren'));
  // Kaputte Shader melden sich hier statt mit einem leeren Bild.
  renderer.debug.onShaderError = () => { broken = true; };
  let broken = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#07191d');
  const camera = new THREE.PerspectiveCamera(32, 1.8, .1, 100);
  scene.add(new THREE.HemisphereLight('#cfeef0', '#1d4a4c', 1.9));
  const moon = new THREE.DirectionalLight('#fff1d2', 2.4);
  moon.position.set(4, 13, 10); moon.target.position.set(9, 0, 5); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -.0006; moon.shadow.normalBias = .02;
  Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 30 });
  scene.add(moon, moon.target);

  let world = null, game, near = false, eye = null, look = null, last = 0;
  let plates, doors, lasers, gems, guards, ghosts, you, trail, van, rings, bang;

  // ---------- Bausteine ----------
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
  function mesh(geo, m, x = 0, y = 0, z = 0, parent = world) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = !m.transparent; parent.add(o); return o;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  function label(s, color, size) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.font = '800 104px "Barlow Condensed","Arial Narrow",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 20; x.strokeStyle = '#07191d'; x.strokeText(s, 64, 68); x.fillStyle = color; x.fillText(s, 64, 68);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
    sp.scale.setScalar(size); sp.renderOrder = 10; return sp;
  }
  // Figur mit Blick nach +x, Füße auf Höhe 0.
  function person(kind) {
    const g = new THREE.Group(), cop = kind === 'cop', gh = kind === 'ghost';
    const o = gh ? { transparent: true, opacity: .72, emissive: '#ff2f8a', emissiveIntensity: .35 } : {};
    const [body, skin, dark, hat, sack] = cop ? ['#2b4c94', '#e6b48c', '#142650', '#1c3570', 0]
      : gh ? ['#ff6fae', '#ffb3d3', '#7a1745', '#d63d83', '#ff8cc0'] : ['#f6efdc', '#f0c39a', '#1b2a33', '#d2492f', '#b98a4a'];
    const M = c => mat(c, o);
    g.legs = [-1, 1].map(k => {
      const leg = new THREE.Group(); leg.position.set(0, .24, .1 * k); g.add(leg);
      mesh(new THREE.CapsuleGeometry(.065, .14, 3, 10), M(dark), 0, -.1, 0, leg);
      mesh(new THREE.SphereGeometry(.08, 12, 8), M(dark), .04, -.19, 0, leg).scale.set(1.3, .6, .9);
      return leg;
    });
    mesh(new THREE.CapsuleGeometry(.17, .18, 6, 18), M(body), 0, .43, 0, g);
    g.arms = [-1, 1].map(k => {
      const arm = new THREE.Group(); arm.position.set(0, .55, .19 * k); g.add(arm);
      mesh(new THREE.CapsuleGeometry(.05, .16, 3, 10), M(body), .02, -.1, 0, arm);
      mesh(new THREE.SphereGeometry(.055, 10, 8), M(skin), .03, -.22, 0, arm);
      return arm;
    });
    mesh(new THREE.SphereGeometry(.17, 22, 16), M(skin), 0, .8, 0, g);
    if (cop) {
      mesh(new THREE.CylinderGeometry(.2, .17, .1, 22), M(hat), 0, .94, 0, g);
      mesh(new THREE.CylinderGeometry(.15, .15, .025, 18), M('#0d1a38'), .1, .885, 0, g);
      mesh(new THREE.SphereGeometry(.035, 10, 8), M('#ffd447'), .18, .95, 0, g);
      mesh(box(.02, .07, .07), M('#ffd447'), .165, .52, -.07, g);
      g.arms[1].rotation.z = 1.35;
      const t = mesh(new THREE.CylinderGeometry(.05, .035, .2, 12), M('#22262b'), .12, -.24, 0, g.arms[1]); t.rotation.z = -.2;
      mesh(new THREE.SphereGeometry(.05, 10, 8), mat('#fff6c8', { emissive: '#ffe58a', emissiveIntensity: 2 }), .14, -.35, 0, g.arms[1]);
    } else {
      mesh(new THREE.SphereGeometry(.18, 22, 10, 0, 7, 0, 1.25), M(hat), 0, .83, 0, g);
      mesh(new THREE.TorusGeometry(.17, .028, 8, 24), M(hat), 0, .885, 0, g).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(.045, 10, 8), M('#fff3e0'), 0, 1.03, 0, g);
      mesh(new THREE.CylinderGeometry(.176, .176, .08, 22), M(dark), 0, .81, 0, g);
      mesh(new THREE.SphereGeometry(.12, 16, 12), M(sack), -.21, .5, 0, g).scale.set(1, 1.25, 1.2);
    }
    for (const k of [-1, 1]) mesh(new THREE.SphereGeometry(.032, 8, 8), mat(cop ? '#1b1b22' : '#ffffff'), .162, .81, .065 * k, g);
    return g;
  }
  function pose(g, p, walking, s) {
    g.position.set(p.x, 0, p.y); g.rotation.y = -p.f;
    const w = walking && !s.calm ? Math.sin(s.clock * 13) : 0;
    g.legs[0].rotation.z = w * .7; g.legs[1].rotation.z = -w * .7;
    g.arms[0].rotation.z = -w * .6; if (!g.cop) g.arms[1].rotation.z = w * .6;
    g.position.y = Math.abs(w) * .04;
  }
  // Sichtkegel als Fächer auf dem Boden, genau so weit, wie die Regeln sehen.
  const RAYS = 32;
  function fan(y) {
    const geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 4), 4));
    for (let i = 1; i <= RAYS; i++) idx.push(0, i + 1, i);
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.position.y = y; m.frustumCulled = false; world.add(m); return m;
  }
  const tint = new THREE.Color();
  function aim(m, v, k, color) {
    const P = m.geometry.attributes.position, C = m.geometry.attributes.color; tint.set(color);
    P.setXYZ(0, v.x, 0, v.y); C.setXYZW(0, tint.r, tint.g, tint.b, .75);
    for (let i = 0; i <= RAYS; i++) {
      const a = v.f - k.half + 2 * k.half * i / RAYS, d = game.ray(v.x, v.y, a, k.range);
      P.setXYZ(i + 1, v.x + Math.cos(a) * d, 0, v.y + Math.sin(a) * d);
      C.setXYZW(i + 1, tint.r, tint.g, tint.b, .75 - .6 * d / k.range);
    }
    P.needsUpdate = C.needsUpdate = true;
  }
  function gem() {
    const g = new THREE.Group();
    const m = mat('#7fe9ff', { roughness: .1, metalness: .15, flatShading: true, emissive: '#27a9cc', emissiveIntensity: .7 });
    mesh(new THREE.CylinderGeometry(.13, .24, .11, 8), m, 0, .055, 0, g);
    mesh(new THREE.ConeGeometry(.24, .28, 8), m, 0, -.14, 0, g).rotation.x = Math.PI;
    world.add(g); return g;
  }

  // ---------- Level aufbauen ----------
  function clear() {
    if (!world) return;
    scene.remove(world);
    world.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
  }
  function buildWorld() {
    clear();
    world = new THREE.Group(); scene.add(world);
    const map = game.level.map, H = map.length, W = map[0].length;
    const wall = (x, y) => !map[y] || !map[y][x] || map[y][x] === '#';
    // Boden mit Kacheln
    const c = document.createElement('canvas'); c.width = W * 32; c.height = H * 32;
    const x2 = c.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      x2.fillStyle = (x + y) % 2 ? '#256a6e' : '#2c777a'; x2.fillRect(x * 32, y * 32, 32, 32);
      x2.fillStyle = '#1f5c60'; x2.fillRect(x * 32, y * 32, 32, 1); x2.fillRect(x * 32, y * 32, 1, 32);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    mesh(new THREE.PlaneGeometry(W, H), mat('#ffffff', { map: tex, roughness: .55 }), W / 2, 0, H / 2).rotation.x = -Math.PI / 2;
    // Wände
    const cells = [];
    map.forEach((r, y) => [...r].forEach((k, x) => { if (k === '#') cells.push([x, y]); }));
    const put = (geo, m, h) => {
      const im = new THREE.InstancedMesh(geo, m, cells.length), M = new THREE.Matrix4();
      cells.forEach(([x, y], i) => im.setMatrixAt(i, M.makeTranslation(x + .5, h, y + .5)));
      im.castShadow = im.receiveShadow = true; world.add(im);
    };
    put(box(1, WALL, 1), mat('#4d9a95'), WALL / 2);
    put(box(1, .07, 1), mat('#123c41'), WALL + .035);
    const gold = mat('#e8c878', { roughness: .4 });
    cells.forEach(([x, y]) => {
      if (y < H - 1 && !wall(x, y + 1)) {
        mesh(box(1, .1, .04), mat('#cfe5d8'), x + .5, .05, y + 1.02);
        if ((x * 7 + y * 5) % 4 === 1 && map[y + 1][x] === '.') {
          mesh(box(.66, .46, .05), gold, x + .5, .48, y + 1.02);
          mesh(box(.54, .34, .06), mat(['#c8553d', '#2d6a8a', '#e9dcc0'][(x + y) % 3]), x + .5, .48, y + 1.025);
          mesh(new THREE.CircleGeometry(.1, 20), mat(['#ffd447', '#f6efdc', '#c8553d'][(x + y) % 3]), x + .42, .52, y + 1.06);
        }
      }
    });
    // Schalter, Türen, Laser
    plates = game.plates.map(p => {
      mesh(box(.86, .04, .86), mat('#0a2529'), p.x + .5, .02, p.y + .5);
      const m = mat(COL[p.id], { emissive: COL[p.id], emissiveIntensity: .15 });
      return { id: p.id, m, o: mesh(box(.68, .12, .68), m, p.x + .5, .08, p.y + .5) };
    });
    doors = []; lasers = [];
    map.forEach((r, y) => [...r].forEach((k, x) => {
      const id = k.toLowerCase(), d = 'ABC'.includes(k), l = 'XYZ'.includes(k);
      if (!d && !l) return;
      const g = new THREE.Group(); g.position.set(x + .5, 0, y + .5); world.add(g);
      if (wall(x - 1, y) && wall(x + 1, y)) g.rotation.y = Math.PI / 2; // Durchgang von oben nach unten
      const color = d ? COL[id] : COL['abc'['XYZ'.indexOf(k)]];
      for (const s of [-1, 1]) mesh(box(.5, WALL + .12, .1), mat(color, { emissive: color, emissiveIntensity: .2 }), 0, (WALL + .12) / 2, .47 * s, g);
      if (d) {
        const slab = new THREE.Group(); g.add(slab);
        mesh(box(.22, WALL, .86), mat(color, { roughness: .45 }), 0, WALL / 2, 0, slab);
        for (const h of [.25, .6]) mesh(box(.25, .07, .86), mat('#0a2529'), 0, h, 0, slab);
        doors.push({ k, slab });
      } else {
        const beams = new THREE.Group(); g.add(beams);
        for (const h of [.18, .42, .66]) {
          const m = mesh(box(.035, .035, .86), new THREE.MeshBasicMaterial({ color: '#ff7a66' }), 0, h, 0, beams); m.castShadow = false;
          mesh(box(.12, .12, .86), new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: .28, depthWrite: false }), 0, h, 0, beams);
        }
        mesh(new THREE.PlaneGeometry(.7, .9), new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: .3, depthWrite: false }), 0, .012, 0, beams).rotation.x = -Math.PI / 2;
        lasers.push({ k, beams });
      }
    }));
    // Van, wird durchsichtig, sobald jemand drinsteht
    const vx = Math.min(...game.van.map(v => v[0])) + 1, vz = game.start[1];
    van = new THREE.Group(); van.position.set(vx, 0, vz); world.add(van);
    const V = (geo, color, x, y, z, o) => mesh(geo, mat(color, o), x, y, z, van);
    V(box(1.36, .62, 1.7), '#efe5cb', 0, .5, -.05); V(box(1.24, .3, 1.35), '#efe5cb', 0, .94, -.12);
    V(box(1.38, .14, 1.72), '#c8553d', 0, .46, -.05); V(box(1.12, .24, .04), '#17343c', 0, .94, .57, { roughness: .2 });
    for (const s of [-1, 1]) {
      V(box(.03, .2, .9), '#17343c', .63 * s, .95, -.1, { roughness: .2 });
      V(box(.22, .12, .04), '#ffe58a', .46 * s, .34, .81, { emissive: '#ffd447', emissiveIntensity: 1 });
      for (const z of [-.55, .5]) V(new THREE.CylinderGeometry(.19, .19, .14, 20), '#14181b', .64 * s, .19, z).rotation.z = Math.PI / 2;
    }
    van.traverse(o => { if (o.material) o.material.transparent = true; });
    // Sichere Zone markieren
    const zone = new THREE.MeshBasicMaterial({ color: '#f6efdc', transparent: true, opacity: .7 });
    for (const [w, d, x, z] of [[1.92, .05, 0, -.95], [1.92, .05, 0, .95], [.05, 1.92, -.95, 0], [.05, 1.92, .95, 0]])
      mesh(new THREE.PlaneGeometry(w, d), zone, vx + x, .015, vz + z).rotation.x = -Math.PI / 2;

    gems = game.loots.map(gem);
    guards = game.level.guards.map(() => {
      const p = person('cop'); p.cop = true; world.add(p);
      const q = label('?', '#ffd447', .75); world.add(q);
      const light = new THREE.PointLight('#ffdf80', 2.2, 3.5); world.add(light);
      return { p, q, light, cone: fan(.03) };
    });
    ghosts = Array.from({ length: game.level.echoes }, (_, i) => {
      const p = person('ghost'), n = label(i + 1, '#ffb3d3', .55); world.add(p, n);
      return { p, n, cone: fan(.022 + i * .002) };
    });
    you = person('you'); world.add(you);
    trail = [1, 2, 3].map(() => { const p = person('ghost'); world.add(p); return p; });
    rings = Array.from({ length: 6 }, () => {
      const r = mesh(new THREE.RingGeometry(.95, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0, .06, 0);
      r.rotation.x = -Math.PI / 2; return r;
    });
    bang = label('!', '#ff5a3c', 1.1); world.add(bang);
  }

  // ---------- Kamera ----------
  const DIRV = new THREE.Vector3(0, 1.75, 1).normalize();
  let far = 20;
  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // Abstand so wählen, dass das ganze Level ins Bild passt.
    const mid = new THREE.Vector3(9, 0, 5), v = new THREE.Vector3();
    for (far = 10; far < 45; far += .25) {
      camera.position.copy(mid).addScaledVector(DIRV, far); camera.lookAt(mid); camera.updateMatrixWorld();
      if ([[.7, .6], [17.3, .6], [.7, 9.2], [17.3, 9.2]].every(([x, z]) => { v.set(x, WALL, z).project(camera); return Math.abs(v.x) < .99 && Math.abs(v.y) < .99; })) break;
    }
    eye = null;
  }
  function film(s, dt) {
    const p = game.player, d = near ? far * .5 : far;
    const tx = near ? Math.max(5, Math.min(13, p.x)) : 9, tz = near ? Math.max(3, Math.min(7.4, p.y)) : 5;
    if (!eye) { eye = d; look = new THREE.Vector3(tx, 0, tz); }
    const k = s.calm ? 1 : 1 - Math.exp(-dt * 5);
    eye += (d - eye) * k; look.x += (tx - look.x) * k; look.z += (tz - look.z) * k;
    camera.position.copy(look).addScaledVector(DIRV, eye); camera.lookAt(look);
    if (s.shake) camera.position.x += Math.sin(s.clock * 90) * s.shake * .008;
  }

  function draw(s) {
    const dt = Math.min(.1, Math.max(0, s.clock - last)); last = s.clock;
    const ease = s.calm ? 1 : 1 - Math.exp(-dt * 14), moving = s.mode === 'run' || s.mode === 'rewind';
    for (const p of plates) {
      const on = game.pressed[p.id];
      p.o.position.y += ((on ? .03 : .08) - p.o.position.y) * ease; p.m.emissiveIntensity = on ? .9 : .15;
    }
    for (const d of doors) d.slab.position.y += ((game.open(d.k) ? -WALL - .02 : 0) - d.slab.position.y) * ease;
    for (const l of lasers) l.beams.visible = game.laserOn(l.k);
    guards.forEach((o, i) => {
      const g = game.guards[i];
      pose(o.p, g, moving && (g.mode !== 'look') && (g.def.path.length > 1 || g.mode !== 'patrol'), s);
      aim(o.cone, g, Game.GUARD, g.alert ? '#ff4a2a' : '#ffd447');
      o.light.position.set(g.x + Math.cos(g.f) * .9, .6, g.y + Math.sin(g.f) * .9);
      o.q.visible = g.mode === 'hunt' || g.mode === 'look'; o.q.position.set(g.x, 1.45, g.y);
    });
    ghosts.forEach((o, i) => {
      const e = game.ghosts[i]; o.p.visible = o.n.visible = !!e; o.cone.visible = !!e && !game.inVan(e);
      if (!e) return;
      pose(o.p, e, moving && !e.still, s); o.n.position.set(e.x, 1.4, e.y);
      if (o.cone.visible) aim(o.cone, e, Game.ECHO, e.alert ? '#ff1f45' : '#ff6fae');
    });
    let p = game.player;
    trail.forEach(t => t.visible = false);
    if (s.rewind) {
      const r = s.rewind.rec, at = Math.round((r.length - 1) * (1 - s.rewind.k));
      p = r[Math.max(0, at)];
      trail.forEach((t, i) => { t.visible = true; pose(t, r[Math.min(r.length - 1, at + (i + 1) * 12)], false, s); });
    }
    pose(you, p, s.walking, s);
    const inside = [p, ...game.ghosts].some(a => game.inVan(a));
    van.traverse(o => { if (o.material) { o.material.opacity += ((inside ? .28 : 1) - o.material.opacity) * ease; o.material.depthWrite = o.material.opacity > .9; } });
    gems.forEach((g, i) => {
      const l = game.loot[i]; g.visible = !l.done; g.rotation.set(-.65, s.calm ? .4 : s.clock * 1.6, 0);
      if (l.by === null) { g.position.set(l.x, .5 + (s.calm ? 0 : Math.sin(s.clock * 3) * .06), l.y); g.scale.setScalar(1.15); }
      else { const a = l.by ? game.ghosts[l.by - 1] : p; g.position.set(a.x, 1.35, a.y); g.scale.setScalar(.75); }
    });
    rings.forEach((r, i) => {
      const f = s.fx[i]; r.visible = !!f; if (!f) return;
      r.position.set(f.x, .06, f.y); r.scale.setScalar(Math.max(.01, f.r * f.k)); r.material.color.set(f.c); r.material.opacity = 1 - f.k;
    });
    bang.visible = s.mode === 'over' && !!game.by; if (bang.visible) bang.position.set(game.by.x, 1.6, game.by.y);
    film(s, dt);
    renderer.render(scene, camera);
    if (broken) fail('Shaderfehler');
  }
  return {
    build(g) { if (g !== game) { game = g; buildWorld(); } fit(); },
    draw, near(v) { near = v; },
  };
}
