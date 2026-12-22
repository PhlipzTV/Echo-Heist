// Ablauf, Eingabe und Ton. Regeln: engine.js, Grafik: view3d.js und view2d.js.
const VERSION = '6';
if (document.querySelector('meta[name=version]')?.content !== VERSION) {
  // Der Browser hat eine alte Seite mit neuen Skripten gemischt: einmal frisch laden.
  let tried = true;
  try { tried = sessionStorage.getItem('echo-heist-v') === VERSION; sessionStorage.setItem('echo-heist-v', VERSION); } catch {}
  if (!tried) fetch(location.href, { cache: 'reload' }).finally(() => location.reload());
} else {
  const $ = id => document.getElementById(id);
  const HZ = Game.HZ;
  let raw = null;
  try { raw = localStorage.getItem('echo-heist'); } catch {}
  let save = Meta.load(raw);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = () => { try { localStorage.setItem('echo-heist', JSON.stringify(save)); } catch {} };
  const keys = new Set();
  let look = Meta.look(save), screen = 'menu', dust = [], dustT = 0;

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
    portal() { tone(300, 1200, .22, 'sine', .12); tone(1200, 500, .2, 'sine', .08, .12); },
    buy() { [660, 880, 1320].forEach((f, i) => tone(f, f, .12, 'square', .05, i * .08)); },
    timeout() { tone(300, 200, .4, 'triangle', .14); },
    rewind() { tone(150, 1500, .6, 'sawtooth', .05); },
  };
  function wake() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {}
  }

  // ---------- Oberfläche ----------
  // Bilder der Welten in der Levelauswahl, Licht kommt von links.
  const ART = {
    museum: `<svg viewBox="0 0 320 170" aria-hidden="true"><path d="M20 62 160 8l140 54v14H20z" fill="#cfe5d8"/><path d="M160 8l140 54v14H160z" fill="#a9cbbd"/><path d="M160 24l62 32H98z" fill="#4d9a95"/>${[40, 96, 200, 256].map(x => `<path d="M${x} 82h26v62h-26z" fill="#e9f3e6"/><path d="M${x + 16} 82h10v62h-10z" fill="#a9cbbd"/>`).join('')}<path d="M138 92h46v52h-46z" fill="#07191d"/><path d="M147 108l8-9h14l8 9-15 22z" fill="#7fe9ff"/><path d="M162 108l15 0-15 22z" fill="#3fb4d6"/><path d="M12 144h296v10H12zM0 154h320v16H0z" fill="#cfe5d8"/></svg>`,
    bank: `<svg viewBox="0 0 320 170" aria-hidden="true"><path d="M60 0h260v170H60z" fill="#59616c"/><circle cx="196" cy="86" r="78" fill="#2a2f36"/><circle cx="190" cy="84" r="72" fill="#aab4bc"/><path d="M190 12a72 72 0 0 1 0 144z" fill="#8a959e"/><circle cx="190" cy="84" r="50" fill="#d3dadf"/><path d="M190 34a50 50 0 0 1 0 100z" fill="#b4bec6"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<circle cx="190" cy="23" r="5" fill="#40484f" transform="rotate(${a + 20} 190 84)"/>`).join('')}<g fill="none" stroke="#e8c878" stroke-width="8"><circle cx="190" cy="84" r="22"/><path d="M190 48v72M159 66l62 36M159 102l62-36"/></g><path d="M14 170l12-28h44l12 28zM74 170l12-28h44l12 28zM44 140l12-28h44l12 28z" fill="#ffc93c"/><path d="M70 142l12 28h-14l-10-28zM130 142l12 28h-14l-10-28zM100 112l12 28H98l-10-28z" fill="#c98a1c"/></svg>`,
    villa: `<svg viewBox="0 0 320 170" aria-hidden="true"><path d="M96 170c4-46 30-62 74-62s72 16 78 62z" fill="#23232b"/><path d="M172 108c44 0 70 16 76 62h-60z" fill="#15151b"/><path d="M146 108l26 44 24-44-24 8z" fill="#f6efdc"/><path d="M165 120h13l5 42-12 8-11-8z" fill="#d2323c"/><path d="M138 62h66v34c0 16-14 26-33 26s-33-10-33-26z" fill="#e6b48c"/><path d="M178 62h26v34c0 16-10 26-26 26z" fill="#c78f68"/><path d="M92 58c30 14 128 14 158 0 4 12-30 22-79 22s-83-10-79-22z" fill="#f1ece0"/><path d="M126 60c0-34 12-52 28-52 8 0 10 5 17 5s9-5 17-5c16 0 28 18 28 52-24 7-66 7-90 0z" fill="#f1ece0"/><path d="M126 60c1-6 1-10 2-14 26 6 60 6 86 0 1 4 1 8 2 14-24 7-66 7-90 0z" fill="#c22f45"/><path d="M186 100h40v7h-40z" fill="#7a4a22"/><path d="M226 100h8v7h-8z" fill="#ff7a3a"/><path d="M234 98c14-8 2-18 14-28s2-18 10-28" fill="none" stroke="#d8c3c6" stroke-width="5" stroke-linecap="round" opacity=".6"/></svg>`,
    labor: `<svg viewBox="0 0 320 170" aria-hidden="true"><path d="M150 158h120v12H150z" fill="#5a6a8f"/><ellipse cx="210" cy="82" rx="56" ry="78" fill="#27314d"/><ellipse cx="210" cy="82" rx="46" ry="68" fill="#5fe8ff"/><ellipse cx="214" cy="84" rx="34" ry="54" fill="#2fa8d8"/><ellipse cx="218" cy="86" rx="21" ry="37" fill="#1b5fa8"/><ellipse cx="221" cy="88" rx="9" ry="18" fill="#0c1022"/><path d="M58 40h36v44l34 66c5 12-2 20-14 20H38c-12 0-19-8-14-20l34-66z" fill="#c9d8ea"/><path d="M46 112h60l20 40c3 8-2 12-9 12H35c-7 0-12-4-9-12z" fill="#6ff0b4"/><path d="M76 112h30l20 40c3 8-2 12-9 12H76z" fill="#36c188"/><path d="M52 32h48v11H52z" fill="#eef6ff"/><circle cx="60" cy="134" r="7" fill="#d6ffea"/><circle cx="88" cy="146" r="5" fill="#d6ffea"/><circle cx="76" cy="122" r="4" fill="#d6ffea"/></svg>`,
  };
  let toastT;
  function toast(s) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
  const sec = n => (n / HZ).toFixed(1).replace('.', ',') + ' s';
  const fmt = n => n.toLocaleString('de-DE');
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3 1.7 9.3l7.2-.9z"/></svg>';
  const COIN = '<i class="coin" aria-hidden="true"></i>';
  const starRow = n => `<span class="stars${n > 3 ? ' leg' : ''}">` + [1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">${STAR}</span>`).join('') + '</span>';
  function drawWallet() {
    $('mystars').innerHTML = STAR + `${Meta.allStars(save)}<small>/${LEVELS.length * 3}</small><span class="sr"> Sterne</span>`;
    $('mycoins').innerHTML = COIN + fmt(save.coins) + '<span class="sr"> Münzen</span>';
  }
  function show(name) {
    if (co && name !== 'play') { send({ k: 'lobby' }); co = null; }
    screen = name; $('says').hidden = !co;
    for (const n of ['menu', 'shop', 'play', 'admin', 'duo']) $(n === 'admin' ? 'adminpage' : n).hidden = n !== name;
    document.body.classList.toggle('playing', name === 'play');
    $('home').hidden = name === 'menu'; $('toshop').hidden = name === 'shop';
    const ui = name === 'play' ? WORLDS[LEVELS[lvl].world].ui : WORLDS[0].ui, R = document.documentElement.style;
    ['--bg', '--deep', '--line'].forEach((v, i) => R.setProperty(v, ui[i]));
    R.setProperty('--echo', look.echo.c[0]);
    keys.clear(); drawWallet();
    if (name !== 'play') $('panel').hidden = true;
    if (name === 'menu') drawMenu();
    if (name === 'shop') openShop();
    if (name === 'duo') drawDuo();
    $('toadmin').hidden = !save.admin.on || name === 'admin';
    if (name === 'admin') { sure = false; drawAdmin(); } else if (location.hash === '#admin') location.hash = '';
    scrollTo(0, 0);
  }
  // ---------- Levelauswahl ----------
  function drawMenu() {
    $('menu').innerHTML = (Duo.on ? `<section id="duoband"><div><h2>Zu zweit online</h2><p>${peer ? `Du bist mit deinem Partner in Raum ${code} verbunden.` : 'Raubt zusammen aus, jeder an seinem eigenen Gerät.'}</p></div><button data-duo class="gold">${net ? 'Zum Raum' : 'Duo spielen'}</button></section>` : '') + WORLDS.map((w, i) => {
      const open = Meta.worldOpen(save, i), miss = w.stars - Meta.allStars(save), prize = Meta.item(w.prize), won = Meta.owns(save, w.prize);
      return `<section class="world${open ? '' : ' shut'}" style="--bg:${w.ui[0]};--deep:${w.ui[1]};--line:${w.ui[2]};--wall:${w.wall};--trim:${w.trim}"><div class="in">
        <div class="head"><div><h2>${w.name}</h2><p>${open ? w.text : `Noch ${miss} ${miss === 1 ? 'Stern' : 'Sterne'}, dann geht es hier weiter.`}</p>
        <p class="prize"><b class="count">${STAR}${Meta.worldStars(save, i)}/${w.levels.length * 3}</b> ${won ? `${prize.name} gehört dir` : `Alle Level geschafft: ${prize.name}`}</p></div>${ART[w.id]}</div>
        <div class="grid">${w.levels.map(l => {
          const b = save.best[l.name], ok = Meta.levelOpen(save, l);
          return `<button data-l="${LEVELS.indexOf(l)}" ${ok ? '' : 'disabled'} class="${b ? 'done' : ''}"><b>${l.nr}</b><span class="nm">${l.name}</span>${b ? starRow(Meta.rank(l, b).stars) + `<span class="t">${sec(b)}</span>` : `<span class="t">${ok ? 'Neu' : 'Gesperrt'}</span>`}</button>`;
        }).join('')}</div></div></section>`;
    }).join('');
  }
  $('menu').addEventListener('click', e => {
    if (e.target.closest('[data-duo]')) return show('duo');
    const b = e.target.closest('[data-l]'); if (!b) return;
    if (peer) duoStart(+b.dataset.l); else load(+b.dataset.l);
  });
  // ---------- Admin-Bereich ----------
  // Wirkt nur auf den Spielstand in diesem Browser, deshalb braucht er kein Passwort.
  let sure = false;
  function drawAdmin(note = '') {
    const a = save.admin, sw = (id, on, name, text) => `<label class="sw2"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${name}</b>${text}</span></label>`;
    $('adminpage').innerHTML = `<h2>Admin-Bereich</h2><p>Gilt nur für dieses Gerät. Andere Spieler merken davon nichts.</p><p id="note" role="status">${note}</p>
      <div class="cols"><section><h3>Testen</h3>
        ${sw('a-all', a.all, 'Alle Level offen', 'Du kannst jedes Level sofort spielen.')}
        ${sw('a-god', a.god, 'Unsichtbar', 'Wachen, Laser und Echos tun dir nichts.')}
        <label class="row" for="a-speed">Tempo <select id="a-speed">${[[.5, 'Zeitlupe (0,5×)'], [1, 'Normal'], [2, 'Doppelt (2×)']].map(([v, n]) => `<option value="${v}" ${a.speed === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <p class="dim">Mit „Unsichtbar“ oder geändertem Tempo zählen Läufe nicht fürs Ranking.</p></section>
      <section><h3>Münzen und Shop</h3>
        <div class="row"><label for="a-coins">Münzen</label><input id="a-coins" type="number" inputmode="numeric" min="0" max="999999" value="${save.coins}"><button data-a="coins">Setzen</button></div>
        <div class="row"><button data-a="plus">1.000 Münzen dazu</button><button data-a="items">Alle Shop-Artikel geben</button></div></section>
      <section><h3>Spielstand</h3>
        <label for="a-data">Zum Sichern kopieren oder einen gesicherten Stand einfügen</label><textarea id="a-data" rows="3" spellcheck="false"></textarea>
        <div class="row"><button data-a="copy">Kopieren</button><button data-a="load">Eingefügten Stand laden</button></div>
        <div class="row"><button data-a="wipe" class="bad">${sure ? 'Wirklich alles löschen?' : 'Alles zurücksetzen'}</button><button data-a="hide">Admin-Knopf verstecken</button></div></section></div>
      <h3>Level</h3><div class="wide"><table><thead><tr><th>Level</th><th>Bestzeit</th><th>Ziel</th><th></th></tr></thead><tbody>${LEVELS.map((l, i) =>
        `<tr><td>${WORLDS[l.world].name} ${l.nr}<small>${l.name}</small></td><td>${save.best[l.name] ? sec(save.best[l.name]) + `<small>${Meta.rank(l, save.best[l.name]).name}</small>` : 'offen'}</td><td>${sec(l.par * HZ)}</td>
        <td><button data-play="${i}" ${Meta.levelOpen(save, l) ? '' : 'disabled'} aria-label="${l.name} spielen">Spielen</button> <button data-clear="${i}" ${save.best[l.name] ? '' : 'disabled'} aria-label="${l.name} zurücksetzen">Leeren</button></td></tr>`).join('')}</tbody></table></div>`;
    $('a-data').value = JSON.stringify(save);
  }
  function saved(note) { look = Meta.look(save); store(); drawWallet(); drawAdmin(note); }
  $('adminpage').addEventListener('change', e => {
    const a = save.admin, id = e.target.id;
    if (id === 'a-all') a.all = e.target.checked; else if (id === 'a-god') a.god = e.target.checked; else if (id === 'a-speed') a.speed = +e.target.value; else return;
    saved('Gespeichert.'); $(id).focus();
  });
  $('adminpage').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.play) return peer ? duoStart(+b.dataset.play) : load(+b.dataset.play);
    if (b.dataset.clear) { const l = LEVELS[+b.dataset.clear]; Meta.clearLevel(save, l); return saved(`${l.name} ist zurückgesetzt.`); }
    const act = b.dataset.a, was = sure; sure = false;
    if (act === 'coins') { Meta.setCoins(save, +$('a-coins').value); saved(`Du hast jetzt ${fmt(save.coins)} Münzen.`); }
    else if (act === 'plus') { Meta.setCoins(save, save.coins + 1000); saved(`Du hast jetzt ${fmt(save.coins)} Münzen.`); }
    else if (act === 'items') { Meta.giveAll(save); saved('Alle Shop-Artikel gehören dir.'); }
    else if (act === 'copy') {
      const t = $('a-data'), say = s => { $('note').textContent = s; };
      const hand = () => { t.focus(); t.select(); say('Der Text ist markiert, kopiere ihn mit Strg + C.'); };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t.value).then(() => say('Spielstand kopiert.'), hand); else hand();
    } else if (act === 'load') {
      let ok = false; const t = $('a-data').value;
      try { const j = JSON.parse(t); ok = !!j && typeof j === 'object' && typeof j.best === 'object' && 'coins' in j; } catch {}
      if (!ok) { $('note').textContent = 'Das ist kein gültiger Spielstand. Es wurde nichts geändert.'; return; }
      save = Meta.load(t); save.admin.on = true; muteLabel(); saved('Spielstand geladen.');
    } else if (act === 'wipe') {
      if (!was) { sure = true; drawAdmin('Tipp noch einmal auf den Knopf, um Sterne, Münzen und Artikel zu löschen.'); $('adminpage').querySelector('.bad').focus(); return; }
      save = Meta.load(null); save.admin.on = true; muteLabel(); saved('Alles ist zurückgesetzt.');
    } else if (act === 'hide') { save.admin.on = false; store(); show('menu'); }
  });
  const openAdmin = () => { if (location.hash !== '#admin') return false; save.admin.on = true; store(); show('admin'); return true; };
  addEventListener('hashchange', openAdmin);
  // ---------- Duo ----------
  // Slot 0 ist der Host: Sein Browser rechnet Wachen, Türen und Beute aus und schickt 20 Mal pro Sekunde den Stand.
  // Der Gast läuft bei sich selbst und meldet nur seine Position. Alles aus der Leitung wird geprüft.
  let net = null, peer = false, slot = 0, code = '', duoText = '', mate = null, co = null, epoch = 0, tries = 0;
  let mateAt = null, mateWhistle = false, sent = 0, heard = [], away = false, retryT;
  // co: null (allein), 'host' oder 'guest', solange ein Duo-Level läuft
  const SAY = ['Warte!', 'Los!', 'Komm her!', 'Super!'];
  const send = o => net?.send(o);
  const mySkin = () => send({ k: 'look', v: VERSION, skin: save.skin });
  function duoOpen(c, how) {
    clearTimeout(retryT); net?.close(); peer = false; mate = null; code = c; duoText = 'Verbinde …';
    net = Duo.open(c, how, {
      hi(s, full) { slot = s; tries = 0; duoText = ''; peer = full; if (full) mySkin(); drawDuo(); },
      join() { peer = true; away = false; duoText = ''; SND.open(); mySkin(); drawDuo(); },
      left() { peer = false; mate = null; duoText = 'Dein Partner ist weg. Mit dem Code kommt ihr wieder zusammen.'; duoBack(); },
      msg: hear,
      end(why) {
        const was = peer || how === 'back'; net = null; peer = false; mate = null;
        if (why === 'taken') return duoOpen(Duo.code(), 'new');
        if (why === 'net' && was && tries < 4) { duoText = 'Verbindung verloren. Ich versuche es noch einmal …'; retryT = setTimeout(() => duoOpen(c, 'back'), 1000 * 2 ** tries++); }
        else duoText = { none: 'Diesen Raum gibt es nicht. Prüfe den Code.', full: 'In diesem Raum sind schon zwei Spieler.', moved: 'Du bist mit einem anderen Fenster verbunden.' }[why] || 'Keine Verbindung zum Server. Versuch es gleich noch einmal.';
        duoBack();
      },
    });
    drawDuo();
  }
  function duoBack() { if (co) { co = null; show('duo'); } else drawDuo(); if (screen !== 'duo' && duoText) toast(duoText); }
  function duoQuit() { clearTimeout(retryT); if (co) { send({ k: 'lobby' }); co = null; } net?.close(); net = null; peer = false; mate = null; code = ''; duoText = ''; tries = 0; show('duo'); }
  function drawDuo() {
    if (screen === 'menu') return drawMenu();
    if (screen !== 'duo') return;
    const busy = net || duoText.endsWith('…'), typed = $('dcode')?.value || '';
    let h = '<div class="in"><h2>Duo online</h2>';
    if (!busy) h += `<p>Einer erstellt einen Raum und schickt den Code weiter. Der andere tritt damit bei.</p><p class="note" role="status">${duoText}</p>
      <div class="cols"><section><h3>Raum erstellen</h3><button data-q="new" class="gold">Neuer Raum</button></section>
      <section><h3>Raum beitreten</h3><form class="row" id="dform"><label class="sr" for="dcode">Raumcode</label><input id="dcode" maxlength="${Duo.LEN}" placeholder="Code" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${Duo.clean(typed)}"><button>Beitreten</button></form></section></div>
      <h3>So läuft der Duo-Modus</h3><ul><li>Ihr seid gleichzeitig im selben Level. Dein Partner trägt eine gelbe 2.</li><li>Springt einer in der Zeit, springt ihr beide. Jeder lässt dabei ein eigenes Echo zurück.</li><li>Gewonnen habt ihr, wenn die Beute im Van ist und ihr beide wieder drin seid.</li><li>Wird einer erwischt, müsst ihr beide neu starten. Auch vor den Echos des anderen musst du dich verstecken.</li></ul>`;
    else {
      h += code && net && !duoText ? `<p>Raumcode</p><p class="code">${code}</p><div class="row"><button data-q="link">Einladung kopieren</button><button data-q="quit">Raum verlassen</button></div>` : '<div class="row"><button data-q="quit">Abbrechen</button></div>';
      h += `<p class="note" role="status">${duoText || (!peer ? 'Warte auf deinen Partner …' : slot ? 'Verbunden! Dein Partner sucht jetzt das Level aus.' : 'Verbunden! Such ein Level aus.')}</p>`;
    }
    h += '</div>';
    if (peer && !slot) h += WORLDS.map((w, i) => Meta.worldOpen(save, i) ? `<section class="world" style="--bg:${w.ui[0]};--deep:${w.ui[1]};--line:${w.ui[2]};--wall:${w.wall};--trim:${w.trim}"><div class="in"><h2>${w.name}</h2><div class="grid">${w.levels.map(l => {
      const b = save.duo.best[l.name], ok = Meta.duoOpen(save, l);
      return `<button data-d="${LEVELS.indexOf(l)}" ${ok ? '' : 'disabled'} class="${b ? 'done' : ''}"><b>${l.nr}</b><span class="nm">${l.name}</span>${b ? starRow(Meta.rank(l, b).stars) + `<span class="t">${sec(b)}</span>` : `<span class="t">${ok ? 'Neu' : 'Gesperrt'}</span>`}</button>`;
    }).join('')}</div></div></section>` : '').join('');
    $('duo').innerHTML = h;
  }
  $('duo').addEventListener('submit', e => {
    e.preventDefault(); const c = Duo.clean($('dcode').value);
    if (c.length < Duo.LEN) { duoText = `Der Code hat ${Duo.LEN} Zeichen.`; drawDuo(); $('dcode').focus(); return; }
    tries = 0; duoOpen(c, 'join');
  });
  $('duo').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.d) return duoStart(+b.dataset.d);
    if (b.dataset.q === 'new') { tries = 0; duoOpen(Duo.code(), 'new'); }
    if (b.dataset.q === 'quit') duoQuit();
    if (b.dataset.q === 'link') {
      const url = location.href.split('#')[0] + '#duo=' + code, bad = () => toast2(`Schick deinem Partner den Code ${code}.`);
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(`Spiel mit mir Echo Heist: ${url}`).then(() => toast2('Einladung kopiert. Schick sie deinem Partner.'), bad); else bad();
    }
  });
  const toast2 = s => { const n = $('duo').querySelector('.note'); if (n) n.textContent = s; };
  function duoStart(i) {
    if (slot) return toast2('Dein Partner sucht das Level aus.'), show('duo');
    if (!peer || !LEVELS[i]) return;
    send({ k: 'level', i }); mySkin(); load(i, 'host');
  }
  const num = (...v) => v.every(Number.isFinite);
  function hear(m) {
    if (m.k === 'look') {
      if (m.v !== VERSION) { duoText = 'Ihr habt verschiedene Versionen. Ladet beide die Seite neu.'; net?.close(); net = null; peer = false; return duoBack(); }
      const own = {}; for (const [k] of Meta.KINDS) { const it = Meta.item(m.skin?.[k]); own[k] = it?.kind === k ? it : Meta.item(Meta.DEFAULT[k]); }
      mate = own; if (co) rebuild(); return;
    }
    if (m.k === 'level' && slot && LEVELS[m.i]) { mySkin(); return load(m.i, 'guest'); }
    if (m.k === 'lobby') { if (co) { co = null; show('duo'); toast2(slot ? 'Dein Partner sucht das nächste Level aus.' : 'Dein Partner möchte ein anderes Level. Such eins aus.'); } return; }
    if (!co) return;
    if (m.k === 'say' && SAY[m.i]) { SND.heard(); return toast('Partner: ' + SAY[m.i]); }
    if (m.k === 'away') { away = !!m.on; return duoBar(); }
    if (co === 'guest') {
      if (m.k === 'fresh' && num(m.n) && Array.isArray(m.e) && m.e.length <= game.level.echoes * 2 && m.e.every(Number.isFinite)) {
        const more = m.e.length > game.echoes.length;
        epoch = m.n; game.echoes = m.e.map(length => ({ length })); game.restart(); fresh();
        if (more) toast(`Eure Echos ${game.jumps} laufen jetzt mit`);
      }
      if (m.n !== epoch) return;
      if (m.k === 's' && (mode === 'run' || mode === 'ready')) {
        mode = 'run';
        if (game.apply(m)) for (const v of Array.isArray(m.v) ? m.v.slice(0, 20) : []) if (Array.isArray(v) && num(v[1], v[2])) effect({ type: v[0], x: v[1], y: v[2] });
      }
      if (m.k === 'rewind' && mode !== 'rewind') startRewind();
      if (m.k === 'over' && ['won', 'caught', 'laser', 'paradox', 'timeout'].includes(m.s) && num(m.t) && m.t > 0 && mode !== 'over') {
        game.t = m.t; game.by = Array.isArray(m.b) && num(m.b[0], m.b[1]) ? { x: m.b[0], y: m.b[1], type: m.y } : null;
        if (m.s === 'won') for (const l of game.loot) l.done = true;
        SND[m.s](); over(m.s);
      }
      return;
    }
    if (m.n !== epoch) return;
    if (m.k === 'p' && num(m.x, m.y, m.f)) { mateAt = { x: m.x, y: m.y, f: m.f }; if (m.w) mateWhistle = true; if (mode === 'ready') mode = 'run'; }
    if (m.k === 'dead' && mode === 'run') { game.end('laser', game.partner); SND.laser(); over('laser'); }
    if (m.k === 'do') ({ jump, again: restart, undo })[['jump', 'again', 'undo'].includes(m.a) ? m.a : '']?.();
  }
  const ask = a => { send({ k: 'do', a, n: epoch }); };
  function effect(e) {
    if (Object.hasOwn(SND, e.type)) SND[e.type]();
    if (e.type === 'whistle') fx.push({ x: e.x, y: e.y, r: Game.HEAR, k: 0, d: .8, c: '#f6efdc' });
    if (e.type === 'loot' || e.type === 'deliver' || e.type === 'portal') fx.push({ x: e.x, y: e.y, r: 1.4, k: 0, d: .5, c: '#8ff0ff' });
  }
  // Nach jedem Takt: Stand oder Position verschicken, alle drei Takte.
  function sync() {
    if (co === 'host') for (const e of game.events) if (heard.length < 20) heard.push([e.type, Math.round((e.x || 0) * 100) / 100, Math.round((e.y || 0) * 100) / 100]);
    if (++sent % 3 || mode !== 'run') return;
    if (co === 'host') { send({ k: 's', n: epoch, ...game.snapshot(), v: heard }); heard = []; }
    else { const p = game.player, r = v => Math.round(v * 1000) / 1000; send({ k: 'p', n: epoch, x: r(p.x), y: r(p.y), f: r(p.f), w: +whistleNext }); whistleNext = false; }
  }
  function duoBar() { $('testing').hidden = !co && !Meta.testing(save); $('testing').textContent = co ? `Duo in Raum ${code}` + (away ? ': Dein Partner ist gerade kurz weg.' : '') : 'Testmodus: Dieser Lauf zählt nicht fürs Ranking.'; }
  $('says').innerHTML = SAY.map((t, i) => `<button data-say="${i}">${t}</button>`).join('');
  $('says').addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b && co) { send({ k: 'say', i: +b.dataset.say }); toast('Du: ' + SAY[b.dataset.say]); if (e.detail) b.blur(); } });
  document.addEventListener('visibilitychange', () => { if (co) send({ k: 'away', on: document.hidden }); });
  function openLink() {
    const c = location.hash.match(/^#duo=([A-Za-z2-9]{5})$/); if (!c || !Duo.on) return false;
    history.replaceState(null, '', location.pathname + location.search);
    show('duo'); tries = 0; duoOpen(Duo.clean(c[1]), 'join'); return true;
  }
  addEventListener('hashchange', openLink);
  // ---------- Shop ----------
  let pick = null, preview = null, noPreview = false;
  const tryOn = () => ({ ...look, ...(pick && { [pick.kind]: pick }) });
  function openShop() {
    pick = null;
    if (!preview && !noPreview) try { preview = Preview3D($('preview')); } catch (e) { noPreview = true; $('preview').hidden = true; }
    drawShop();
  }
  function drawShop() {
    preview?.set(tryOn());
    $('items').innerHTML = Meta.KINDS.map(([k, name]) => `<h3>${name}</h3><div class="wares">` + Meta.ITEMS.filter(i => i.kind === k).map(i => {
      const own = Meta.owns(save, i.id), on = save.skin[k] === i.id;
      const state = on ? 'Angelegt' : own ? 'Gehört dir' : i.prize ? `Preis: ${WORLDS.find(w => w.id === i.prize).name}` : COIN + fmt(i.cost);
      return `<button data-i="${i.id}" aria-pressed="${(pick ? pick.id === i.id : false)}" class="${on ? 'on' : ''}${own ? ' own' : ''}"><i class="sw" style="background:${i.c.length > 1 ? `linear-gradient(135deg,${i.c.map((c, n) => `${c} ${n * 100 / i.c.length}% ${(n + 1) * 100 / i.c.length}%`).join(',')})` : i.c[0]}"></i><span>${i.name}</span><small>${state}</small></button>`;
    }).join('') + '</div>').join('');
    const a = $('act'), i = pick;
    if (!i) { $('what').textContent = 'Tipp etwas an, um es anzuprobieren.'; a.hidden = true; return; }
    const own = Meta.owns(save, i.id), on = save.skin[i.kind] === i.id, less = i.cost - save.coins;
    a.hidden = on || !!(i.prize && !own); a.disabled = !own && less > 0;
    a.innerHTML = own || i.prize ? 'Anlegen' : `Kaufen für ${COIN}${fmt(i.cost)}`;
    $('what').textContent = i.name + (on ? ' ist angelegt.' : own ? ' gehört dir.' : i.prize ? `: Schaffe dafür alle Level in „${WORLDS.find(w => w.id === i.prize).name}“.` : less > 0 ? `: Dir fehlen noch ${fmt(less)} Münzen.` : '');
  }
  $('items').addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    pick = Meta.item(b.dataset.i); drawShop();
    $('items').querySelector(`[data-i="${pick.id}"]`).focus({ preventScroll: true });
  });
  $('act').addEventListener('click', () => {
    if (!pick) return;
    if (Meta.owns(save, pick.id)) Meta.wear(save, pick.id); else if (Meta.buy(save, pick.id)) SND.buy(); else return;
    look = Meta.look(save); store(); drawWallet(); drawShop();
    document.documentElement.style.setProperty('--echo', look.echo.c[0]);
  });
  function drawTracks() {
    const L = game.level, pc = n => (n / game.limit * 100) + '%';
    let h = '';
    for (let i = 0; i < L.echoes; i++) {
      const e = game.echoes[co ? i * 2 : i];
      h += e ? `<div><span>Echo ${i + 1}</span><b><i style="width:${pc(e.length)}"></i></b><span>${sec(e.length)}</span></div>`
        : `<div class="free"><span>Echo ${i + 1}</span><b></b><span>frei</span></div>`;
    }
    $('tracks').innerHTML = h + `<div class="you"><span>${co ? 'Ihr' : 'Du'}</span><b><i id="bar"></i></b><span id="left"></span></div>`;
    $('undo').disabled = !game.jumps;
    $('jump').disabled = game.jumps >= L.echoes;
    drawTime();
  }
  function drawTime() { $('bar').style.width = game.t / game.limit * 100 + '%'; $('left').textContent = sec(game.limit - game.t); }
  function panel(title, text, btns, extra = '') {
    $('ptitle').textContent = title; $('ptext').textContent = text; $('pextra').innerHTML = extra;
    $('pbtns').innerHTML = '';
    btns.forEach(([label, fn], i) => {
      const b = document.createElement('button'); b.textContent = label; b.onclick = fn; if (!i) b.className = 'hot';
      $('pbtns').append(b);
    });
    $('panel').hidden = false;
    primary = btns[0][1];
  }
  let primary = null;
  function load(i, duo = null) {
    if (!duo && !Meta.levelOpen(save, LEVELS[i])) return show('menu');
    co = duo; away = false;
    lvl = i; game = new Game(LEVELS[i], co); game.god = !co && save.admin.god; $('toast').classList.remove('on');
    const l = LEVELS[i];
    $('lname').textContent = `${WORLDS[l.world].name} ${l.nr}: ${l.name}`; $('hint').textContent = l.hint;
    duoBar();
    show('play'); if (!view) setView(save.view === '2d' ? '2d' : '3d'); else rebuild();
    fresh();
  }
  function fresh() {
    mode = 'ready'; fx = []; dust = []; rewind = null; whistleNext = false; primary = null; acc = 0;
    mateAt = null; mateWhistle = false; heard = []; sent = 0;
    if (co === 'host') send({ k: 'fresh', n: ++epoch, e: game.echoes.map(e => e.length) });
    $('panel').hidden = true; drawTracks();
    $('ready').hidden = false;
    if (screen === 'play') $('stage').focus({ preventScroll: true });
  }
  function restart() { if (mode === 'rewind') return; if (co === 'guest') return ask('again'); game.restart(); fresh(); }
  function undo() { if (mode === 'rewind' || !game.jumps) return; if (co === 'guest') return ask('undo'); game.undo(); fresh(); toast('Letztes Echo gelöscht'); }
  function jump() {
    if (mode !== 'run') return;
    if (game.jumps >= game.level.echoes) return toast('Keine Echos mehr frei');
    if (co === 'guest') return ask('jump');
    startRewind();
  }
  function startRewind() {
    if (co === 'host') send({ k: 'rewind', n: epoch });
    $('panel').hidden = true;
    if (!game.rec.length) game.rec.push({ ...game.player });
    SND.rewind(); mode = 'rewind';
    rewind = { rec: game.rec, rec2: game.rec2, k: 0 };
    if (calm) finishRewind();
  }
  function finishRewind() {
    if (co === 'guest') { rewind.k = 1; return; } // der Host meldet sich mit dem neuen Durchlauf
    game.commit(); fresh(); toast(co ? `Eure Echos ${game.jumps} laufen jetzt mit` : `Echo ${game.jumps} läuft jetzt mit`);
  }
  function whistle() { if (mode === 'run' || mode === 'ready') { whistleNext = true; mode = 'run'; } }

  function over(s) {
    mode = 'over'; const open = game.jumps < game.level.echoes;
    if (co === 'host' && !(s === 'timeout' && open)) send({ k: 'over', n: epoch, s, t: game.t, b: game.by && [game.by.x, game.by.y], y: game.by?.type });
    if (s !== 'won' && !calm) shake = 14;
    const retry = ['Nochmal', restart], un = ['Letztes Echo löschen', undo];
    const fail = game.jumps ? [retry, un] : [retry];
    if (s === 'won') {
      if (!co && Meta.testing(save)) return panel('Testlauf geschafft', `${sec(game.t)}. Zählt nicht fürs Ranking.`,
        [...(LEVELS[lvl + 1] && Meta.levelOpen(save, LEVELS[lvl + 1]) ? [['Nächstes Level', () => load(lvl + 1)]] : []), ['Nochmal', restart], ['Admin-Bereich', () => show('admin')]]);
      const l = game.level, f = Meta.finish(save, l, game.t, !!co), n = game.jumps, next = LEVELS[lvl + 1];
      store(); drawWallet();
      const up = [...Meta.RANKS].reverse().find(r => r.stars === f.rank.stars + 1);
      const btns = [['Nochmal', restart], co ? [co === 'host' ? 'Level aussuchen' : 'Zum Raum', () => show('duo')] : ['Levelauswahl', () => show('menu')]];
      if (co) { if (co === 'host' && next && Meta.duoOpen(save, next)) btns.unshift(['Nächstes Level', () => duoStart(lvl + 1)]); } else if (next && Meta.levelOpen(save, next)) btns.unshift([next.world !== l.world ? `Weiter: ${WORLDS[next.world].name}` : 'Nächstes Level', () => load(lvl + 1)]);
      panel(f.rank.stars > 3 ? 'Legendär!' : `${f.rank.name}!`, `${sec(game.t)} mit ${n} ${co ? n === 1 ? 'Zeitsprung' : 'Zeitsprüngen' : n === 1 ? 'Echo' : 'Echos'}` + (f.record ? ', neue Bestzeit' : ''), btns,
        starRow(f.rank.stars) + `<p class="gain">${COIN}+${f.coins} Münzen</p>`
        + f.prizes.map(p => `<p class="won">Welt geschafft! Du bekommst: ${p.name}</p>`).join('')
        + (up ? `<p>${up.name} gibt es ab ${sec(Math.floor(Meta.limit(l, up)))}</p>` : '')
        + `<ol aria-label="${co ? 'Deine Duo-Bestenliste' : 'Deine Bestenliste'}">${(co ? save.duo : save).top[l.name].map((t, i) => `<li${i + 1 === f.place ? ' class="me"' : ''}>${sec(t)}<span>${Meta.rank(l, t).name}</span></li>`).join('')}</ol>`);
    } else if (s === 'timeout' && open) startRewind();
    else if (s === 'timeout') panel('Zeit um!', 'Alle Echos sind schon verbraucht.', fail);
    else if (s === 'paradox') panel('Zeitparadox!', co ? 'Ein Echo hat einen von euch gesehen.' : 'Ein Echo hat dich gesehen.', fail);
    else if (s === 'laser') panel('Alarm!', co ? 'Einer von euch ist in einen Laser gelaufen.' : 'Du bist in einen Laser gelaufen.', fail);
    else if (co) panel('Erwischt!', { cam: 'Eine Kamera hat euch gefilmt.', dog: 'Der Hund hat euch gewittert.', boss: 'Der Boss persönlich hat euch entdeckt.' }[game.by?.type] || 'Eine Wache hat euch entdeckt.', fail);
    else panel('Erwischt!', { cam: 'Eine Kamera hat dich gefilmt.', dog: 'Der Hund hat dich gewittert.', boss: 'Der Boss persönlich hat dich entdeckt.' }[game.by?.type] || 'Eine Wache hat dich entdeckt.', fail);
  }

  // ---------- Eingabe ----------
  const stick = { dx: 0, dy: 0 };
  const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    wake();
    if (e.code === 'Escape' && screen !== 'menu') return show(co ? 'duo' : 'menu');
    if (screen !== 'play') return;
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
  bind('home', () => show(co ? 'duo' : 'menu')); bind('title', () => show('menu')); bind('toshop', () => show('shop')); bind('toadmin', () => show('admin'));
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
    rebuild();
  }
  function rebuild() {
    if (!game) return;
    try { view.build(game, look, co ? mate : null); } catch (e) { if (kind !== '3d') throw e; drop3D(e); }
  }
  const camLabel = () => { views['3d']?.near(!!save.near); $('cam').firstChild.textContent = save.near ? 'Überblick ' : 'Nahkamera '; };
  const toggleCam = () => { if (kind !== '3d') return; save.near = !save.near; store(); camLabel(); };
  bind('mode', () => { save.view = kind === '3d' ? '2d' : '3d'; store(); setView(save.view); });
  bind('cam', toggleCam);
  const echoColor = () => look.echo.rainbow ? `#${[0, 2.1, 4.2].map(o => Math.round(178 + 77 * Math.sin((calm ? 1 : clock * 1.6) + o)).toString(16).padStart(2, '0')).join('')}` : look.echo.c[0];
  const paint = i => {
    const b = game.partner, q = game.rec2[game.rec2.length - 6];
    const s = { mateWalking: mode === 'run' && !!q && Math.hypot(q.x - b.x, q.y - b.y) > .05, echo: echoColor(), dust, clock, calm, mode, shake, rewind, fx, walking: mode === 'run' && Math.hypot(i.dx, i.dy) > .1 };
    try { view.draw(s); } catch (e) { if (kind !== '3d') throw e; drop3D(e); view.draw(s); }
  };
  const sized = new ResizeObserver(() => { if (game && view && $('stage').clientWidth) { rebuild(); paint(input()); } });

  // ---------- Takt ----------
  let last = 0, acc = 0;
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; clock += dt;
    if (screen !== 'play') {
      if (screen === 'shop' && preview) { const l = tryOn(); const keep = look; look = l; const c = echoColor(); look = keep; preview.draw(clock, c, calm); }
      return requestAnimationFrame(frame);
    }
    shake = Math.max(0, shake - dt * 40);
    fx = fx.filter(f => (f.k += dt / f.d) < 1);
    for (const d of dust) d.k += dt / .9;
    dust = dust.filter(d => d.k < 1);
    if (mode === 'run' && look.trail.shape && !calm && (dustT -= dt) <= 0) {
      const p = game.player, q = game.rec[game.rec.length - 5];
      if (q && Math.hypot(q.x - p.x, q.y - p.y) > .1) { dust.push({ x: p.x - Math.cos(p.f) * .25 + (Math.random() - .5) * .3, y: p.y - Math.sin(p.f) * .25 + (Math.random() - .5) * .3, k: 0 }); dustT = .07; }
    }
    if (mode === 'rewind') { rewind.k = Math.min(1, rewind.k + dt / .7); if (rewind.k >= 1) finishRewind(); }
    const i = input();
    if (mode === 'ready' && (i.dx || i.dy)) mode = 'run';
    if (mode === 'run') {
      acc += dt * (co ? 1 : save.admin.speed);
      while (acc >= 1 / HZ && mode === 'run') {
        acc -= 1 / HZ;
        if (co === 'guest') {
          // Der Pfiff bleibt gemerkt, bis er mit der nächsten Position verschickt ist.
          if (game.follow(i) === 'laser') { send({ k: 'dead', n: epoch }); break; }
          sync(); continue;
        }
        const s = game.step({ ...i, whistle: whistleNext }, mateAt && { ...mateAt, whistle: mateWhistle }); whistleNext = false; if (mateAt) mateWhistle = false;
        game.events.forEach(effect);
        if (co) sync();
        if (s !== 'run') over(s);
      }
      if ($('bar')) drawTime();
    }
    $('ready').hidden = mode !== 'ready';
    paint(i);
    requestAnimationFrame(frame);
  }

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ lvl, screen }));
  const start = d => {
    muteLabel(); store();
    if (d?.screen === 'play' && LEVELS[d.lvl]) load(d.lvl); else if (!openLink() && !openAdmin()) show(['shop', 'admin'].includes(d?.screen) ? d.screen : 'menu');
    sized.observe($('stage')); window.echoHeistRuns = true; requestAnimationFrame(frame);
  };
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
