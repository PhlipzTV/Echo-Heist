// Spielt jedes Level mit einem Bot durch und beweist damit, dass es lösbar ist: node test/solve.js
const assert = require('assert');
const Game = require('../js/engine.js'), LEVELS = require('../js/levels.js');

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
      if (key(...n) in from || g.tile(...n) === '#') continue;
      from[key(...n)] = c; q.push(n);
    }
  }
  throw Error('kein Weg');
}
function run(g, cmds) {
  for (const c of cmds) {
    if (c.wait !== undefined) { for (let i = 0; i < c.wait * 60 && g.status === 'run'; i++) g.step({}); continue; }
    if (c.face) { for (let i = 0; i < 3; i++) g.step({ dx: c.face[0], dy: c.face[1] }); continue; }
    if (c.whistle) { g.step({ whistle: true }); continue; }
    for (const [x, y] of path(g, c[0], c[1])) {
      const p = g.player, tx = x + .5, ty = y + .5;
      // Vor eingeschaltetem Laser warten.
      while (g.status === 'run' && g.laserOn(g.tile(tx, ty))) g.step({});
      while (g.status === 'run' && Math.hypot(tx - p.x, ty - p.y) > .07) {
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
];
function solve(g, plans, i = 0) {
  for (const w of W) for (const u of plans[i].length > 1 ? W : [0]) {
    const s = run(g, plans[i](w, u));
    if (i === plans.length - 1) { if (s === 'won') return [[w, u, (g.t / 60).toFixed(1) + 's']]; g.restart(); }
    else if (s === 'run' && g.commit()) {
      const r = solve(g, plans, i + 1);
      if (r) return [[w, u], ...r];
      g.undo();
    } else g.restart();
    if (!plans[i].length) break;
  }
  return null;
}
let bad = 0;
LEVELS.forEach((l, i) => {
  assert(l.map.every(r => r.length === l.map[0].length), l.name + ': Zeilen ungleich lang');
  const r = solve(new Game(l), PLANS[i]);
  console.log(r ? 'ok  ' : 'FEHL', i + 1, l.name, JSON.stringify(r));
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
  assert.equal(own.length, 7);
  for (const f of own) { assert.equal(f.split('?v=')[1], v, f); assert(fs.existsSync(__dirname + '/../' + f.split('?')[0]), f); }
});
console.log(bad ? bad + ' Level ungelöst' : 'Alle Level lösbar, alle Prüfungen bestanden');
process.exit(bad ? 1 : 0);
