// Reine Spiellogik ohne Grafik. Fester Takt (60 Schritte pro Sekunde), damit Echos exakt wiederholen, was du getan hast.
(function (root) {
  const HZ = 60, SPEED = 3.7, RADIUS = 0.3;
  const TYPES = {
    guard: { speed: 2.3, range: 4.6, half: 0.5, notice: 12, hear: 6 },
    // Kamera: steht fest, schwenkt, hört nichts. Mit off: 'a' geht sie aus, solange Platte a gedrückt ist.
    cam: { speed: 0, range: 5, half: 0.42, notice: 14, hear: 0 },
    // Hund: wittert rundum, aber nur kurz. Hört besonders gut.
    dog: { speed: 3, range: 1.9, half: Math.PI, notice: 10, hear: 9 },
    // Boss: sieht weit und reagiert langsam, fällt aber als Einziger auf Echos herein.
    boss: { speed: 2, range: 5.4, half: 0.5, notice: 55, hear: 6 },
  };
  const MODES = ['patrol', 'hunt', 'look', 'back'];
  const LOOK = 2.5, HEAR = 6, BLINK = 180;
  const ECHO = { range: 3.6, half: 0.48, notice: 8 };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  class Game {
    // duo: 'host' rechnet alles, 'guest' läuft selbst und übernimmt den Rest aus Schnappschüssen.
    constructor(level, duo = null) {
      this.level = level; this.duo = duo;
      this.w = level.map[0].length; this.h = level.map.length;
      this.limit = Math.round(level.time * HZ);
      this.echoes = []; // je Echo eine Aufnahme: [{x, y, f, w}]
      this.plates = []; this.loots = []; this.van = []; this.portals = [];
      level.map.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === 'S') this.van.push([x, y]);
        if (c === 'D') this.loots.push([x, y]);
        if ('12'.includes(c)) this.portals.push({ x, y, id: c });
        if ('abc'.includes(c)) this.plates.push({ x, y, id: c });
      }));
      const n = this.van.length;
      this.start = [this.van.reduce((s, v) => s + v[0], 0) / n + .5, this.van.reduce((s, v) => s + v[1], 0) / n + .5];
      this.restart();
    }
    // Durchlauf neu beginnen, Echos bleiben.
    restart() {
      const [x, y] = this.start;
      this.t = 0; this.status = 'run'; this.events = [];
      const side = this.duo === 'host' ? -.35 : this.duo ? .35 : 0;
      this.player = { x: x + side, y, f: 0 };
      this.partner = this.duo ? { x: x - side, y, f: 0 } : null;
      this.goal = null; this.mates = null; // Ziele, zu denen Figuren aus dem Netz gleiten
      this.rec = []; this.rec2 = [];
      this.ghosts = this.echoes.map(() => ({ x, y, f: 0, alert: 0 }));
      this.loot = this.loots.map(([lx, ly]) => ({ x: lx + .5, y: ly + .5, by: null, done: false }));
      this.guards = this.level.guards.map(g => ({
        x: g.at ? g.at[0] : g.path[0][0] + .5, y: g.at ? g.at[1] : g.path[0][1] + .5, wp: 0, def: g, type: g.type || 'guard',
        k: { ...TYPES[g.type || 'guard'], ...(g.range && { range: g.range }) }, off: false, mode: 'patrol', route: [], wait: 0, alert: 0,
        f: g.dir ?? Math.atan2(g.path[1][1] - g.path[0][1], g.path[1][0] - g.path[0][0]),
      }));
      this.pressed = {};
      this.press();
    }
    // Zeitsprung: aktuellen Durchlauf als Echo speichern.
    commit() {
      if (!this.rec.length || this.jumps >= this.level.echoes) return false;
      this.echoes.push(this.rec);
      if (this.duo) this.echoes.push(this.rec2);
      this.restart();
      return true;
    }
    undo() { this.echoes.splice(this.duo ? -2 : -1); this.restart(); }
    // Im Duo macht jeder Zeitsprung zwei Echos, eins pro Spieler.
    get jumps() { return this.echoes.length / (this.duo ? 2 : 1); }
    get players() { return this.partner ? [this.player, this.partner] : [this.player]; }
    // Wer trägt die Beute? 0: du, -1: Partner, ab 1: Echos
    actor(by) { return by > 0 ? this.ghosts[by - 1] : by ? this.partner : this.player; }

    tile(x, y) {
      const c = (this.level.map[Math.floor(y)] || '')[Math.floor(x)] || '#';
      return c === 'T' ? '#' : c; // Möbel sind Wände in anderem Kleid
    }
    open(c) { return !!this.pressed[c.toLowerCase()]; }
    // X-Z hängen an Platten, L und M blinken abwechselnd im Takt.
    laserOn(c, t = this.t) {
      if (c === 'L' || c === 'M') return (t + (c === 'M' ? BLINK / 2 : 0)) % BLINK < BLINK * .55;
      return 'XYZ'.includes(c) && !this.pressed['abc'['XYZ'.indexOf(c)]];
    }
    solid(x, y) { const c = this.tile(x, y); return c === '#' || ('ABC'.includes(c) && !this.open(c)); }
    inVan(p) { return this.tile(p.x, p.y) === 'S'; }
    press() {
      const was = this.pressed; this.pressed = {};
      const on = [...this.players, ...this.ghosts];
      for (const p of this.plates)
        if (on.some(a => Math.floor(a.x) === p.x && Math.floor(a.y) === p.y)) this.pressed[p.id] = true;
      for (const id of 'abc') if (!!was[id] !== !!this.pressed[id]) this.events.push({ type: this.pressed[id] ? 'open' : 'close' });
    }
    // Länge eines Sichtstrahls bis zur nächsten Wand.
    ray(x, y, a, max) {
      const dx = Math.cos(a) * .05, dy = Math.sin(a) * .05;
      let d = 0;
      while (d < max && !this.solid(x, y)) { x += dx; y += dy; d += .05; }
      return Math.min(d, max);
    }
    sees(v, p, k) {
      const dx = p.x - v.x, dy = p.y - v.y, d = Math.hypot(dx, dy);
      if (d > k.range || d < .01) return false;
      const a = Math.atan2(dy, dx);
      return Math.abs(wrap(a - v.f)) <= k.half && this.ray(v.x, v.y, a, d) >= d - .06;
    }
    blocked(x, y, ox, oy) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const cx = x + sx * RADIUS, cy = y + sy * RADIUS;
        if (!this.solid(cx, cy)) continue;
        // Schließt eine Tür über dir, darfst du noch herauslaufen.
        const inside = this.tile(cx, cy) !== '#' && [-1, 1].some(a => [-1, 1].some(b =>
          Math.floor(ox + a * RADIUS) === Math.floor(cx) && Math.floor(oy + b * RADIUS) === Math.floor(cy)));
        if (!inside) return true;
      }
      return false;
    }
    move(p, dx, dy) {
      const l = Math.hypot(dx, dy);
      if (l < .15) return;
      p.f = Math.atan2(dy, dx);
      const s = SPEED / HZ * Math.min(1, l), mx = dx / l * s, my = dy / l * s;
      const hitX = this.blocked(p.x + mx, p.y, p.x, p.y);
      if (!hitX) p.x += mx;
      const hitY = this.blocked(p.x, p.y + my, p.x, p.y);
      if (!hitY) p.y += my;
      // Um Ecken gleiten: sanft zur Kachelmitte ziehen, damit enge Gänge leicht zu treffen sind.
      const slide = (axis, other, dir) => {
        const c = Math.floor(p[axis]) + .5, off = c - p[axis];
        const nx = axis === 'x' ? c : p.x + dir * .8, ny = axis === 'y' ? c : p.y + dir * .8;
        if (Math.abs(off) > .001 && !this.solid(nx, ny)) p[axis] += Math.sign(off) * Math.min(Math.abs(off), s);
      };
      if (hitX && Math.abs(dy) < .3) slide('y', 'x', Math.sign(dx));
      if (hitY && Math.abs(dx) < .3) slide('x', 'y', Math.sign(dy));
    }
    // Kürzester Weg für Wachen; Türen und Laser zählen als Wand.
    route(ax, ay, bx, by) {
      const id = (x, y) => y * this.w + x, from = new Map([[id(ax, ay), null]]), q = [[ax, ay]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x === bx && y === by) {
          const out = []; let k = id(x, y);
          while (k !== null) { out.unshift([k % this.w + .5, Math.floor(k / this.w) + .5]); k = from.get(k); }
          return out;
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = id(x + dx, y + dy);
          if (from.has(n) || '#ABCXYZLMS12'.includes(this.tile(x + dx, y + dy))) continue;
          from.set(n, id(x, y)); q.push([x + dx, y + dy]);
        }
      }
      return null;
    }
    whistle(x, y) {
      this.events.push({ type: 'whistle', x, y });
      for (const g of this.guards) {
        if (Math.hypot(g.x - x, g.y - y) > g.k.hear) continue;
        const r = this.route(Math.floor(g.x), Math.floor(g.y), Math.floor(x), Math.floor(y));
        if (!r) continue;
        g.route = r.length > 1 ? r.slice(1) : r; g.mode = 'hunt';
        this.events.push({ type: 'heard', x: g.x, y: g.y });
      }
    }
    walk(g, [x, y]) {
      const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy), s = g.k.speed / HZ;
      if (d <= s) { g.x = x; g.y = y; return true; }
      const a = Math.atan2(dy, dx);
      this.turn(g, a);
      if (Math.abs(wrap(a - g.f)) < .8) { g.x += dx / d * s; g.y += dy / d * s; }
      return false;
    }
    turn(g, a) { const r = wrap(a - g.f), m = 6 / HZ; g.f = wrap(g.f + Math.max(-m, Math.min(m, r))); }
    stepGuard(g) {
      const path = g.def.path;
      if (g.type === 'cam') {
        g.off = !!(g.def.off && this.pressed[g.def.off]);
        g.f = wrap(g.def.dir + (g.def.arc || 0) * Math.sin(2 * Math.PI * this.t / HZ / (g.def.period || 5)));
        return;
      }
      if (g.type === 'boss') {
        const e = this.ghosts.find(e => !this.inVan(e) && this.sees(g, e, g.k));
        if (e) {
          const key = Math.floor(e.x) + ',' + Math.floor(e.y), a = Math.atan2(e.y - g.y, e.x - g.x);
          if (g.mode !== 'hunt' || g.key !== key) {
            const r = this.route(Math.floor(g.x), Math.floor(g.y), Math.floor(e.x), Math.floor(e.y));
            g.route = r ? r.slice(1) : []; g.key = key; g.mode = 'hunt';
          }
          if (!g.route.length || Math.hypot(e.x - g.x, e.y - g.y) < 1) { g.route = []; this.turn(g, a); return; }
        }
      }
      if (g.mode === 'hunt' || g.mode === 'back') {
        if (g.route.length) { if (this.walk(g, g.route[0])) g.route.shift(); }
        else if (g.mode === 'hunt') { g.mode = 'look'; g.wait = LOOK * HZ; g.base = g.f; }
        else g.mode = 'patrol';
      } else if (g.mode === 'look') {
        this.turn(g, g.base + Math.sin((LOOK * HZ - g.wait) / 24) * .9);
        if (--g.wait <= 0) {
          g.route = this.route(Math.floor(g.x), Math.floor(g.y), path[g.wp][0], path[g.wp][1]) || [];
          g.mode = 'back';
        }
      } else if (path.length === 1) this.turn(g, g.def.dir);
      else if (this.walk(g, [path[g.wp][0] + .5, path[g.wp][1] + .5])) g.wp = (g.wp + 1) % path.length;
    }
    port(p) {
      const port = '12'.includes(this.tile(p.x, p.y)) && this.portals.find(o => o.id === this.tile(p.x, p.y) && (o.x !== Math.floor(p.x) || o.y !== Math.floor(p.y)));
      if (port && !p.ported) { p.x = port.x + .5; p.y = port.y + .5; this.events.push({ type: 'portal', x: p.x, y: p.y }); }
      p.ported = !!port;
    }
    // Figur weich zur zuletzt gemeldeten Stelle ziehen, weite Sprünge (Portale) sofort.
    glide(p, to) {
      if (!to) return;
      const dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy);
      if (d > 1.5 || d < .02) { p.x = to.x; p.y = to.y; } else {
        const k = Math.min(1, Math.max(.25, SPEED / HZ / d)); p.x += dx * k; p.y += dy * k;
      }
      p.f = to.f;
    }
    // Alles, was der Gast sehen muss
    snapshot() {
      const r = v => Math.round(v * 1000) / 1000, a = p => [r(p.x), r(p.y), r(p.f)];
      return {
        t: this.t, p: a(this.player), o: 'abc'.split('').filter(c => this.pressed[c]).join(''),
        g: this.guards.map(g => [...a(g), MODES.indexOf(g.mode), +g.off, g.alert, +(g.route.length > 0)]),
        e: this.ghosts.map(e => [...a(e), +!!e.still, e.alert]),
        l: this.loot.map(l => [r(l.x), r(l.y), l.by, +l.done]),
      };
    }
    // Gast: Schnappschuss übernehmen. Kaputte Daten werden ignoriert.
    apply(s) {
      const nums = (l, n, len) => Array.isArray(l) && l.length === n && l.every(v => Array.isArray(v) && v.length === len && v.every((x, i) => Number.isFinite(x) || (len === 4 && i === 2 && x === null)));
      if (!Number.isFinite(s.t) || !nums([s.p], 1, 3) || typeof s.o !== 'string' || !nums(s.g, this.guards.length, 7) || !nums(s.e, this.ghosts.length, 5) || !nums(s.l, this.loot.length, 4)) return false;
      const at = v => ({ x: v[0], y: v[1], f: v[2] });
      if (Math.abs(s.t - this.t) > 3) this.t = s.t;
      this.goal = at(s.p); this.mates = { g: s.g.map(at), e: s.e.map(at) };
      this.pressed = Object.fromEntries([...s.o].map(c => [c, true]));
      s.g.forEach((v, i) => { const g = this.guards[i]; g.mode = MODES[v[3]] || 'patrol'; g.off = !!v[4]; g.alert = v[5]; g.route = v[6] ? [1] : []; });
      s.e.forEach((v, i) => { const e = this.ghosts[i]; e.still = !!v[3]; e.alert = v[4]; });
      s.l.forEach((v, i) => {
        const by = v[2] === 0 ? -1 : v[2] === -1 ? 0 : v[2];
        Object.assign(this.loot[i], { x: v[0], y: v[1], by: by > this.ghosts.length || by < -1 ? null : by, done: !!v[3] });
      });
      return true;
    }
    // Gast: ein Takt. Du läufst sofort, alles andere gleitet zum letzten Schnappschuss.
    follow(input) {
      if (this.status !== 'run') return this.status;
      this.events = [];
      const p = this.player;
      this.move(p, input.dx || 0, input.dy || 0); this.port(p);
      this.glide(this.partner, this.goal);
      if (this.mates) { this.guards.forEach((g, i) => this.glide(g, this.mates.g[i])); this.ghosts.forEach((e, i) => this.glide(e, this.mates.e[i])); }
      for (const [rec, q] of [[this.rec, p], [this.rec2, this.partner]]) rec.push({ x: q.x, y: q.y, f: q.f });
      this.t++;
      if (this.laserOn(this.tile(p.x, p.y))) return this.end('laser', p);
      return 'run';
    }
    // Ein Takt. input: {dx, dy, whistle}, mate: letzte Meldung des Gasts {x, y, f, whistle}
    step(input, mate) {
      if (this.status !== 'run') return this.status;
      this.events = [];
      const p = this.player;
      this.move(p, input.dx || 0, input.dy || 0);
      this.port(p);
      this.rec.push({ x: p.x, y: p.y, f: p.f, w: !!input.whistle });
      const b = this.partner;
      if (b) { this.glide(b, mate); this.rec2.push({ x: b.x, y: b.y, f: b.f, w: !!mate?.whistle }); }
      this.echoes.forEach((rec, i) => {
        const r = rec[Math.min(this.t, rec.length - 1)], g = this.ghosts[i];
        g.x = r.x; g.y = r.y; g.f = r.f; g.still = this.t >= rec.length;
        if (this.t < rec.length && r.w) this.whistle(r.x, r.y);
      });
      if (input.whistle) this.whistle(p.x, p.y);
      if (b && mate?.whistle) this.whistle(b.x, b.y);
      this.press();
      this.guards.forEach(g => this.stepGuard(g));

      for (const l of this.loot) {
        if (l.done) continue;
        // Ein Echo, dessen Aufnahme zu Ende ist, lässt die Beute fallen. Sonst wäre sie für immer verloren.
        const c = l.by > 0 ? this.ghosts[l.by - 1] : null;
        if (c && c.still && !this.inVan(c)) { l.by = null; l.x = c.x; l.y = c.y; this.events.push({ type: 'drop' }); }
        if (l.by === null) {
          const who = [0, ...(b ? [-1] : []), ...this.ghosts.map((_, i) => i + 1)].find(n => { const a = this.actor(n); return !a.still && Math.hypot(a.x - l.x, a.y - l.y) < .6; });
          if (who !== undefined) { l.by = who; this.events.push({ type: 'loot', x: l.x, y: l.y }); }
        } else {
          const a = this.actor(l.by);
          if (this.inVan(a)) { l.done = true; this.events.push({ type: 'deliver', x: a.x, y: a.y }); }
        }
      }
      this.t++;
      // Im Duo müssen am Ende beide wieder im Van sein.
      if (this.loot.every(l => l.done) && (!b || this.players.every(a => this.inVan(a)))) return this.end('won');

      // god: Testmodus aus dem Admin-Bereich. Laser prüft der Gast selbst, damit die Leitung ihm nicht schadet.
      const seen = this.god ? [] : this.players.filter(a => !this.inVan(a));
      if (!this.god && this.laserOn(this.tile(p.x, p.y))) return this.end('laser', p);
      for (const g of this.guards) {
        if (g.off) { g.alert = 0; continue; }
        const near = g.type !== 'cam' && seen.some(a => Math.hypot(g.x - a.x, g.y - a.y) < .6);
        g.alert = seen.some(a => this.sees(g, a, g.k)) ? g.alert + 1 : Math.max(0, g.alert - 1);
        if (near || g.alert >= g.k.notice) return this.end('caught', g);
      }
      for (const e of this.ghosts) {
        e.alert = !this.inVan(e) && seen.some(a => this.sees(e, a, ECHO)) ? e.alert + 1 : Math.max(0, e.alert - 1);
        if (e.alert >= ECHO.notice) return this.end('paradox', e);
      }
      if (this.t >= this.limit) return this.end('timeout');
      return 'run';
    }
    end(status, by) { this.status = status; this.by = by || null; this.events.push({ type: status }); return status; }
  }
  Object.assign(Game, { HZ, HEAR, ECHO });
  if (typeof module !== 'undefined') module.exports = Game; else root.Game = Game;
})(this);
