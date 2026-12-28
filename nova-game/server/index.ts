import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { randomBytes } from 'node:crypto'; import { performance } from 'node:perf_hooks';
import { WebSocketServer, type WebSocket } from 'ws';
import { DT, PROTOCOL, SNAPSHOT_EVERY } from '../shared/config.ts'; import { Sim } from '../shared/sim.ts'; import { parse } from './protocol.ts';

const PORT = +(process.env.PORT ?? 8787), CAP = +(process.env.ROOM_CAP ?? 60), GRACE = 45_000, LOGOUT_LOCK = 10_000;
const DIST = path.resolve(import.meta.dirname, '../dist');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

type Session = { id: number; token: string; ws: WebSocket | null; gone: number };
type Room = { name: string; sim: Sim; sessions: Map<string, Session>; ms: number[]; bytes: number };
const rooms: Room[] = [];
const newRoom = (): Room => { const r = { name: 'city-' + (rooms.length + 1), sim: new Sim(Date.now() & 0xffff), sessions: new Map<string, Session>(), ms: [] as number[], bytes: 0 }; rooms.push(r); return r; };
/** Fill the busiest room that still has space: people should meet people. */
const pick = () => rooms.filter(r => r.sessions.size < CAP).sort((a, b) => b.sessions.size - a.sessions.size)[0] ?? newRoom();

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (url === '/health') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ ok: true, rooms: rooms.map(r => { const s = [...r.ms].sort((a, b) => a - b); return { name: r.name, players: r.sessions.size, tickP50: s[s.length >> 1], tickP99: s[Math.floor(s.length * .99)], bytes: r.bytes }; }) })); }
  const f = path.join(DIST, url === '/' ? 'index.html' : url); if (!f.startsWith(DIST + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(f)] ?? 'application/octet-stream'); res.setHeader('x-content-type-options', 'nosniff'); fs.createReadStream(f).pipe(res);
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024, perMessageDeflate: false });
wss.on('connection', ws => {
  let room: Room | null = null, ses: Session | null = null, tokens = 90, last = Date.now(), bad = 0;
  const hi = setTimeout(() => ws.close(4001, 'hello timeout'), 5000);
  ws.on('message', d => {
    const now = Date.now(); tokens = Math.min(90, tokens + (now - last) * .06); last = now; if (--tokens < 0) return ws.close(4008, 'rate');       // 60 msg/s sustained
    const m = parse(d.toString()); if (!m) { if (++bad > 10) ws.close(4002, 'bad input'); return; }
    if (m.t === 'ping') return ws.send(JSON.stringify({ t: 'pong', c: m.c }));
    if (m.t === 'hello') {
      if (ses) return; clearTimeout(hi); if (m.v !== PROTOCOL) return ws.close(4003, 'version');
      if (m.token) for (const r of rooms) { const s = r.sessions.get(m.token); if (s) { s.ws?.close(4009, 'replaced'); room = r; ses = s; break; } }                    // resume the very same body after a drop
      if (!ses) { room = pick(); const p = room.sim.join(m.name, m.look); ses = { id: p.id, token: randomBytes(24).toString('base64url'), ws: null, gone: 0 }; room.sessions.set(ses.token, ses); }
      ses.ws = ws; ses.gone = 0; const slot = room!.sim.players.get(ses.id)!; slot.q.length = 0;
      return ws.send(JSON.stringify({ t: 'welcome', id: ses.id, token: ses.token, room: room!.name, n: slot.s.n }));
    }
    if (room && ses) room.sim.input(ses.id, m.i);
  });
  ws.on('close', () => { clearTimeout(hi); if (ses && ses.ws === ws) { ses.ws = null; ses.gone = Date.now(); } }); ws.on('error', () => {});
});
let next = performance.now();
setInterval(() => {
  const now = performance.now(); let guard = 0;
  while (now >= next && guard++ < 5) { next += DT * 1000;
    for (const r of rooms) { const t = performance.now(); r.sim.step();
      if (r.sim.tick % SNAPSHOT_EVERY === 0) for (const s of r.sessions.values()) if (s.ws && s.ws.readyState === 1 && s.ws.bufferedAmount < 262144) { const b = JSON.stringify(r.sim.snapshot(s.id)); r.bytes += b.length; s.ws.send(b); }
      r.ms.push(performance.now() - t); if (r.ms.length > 1800) r.ms.shift(); } }
  if (now - next > 500) next = now;
}, 4);
setInterval(() => { const now = Date.now(); for (const r of rooms) for (const [k, s] of r.sessions) if (s.gone) { const p = r.sim.players.get(s.id)?.s; const fighting = p && p.mode !== 'idle'; if (now - s.gone > GRACE + (fighting ? LOGOUT_LOCK : 0)) { r.sim.leave(s.id); r.sessions.delete(k); } } }, 1000);  // pulling the plug mid-fight leaves the body in the world
server.listen(PORT, () => console.log(`server on http://localhost:${PORT}`));
