// Alle 3D-Modelle: Figuren, Hüte, Vans, Beute. Blick nach +x, Füße auf Höhe 0, eine Kachel ist eine Einheit.
const Models = (() => {
  if (typeof THREE === 'undefined') return null;
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n = 22) => new THREE.CylinderGeometry(a, b, h, n);
  const ball = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
  function mesh(geo, m, x, y, z, parent) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = !m.transparent; parent.add(o); return o;
  }
  function dispose(o) {
    o.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  }
  // Hüte sitzen auf einem Kopf mit Radius .17 in Höhe .8.
  function hat(id, [a, b], M, g) {
    const add = (geo, c, x, y, z = 0, o) => mesh(geo, M(c, o), x, y, z, g);
    const brim = (r, y, c) => add(cyl(r, r, .025, 28), c, 0, y);
    if (id === 'muetze') {
      add(new THREE.SphereGeometry(.18, 22, 10, 0, 7, 0, 1.25), a, 0, .83);
      add(new THREE.TorusGeometry(.17, .028, 8, 24), a, 0, .885).rotation.x = Math.PI / 2; add(ball(.045), '#fff3e0', 0, 1.03);
    } else if (id === 'party') { add(new THREE.ConeGeometry(.14, .34, 20), a, 0, 1.08); add(ball(.05), b, 0, 1.26); add(new THREE.TorusGeometry(.13, .02, 8, 20), b, 0, .93).rotation.x = Math.PI / 2; }
    else if (id === 'koch') { add(cyl(.15, .15, .14), a, 0, .97); for (let i = 0; i < 5; i++) add(ball(.1), a, Math.cos(i * 1.257) * .09, 1.09, Math.sin(i * 1.257) * .09); add(ball(.11), a, 0, 1.14); }
    else if (id === 'zylinder') { brim(.27, .92, a); add(cyl(.17, .155, .3), a, 0, 1.07); add(cyl(.163, .16, .06), b, 0, .96); }
    else if (id === 'cowboy') { const r = brim(.34, .93, a); r.scale.set(1.05, 1, .8); for (const k of [-1, 1]) { const w = add(box(.44, .02, .1), a, 0, .965, .26 * k); w.rotation.x = -.7 * k; } add(cyl(.12, .17, .2), a, 0, 1.03); add(cyl(.172, .175, .045), b, 0, .96); }
    else if (id === 'fedora') { const r = brim(.28, .92, a); r.scale.x = 1.15; add(cyl(.13, .175, .17), a, 0, 1.01); add(cyl(.172, .178, .05), b, 0, .95); }
    else if (id === 'wikinger') {
      add(new THREE.SphereGeometry(.19, 22, 10, 0, 7, 0, 1.4), a, 0, .84, 0, { metalness: .4, roughness: .35 });
      for (const k of [-1, 1]) { const h = add(new THREE.ConeGeometry(.055, .26, 12), b, 0, 1.03, .24 * k); h.rotation.x = .45 * k; }
    } else if (id === 'schein') add(new THREE.TorusGeometry(.17, .025, 10, 32), a, 0, 1.14, 0, { emissive: a, emissiveIntensity: 1.2 }).rotation.x = Math.PI / 2;
    else if (id === 'krone') {
      const o = { metalness: .35, roughness: .3, emissive: a, emissiveIntensity: .2 };
      add(cyl(.18, .165, .09), a, 0, .95, 0, o);
      for (let i = 0; i < 6; i++) { const w = i * Math.PI / 3; add(new THREE.ConeGeometry(.05, .13, 8), a, Math.cos(w) * .14, 1.05, Math.sin(w) * .14, o); add(ball(.024, 8, 8), b, Math.cos(w) * .18, .95, Math.sin(w) * .18); }
    } else if (id === 'astro') {
      mesh(ball(.27, 26, 20), mat(b, { transparent: true, opacity: .28, roughness: .05, depthWrite: false }), 0, .82, 0, g);
      add(new THREE.TorusGeometry(.2, .045, 10, 28), a, 0, .63).rotation.x = Math.PI / 2; add(box(.1, .22, .2), a, -.25, .72);
    }
  }
  const FOES = {
    guard: { body: '#2b4c94', skin: '#e6b48c', dark: '#142650' },
    boss: { body: '#23232b', skin: '#e6b48c', dark: '#101015' },
  };
  // kind: you, ghost, guard oder boss. look: Aussehen aus Meta.look().
  function person(kind, look) {
    const g = new THREE.Group(), foe = FOES[kind], gh = kind === 'ghost', suit = look?.suit, tinted = [];
    const M = (c, o = {}) => {
      if (!gh) return mat(c, o);
      const m = mat(c, { transparent: true, opacity: .74, emissiveIntensity: .3 }); m.userData.base = new THREE.Color(c); tinted.push(m); return m;
    };
    const metal = suit?.metal ? { metalness: .45, roughness: .3, emissive: suit.c[0], emissiveIntensity: .15 } : {};
    const body = foe ? foe.body : suit.c[0], dark = foe ? foe.dark : suit.c[1], skin = foe ? foe.skin : '#f0c39a';
    g.legs = [-1, 1].map(k => {
      const leg = new THREE.Group(); leg.position.set(0, .24, .1 * k); g.add(leg);
      mesh(new THREE.CapsuleGeometry(.065, .14, 3, 10), M(dark), 0, -.1, 0, leg);
      mesh(ball(.08, 12, 8), M(dark), .04, -.19, 0, leg).scale.set(1.3, .6, .9);
      return leg;
    });
    mesh(new THREE.CapsuleGeometry(.17, .18, 6, 18), M(body, metal), 0, .43, 0, g);
    g.arms = [-1, 1].map(k => {
      const arm = new THREE.Group(); arm.position.set(0, .55, .19 * k); g.add(arm);
      mesh(new THREE.CapsuleGeometry(.05, .16, 3, 10), M(body, metal), .02, -.1, 0, arm);
      mesh(ball(.055, 10, 8), M(skin), .03, -.22, 0, arm);
      return arm;
    });
    mesh(ball(.17, 22, 16), M(skin), 0, .8, 0, g);
    for (const k of [-1, 1]) mesh(ball(.032, 8, 8), foe ? mat('#1b1b22') : mat('#ffffff'), .162, .81, .065 * k, g);
    if (kind === 'guard') {
      mesh(cyl(.2, .17, .1), M('#1c3570'), 0, .94, 0, g); mesh(cyl(.15, .15, .025), M('#0d1a38'), .1, .885, 0, g);
      mesh(ball(.035, 10, 8), M('#ffd447'), .18, .95, 0, g); mesh(box(.02, .07, .07), M('#ffd447'), .165, .52, -.07, g);
      g.arms[1].rotation.z = 1.35;
      mesh(cyl(.05, .035, .2, 12), M('#22262b'), .12, -.24, 0, g.arms[1]).rotation.z = -.2;
      mesh(ball(.05, 10, 8), mat('#fff6c8', { emissive: '#ffe58a', emissiveIntensity: 2 }), .14, -.35, 0, g.arms[1]);
    } else if (kind === 'boss') {
      hat('fedora', ['#f1ece0', '#c22f45'], M, g);
      mesh(box(.03, .2, .13), M('#ffffff'), .16, .5, 0, g); mesh(box(.035, .18, .045), M('#c22f45'), .168, .49, 0, g);
      mesh(cyl(.018, .018, .14, 8), M('#7a4a22'), .22, .74, .04, g).rotation.z = Math.PI / 2;
      mesh(ball(.024, 8, 8), mat('#ff6a2a', { emissive: '#ff5a1a', emissiveIntensity: 2 }), .295, .74, .04, g);
      mesh(new THREE.TorusGeometry(.13, .018, 8, 20), M('#ffc93c', { metalness: .4 }), .04, .62, 0, g).rotation.x = 1.3;
      g.scale.setScalar(1.22);
    } else {
      mesh(cyl(.176, .176, .08), M(dark), 0, .81, 0, g);
      mesh(ball(.12), M('#b98a4a'), -.21, .5, 0, g).scale.set(1, 1.25, 1.2);
      if (suit.stripes) for (const y of [.32, .42, .52]) mesh(cyl(.176, .176, .04), M(suit.c[1]), 0, y, 0, g);
      if (suit.shirt) { mesh(box(.03, .2, .12), M(suit.shirt), .155, .5, 0, g); mesh(box(.04, .04, .09), M('#c22f45'), .165, .58, 0, g); }
      if (suit.cape) { const c = mesh(box(.03, .42, .36), M(suit.cape), -.33, .4, 0, g); c.rotation.z = -.22; mesh(cyl(.176, .176, .04), M('#ffc93c'), 0, .36, 0, g); }
      hat(look.hat.id, look.hat.c, M, g);
    }
    g.tint = c => { for (const m of tinted) { m.color.copy(m.userData.base).lerp(c, .72); m.emissive.copy(c); } };
    return g;
  }
  function dog() {
    const g = new THREE.Group(), a = mat('#3a2a24'), b = mat('#b5713a');
    mesh(new THREE.CapsuleGeometry(.14, .3, 5, 14), a, -.04, .3, 0, g).rotation.z = Math.PI / 2;
    mesh(ball(.13), a, .28, .43, 0, g); mesh(box(.15, .09, .11), b, .4, .4, 0, g); mesh(ball(.03, 8, 8), mat('#111'), .48, .43, 0, g);
    for (const k of [-1, 1]) { mesh(new THREE.ConeGeometry(.05, .14, 8), a, .25, .57, .08 * k, g); mesh(ball(.024, 8, 8), mat('#ffd447', { emissive: '#ffd447' }), .385, .47, .06 * k, g); }
    mesh(new THREE.TorusGeometry(.12, .025, 8, 20), mat('#d2323c'), .19, .37, 0, g).rotation.y = 1.2;
    g.legs = [[.15, -.09], [.15, .09], [-.2, .09], [-.2, -.09]].map(([x, z]) => {
      const l = new THREE.Group(); l.position.set(x, .22, z); g.add(l); mesh(cyl(.04, .035, .22, 10), b, 0, -.11, 0, l); return l;
    });
    g.tail = mesh(cyl(.02, .035, .24, 8), a, -.32, .42, 0, g); g.tail.rotation.z = .9;
    return g;
  }
  function cam() {
    const g = new THREE.Group();
    mesh(box(.34, .17, .19), mat('#e9edf0'), .06, .95, 0, g); mesh(cyl(.075, .075, .08, 18), mat('#14181b'), .26, .95, 0, g).rotation.z = Math.PI / 2;
    mesh(cyl(.03, .03, .16, 10), mat('#6c777d'), -.02, .82, 0, g);
    g.lamp = mat('#ff3b30', { emissive: '#ff2a1a', emissiveIntensity: 1.6 }); mesh(ball(.035, 10, 8), g.lamp, .02, 1.06, .05, g);
    return g;
  }
  function pose(g, p, walking, clock, calm) {
    g.position.set(p.x, 0, p.y); g.rotation.y = -p.f;
    if (!g.legs) return;
    const w = walking && !calm ? Math.sin(clock * (g.tail ? 17 : 13)) : 0;
    g.legs.forEach((l, i) => l.rotation.z = (i % 2 ? -w : w) * .7);
    if (g.tail) g.tail.rotation.y = calm ? 0 : Math.sin(clock * 6) * .5;
    if (g.arms) { g.arms[0].rotation.z = -w * .6; if (!g.torch) g.arms[1].rotation.z = w * .6; }
    g.position.y = Math.abs(w) * .04;
  }
  function van(v) {
    const g = new THREE.Group(), [a, b] = v.c, V = (geo, color, x, y, z, o) => mesh(geo, mat(color, o), x, y, z, g);
    V(box(1.36, .62, 1.7), a, 0, .5, -.05); V(box(1.24, .3, 1.35), a, 0, .94, -.12);
    V(box(1.38, .14, 1.72), b, 0, .46, -.05); V(box(1.12, .24, .04), '#17343c', 0, .94, .57, { roughness: .2 });
    for (const s of [-1, 1]) {
      V(box(.03, .2, .9), '#17343c', .63 * s, .95, -.1, { roughness: .2 });
      V(box(.22, .12, .04), '#ffe58a', .46 * s, .34, .81, { emissive: '#ffd447', emissiveIntensity: 1 });
      for (const z of [-.55, .5]) V(cyl(.19, .19, .14, 20), '#14181b', .64 * s, .19, z).rotation.z = Math.PI / 2;
    }
    if (v.top === 'eis') { V(new THREE.ConeGeometry(.13, .34, 16), '#d99a55', 0, 1.26, -.3).rotation.x = Math.PI; V(ball(.17), '#fff4f8', 0, 1.5, -.3); V(ball(.05), '#d2323c', 0, 1.68, -.3); }
    if (v.top === 'taxi') V(box(.44, .16, .2), '#fff6c8', 0, 1.18, .1, { emissive: '#ffe58a', emissiveIntensity: .8 });
    if (v.top === 'blaulicht') for (const s of [-1, 1]) V(box(.3, .11, .16), s < 0 ? '#2f7bff' : '#ff3b30', .2 * s, 1.15, .1, { emissive: s < 0 ? '#2f7bff' : '#ff3b30', emissiveIntensity: 1.2 });
    return g;
  }
  function loot(kind) {
    const g = new THREE.Group();
    if (kind === 'gem') {
      const m = mat('#7fe9ff', { roughness: .1, metalness: .15, flatShading: true, emissive: '#27a9cc', emissiveIntensity: .7 });
      mesh(cyl(.13, .24, .11, 8), m, 0, .055, 0, g); mesh(new THREE.ConeGeometry(.24, .28, 8), m, 0, -.14, 0, g).rotation.x = Math.PI;
    } else if (kind === 'gold') {
      const m = mat('#ffc93c', { roughness: .25, metalness: .35, emissive: '#b87a10', emissiveIntensity: .45 });
      for (const [x, y, r] of [[-.12, -.09, 0], [.12, -.09, 0], [0, .06, 0]]) { const o = mesh(cyl(.09, .14, .14, 4), m, x, y, 0, g); o.rotation.y = Math.PI / 4; o.scale.z = 1.7; o.rotation.set(0, 0, 0); o.geometry.rotateY(Math.PI / 4); }
    } else if (kind === 'case') {
      mesh(box(.46, .32, .15), mat('#8a4f28', { emissive: '#5a2a10', emissiveIntensity: .35 }), 0, 0, 0, g);
      for (const x of [-.14, .14]) mesh(box(.05, .33, .16), mat('#ffc93c', { emissive: '#b87a10', emissiveIntensity: .4 }), x, 0, 0, g);
      mesh(new THREE.TorusGeometry(.08, .02, 8, 16, Math.PI), mat('#2a1a10'), 0, .16, 0, g); mesh(box(.3, .05, .1), mat('#6fcf7a'), 0, .17, 0, g);
    } else {
      mesh(new THREE.IcosahedronGeometry(.15, 0), mat('#8dffb0', { flatShading: true, emissive: '#2fe07a', emissiveIntensity: 1 }), 0, 0, 0, g);
      for (const r of [0, 1.05, 2.1]) mesh(new THREE.TorusGeometry(.25, .013, 8, 36), mat('#eef6ff', { emissive: '#9fe6ff', emissiveIntensity: .5 }), 0, 0, 0, g).rotation.set(1.2, r, 0);
    }
    return g;
  }
  function lights(scene) { scene.add(new THREE.HemisphereLight('#dfeef0', '#2a3a40', 1.9)); }
  return { mat, box, cyl, ball, mesh, dispose, person, dog, cam, pose, van, loot, lights };
})();

