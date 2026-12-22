// Darstellung, Eingabe und Ton. Die Regeln stehen in engine.js.
{
  const $ = id => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d'), HZ = Game.HZ;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = { a: '#ffd447', b: '#5fe0d0', c: '#c9a0ff' };
  let save = {};
  try { save = JSON.parse(localStorage.getItem('echo-heist') || '{}') || {}; } catch {}
  save.best = save.best || {};
  const store = () => { try { localStorage.setItem('echo-heist', JSON.stringify(save)); } catch {} };

  let lvl = 0, game, mode = 'ready', T = 40, floor, fx = [], rewind = null, whistleNext = false, clock = 0, shake = 0;
  // mode: ready (wartet auf erste Eingabe), run, rewind, over

  // ---------- Ton ----------
  let ac = null;
  function tone(f0, f1, dur, type = 'sine', vol = .12, delay = 0) {
    if (save.mute || !ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  const SND = {
    whistle() { tone(1300, 2100, .16); tone(2100, 1500, .2, 'sine', .12, .17); },
    heard() { tone(420, 640, .12, 'square', .04, .15); },
    open() { tone(180, 320, .14, 'triangle', .16); }, close() { tone(300, 150, .14, 'triangle', .14); },
    loot() { [880, 1175, 1568].forEach((f, i) => tone(f, f, .16, 'triangle', .1, i * .07)); },
    deliver() { tone(660, 990, .2, 'triangle', .12); },
    won() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .3, 'triangle', .13, i * .11)); },
    caught() { tone(700, 180, .5, 'sawtooth', .08); }, laser() { tone(1500, 100, .4, 'sawtooth', .08); },
    paradox() { tone(200, 1400, .3, 'square', .05); tone(1400, 60, .5, 'square', .05, .3); },
    timeout() { tone(300, 200, .4, 'triangle', .14); },
    rewind() { tone(150, 1500, .6, 'sawtooth', .05); },
  };
  function wake() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {}
  }

  // ---------- Oberfläche ----------
  let toastT;
  function toast(s) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
  const sec = n => (n / HZ).toFixed(1).replace('.', ',') + ' s';
  function drawLevels() {
    $('levels').innerHTML = LEVELS.map((l, i) =>
      `<button ${i === lvl ? 'aria-current="true"' : ''} class="${save.best[l.name] ? 'done' : ''}" aria-label="Level ${i + 1}: ${l.name}${save.best[l.name] ? ', geschafft' : ''}">${i + 1}</button>`).join('');
    [...$('levels').children].forEach((b, i) => b.onclick = () => load(i));
  }
  function drawTracks() {
    const L = game.level, pc = n => (n / game.limit * 100) + '%';
    let h = '';
    for (let i = 0; i < L.echoes; i++) {
      const e = game.echoes[i];
      h += e ? `<div><span>Echo ${i + 1}</span><b><i style="width:${pc(e.length)}"></i></b><span>${sec(e.length)}</span></div>`
        : `<div class="free"><span>Echo ${i + 1}</span><b></b><span>frei</span></div>`;
    }
    $('tracks').innerHTML = h + '<div class="you"><span>Du</span><b><i id="bar"></i></b><span id="left"></span></div>';
    $('undo').disabled = !game.echoes.length;
    $('jump').disabled = game.echoes.length >= L.echoes;
    drawTime();
  }
  function drawTime() { $('bar').style.width = game.t / game.limit * 100 + '%'; $('left').textContent = sec(game.limit - game.t); }
  function panel(title, text, btns) {
    $('ptitle').textContent = title; $('ptext').textContent = text;
    $('pbtns').innerHTML = '';
    btns.forEach(([label, fn], i) => {
      const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (!i) b.className = 'hot';
      $('pbtns').append(b);
    });
    $('panel').hidden = false;
    primary = btns[0][1];
  }
  let primary = null;
  function load(i) {
    lvl = i; game = new Game(LEVELS[i]); $('toast').classList.remove('on');
    $('hint').textContent = `${i + 1}. ${LEVELS[i].name}: ${LEVELS[i].hint}`;
    drawLevels(); buildFloor(); fresh();
  }
  function fresh() {
    mode = 'ready'; fx = []; rewind = null; whistleNext = false; primary = null; acc = 0;
    $('panel').hidden = true; drawTracks();
    cv.focus({ preventScroll: true });
  }
  function restart() { if (mode === 'rewind') return; game.restart(); fresh(); }
  function undo() { if (mode === 'rewind' || !game.echoes.length) return; game.undo(); fresh(); toast('Letztes Echo gelöscht'); }
  function jump() {
    if (mode !== 'run') return;
    if (game.echoes.length >= game.level.echoes) return toast('Keine Echos mehr frei');
    startRewind();
  }
  function startRewind() {
    $('panel').hidden = true;
    SND.rewind(); mode = 'rewind';
    rewind = { rec: game.rec, k: 0 };
    if (calm) finishRewind();
  }
  function finishRewind() { game.commit(); fresh(); toast(`Echo ${game.echoes.length} läuft jetzt mit`); }
  function whistle() { if (mode === 'run' || mode === 'ready') { whistleNext = true; mode = 'run'; } }

  function over(s) {
    mode = 'over';
    if (s !== 'won' && !calm) shake = 14;
    const retry = ['Nochmal', restart], un = ['Letztes Echo löschen', undo];
    const fail = game.echoes.length ? [retry, un] : [retry];
    if (s === 'won') {
      const name = game.level.name, b = save.best[name], n = game.echoes.length;
      const better = !b || game.t < b; if (better) save.best[name] = game.t;
      store(); drawLevels();
      const last = lvl === LEVELS.length - 1;
      panel(last ? 'Der große Coup ist geglückt!' : 'Beute gesichert!',
        `${sec(game.t)} mit ${n} ${n === 1 ? 'Echo' : 'Echos'}. ` + (better ? 'Neue Bestzeit!' : `Bestzeit: ${sec(b)}.`),
        [last ? ['Von vorn', () => load(0)] : ['Nächstes Level', () => load(lvl + 1)], ['Nochmal', restart]]);
    } else if (s === 'timeout' && game.echoes.length < game.level.echoes) startRewind();
    else if (s === 'timeout') panel('Zeit um!', 'Alle Echos sind schon verbraucht.', fail);
    else if (s === 'paradox') panel('Zeitparadox!', 'Ein Echo hat dich gesehen.', fail);
    else if (s === 'laser') panel('Alarm!', 'Du bist in einen Laser gelaufen.', fail);
    else panel('Erwischt!', 'Eine Wache hat dich entdeckt.', fail);
  }

  // ---------- Eingabe ----------
  const keys = new Set(), stick = { dx: 0, dy: 0 };
  const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    wake();
    if (DIR[e.code]) { keys.add(e.code); e.preventDefault(); return; }
    const onBtn = e.target.closest?.('button');
    if (e.repeat || (onBtn && (e.code === 'Space' || e.code === 'Enter'))) return;
    // Buchstaben nach e.key, damit Z auf deutschen Tastaturen stimmt.
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); mode === 'over' ? primary?.() : whistle(); }
    else if (k === 'enter') { e.preventDefault(); mode === 'over' ? primary?.() : jump(); }
    else if (k === 'e') jump();
    else if (k === 'r') restart();
    else if (k === 'z') undo();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); stick.dx = stick.dy = 0; });
  addEventListener('pointerdown', wake);
  const bind = (id, fn) => $(id).addEventListener('click', e => { fn(); if (e.detail) $(id).blur(); });
  bind('jump', jump); bind('whistle', whistle); bind('again', restart); bind('undo', undo);
  const muteLabel = () => { $('mute').textContent = save.mute ? 'Ton aus' : 'Ton an'; $('mute').setAttribute('aria-pressed', !!save.mute); };
  bind('mute', () => { save.mute = !save.mute; store(); muteLabel(); });
  {
    const s = $('stick'), nub = s.firstElementChild;
    const set = e => {
      const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      nub.style.transform = `translate(${x * 38}px,${y * 38}px)`;
      if (l < .25) { stick.dx = stick.dy = 0; return; }
      // Fast gerade Richtungen einrasten lassen und immer volles Tempo laufen.
      const a = Math.atan2(y, x), q = Math.round(a / (Math.PI / 2)) * Math.PI / 2, b = Math.abs(a - q) < .35 ? q : a;
      stick.dx = Math.cos(b); stick.dy = Math.sin(b);
    };
    const off = () => { stick.dx = stick.dy = 0; nub.style.transform = ''; };
    s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); set(e); });
    s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) set(e); });
    s.addEventListener('pointerup', off); s.addEventListener('pointercancel', off);
  }
  function input() {
    let dx = stick.dx, dy = stick.dy;
    for (const k of keys) { dx += DIR[k][0]; dy += DIR[k][1]; }
    return { dx, dy };
  }

  // ---------- Grafik ----------
  function buildFloor() {
    const W = cv.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(W * dpr * 10 / 18);
    T = cv.width / 18;
    floor = document.createElement('canvas'); floor.width = cv.width; floor.height = cv.height;
    const c = floor.getContext('2d'), map = game.level.map, wall = (x, y) => (map[y] || '')[x] === '#' || !map[y];
    c.fillStyle = '#1b5358'; c.fillRect(0, 0, floor.width, floor.height);
    c.scale(T, T);
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k === '#') return;
      c.fillStyle = (x + y) % 2 ? '#1c565b' : '#205f63'; c.fillRect(x, y, 1.02, 1.02);
      if (wall(x, y - 1)) { c.fillStyle = 'rgba(4,20,24,.38)'; c.fillRect(x, y, 1.02, .3); }
      if (wall(x - 1, y)) { c.fillStyle = 'rgba(4,20,24,.22)'; c.fillRect(x, y, .16, 1.02); }
    }));
    map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k !== '#') return;
      c.fillStyle = '#0a2529'; c.fillRect(x, y, 1.02, 1.02);
      if (y < map.length - 1 && !wall(x, y + 1)) {
        c.fillStyle = '#3c8583'; c.fillRect(x, y + .62, 1.02, .4);
        c.fillStyle = '#7fc0b4'; c.fillRect(x, y + .6, 1.02, .06);
        // Gemälde an langen Wänden
        if ((x * 7 + y * 5) % 4 === 1) {
          c.fillStyle = '#e8c878'; c.fillRect(x + .2, y + .68, .6, .28);
          c.fillStyle = ['#c8553d', '#2d6a8a', '#e9dcc0'][(x + y) % 3]; c.fillRect(x + .25, y + .72, .5, .2);
          c.fillStyle = '#1a2f3a'; c.beginPath(); c.arc(x + .42, y + .92, .12, Math.PI, 0); c.fill();
        }
      }
    }));
    // Van
    const vx = Math.min(...game.van.map(v => v[0])), vy = Math.min(...game.van.map(v => v[1])), vh = Math.max(...game.van.map(v => v[1])) - vy + 1;
    c.fillStyle = '#e9dfc6'; c.beginPath(); c.roundRect(vx + .08, vy + .08, 1.84, vh - .16, .22); c.fill();
    c.fillStyle = '#c8553d'; c.fillRect(vx + .08, vy + vh / 2 - .13, 1.84, .26);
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
  const YOU = { body: '#f6efdc', head: '#fffaf0', dark: '#1b2a33', sack: '#c8553d' };
  const GHOST = { body: '#ff6fae', head: '#ffb3d3', dark: '#7a1745', sack: '#d63d83', alpha: .8 };
  const COP = { body: '#24407c', head: '#33559e', dark: '#142650', torch: 1 };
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
      if ('XYZ'.includes(k)) {
        const c = COL['abc'['XYZ'.indexOf(k)]];
        ctx.fillStyle = c; ctx.fillRect(x + .2, y - .04, .6, .14); ctx.fillRect(x + .2, y + .9, .6, .14);
        if (game.laserOn(k)) for (const o of [.32, .5, .68]) {
          ctx.fillStyle = 'rgba(255,60,60,.3)'; ctx.fillRect(x + o - .06, y + .1, .12, .8);
          ctx.fillStyle = '#ff5a4d'; ctx.fillRect(x + o - .02, y + .1, .04, .8);
        }
      }
    }));
    for (const g of game.guards) cone(g, Game.GUARD, g.alert ? '#ff5a3c' : '#ffd447', g.alert);
    const moving = mode === 'run' || mode === 'rewind';
    for (const e of game.ghosts) if (!game.inVan(e)) cone(e, Game.ECHO, e.alert ? '#ff2a4a' : '#ff6fae', e.alert);
    for (const l of game.loot) if (l.by === null) {
      dot(l.x, l.y + .06, .4, 'rgba(143,240,255,.18)'); gem(l.x, l.y + (calm ? 0 : Math.sin(clock * 3) * .05), 1.15);
    }
    game.ghosts.forEach((e, i) => { person(e, GHOST, moving && !e.still); text(i + 1, e.x, e.y - .56, .36, '#ffb3d3'); });
    for (const g of game.guards) {
      person(g, COP, moving);
      if (g.mode === 'hunt' || g.mode === 'look') text('?', g.x, g.y - .6, .55, '#ffd447');
    }
    const p = game.player, inp = input();
    if (rewind) {
      const at = r => r[Math.max(0, Math.round((r.length - 1) * (1 - rewind.k)))];
      for (let i = 5; i >= 0; i--) {
        const k = rewind.rec[Math.min(rewind.rec.length - 1, Math.round((rewind.rec.length - 1) * (1 - rewind.k)) + i * 8)];
        person(k, { ...GHOST, alpha: .7 - i * .11 });
      }
      person(at(rewind.rec), YOU);
    } else person(p, YOU, mode === 'run' && Math.hypot(inp.dx, inp.dy) > .1);
    for (const l of game.loot) if (l.by !== null && !l.done) {
      const a = l.by ? game.ghosts[l.by - 1] : p; gem(a.x + .3, a.y - .3, .7);
    }
    for (const f of fx) {
      ctx.globalAlpha = 1 - f.k; ctx.strokeStyle = f.c; ctx.lineWidth = .07;
      for (const o of [1, .7]) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r * f.k * o, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (mode === 'over' && game.by) text('!', game.by.x, game.by.y - .7, .9, '#ff5a3c');
    if (mode === 'ready') text('Lauf los, dann startet die Zeit', 9, 9.5, .5, '#f6efdc');
  }

  // ---------- Takt ----------
  let last = 0, acc = 0;
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; clock += dt;
    shake = Math.max(0, shake - dt * 40);
    fx = fx.filter(f => (f.k += dt / f.d) < 1);
    if (mode === 'rewind') { rewind.k += dt / .7; if (rewind.k >= 1) finishRewind(); }
    const i = input();
    if (mode === 'ready' && (i.dx || i.dy)) mode = 'run';
    if (mode === 'run') {
      acc += dt;
      while (acc >= 1 / HZ && mode === 'run') {
        acc -= 1 / HZ;
        const s = game.step({ ...i, whistle: whistleNext }); whistleNext = false;
        for (const e of game.events) {
          SND[e.type]?.();
          if (e.type === 'whistle') fx.push({ x: e.x, y: e.y, r: Game.GUARD.hear, k: 0, d: .8, c: '#f6efdc' });
          if (e.type === 'loot' || e.type === 'deliver') fx.push({ x: e.x, y: e.y, r: 1.4, k: 0, d: .5, c: '#8ff0ff' });
        }
        if (s !== 'run') over(s);
      }
      if ($('bar')) drawTime();
    }
    draw();
    requestAnimationFrame(frame);
  }
  const sized = new ResizeObserver(() => { if (game && cv.clientWidth) { buildFloor(); draw(); } });

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ lvl }));
  const start = d => {
    muteLabel(); load(LEVELS[d?.lvl] ? d.lvl : 0);
    sized.observe(cv); requestAnimationFrame(frame);
  };
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
