// Spielt jedes Level mit einem Bot durch und beweist damit, dass es lösbar ist: node test/solve.js
const assert = require('assert');
const Game = require('../js/engine.js'), { WORLDS, LEVELS } = require('../js/levels.js');

// Ein Durchlauf ist eine Liste von Befehlen:
// [x, y] hinlaufen, {wait: s}, {face: [dx, dy]}, {whistle: 1}
function path(g, bx, by) {
  const key = (x, y) => x + ',' + y, ax = Math.floor(g.player.x), ay = Math.floor(g.player.y);
  const from = { [key(ax, ay)]: null }, q = [[ax, ay]];
  while (q.length) {
    const c = q.shift();
    if (c[0] === bx && c[1] === by) { const o = []; let k = c; while (k) { o.unshift(k); k = from[key(...k)]; } return o.slice(1); }
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const n = [c[0] + dx, c[1] + dy];
      if (key(...n) in from || g.tile(...n) === '#' || ('12'.includes(g.tile(...n)) && !(n[0] === bx && n[1] === by))) continue;
      from[key(...n)] = c; q.push(n);
    }
  }
  throw Error('kein Weg');
}
function run(g, cmds) {
  for (const c of cmds) {
    if (g.status !== 'run') break;
    if (c.wait !== undefined) { for (let i = 0; i < c.wait * 60 && g.status === 'run'; i++) g.step({}); continue; }
    if (c.face) { for (let i = 0; i < 3; i++) g.step({ dx: c.face[0], dy: c.face[1] }); continue; }
    if (c.whistle) { g.step({ whistle: true }); continue; }
    for (const [x, y] of path(g, c[0], c[1])) {
      const p = g.player, tx = x + .5, ty = y + .5;
      // Vor eingeschaltetem Laser warten.
      const on = c => 'LM'.includes(c) ? g.laserOn(c) || g.laserOn(c, g.t + 24) : g.laserOn(c);
      while (g.status === 'run' && on(g.tile(tx, ty))) g.step({});
      while (g.status === 'run' && Math.hypot(tx - p.x, ty - p.y) > .07 && !(p.ported && Math.hypot(tx - p.x, ty - p.y) > 1.5)) {
        const dx = tx - p.x, dy = ty - p.y;
        g.step(Math.abs(dx) > .06 ? { dx: Math.sign(dx) } : { dy: Math.sign(dy) });
      }
    }
  }
  return g.status;
}
const V = [1, 1], W = [0, .5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8];
// Je Level: Funktionen, die mit Wartezeiten einen Durchlauf bauen. Der Bot probiert Wartezeiten durch.
const PLANS = [
  [() => [[5, 6]], () => [[14, 4], V]],
  [() => [[6, 4], { face: [0, -1] }], () => [[14, 3], V]],
  [() => [[9, 8], { whistle: 1 }], w => [[11, 1], { wait: w }, [15, 3], [11, 1], V]],
  [() => [[3, 6]], () => [[8, 6]], () => [[14, 3], V]],
  [() => [[3, 6]], w => [[6, 1], { wait: w }, [8, 8]], (w, u) => [[6, 1], { wait: w }, [15, 4], { wait: u }, [8, 1], V]],
  [() => [[15, 1], V], w => [{ wait: w }, [15, 8], V]],
  [() => [[2, 6]], () => [[9, 8], { whistle: 1 }], w => [[11, 1], { wait: w }, [15, 3], [11, 1], V]],
  [() => [[2, 5]], w => [[5, 3], { wait: w }, [8, 8]], (w, u) => [[5, 3], { wait: w }, [15, 1], { wait: u }, V],
    (w, u) => [[5, 3], { wait: w }, [15, 8], { wait: u }, V]],
  // Bank
  [() => [[2, 7]], (w, u) => [[8, 4], { wait: w }, [16, 4], { wait: u }, V]],
  [() => [[2, 7]], () => [[14, 6], V]],
  [() => [[2, 6]], w => [[5, 4], { wait: w }, [8, 6]], (w, u) => [[5, 4], { wait: w }, [9, 5], [15, 8], [11, 6], { wait: u }, [15, 1], [11, 5], V]],
  [w => [[4, 4], { wait: w }, [7, 7]], (w, u) => [[4, 4], { wait: w }, [15, 3], { wait: u }, V]],
  [() => [[2, 7]], () => [[9, 8], { whistle: 1 }], w => [{ wait: 1.5 }, [11, 2], { wait: w }, [15, 3], [11, 1], V]],
  [() => [[2, 6]], () => [[4, 8]], w => [[5, 4], { wait: w }, [8, 6]], (w, u) => [[5, 4], { wait: w }, [14, 4], { wait: u }, V]],
  // Mafia-Villa
  [() => [[2, 8], { whistle: 1 }], w => [[7, 1], { wait: w }, [15, 4], V]],
  [() => [[7, 5]], w => [[8, 1], { wait: w }, [9, 1], [15, 4], [9, 4], [9, 1], V]],
  [() => [[2, 6]], () => [[7, 8], { whistle: 1 }], w => [[7, 1], { wait: w }, [16, 4], V]],
  [(w, u) => [{ wait: w }, [12, 1], { wait: u }, [16, 3], [12, 1], V], (w, u) => [{ wait: w }, [1, 8], [12, 8], [16, 6], [12, 8], { wait: u }, [1, 8], V]],
  [w => [[5, 4], { wait: w }, [8, 7]], (w, u) => [[5, 4], { wait: w }, [15, 4], { wait: u }, V]],
  [() => [[2, 6]], w => [[5, 4], { wait: w }, [8, 6]], w => [[5, 4], { wait: w }, [7, 8], { whistle: 1 }],
    (w, u) => [[5, 4], { wait: w }, [15, 1], { wait: u }, [15, 8], V]],
  // Geheimlabor
  [() => [[2, 7]], () => [[5, 4], [15, 4], [9, 4], V]],
  [() => [[2, 7]], () => [[14, 6], V]],
  [() => [[2, 4], [8, 7]], (w, u) => [[2, 4], [7, 2], { wait: w }, [14, 7], { wait: u }, [13, 2], [7, 4], V]],
  [w => [[5, 4], { wait: w }, [11, 8]], (w, u) => [[5, 4], { wait: w }, [15, 4], { wait: u }, V]],
  [() => [[5, 4], [13, 1], [14, 4], V], w => [{ wait: w / 4 }, [1, 6], [5, 6], [13, 8], [14, 6], [1, 6], V]],
  [() => [[2, 6]], w => [[5, 4], { wait: w }, [9, 6]], (w, u) => [[5, 4], { wait: w }, [9, 2], [15, 1], [15, 4], { wait: u }, V],
    (w, u) => [[5, 4], { wait: w }, [15, 8], { wait: u }, V]],
];
// Sucht Wartezeiten, mit denen alles klappt. Vom letzten Durchlauf zählt der schnellste Versuch.
function solve(g, plans, i = 0) {
  let best = null;
  for (const w of plans[i].length ? W : [0]) for (const u of plans[i].length > 1 ? W : [0]) {
    const s = run(g, plans[i](w, u));
    if (process.env.LOG && g.level.name === process.env.LOG) console.log(i, w, u, s, g.t, g.player.x.toFixed(1), g.player.y.toFixed(1), g.by && (g.by.type || 'echo'));
    if (i === plans.length - 1) {
      if (s === 'won' && (!best || g.t < best.t)) best = { t: g.t, how: [[w, u]] };
      g.restart();
    } else if (s === 'run' && g.commit()) {
      const r = solve(g, plans, i + 1);
      if (r) return { t: r.t, how: [[w, u], ...r.how] };
      g.undo();
    } else g.restart();
  }
  return best;
}
let bad = 0;
LEVELS.forEach((l, i) => {
  assert(l.map.every(r => r.length === l.map[0].length), l.name + ': Zeilen ungleich lang');
  const r = solve(new Game(l), PLANS[i]);
  const t = r && Math.ceil(r.t / 6) / 10;
  console.log(r ? 'ok  ' : 'FEHL', WORLDS[l.world].name, l.nr, l.name, t + 's', JSON.stringify(r?.how));
  if (r && t > l.par) { bad++; console.log('FEHL Par zu knapp: Bot braucht ' + t); }
  if (!r) bad++;
});
{ // Ohne sich wegzudrehen, sieht dich das Echo in Level 2.
  const g = new Game(LEVELS[1]);
  run(g, [[6, 4]]); g.commit();
  assert.equal(run(g, [[14, 3], V]), 'paradox');
}
{ // Wer selbst pfeift und stehen bleibt, wird erwischt.
  const g = new Game(LEVELS[2]);
  assert.equal(run(g, [[9, 8], { whistle: 1 }, { wait: 5 }]), 'caught');
}
{ // Laser und Zeitlimit beenden den Durchlauf.
  const g = new Game(LEVELS[4]);
  while (g.status === 'run') g.step(g.player.y > 1.5 ? { dy: -1 } : { dx: 1 });
  assert.equal(g.status, 'laser');
  g.restart(); assert.equal(run(g, [{ wait: 25 }]), 'timeout');
}
{ // Beide Diamanten in Level 6 schafft niemand allein.
  assert.equal(run(new Game(LEVELS[5]), [[15, 1], [15, 8], V]), 'timeout');
}
const check = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FEHL ' + name + ': ' + e.message.split('\n')[0]); } };
check('Echo im Van löst kein Paradox aus', () => {
  const g = new Game(LEVELS[0]);
  run(g, [{ wait: .5 }]); g.commit();
  assert.equal(run(g, [[4, 1], { wait: 1 }]), 'run');
});
check('Stehendes Echo lässt Beute fallen, du kannst sie holen', () => {
  const g = new Game({ ...LEVELS[0], map: LEVELS[0].map.map(r => r.replace('A', '.')) });
  run(g, [[14, 4], [11, 6], { face: [0, 1] }]); assert.equal(g.loot[0].by, 0); g.commit();
  assert.equal(run(g, [{ wait: 6 }, [11, 5], [11, 6], V]), 'won');
});
check('Versionsnummern in index.html und main.js passen zusammen', () => {
  const fs = require('fs'), read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8'), html = read('index.html');
  const v = read('js/main.js').match(/VERSION = '(.+?)'/)[1];
  assert.equal(html.match(/name="version" content="(.+?)"/)[1], v);
  const own = [...html.matchAll(/(?:src|href)="((?:js|lib|style)[^"]*)"/g)].map(m => m[1]);
  assert.equal(own.length, 10);
  for (const f of own) { assert.equal(f.split('?v=')[1], v, f); assert(fs.existsSync(__dirname + '/../' + f.split('?')[0]), f); }
});
check('Zeitnot ist allein nicht zu schaffen', () => {
  const l = LEVELS.find(l => l.name === 'Zeitnot');
  for (const c of [[[5, 4], [13, 1], [14, 4], [5, 6], [13, 8], [14, 6], V], [[5, 6], [13, 8], [14, 6], [5, 4], [13, 1], [14, 4], V]])
    assert.equal(run(new Game(l), c), 'timeout');
});
check('Boss läuft einem Echo nach, Kamera geht mit der Platte aus', () => {
  const g = new Game(LEVELS.find(l => l.name === 'Der Boss'));
  run(g, [[7, 5]]); g.commit(); run(g, [{ wait: 6 }]);
  assert(g.guards[0].x < 9.5, 'Boss steht noch bei ' + g.guards[0].x);
  const h = new Game(LEVELS.find(l => l.name === 'Blinder Fleck'));
  h.step({}); assert(!h.guards[0].off); run(h, [[2, 7], { wait: .1 }]); assert(h.guards[0].off);
});
check('Ränge, Münzen, Welten und Shop', () => {
  const M = require('../js/meta.js'), l = LEVELS[0], hz = Game.HZ;
  assert.deepEqual([1, 1.2, 1.6, 2.4].map(f => M.rank(l, l.par * f * hz).stars), [4, 3, 2, 1]);
  const s = M.load(null);
  let r = M.finish(s, l, l.par * 1.6 * hz); assert.equal(r.coins, 100); assert(r.record);
  r = M.finish(s, l, l.par * 1.2 * hz); assert.equal(r.coins, 50); assert.equal(s.coins, 150);
  r = M.finish(s, l, l.par * 2 * hz); assert.equal(r.coins, 10); assert(!r.record); assert.equal(s.top[l.name].length, 3);
  assert(M.worldOpen(s, 0) && !M.worldOpen(s, 1));
  assert(M.levelOpen(s, LEVELS[1]) && !M.levelOpen(s, LEVELS[2]));
  assert.equal(M.buy(s, 'zylinder'), true); assert.equal(s.skin.hat, 'zylinder'); assert.equal(s.coins, 20);
  assert.equal(M.buy(s, 'wikinger'), false); assert.equal(M.buy(s, 'krone'), false);
  let last; for (const x of WORLDS[0].levels) last = M.finish(s, x, x.time * hz) && last || M.owns(s, 'krone');
  assert(M.owns(s, 'krone') && M.worldOpen(s, 1));
  // Alte Spielstände (nur Bestzeiten) behalten alles und bekommen ihre Münzen nachträglich.
  const old = M.load(JSON.stringify({ best: { 'Aufwärmen': 620 }, mute: true, view: '2d' }));
  assert.equal(old.coins, 150); assert.equal(old.mute, true); assert.equal(old.view, '2d'); assert.equal(old.best['Aufwärmen'], 620);
  for (const bad of ['{', '5', '{"best":3,"coins":"x","own":7,"skin":{"hat":"nix"}}']) { const b = M.load(bad); assert.equal(b.coins, 0); assert.equal(b.skin.hat, 'muetze'); }
  for (const w of WORLDS) assert(M.ITEMS.some(i => i.id === w.prize && i.prize));
});
check('Admin: alles offen, Münzen, Testmodus, Leeren', () => {
  const M = require('../js/meta.js'), s = M.load('{"admin":{"all":true,"speed":99}}');
  assert.equal(s.admin.speed, 1); assert(!M.testing(s)); assert(LEVELS.every(l => M.levelOpen(s, l)));
  M.setCoins(s, -5); assert.equal(s.coins, 0); M.setCoins(s, NaN); assert.equal(s.coins, 0); M.setCoins(s, 500.7); assert.equal(s.coins, 500);
  M.giveAll(s); assert(M.ITEMS.every(i => M.owns(s, i.id)));
  M.finish(s, LEVELS[0], 500); M.clearLevel(s, LEVELS[0]); assert.equal(M.allStars(s), 0);
  s.admin.god = true; assert(M.testing(s)); assert(M.testing(M.load(JSON.stringify(s))));
  const g = new Game(LEVELS[2]); g.god = true; assert.equal(run(g, [[14, 4], [15, 3], V]), 'won');
});
check('Duo: jede Solo-Lösung klappt auch, wenn der Partner im Van wartet', () => {
  LEVELS.forEach((l, i) => assert(solve(new Game(l, 'host'), PLANS[i]), l.name));
});
check('Duo: beide müssen zurück, Zeitsprung macht zwei Echos, Partner löst Platten und Alarm aus', () => {
  const g = new Game(LEVELS[0], 'host'); let at = null;
  const go = (i, n) => { for (let k = 0; k < n && g.status === 'run'; k++) g.step(i, at); };
  at = { x: 5.5, y: 6.5, f: 0 }; go({}, 5); assert(g.pressed.a); g.commit();
  assert.equal(g.echoes.length, 2); assert.equal(g.jumps, 1); assert.equal(g.ghosts.length, 2);
  at = { x: 4.5, y: 1.5, f: 0 }; g.step({}, at); g.loot.forEach(x => x.done = true); go({}, 5); assert.equal(g.status, 'run');
  at = { x: 1.5, y: 1.5, f: 0 }; go({}, 5); assert.equal(g.status, 'won');
  g.undo(); assert.equal(g.echoes.length, 0);
  const h = new Game(LEVELS[2], 'host'); for (let k = 0; k < 60 && h.status === 'run'; k++) h.step({}, { x: 11.5, y: 4.5, f: 0 }); assert.equal(h.status, 'caught');
});
check('Duo: Gast übernimmt den Stand, kaputte Nachrichten nicht', () => {
  const g = new Game(LEVELS[2], 'host'), b = new Game(LEVELS[2], 'guest'), net = x => JSON.parse(JSON.stringify(x));
  for (let k = 0; k < 90; k++) { g.step({ dx: 1 }); b.follow({}); if (k % 3 === 0) assert(b.apply(net(g.snapshot()))); }
  for (let k = 0; k < 30; k++) b.follow({});
  assert(Math.hypot(b.partner.x - g.player.x, b.partner.y - g.player.y) < .15, 'Partner steht falsch');
  g.loot[0].by = 0; b.apply(net(g.snapshot())); assert.equal(b.loot[0].by, -1); assert.equal(b.actor(-1), b.partner);
  g.loot[0].by = -1; b.apply(net(g.snapshot())); assert.equal(b.loot[0].by, 0);
  for (const bad of [{}, { ...g.snapshot(), g: [] }, { ...g.snapshot(), t: 'x' }, { ...g.snapshot(), p: [1, null, 2] }]) assert.equal(b.apply(bad), false);
});
check('Duo: eigene Bestzeiten, gemeinsame Münzen', () => {
  const M = require('../js/meta.js'), s = M.load(null), l = LEVELS[0];
  assert.equal(M.finish(s, l, 400, true).coins, 200); assert.equal(s.coins, 200); assert(!s.best[l.name]); assert.equal(M.allStars(s), 0);
  assert(M.duoOpen(s, LEVELS[1]) && !M.levelOpen(s, LEVELS[1]) && !M.duoOpen(s, LEVELS[2]));
  assert.equal(M.load(JSON.stringify(s)).duo.best[l.name], 400); assert.equal(M.load(JSON.stringify(s)).coins, 200);
});
console.log(bad ? bad + ' Level ungelöst' : 'Alle Level lösbar, alle Prüfungen bestanden');
process.exit(bad ? 1 : 0);