// Drehbare Vorschau im Shop.
function Preview3D(cv) {
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 30);
  Models.lights(scene);
  const sun = new THREE.DirectionalLight('#fff1d2', 2.2); sun.position.set(2, 5, 5); scene.add(sun);
  let stage = null, ghost, you, van;
  return {
    set(look) {
      if (stage) { scene.remove(stage); Models.dispose(stage); }
      stage = new THREE.Group(); scene.add(stage);
      Models.mesh(Models.cyl(1.9, 1.9, .08, 48), Models.mat('#2f6d70'), .1, -.04, -.2, stage);
      you = Models.person('you', look); you.position.set(.2, 0, .55); you.scale.setScalar(1.25);
      ghost = Models.person('ghost', look); ghost.position.set(1.1, 0, .05);
      van = Models.van(look.van); van.position.set(-.75, 0, -.55); van.scale.setScalar(.85);
      stage.add(you, ghost, van);
    },
    draw(clock, color, calm) {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !stage) return;
      const d = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { r.setPixelRatio(d); r.setSize(w, h, false); }
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const far = Math.max(5, 6.9 / camera.aspect); camera.position.set(0, far * .36, far); camera.lookAt(.05, .5, 0);
      you.rotation.y = -1.45 + (calm ? 0 : Math.sin(clock * .8) * 1.3); ghost.rotation.y = -1.1; van.rotation.y = .35;
      ghost.tint(new THREE.Color(color)); r.render(scene, camera);
    },
  };
}
