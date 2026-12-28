/** Parses untrusted messages into trusted types. Anything malformed returns null and never reaches the simulation. */
import type { Input, Look } from '../shared/player.ts';
export type Hello = { t: 'hello'; v: number; name: string; look: Look; token?: string };
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const hex = (v: unknown, d: string) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
export function cleanName(v: unknown): string { const s = typeof v === 'string' ? v.normalize('NFKC').replace(/[^\p{L}\p{N} ʻʼ'_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : ''; return s.length >= 2 ? s : 'Mehmon'; }
export function parse(raw: string): Hello | { t: 'i'; i: Input } | { t: 'ping'; c: number } | null {
  let m: any; try { m = JSON.parse(raw); } catch { return null; } if (!m || typeof m !== 'object') return null;
  if (m.t === 'i') { const i = m.i; if (!i || !num(i.q, 1, 2 ** 40) || !Number.isInteger(i.q) || !num(i.mx, -1.01, 1.01) || !num(i.mz, -1.01, 1.01) || !num(i.yaw, -1e4, 1e4) || !num(i.b, 0, 1023) || !Number.isInteger(i.b)) return null;
    const o: Input = { q: i.q, mx: i.mx, mz: i.mz, yaw: i.yaw, b: i.b }; if (num(i.lock, 1, 1e6)) o.lock = i.lock; if (typeof i.em === 'string' && i.em.length < 16) o.em = i.em; return { t: 'i', i: o }; }
  if (m.t === 'ping' && num(m.c, 0, 1e15)) return { t: 'ping', c: m.c };
  if (m.t === 'hello' && num(m.v, 0, 1e4)) { const l = m.look ?? {}; return { t: 'hello', v: m.v, name: cleanName(m.name), token: typeof m.token === 'string' && /^[\w-]{20,64}$/.test(m.token) ? m.token : undefined, look: { body: ['c', 'a', 'm'].includes(l.body) ? l.body : 'c', hair: hex(l.hair, '#ffffff'), outfit: hex(l.outfit, '#ffffff'), eyes: hex(l.eyes, '#ffffff') } }; }
  return null;
}
