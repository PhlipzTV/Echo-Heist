// Duo-Server: verbindet zwei Spieler über einen Raumcode und reicht ihre Nachrichten weiter.
// Er speichert nichts. Ein Raum besteht nur, solange jemand verbunden ist.
import { DurableObject } from 'cloudflare:workers';

const MAX = 4000, PER_SEC = 80, STALE = 90000;
const okOrigin = (o, env) => (env.ORIGINS || '').split(',').includes(o) || (env.DEV === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/r\/([A-Z2-9]{5})$/);
    if (!m) return new Response('Echo Heist Duo', { status: u.pathname === '/' ? 200 : 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
    if (!okOrigin(req.headers.get('Origin') || '', env)) return new Response('Nicht erlaubt', { status: 403 });
    return env.ROOM.getByName(m[1]).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rate = new WeakMap();
    // Lebenszeichen beantwortet Cloudflare selbst, ohne den Raum zu wecken.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  // Alle, die wirklich noch da sind
  live() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && !w.deserializeAttachment()?.gone); }
  drop(ws, code) { ws.serializeAttachment({ gone: true }); try { ws.close(code, ''); } catch {} }
  tell(ws, text) { try { ws.send(text); } catch {} }

  async fetch(req) {
    const q = new URL(req.url).searchParams, how = q.get('how'), id = (q.get('id') || '').slice(0, 40);
    const [client, server] = Object.values(new WebSocketPair());
    const reply = () => new Response(null, { status: 101, webSocket: client });
    const refuse = code => { server.accept(); server.close(code, ''); return reply(); };

    for (const w of this.live()) if (id && w.deserializeAttachment().id === id) this.drop(w, 4001);
    let here = this.live();
    if (how === 'new' && here.length) return refuse(4009);
    if (how === 'join' && !here.length) return refuse(4004);
    if (here.length > 1) {
      for (const w of here) {
        const seen = Math.max(w.deserializeAttachment().at, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0));
        if (Date.now() - seen > STALE) this.drop(w, 4001);
      }
      here = this.live();
    }
    if (here.length > 1) return refuse(4010);

    const slot = here.some(w => w.deserializeAttachment().slot === 0) ? 1 : 0;
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, slot, at: Date.now() });
    this.tell(server, `!hi ${slot} ${here.length}`);
    for (const w of here) this.tell(w, '!join');
    return reply();
  }
  webSocketMessage(ws, msg) {
    // Zeilen mit ! kommen nur vom Server selbst.
    if (typeof msg !== 'string' || msg.length > MAX || msg[0] === '!') return;
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 };
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    this.rate.set(ws, r);
    if (++r.n > PER_SEC) return;
    for (const w of this.live()) if (w !== ws) this.tell(w, msg);
  }
  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) {
    if (ws.deserializeAttachment()?.gone) return;
    this.drop(ws, 1000);
    for (const w of this.live()) if (w !== ws) this.tell(w, '!left');
  }
}
