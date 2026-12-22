// 3D-Ansicht mit three.js. Kennt keine Regeln, zeigt nur den Spielstand.
// Eine Kachel ist eine Einheit: Spiel-x wird x, Spiel-y wird z, y zeigt nach oben.
// fail(grund) wird gerufen, wenn das Gerät kein 3D-Bild zustande bringt.
function View3D(cv, fail) {
  const { mat, box, mesh: put3d } = Models, COL = { a: '#ffd447', b: '#5fe0d0', c: '#c9a0ff' }, WALL = .85;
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

  let world = null, game, look3d, near = false, eye = null, look = null, last = 0;
  let mate = null, buddy = null, tag = null;
  let plates, doors, lasers, gems, guards, ghosts, you, trail, van, rings, bang, gates, specks;

  // ---------- Bausteine ----------
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = world) => put3d(geo, m, x, y, z, parent);
  function label(s, color, size) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.font = '800 104px "Barlow Condensed","Arial Narrow",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 20; x.strokeStyle = '#07191d'; x.strokeText(s, 64, 68); x.fillStyle = color; x.fillText(s, 64, 68);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
    sp.scale.setScalar(size); sp.renderOrder = 10; return sp;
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
  // ---------- Level aufbauen ----------
  function clear() {
    if (!world) return;
    scene.remove(world);
    Models.dispose(world);
  }
  // Wandschmuck an der Südseite einer Wand, passend zur Welt.
  function decor(kind, x, y) {
    const z = y + 1.02, n = x * 7 + y * 5, b = (w, h, d, c, dx, dy, dz, o) => mesh(box(w, h, d), mat(c, o), x + .5 + dx, dy, z + dz);
    if (kind === 'art' && n % 4 === 1) {
      b(.66, .46, .05, '#e8c878', 0, .48, 0); b(.54, .34, .06, ['#c8553d', '#2d6a8a', '#e9dcc0'][(x + y) % 3], 0, .48, .005);
      mesh(new THREE.CircleGeometry(.1, 20), mat(['#ffd447', '#f6efdc', '#c8553d'][(x + y) % 3]), x + .42, .52, z + .04);
    } else if (kind === 'boxes' && n % 3) {
      b(.84, .56, .04, '#8c979f', 0, .46, 0);
      for (const i of [-1, 0, 1]) for (const j of [0, 1]) { b(.24, .23, .05, '#c3ccd2', i * .27, .33 + j * .26, .005); b(.04, .04, .07, '#e8c878', i * .27 + .06, .33 + j * .26, .01); }
    } else if (kind === 'lamps' && n % 4 === 1) {
      b(.07, .16, .08, '#e0b45c', 0, .42, .02); mesh(new THREE.ConeGeometry(.13, .17, 16), mat('#ffe3a0', { emissive: '#ffb84a', emissiveIntensity: .9 }), x + .5, .58, z + .09);
    } else if (kind === 'lamps' && n % 4 === 3) { b(.5, .56, .05, '#e0b45c', 0, .47, 0); b(.4, .46, .06, '#2c1a14', 0, .47, .005); b(.18, .24, .07, '#c99a78', 0, .43, .005); b(.26, .06, .08, '#111', 0, .57, .005); }
    else if (kind === 'screens' && n % 3 === 1) {
      b(.7, .42, .05, '#1a2238', 0, .5, 0); b(.6, .32, .06, '#0f3d3a', 0, .5, .005, { emissive: '#1f8f80', emissiveIntensity: .6 });
      for (const i of [0, 1, 2]) b([.42, .28, .36][i], .03, .07, '#8dffd8', -.04, .41 + i * .08, .005, { emissive: '#6ff0e0', emissiveIntensity: .9 });
    }
  }
  // Möbel: füllen ihre Kachel, weil sie wie eine Wand zählen.
  function prop(id, x, y) {
    const b = (w, h, d, c, dx, dy, dz, o) => mesh(box(w, h, d), mat(c, o), x + .5 + dx, dy, y + .5 + dz);
    if (id === 'bank') { b(1, .74, 1, '#7a4a26', 0, .37, 0); b(1.02, .06, 1.02, '#d8dde0', 0, .77, 0); b(.3, .2, .22, '#22262f', 0, .9, 0); b(.7, .06, .02, '#e8c878', 0, .4, .505); }
    else if (id === 'villa') {
      b(1, .9, .96, '#3d2415', 0, .45, 0); b(1, .05, 1, '#6e4526', 0, .92, 0);
      for (const i of [0, 1, 2]) for (const j of [0, 1]) mesh(Models.cyl(.07, .07, .06, 14), mat(['#2f6b46', '#7a1f2e', '#c79a3c'][(i + j + x) % 3]), x + .22 + i * .28, .28 + j * .36, y + 1.0).rotation.x = Math.PI / 2;
    } else {
      b(.96, .16, .96, '#5a6a8f', 0, .08, 0); b(.96, .1, .96, '#5a6a8f', 0, .85, 0);
      mesh(Models.cyl(.4, .4, .64, 24), mat('#6ff0b4', { emissive: '#1fa36a', emissiveIntensity: .7, roughness: .15 }), x + .5, .48, y + .5);
    }
  }
  function buildWorld() {
    clear();
    world = new THREE.Group(); scene.add(world);
    const map = game.level.map, H = map.length, W = map[0].length;
    const W3 = WORLDS[game.level.world], wall = (x, y) => !map[y] || !map[y][x] || map[y][x] === '#';
    scene.background.set(W3.ui[1]);
    // Boden mit Kacheln
    const c = document.createElement('canvas'); c.width = W * 32; c.height = H * 32;
    const x2 = c.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      x2.fillStyle = W3.floor[(x + y) % 2]; x2.fillRect(x * 32, y * 32, 32, 32);
      x2.fillStyle = W3.floor[2]; x2.fillRect(x * 32, y * 32, 32, 1); x2.fillRect(x * 32, y * 32, 1, 32);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    mesh(new THREE.PlaneGeometry(W, H), mat('#ffffff', { map: tex, roughness: .55 }), W / 2, 0, H / 2).rotation.x = -Math.PI / 2;
    // Wände
    const cells = [];
    map.forEach((r, y) => [...r].forEach((k, x) => { if (k === '#') cells.push([x, y]); }));
    const cover = (geo, m, h) => {
      const im = new THREE.InstancedMesh(geo, m, cells.length), M = new THREE.Matrix4();
      cells.forEach(([x, y], i) => im.setMatrixAt(i, M.makeTranslation(x + .5, h, y + .5)));
      im.castShadow = im.receiveShadow = true; world.add(im);
    };
    cover(box(1, WALL, 1), mat(W3.wall), WALL / 2);
    cover(box(1, .07, 1), mat(W3.top), WALL + .035);
    cells.forEach(([x, y]) => {
      if (y >= H - 1 || wall(x, y + 1)) return;
      mesh(box(1, .1, .04), mat(W3.trim), x + .5, .05, y + 1.02);
      if (map[y + 1][x] === '.') decor(W3.decor, x, y);
    });
    map.forEach((r, y) => [...r].forEach((k, x) => { if (k === 'T') prop(W3.id, x, y); }));
    // Schalter, Türen, Laser
    plates = game.plates.map(p => {
      mesh(box(.86, .04, .86), mat('#0a2529'), p.x + .5, .02, p.y + .5);
      const m = mat(COL[p.id], { emissive: COL[p.id], emissiveIntensity: .15 });
      return { id: p.id, m, o: mesh(box(.68, .12, .68), m, p.x + .5, .08, p.y + .5) };
    });
    doors = []; lasers = [];
    map.forEach((r, y) => [...r].forEach((k, x) => {
      const id = k.toLowerCase(), d = 'ABC'.includes(k), l = 'XYZLM'.includes(k);
      if (!d && !l) return;
      const g = new THREE.Group(); g.position.set(x + .5, 0, y + .5); world.add(g);
      if (wall(x - 1, y) && wall(x + 1, y)) g.rotation.y = Math.PI / 2; // Durchgang von oben nach unten
      const color = d ? COL[id] : 'LM'.includes(k) ? '#ff8a5c' : COL['abc'['XYZ'.indexOf(k)]];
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
    // Portale
    gates = game.portals.map(p => {
      const c = p.id === '1' ? '#5fe8ff' : '#ffb45c', g = new THREE.Group(); g.position.set(p.x + .5, .03, p.y + .5); world.add(g);
      const flat = (geo, o) => { const m = mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, g); m.rotation.x = -Math.PI / 2; return m; };
      flat(new THREE.CircleGeometry(.42, 32), .35);
      const rings = [.42, .3, .18].map(q => flat(new THREE.RingGeometry(q - .05, q, 32, 1, 0, 5), 1));
      const beam = mesh(new THREE.CylinderGeometry(.4, .42, .8, 28, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }), 0, .4, 0, g); beam.renderOrder = 3;
      return rings;
    });
    // Van, wird durchsichtig, sobald jemand drinsteht
    const vx = Math.min(...game.van.map(v => v[0])) + 1, vz = game.start[1];
    van = Models.van(look3d.van); van.position.set(vx, 0, vz); world.add(van);
    van.traverse(o => { if (o.material) o.material.transparent = true; });
    // Sichere Zone markieren
    const zone = new THREE.MeshBasicMaterial({ color: '#f6efdc', transparent: true, opacity: .7 });
    for (const [w, d, x, z] of [[1.92, .05, 0, -.95], [1.92, .05, 0, .95], [.05, 1.92, -.95, 0], [.05, 1.92, .95, 0]])
      mesh(new THREE.PlaneGeometry(w, d), zone, vx + x, .015, vz + z).rotation.x = -Math.PI / 2;

    gems = game.loots.map(() => { const g = Models.loot(W3.loot); world.add(g); return g; });
    guards = game.guards.map(g => {
      const p = g.type === 'dog' ? Models.dog() : g.type === 'cam' ? Models.cam() : Models.person(g.type); p.torch = g.type === 'guard'; world.add(p);
      const q = label('?', '#ffd447', .75); world.add(q);
      const light = new THREE.PointLight('#ffdf80', g.type === 'dog' ? 0 : 2.2, 3.5); world.add(light);
      return { p, q, light, cone: fan(.03) };
    });
    ghosts = Array.from({ length: game.level.echoes * game.players.length }, (_, i) => {
      const p = Models.person('ghost', look3d), n = label(Math.floor(i / game.players.length) + 1, '#ffffff', .55); world.add(p, n);
      return { p, n, cone: fan(.022 + i * .002) };
    });
    you = Models.person('you', look3d); world.add(you);
    buddy = game.partner && Models.person('you', mate || look3d); if (buddy) { tag = label('2', '#ffd447', .6); world.add(buddy, tag); }
    trail = [1, 2, 3].map(() => { const p = Models.person('ghost', look3d); world.add(p); return p; });
    rings = Array.from({ length: 6 }, () => {
      const r = mesh(new THREE.RingGeometry(.95, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0, .06, 0);
      r.rotation.x = -Math.PI / 2; return r;
    });
    bang = label('!', '#ff5a3c', 1.1); world.add(bang);
    specks = Array.from({ length: 30 }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, map: speckMap() })); p.visible = false; world.add(p); return p; });
    speck = null;
  }

  // Teilchen der Spur
  let speck = null;
  function speckMap() {
    if (speck) return speck;
    const t = look3d.trail, c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.translate(32, 32); x.scale(26, 26); if (t.shape) drawSpeck(x, t.shape, t.c[0]);
    speck = new THREE.CanvasTexture(c); speck.colorSpace = THREE.SRGBColorSpace; return speck;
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

  const tone = new THREE.Color();
  function draw(s) {
    const dt = Math.min(.1, Math.max(0, s.clock - last)); last = s.clock;
    const ease = s.calm ? 1 : 1 - Math.exp(-dt * 14), moving = s.mode === 'run' || s.mode === 'rewind', hue = tone.set(s.echo);
    for (const p of plates) {
      const on = game.pressed[p.id];
      p.o.position.y += ((on ? .03 : .08) - p.o.position.y) * ease; p.m.emissiveIntensity = on ? .9 : .15;
    }
    for (const d of doors) d.slab.position.y += ((game.open(d.k) ? -WALL - .02 : 0) - d.slab.position.y) * ease;
    for (const l of lasers) l.beams.visible = game.laserOn(l.k);
    gates.forEach((g, n) => g.forEach((r, i) => r.rotation.z = s.calm ? i : s.clock * (i % 2 ? -2 : 1.5) + n));
    guards.forEach((o, i) => {
      const g = game.guards[i];
      Models.pose(o.p, g, moving && g.type !== 'cam' && g.mode !== 'look' && (g.def.path.length > 1 || g.mode !== 'patrol') && !(g.mode === 'hunt' && !g.route.length), s.clock, s.calm);
      o.cone.visible = o.light.visible = !g.off; if (o.p.lamp) o.p.lamp.emissiveIntensity = g.off ? 0 : 1.6;
      if (!g.off) aim(o.cone, g, g.k, g.alert ? '#ff4a2a' : g.type === 'dog' ? '#ffa04a' : g.type === 'boss' ? '#ffe9b0' : '#ffd447');
      o.light.position.set(g.x + Math.cos(g.f) * .9, .6, g.y + Math.sin(g.f) * .9);
      o.q.visible = g.mode === 'hunt' || g.mode === 'look'; o.q.position.set(g.x, 1.45, g.y);
    });
    ghosts.forEach((o, i) => {
      const e = game.ghosts[i]; o.p.visible = o.n.visible = !!e; o.cone.visible = !!e && !game.inVan(e);
      if (!e) return;
      Models.pose(o.p, e, moving && !e.still, s.clock, s.calm); o.p.tint(hue); o.n.position.set(e.x, 1.4, e.y);
      if (o.cone.visible) aim(o.cone, e, Game.ECHO, e.alert ? '#ff1f45' : s.echo);
    });
    let p = game.player;
    trail.forEach(t => t.visible = false);
    if (s.rewind) {
      const r = s.rewind.rec, at = Math.round((r.length - 1) * (1 - s.rewind.k));
      p = r[Math.max(0, at)];
      trail.forEach((t, i) => { t.visible = true; t.tint(hue); Models.pose(t, r[Math.min(r.length - 1, at + (i + 1) * 12)], false, s.clock, s.calm); });
    }
    Models.pose(you, p, s.walking, s.clock, s.calm);
    if (buddy) {
      const r = s.rewind?.rec2, b = r?.length ? r[Math.max(0, Math.round((r.length - 1) * (1 - s.rewind.k)))] : game.partner;
      Models.pose(buddy, b, s.mateWalking, s.clock, s.calm); tag.position.set(b.x, 1.6, b.y);
    }
    specks.forEach((o, i) => {
      const d = s.dust[i]; o.visible = !!d; if (!d) return;
      o.position.set(d.x, .15 + d.k * .55, d.y); o.scale.setScalar(.3 * (1 - d.k * .4)); o.material.opacity = 1 - d.k;
    });
    const inside = [p, ...(game.partner ? [game.partner] : []), ...game.ghosts].some(a => game.inVan(a));
    van.traverse(o => { if (o.material) { o.material.opacity += ((inside ? .28 : 1) - o.material.opacity) * ease; o.material.depthWrite = o.material.opacity > .9; } });
    gems.forEach((g, i) => {
      const l = game.loot[i]; g.visible = !l.done; g.rotation.set(-.65, s.calm ? .4 : s.clock * 1.6, 0);
      if (l.by === null) { g.position.set(l.x, .5 + (s.calm ? 0 : Math.sin(s.clock * 3) * .06), l.y); g.scale.setScalar(1.15); }
      else { const a = l.by ? game.actor(l.by) : p; g.position.set(a.x, 1.35, a.y); g.scale.setScalar(.75); }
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
    build(g, look, m = null) { if (g !== game || look !== look3d || m !== mate) { game = g; look3d = look; mate = m; buildWorld(); } fit(); },
    draw, near(v) { near = v; },
  };
}
