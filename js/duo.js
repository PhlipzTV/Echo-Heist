// Verbindung zum Duo-Server (server/worker.js). Kennt nur Räume und Nachrichten, keine Spielregeln.
const Duo = (() => {
  // Adresse des Servers bei Cloudflare. Leer: Der Duo-Modus wird im Spiel nicht angezeigt.
  const SERVER = '';
  const local = new URLSearchParams(location.search).get('duo') || '';
  const url = /^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local) ? local : SERVER; // zum Testen am eigenen Rechner
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LEN = 5;
  const rnd = (n, from) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => from[v % from.length]).join('');
  const me = rnd(16, ABC);
  const clean = s => String(s).toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, LEN);

  // how: new (Raum anlegen), join (beitreten), back (nach Abbruch zurück)
  // on: hi(slot, voll), join(), left(), msg(objekt), end(grund)
  function open(code, how, on) {
    let ws, beat, asked = 0, done = false;
    const end = why => { if (done) return; done = true; clearInterval(beat); clearTimeout(slow); try { ws?.close(); } catch {} on.end(why); };
    const slow = setTimeout(() => end('net'), 10000);
    try { ws = new WebSocket(`${url}/r/${code}?how=${how}&id=${me}`); } catch { setTimeout(() => end('net')); return { send() {}, close() { done = true; } }; }
    ws.onmessage = e => {
      if (done) return;
      const d = e.data;
      if (d === 'pong') { asked = 0; return; }
      if (d[0] === '!') {
        const [cmd, slot, n] = d.slice(1).split(' ');
        if (cmd === 'hi') { clearTimeout(slow); beat = setInterval(pulse, 10000); on.hi(+slot, n === '1'); } else if (cmd === 'join') on.join(); else if (cmd === 'left') on.left();
        return;
      }
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m && typeof m === 'object') on.msg(m);
    };
    ws.onclose = e => end({ 4001: 'moved', 4004: 'none', 4009: 'taken', 4010: 'full' }[e.code] || 'net');
    function pulse() {
      if (asked && Date.now() - asked > 8000) return end('net');
      if (ws.readyState === 1) { asked = asked || Date.now(); ws.send('ping'); }
    }
    return {
      send(o) { if (!done && ws.readyState === 1) ws.send(JSON.stringify(o)); },
      close() { done = true; clearInterval(beat); clearTimeout(slow); ws.close(); },
    };
  }
  return { on: !!url, LEN, code: () => rnd(LEN, ABC), clean, open };
})();
