// Ablauf, Eingabe und Ton. Regeln: engine.js, Grafik: view3d.js und view2d.js.
const VERSION = '3';
if (document.querySelector('meta[name=version]')?.content !== VERSION) {
  // Der Browser hat eine alte Seite mit neuen Skripten gemischt: einmal frisch laden.
  let tried = true;
  try { tried = sessionStorage.getItem('echo-heist-v') === VERSION; sessionStorage.setItem('echo-heist-v', VERSION); } catch {}
  if (!tried) fetch(location.href, { cache: 'reload' }).finally(() => location.reload());
} else {
  const $ = id => document.getElementById(id);
  const HZ = Game.HZ;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let save = {};
  try { save = JSON.parse(localStorage.getItem('echo-heist') || '{}') || {}; } catch {}
  save.best = save.best || {};
  const store = () => { try { localStorage.setItem('echo-heist', JSON.stringify(save)); } catch {} };

  let lvl = 0, game, mode = 'ready', fx = [], rewind = null, whistleNext = false, clock = 0, shake = 0;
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
    drop() { tone(500, 250, .15, 'triangle', .1); },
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
    drawLevels(); view.build(game); fresh();
  }
  function fresh() {
    mode = 'ready'; fx = []; rewind = null; whistleNext = false; primary = null; acc = 0;
    $('panel').hidden = true; drawTracks();
    $('ready').hidden = false;
    $('stage').focus({ preventScroll: true });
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
    else if (k === 'c') toggleCam();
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

  // ---------- Ansicht ----------
  const views = {};
  let view, kind, no3d = false;
  function drop3D(why) {
    if (no3d) return;
    console.warn('3D nicht möglich, nutze 2D.', why);
    no3d = true; setView('2d');
  }
  function setView(k) {
    if (k === '3d' && !views['3d']) {
      try { views['3d'] = View3D($('view3d'), drop3D); } catch (e) { console.warn('Kein WebGL, nutze 2D.', e); k = '2d'; no3d = true; }
    }
    if (k === '2d') views['2d'] ||= View2D($('view2d'));
    kind = k; view = views[k];
    $('view3d').hidden = k !== '3d'; $('view2d').hidden = k !== '2d';
    $('mode').textContent = k === '3d' ? '2D-Ansicht' : '3D-Ansicht';
    $('mode').hidden = no3d; $('cam').hidden = k !== '3d';
    camLabel();
    if (!game) return;
    try { view.build(game); } catch (e) { if (k !== '3d') throw e; drop3D(e); }
  }
  const camLabel = () => { views['3d']?.near(!!save.near); $('cam').firstChild.textContent = save.near ? 'Überblick ' : 'Nahkamera '; };
  const toggleCam = () => { if (kind !== '3d') return; save.near = !save.near; store(); camLabel(); };
  bind('mode', () => { save.view = kind === '3d' ? '2d' : '3d'; store(); setView(save.view); });
  bind('cam', toggleCam);
  const paint = i => {
    const s = { clock, calm, mode, shake, rewind, fx, walking: mode === 'run' && Math.hypot(i.dx, i.dy) > .1 };
    try { view.draw(s); } catch (e) { if (kind !== '3d') throw e; drop3D(e); view.draw(s); }
  };
  const sized = new ResizeObserver(() => { if (game && $('stage').clientWidth) { view.build(game); paint(input()); } });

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
    $('ready').hidden = mode !== 'ready';
    paint(i);
    requestAnimationFrame(frame);
  }

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ lvl }));
  const start = d => {
    muteLabel(); setView(save.view === '2d' ? '2d' : '3d'); load(LEVELS[d?.lvl] ? d.lvl : 0);
    sized.observe($('stage')); window.echoHeistRuns = true; requestAnimationFrame(frame);
  };
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
