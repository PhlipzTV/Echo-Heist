// Fortschritt: Ränge, Münzen, freigeschaltete Welten und Cosmetics. Ohne Grafik, damit alles testbar ist.
(function (root) {
  const node = typeof module !== 'undefined';
  const { WORLDS, LEVELS } = node ? require('./levels.js') : root;
  const HZ = 60;
  // Ein Rang gilt bis zum angegebenen Vielfachen der Zielzeit (par).
  const RANKS = [
    { id: 'legende', name: 'Legende', stars: 4, factor: 1, coins: 200 },
    { id: 'gold', name: 'Gold', stars: 3, factor: 1.3, coins: 150 },
    { id: 'silber', name: 'Silber', stars: 2, factor: 1.7, coins: 100 },
    { id: 'bronze', name: 'Bronze', stars: 1, factor: Infinity, coins: 50 },
  ];
  const REPLAY = 10;
  const KINDS = [['hat', 'Hüte'], ['suit', 'Outfits'], ['echo', 'Echo-Farben'], ['van', 'Vans'], ['trail', 'Spuren']];
  // cost 0 gehört allen, prize gibt es nur für eine komplett geschaffte Welt.
  const ITEMS = [
    { id: 'muetze', kind: 'hat', name: 'Diebesmütze', cost: 0, c: ['#d2492f'] },
    { id: 'party', kind: 'hat', name: 'Partyhut', cost: 80, c: ['#ff6fae', '#ffd447'] },
    { id: 'koch', kind: 'hat', name: 'Kochmütze', cost: 120, c: ['#ffffff'] },
    { id: 'zylinder', kind: 'hat', name: 'Zylinder', cost: 140, c: ['#22262f', '#c8553d'] },
    { id: 'cowboy', kind: 'hat', name: 'Cowboyhut', cost: 220, c: ['#9a6334', '#40250f'] },
    { id: 'wikinger', kind: 'hat', name: 'Wikingerhelm', cost: 320, c: ['#a9b4bd', '#f6efdc'] },
    { id: 'schein', kind: 'hat', name: 'Heiligenschein', cost: 500, c: ['#ffe58a'] },
    { id: 'krone', kind: 'hat', name: 'Krone', prize: 'museum', c: ['#ffc93c', '#d2492f'] },
    { id: 'fedora', kind: 'hat', name: 'Boss-Fedora', prize: 'villa', c: ['#2a2a33', '#c22f45'] },
    { id: 'astro', kind: 'hat', name: 'Astronautenhelm', prize: 'labor', c: ['#eef3f8', '#7fe9ff'] },
    { id: 'creme', kind: 'suit', name: 'Klassisch', cost: 0, c: ['#f6efdc', '#1b2a33'] },
    { id: 'ninja', kind: 'suit', name: 'Ninja', cost: 100, c: ['#2b2f3a', '#14161c'] },
    { id: 'blaumann', kind: 'suit', name: 'Blaumann', cost: 120, c: ['#3f73c4', '#27406e'] },
    { id: 'streifen', kind: 'suit', name: 'Sträfling', cost: 180, c: ['#f4f1ea', '#23262d'], stripes: true },
    { id: 'smoking', kind: 'suit', name: 'Smoking', cost: 260, c: ['#1d1f27', '#1d1f27'], shirt: '#ffffff' },
    { id: 'held', kind: 'suit', name: 'Superheld', cost: 380, c: ['#d8323c', '#2348a8'], cape: '#2348a8' },
    { id: 'goldanzug', kind: 'suit', name: 'Goldanzug', prize: 'bank', c: ['#ffc93c', '#8a5a12'], metal: true },
    { id: 'pink', kind: 'echo', name: 'Pink', cost: 0, c: ['#ff6fae'] },
    { id: 'eis', kind: 'echo', name: 'Eisblau', cost: 100, c: ['#6fd8ff'] },
    { id: 'mint', kind: 'echo', name: 'Mint', cost: 100, c: ['#6ff0b4'] },
    { id: 'flieder', kind: 'echo', name: 'Flieder', cost: 150, c: ['#c79bff'] },
    { id: 'schnee', kind: 'echo', name: 'Geisterweiß', cost: 200, c: ['#eef6ff'] },
    { id: 'regenbogen', kind: 'echo', name: 'Regenbogen', cost: 600, c: ['#ff6fae', '#6ff0b4', '#6fd8ff'], rainbow: true },
    { id: 'klassik', kind: 'van', name: 'Klassiker', cost: 0, c: ['#efe5cb', '#c8553d'] },
    { id: 'eiswagen', kind: 'van', name: 'Eiswagen', cost: 180, c: ['#ffd3e4', '#5fe0d0'], top: 'eis' },
    { id: 'taxi', kind: 'van', name: 'Taxi', cost: 220, c: ['#ffc93c', '#22262f'], top: 'taxi' },
    { id: 'polizei', kind: 'van', name: 'Falsche Polizei', cost: 400, c: ['#f2f5f8', '#2456b8'], top: 'blaulicht' },
    { id: 'schwarz', kind: 'van', name: 'Schattenvan', cost: 300, c: ['#2b2f3a', '#c22f45'] },
    { id: 'keine', kind: 'trail', name: 'Keine', cost: 0, c: ['#8a9a9c'] },
    { id: 'funken', kind: 'trail', name: 'Funken', cost: 150, c: ['#ffd447'], shape: 'star' },
    { id: 'herzen', kind: 'trail', name: 'Herzen', cost: 220, c: ['#ff5a7a'], shape: 'heart' },
    { id: 'blasen', kind: 'trail', name: 'Seifenblasen', cost: 260, c: ['#9fe6ff'], shape: 'ring' },
    { id: 'muenzen', kind: 'trail', name: 'Münzregen', cost: 450, c: ['#ffc93c'], shape: 'coin' },
  ];
  const DEFAULT = { hat: 'muetze', suit: 'creme', echo: 'pink', van: 'klassik', trail: 'keine' };
  const item = id => ITEMS.find(i => i.id === id);

  const rank = (l, ticks) => RANKS.find(r => ticks / HZ <= l.par * r.factor + 1e-6);
  const limit = (l, r) => r.factor === Infinity ? null : l.par * r.factor * HZ;
  const stars = (s, l) => s.best[l.name] ? Math.min(3, rank(l, s.best[l.name]).stars) : 0;
  const worldStars = (s, i) => WORLDS[i].levels.reduce((n, l) => n + stars(s, l), 0);
  const allStars = s => LEVELS.reduce((n, l) => n + stars(s, l), 0);
  const worldOpen = (s, i) => !!s.admin?.all || allStars(s) >= WORLDS[i].stars;
  const levelOpen = (s, l) => !!s.admin?.all || !!s.best[l.name] || worldOpen(s, l.world) && (l.nr === 1 || !!s.best[WORLDS[l.world].levels[l.nr - 2].name]);
  // Im Duo reicht es auch, das Level davor zu zweit geschafft zu haben.
  const duoOpen = (s, l) => levelOpen(s, l) || !!s.duo.best[l.name] || worldOpen(s, l.world) && l.nr > 1 && !!s.duo.best[WORLDS[l.world].levels[l.nr - 2].name];
  const owns = (s, id) => item(id)?.cost === 0 || s.own.includes(id);

  function prizes(s) {
    return WORLDS.filter(w => !s.own.includes(w.prize) && w.levels.every(l => s.best[l.name])).map(w => { s.own.push(w.prize); return item(w.prize); });
  }
  // Münzen gibt es pro Level bis zum Betrag des besten Rangs, danach nur noch einen Trostpreis.
  // Duo-Läufe haben eigene Bestzeiten und Münzen und zählen nicht für Sterne und Welten.
  function finish(all, l, ticks, duo = false) {
    const s = duo ? all.duo : all;
    const r = rank(l, ticks), old = s.best[l.name], had = s.paid[l.name] || 0;
    const coins = r.coins > had ? r.coins - had : REPLAY;
    s.paid[l.name] = Math.max(had, r.coins); all.coins += coins;
    const record = !old || ticks < old;
    if (record) s.best[l.name] = ticks;
    const top = [...(s.top[l.name] || (old ? [old] : [])), ticks].sort((a, b) => a - b).slice(0, 5);
    s.top[l.name] = top;
    return { rank: r, coins, record, place: top.indexOf(ticks) + 1, prizes: duo ? [] : prizes(all) };
  }
  function buy(s, id) {
    const i = item(id);
    if (!i || i.prize || owns(s, id) || s.coins < i.cost) return false;
    s.coins -= i.cost; s.own.push(id); wear(s, id);
    return true;
  }
  function wear(s, id) { if (!owns(s, id)) return false; s.skin[item(id).kind] = id; return true; }

  // ---------- Admin-Bereich (wirkt nur auf den eigenen Spielstand) ----------
  const giveAll = s => { s.own = ITEMS.filter(i => i.cost !== 0).map(i => i.id); };
  const setCoins = (s, n) => { s.coins = Math.max(0, Math.min(999999, Math.floor(n) || 0)); };
  const clearLevel = (s, l) => { for (const k of ['best', 'top', 'paid']) delete s[k][l.name]; };
  // Testläufe zählen nicht fürs Ranking und bringen keine Münzen.
  const testing = s => !!(s.admin?.god || (s.admin?.speed || 1) !== 1);

  // Liest einen Spielstand, auch alte oder kaputte.
  function load(text) {
    let r = {};
    try { r = JSON.parse(text || '{}'); } catch {}
    const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    r = obj(r);
    const s = { ...r, best: {}, top: {}, paid: {}, own: [], skin: { ...DEFAULT }, coins: Number.isFinite(r.coins) ? r.coins : 0 };
    const d = obj(r.duo); s.duo = { best: {}, top: {}, paid: {} };
    for (const l of LEVELS) {
      const n = l.name, b = obj(r.best)[n], t = obj(r.top)[n];
      if (b > 0) s.best[n] = b;
      if (Array.isArray(t)) s.top[n] = t.filter(x => x > 0).slice(0, 5); else if (b > 0) s.top[n] = [b];
      if (obj(r.paid)[n] > 0) s.paid[n] = r.paid[n];
      else if (b > 0) { s.paid[n] = rank(l, b).coins; s.coins += s.paid[n]; }
    }
    for (const { name: n } of LEVELS) {
      for (const k of ['best', 'paid']) if (obj(d[k])[n] > 0) s.duo[k][n] = d[k][n];
      if (Array.isArray(obj(d.top)[n])) s.duo.top[n] = d.top[n].filter(x => x > 0).slice(0, 5);
    }
    if (Array.isArray(r.own)) s.own = r.own.filter(item);
    const a = obj(r.admin);
    s.admin = { on: !!a.on, all: !!a.all, god: !!a.god, speed: [.5, 1, 2].includes(a.speed) ? a.speed : 1 };
    prizes(s);
    for (const k in DEFAULT) { const id = obj(r.skin)[k]; if (item(id)?.kind === k && owns(s, id)) s.skin[k] = id; }
    return s;
  }
  const look = s => Object.fromEntries(Object.entries(s.skin).map(([k, id]) => [k, item(id)]));
  const Meta = { RANKS, KINDS, ITEMS, item, rank, limit, stars, worldStars, allStars, worldOpen, levelOpen, duoOpen, owns, finish, buy, wear, load, look, giveAll, setCoins, clearLevel, testing, DEFAULT };
  if (node) module.exports = Meta; else root.Meta = Meta;
})(this);
