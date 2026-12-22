// Teilchen für Spuren, Größe etwa von -1 bis 1. Auch die 3D-Ansicht nutzt das.
function drawSpeck(x, shape, color) {
  x.fillStyle = x.strokeStyle = color; x.lineWidth = .22; x.beginPath();
  if (shape === 'star') for (let i = 0; i < 8; i++) { const r = i % 2 ? .35 : 1, a = i * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  else if (shape === 'heart') { x.moveTo(0, .9); x.bezierCurveTo(-1.5, -.2, -.7, -1.2, 0, -.4); x.bezierCurveTo(.7, -1.2, 1.5, -.2, 0, .9); }
  else x.arc(0, 0, .75, 0, 7);
  if (shape === 'ring') { x.stroke(); return; }
  x.fill();
  if (shape === 'coin') { x.fillStyle = '#a86a0c'; x.fillRect(-.12, -.4, .24, .8); }
}

// Ansicht von oben, gezeichnet mit Canvas 2D. Kennt keine Regeln, zeigt nur den Spielstand.
function View2D(cv) {
  const ctx = cv.getContext('2d'), COL = { a: '#ffd447', b: '#5fe0d0', c: '#c9a0ff' };
  // Ältere Browser (z. B. Safari vor 16) kennen roundRect nicht.
  CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h) { this.rect(x, y, w, h); };
  let T = 40, floor, game, look, mate, mateWalking, W, echo, dust, clock, calm, mode, shake, rewind, fx, walking;
  function buildFloor() {
    const wide = cv.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(wide * dpr); cv.height = Math.round(wide * dpr * 10 / 18);
    T = cv.width / 18;
    floor = document.createElement('canvas'); floor.width = cv.width; floor.height = cv.height;
    const c = floor.getContext('2d'), map = game.level.map, wall = (x, y) => (map[y] || '')[x] === '#' || !map[y];
    c.fillStyle = W.floor[0]; c.fillRect(0, 0, floor.width, floor.height);
    c.scale(T, T);
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k === '#') return;
      c.fillStyle = W.floor[(x + y) % 2]; c.fillRect(x, y, 1.02, 1.02);
      if (wall(x, y - 1)) { c.fillStyle = 'rgba(4,20,24,.38)'; c.fillRect(x, y, 1.02, .3); }
      if (wall(x - 1, y)) { c.fillStyle = 'rgba(4,20,24,.22)'; c.fillRect(x, y, .16, 1.02); }
    }));
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k !== '#') return;
      c.fillStyle = W.ui[1]; c.fillRect(x, y, 1.02, 1.02);
      if (y < map.length - 1 && !wall(x, y + 1)) {
        c.fillStyle = W.wall; c.fillRect(x, y + .62, 1.02, .4);
        c.fillStyle = W.trim; c.fillRect(x, y + .6, 1.02, .06);
        // Gemälde an langen Wänden
        if (W.decor === 'art' && (x * 7 + y * 5) % 4 === 1) {
          c.fillStyle = '#e8c878'; c.fillRect(x + .2, y + .68, .6, .28);
          c.fillStyle = ['#c8553d', '#2d6a8a', '#e9dcc0'][(x + y) % 3]; c.fillRect(x + .25, y + .72, .5, .2);
          c.fillStyle = '#1a2f3a'; c.beginPath(); c.arc(x + .42, y + .92, .12, Math.PI, 0); c.fill();
        }
      }
    }));
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k !== 'T') return;
      c.fillStyle = W.top; c.beginPath(); c.roundRect(x + .02, y + .02, .96, .96, .12); c.fill();
      c.fillStyle = W.wall; c.beginPath(); c.roundRect(x + .1, y + .08, .8, .74, .08); c.fill();
      c.fillStyle = W.trim; c.fillRect(x + .2, y + .4, .6, .07);
    }));
    for (const p of game.portals) for (const [q, o] of [[.44, .35], [.32, .5], [.18, 1]]) {
      c.globalAlpha = o; c.fillStyle = p.id === '1' ? '#5fe8ff' : '#ffb45c'; c.beginPath(); c.arc(p.x + .5, p.y + .5, q, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // Van
    const vx = Math.min(...game.van.map(v => v[0])), vy = Math.min(...game.van.map(v => v[1])), vh = Math.max(...game.van.map(v => v[1])) - vy + 1;
    c.fillStyle = look.van.c[0]; c.beginPath(); c.roundRect(vx + .08, vy + .08, 1.84, vh - .16, .22); c.fill();
    c.fillStyle = look.van.c[1]; c.fillRect(vx + .08, vy + vh / 2 - .13, 1.84, .26);
    c.fillStyle = '#17343c'; c.beginPath(); c.roundRect(vx + .22, vy + .24, 1.56, .34, .08); c.fill();
    c.fillStyle = '#ffd447'; c.fillRect(vx + .2, vy + .1, .3, .1); c.fillRect(vx + 1.5, vy + .1, .3, .1);
  }
  function cone(v, k, color, alarm) {
    const n = 26;
    const g = ctx.createRadialGradient(v.x, v.y, .2, v.x, v.y, k.range);
    g.addColorStop(0, color + (alarm ? 'dd' : '99')); g.addColorStop(1, color + '18');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(v.x, v.y);
    for (let i = 0; i <= n; i++) {
      const a = v.f - k.half + 2 * k.half * i / n, d = game.ray(v.x, v.y, a, k.range);
      ctx.lineTo(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d);
    }
    ctx.fill();
  }
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  function person(p, look, walking) {
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.globalAlpha = look.alpha || 1;
    ctx.fillStyle = 'rgba(3,16,20,.4)'; ctx.beginPath(); ctx.ellipse(.07, .12, .33, .28, 0, 0, 7); ctx.fill();
    ctx.rotate(p.f);
    const s = walking && !calm ? Math.sin(clock * 14) * .14 : 0;
    ctx.fillStyle = look.dark;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * k, .17 * k, .15, .08, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = look.body; ctx.beginPath(); ctx.ellipse(0, 0, .2, .32, 0, 0, 7); ctx.fill();
    if (look.torch) { ctx.fillStyle = '#222'; ctx.fillRect(.12, .2, .26, .09); dot(.4, .245, .07, '#fff6c8'); }
    else { ctx.fillStyle = look.sack; ctx.beginPath(); ctx.ellipse(-.2, 0, .15, .19, 0, 0, 7); ctx.fill(); }
    dot(.03, 0, .2, look.head);
    if (look.torch) { ctx.fillStyle = look.dark; ctx.beginPath(); ctx.ellipse(.2, 0, .08, .16, 0, 0, 7); ctx.fill(); dot(.03, 0, .07, '#ffd447'); }
    else { // Maske mit Augen
      ctx.fillStyle = look.dark; ctx.beginPath(); ctx.roundRect(.07, -.18, .12, .36, .05); ctx.fill();
      dot(.14, -.08, .035, '#fff'); dot(.14, .08, .035, '#fff');
    }
    ctx.restore();
  }
  const you = (l = look) => ({ body: l.suit.c[0], head: l.hat.c[0], dark: '#1b2a33', sack: l.suit.c[1] });
  const ghost = () => ({ body: echo, head: '#ffffff', dark: '#3a2540', sack: echo, alpha: .75 });
  const FOE = { guard: 0, boss: { body: '#23232b', head: '#f1ece0', dark: '#101015', sack: '#23232b' }, dog: { body: '#3a2a24', head: '#b5713a', dark: '#241814', sack: '#3a2a24' } };
  const COP = { body: '#24407c', head: '#33559e', dark: '#142650', torch: 1 };
  function loot(x, y, s) {
    if (W.loot === 'gem') return gem(x, y, s);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const b = (c, ...r) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(...r); ctx.fill(); };
    if (W.loot === 'gold') { b('#d99a1c', -.28, 0, .27, .18, .03); b('#d99a1c', .01, 0, .27, .18, .03); b('#ffd95c', -.14, -.17, .28, .18, .03); }
    else if (W.loot === 'case') { b('#2a1a10', -.1, -.24, .2, .12, .04); b('#a8642f', -.27, -.17, .54, .36, .05); b('#ffc93c', -.18, -.17, .06, .36, 0); b('#ffc93c', .12, -.17, .06, .36, 0); }
    else { dot(0, 0, .27, 'rgba(159,230,255,.45)'); dot(0, 0, .15, '#8dffb0'); }
    ctx.restore();
  }
  function gem(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const poly = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(q => ctx.lineTo(...q)); ctx.fill(); };
    poly('#8ff0ff', [-.3, -.08], [-.16, -.24], [.16, -.24], [.3, -.08], [0, .28]);
    poly('#e6fdff', [-.3, -.08], [-.16, -.24], [0, -.08]); poly('#4cc3e0', [.3, -.08], [0, .28], [.1, -.08]);
    poly('#ffffff', [-.1, -.08], [.1, -.08], [0, .28]);
    ctx.restore();
  }
  function text(s, x, y, size, c) {
    ctx.font = `800 ${size}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * .22; ctx.lineJoin = 'round'; ctx.strokeStyle = '#07191d'; ctx.strokeText(s, x, y);
    ctx.fillStyle = c; ctx.fillText(s, x, y);
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(floor, 0, 0);
    ctx.setTransform(T, 0, 0, T, shake ? Math.sin(clock * 90) * shake * T / 400 : 0, 0);
    const map = game.level.map;
    for (const p of game.plates) {
      const on = game.pressed[p.id];
      ctx.fillStyle = '#0a2529'; ctx.beginPath(); ctx.roundRect(p.x + .08, p.y + .08, .84, .84, .14); ctx.fill();
      ctx.fillStyle = COL[p.id]; ctx.globalAlpha = on ? 1 : .6;
      ctx.beginPath(); ctx.roundRect(p.x + .15, p.y + (on ? .17 : .12), .7, .7, .1); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#0a2529'; ctx.beginPath(); ctx.roundRect(p.x + .3, p.y + (on ? .32 : .27), .4, .4, .06); ctx.fill();
    }
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if ('ABC'.includes(k)) {
        const c = COL[k.toLowerCase()], op = game.open(k), h = op ? .1 : .5;
        for (const [yy, hh] of [[y, h], [y + 1 - h, h]]) {
          ctx.fillStyle = '#0a2529'; ctx.fillRect(x + .16, yy, .68, hh);
          ctx.fillStyle = c; ctx.fillRect(x + .26, yy + .03, .48, Math.max(.03, hh - .06));
        }
        if (!op) { ctx.fillStyle = '#0a2529'; ctx.fillRect(x + .26, y + .47, .48, .06); }
      }
      if ('XYZLM'.includes(k)) {
        const c = 'LM'.includes(k) ? '#ff8a5c' : COL['abc'['XYZ'.indexOf(k)]];
        ctx.fillStyle = c; ctx.fillRect(x + .2, y - .04, .6, .14); ctx.fillRect(x + .2, y + .9, .6, .14);
        if (game.laserOn(k)) for (const o of [.32, .5, .68]) {
          ctx.fillStyle = 'rgba(255,60,60,.3)'; ctx.fillRect(x + o - .06, y + .1, .12, .8);
          ctx.fillStyle = '#ff5a4d'; ctx.fillRect(x + o - .02, y + .1, .04, .8);
        }
      }
    }));
    for (const g of game.guards) if (!g.off) cone(g, g.k, g.alert ? '#ff5a3c' : '#ffd447', g.alert);
    const moving = mode === 'run' || mode === 'rewind';
    for (const e of game.ghosts) if (!game.inVan(e)) cone(e, Game.ECHO, e.alert ? '#ff2a4a' : echo, e.alert);
    for (const l of game.loot) if (l.by === null) {
      dot(l.x, l.y + .06, .4, 'rgba(143,240,255,.18)'); loot(l.x, l.y + (calm ? 0 : Math.sin(clock * 3) * .05), 1.15);
    }
    game.ghosts.forEach((e, i) => { person(e, ghost(), moving && !e.still); text(Math.floor(i / game.players.length) + 1, e.x, e.y - .56, .36, '#ffffff'); });
    for (const g of game.guards) {
      if (g.type === 'cam') { ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.f); ctx.fillStyle = '#e9edf0'; ctx.fillRect(-.12, -.12, .32, .24); ctx.fillStyle = '#14181b'; ctx.fillRect(.18, -.08, .08, .16); ctx.restore(); dot(g.x, g.y, .05, g.off ? '#555' : '#ff3b30'); continue; }
      person(g, FOE[g.type] || COP, moving);
      if (g.mode === 'hunt' || g.mode === 'look') text('?', g.x, g.y - .6, .55, '#ffd447');
    }
    const p = game.player;
    if (game.partner) {
      const r = rewind?.rec2, b = r?.length ? r[Math.max(0, Math.round((r.length - 1) * (1 - rewind.k)))] : game.partner;
      person(b, you(mate || look), mateWalking); text('2', b.x, b.y - .58, .42, '#ffd447');
    }
    if (rewind) {
      const at = r => r[Math.max(0, Math.round((r.length - 1) * (1 - rewind.k)))];
      for (let i = 5; i >= 0; i--) {
        const k = rewind.rec[Math.min(rewind.rec.length - 1, Math.round((rewind.rec.length - 1) * (1 - rewind.k)) + i * 8)];
        person(k, { ...ghost(), alpha: .7 - i * .11 });
      }
      person(at(rewind.rec), you());
    } else person(p, you(), walking);
    for (const l of game.loot) if (l.by !== null && !l.done) {
      const a = l.by ? game.actor(l.by) : p; loot(a.x + .3, a.y - .3, .7);
    }
    for (const d of dust) { ctx.save(); ctx.globalAlpha = 1 - d.k; ctx.translate(d.x, d.y - d.k * .3); ctx.scale(.13, .13); drawSpeck(ctx, look.trail.shape, look.trail.c[0]); ctx.restore(); }
    for (const f of fx) {
      ctx.globalAlpha = 1 - f.k; ctx.strokeStyle = f.c; ctx.lineWidth = .07;
      for (const o of [1, .7]) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r * f.k * o, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (mode === 'over' && game.by) text('!', game.by.x, game.by.y - .7, .9, '#ff5a3c');
  }
  return {
    build(g, l, m = null) { game = g; look = l; mate = m; W = WORLDS[g.level.world]; buildFloor(); },
    draw(s) { ({ clock, calm, mode, shake, rewind, fx, walking, mateWalking, echo, dust } = s); draw(); },
  };
}
