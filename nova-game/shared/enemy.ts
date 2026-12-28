import { ARENA, angDiff, clamp, terrainY } from './world.ts';
import type { Element } from './player.ts';

export type EMode = 'dormant' | 'chase' | 'windup' | 'recover' | 'stagger' | 'dead';
export type Attack = 'sweep' | 'slam' | 'lance' | 'halo';
export type Enemy = {
  id: number; kind: 'warden'; x: number; y: number; z: number; yaw: number; hp: number; max: number; poise: number; mode: EMode; t: number; dur: number;
  atk: Attack | null; ax: number; az: number; ayaw: number; aura: Element | null; auraT: number; steamT: number; enc: number; phase: 1 | 2; seq: number;
};
export const ATTACKS: Record<Attack, { wind: number; rec: number; dmg: number; r: number; r2?: number; arc?: number; w?: number }> = {
  sweep: { wind: .95, rec: .9, dmg: 150, r: 5.6, arc: 2.3 },
  slam: { wind: 1.15, rec: 1.1, dmg: 210, r: 3.8 },
  lance: { wind: 1.05, rec: .9, dmg: 180, r: 20, w: 1.3 },
  halo: { wind: 1.7, rec: 1.5, dmg: 270, r: 13, r2: 4.2 },     // safe pocket next to the boss: rewards moving IN
};
export const POISE = 100, STAGGER = 4, DEAD = 12, AURA = 9, STEAM = 6, BASE_HP = 5200;
export const newWarden = (id: number): Enemy => ({ id, kind: 'warden', x: ARENA.x, y: .5, z: ARENA.z + 8, yaw: Math.PI, hp: BASE_HP, max: BASE_HP, poise: POISE, mode: 'dormant', t: 0, dur: 0, atk: null, ax: 0, az: 0, ayaw: 0, aura: null, auraT: 0, steamT: 0, enc: 1, phase: 1, seq: 0 });

/** Is a point inside the telegraphed area? The renderer draws exactly this shape. */
export function inAttack(e: Pick<Enemy, 'atk' | 'ax' | 'az' | 'ayaw'>, x: number, z: number, pad = .25): boolean {
  if (!e.atk) return false; const a = ATTACKS[e.atk], dx = x - e.ax, dz = z - e.az, d = Math.hypot(dx, dz);
  if (e.atk === 'sweep') return d < a.r + pad && (d < 1.4 || Math.abs(angDiff(Math.atan2(dx, dz), e.ayaw)) < a.arc! / 2 + .08);
  if (e.atk === 'slam') return d < a.r + pad;
  if (e.atk === 'halo') return d < a.r + pad && d > a.r2! - pad;
  const f = dx * Math.sin(e.ayaw) + dz * Math.cos(e.ayaw), s = dx * Math.cos(e.ayaw) - dz * Math.sin(e.ayaw); return f > -1 && f < a.r && Math.abs(s) < a.w! + pad;
}
export type Target = { id: number; x: number; z: number };
export function stepEnemy(e: Enemy, dt: number, targets: Target[], threat: Map<number, number>, rnd: () => number, strike: () => void) {
  e.t += dt; e.steamT = Math.max(0, e.steamT - dt); e.auraT = Math.max(0, e.auraT - dt); if (!e.auraT) e.aura = null;
  const near = (t: Target) => Math.hypot(t.x - e.x, t.z - e.z);
  let tg: Target | undefined, best = -1; for (const t of targets) { const s = (threat.get(t.id) ?? 0) + 260 / (2 + near(t)); if (s > best) { best = s; tg = t; } }
  const set = (m: EMode) => { e.mode = m; e.t = 0; };
  const face = (yaw: number, v: number) => { e.yaw += clamp(angDiff(yaw, e.yaw), -v * dt, v * dt); };
  const slow = e.steamT > 0 ? .6 : 1;                                   // Steam: clouded core, slower wind-ups
  switch (e.mode) {
    case 'dormant': if (tg && near(tg) < 17) set('chase'); break;
    case 'chase': {
      if (!tg) { if (e.t > 6) set('dormant'); break; }
      const d = near(tg), yaw = Math.atan2(tg.x - e.x, tg.z - e.z); face(yaw, 3.2);
      if (d > 3.6) { const v = (e.phase === 2 ? 4.4 : 3.5) * slow; e.x += Math.sin(e.yaw) * v * dt; e.z += Math.cos(e.yaw) * v * dt; }
      if (e.t > (e.phase === 2 ? .45 : .8)) {
        const r = rnd(); let a: Attack | null = null;
        if (e.phase === 2 && r < .24) a = 'halo'; else if (d < 5) a = r < .62 ? 'sweep' : 'slam'; else if (d < 9) a = r < .55 ? 'slam' : 'lance'; else if (d < 18) a = r < .7 ? 'lance' : null;
        if (a) { e.atk = a; e.ayaw = yaw; e.yaw = yaw; e.ax = a === 'slam' ? tg.x : e.x; e.az = a === 'slam' ? tg.z : e.z; e.dur = ATTACKS[a].wind * (e.phase === 2 ? .88 : 1) / slow; e.seq++; set('windup'); }
      } break;
    }
    case 'windup': {
      if (e.atk === 'slam' && e.t > e.dur * .55) { const k = Math.min(1, dt / Math.max(dt, e.dur - e.t)); const dx = e.ax - e.x, dz = e.az - e.z, d = Math.hypot(dx, dz); if (d > 1.6) { e.x += dx * k * .8; e.z += dz * k * .8; } }
      if (e.t >= e.dur) { strike(); if (e.mode === 'windup') { set('recover'); e.dur = ATTACKS[e.atk!].rec; } } break;
    }
    case 'recover': if (e.t >= e.dur) { e.atk = null; set('chase'); } break;
    case 'stagger': if (e.t >= STAGGER) { e.poise = POISE; set('chase'); } break;
    case 'dead': break;
  }
  const dx = e.x - ARENA.x, dz = e.z - ARENA.z, d = Math.hypot(dx, dz), m = ARENA.r - 5.5; if (d > m) { e.x = ARENA.x + dx / d * m; e.z = ARENA.z + dz / d * m; }
  e.y = terrainY(e.x, e.z);
}
