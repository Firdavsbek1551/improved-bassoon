/** Pure, deterministic player simulation. The server runs it with authority; the client runs the very same code to predict. */
import { angDiff, clamp, groundY, inArena, resolve, SEATS } from './world.ts';

export type Element = 'ember' | 'tide';
export type Mode = 'idle' | 'combat' | 'downed' | 'reviving' | 'respawning';
export const B = { JUMP: 1, SPRINT: 2, DODGE: 4, ATTACK: 8, SKILL: 16, ULT: 32, SWAP: 64, USE: 128, RESPAWN: 256, WALK: 512 } as const;
export type Input = { q: number; mx: number; mz: number; yaw: number; b: number; lock?: number; em?: string };
export type Look = { body: 'c' | 'a' | 'm'; hair: string; outfit: string; eyes: string };
export type ActionId = 'a1' | 'a2' | 'a3' | 'charged' | 'skillEmber' | 'skillTide' | 'ult' | 'dodge' | 'hit';
export type PlayerState = {
  id: number; name: string; look: Look; bot?: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; air: boolean;
  hp: number; stamina: number; energy: number; el: Element; mode: Mode;
  act: ActionId | null; actT: number; actYaw: number; fired: boolean; queued: boolean; holdT: number; prevB: number;
  cdEmber: number; cdTide: number; cdSwap: number; cdDodge: number; regenT: number; inv: number;
  combatT: number; downT: number; revive: number; reviver: number; protect: number; modeT: number;
  emote: string; shards: number; n: number;
};

export const MAX_HP = 1000, MAX_ST = 100, MAX_EN = 100, RADIUS = .34;
export const SPEED = { walk: 1.9, jog: 5, sprint: 8.2 };
export const DOWN_BLEED = 30, REVIVE_TIME = 3, REVIVE_HP = .35, RESPAWN_TIME = 2.2, PROTECT_TIME = 4, COMBAT_LINGER = 6;

export type ActionDef = { dur: number; hit: number; lunge: number; range: number; arc: number; dmg: number; poise: number; cancel: number; element?: 'own' | Element; energy: number };
export const ACTIONS: Record<ActionId, ActionDef> = {
  a1: { dur: .5, hit: .2, lunge: 3.2, range: 3.1, arc: 2.2, dmg: 42, poise: 6, cancel: .34, energy: 3 },
  a2: { dur: .5, hit: .2, lunge: 3.2, range: 3.1, arc: 2.4, dmg: 48, poise: 6, cancel: .34, energy: 3 },
  a3: { dur: .82, hit: .36, lunge: 5.5, range: 3.6, arc: 3.2, dmg: 86, poise: 14, cancel: .66, element: 'own', energy: 5 },
  charged: { dur: .95, hit: .42, lunge: 6.5, range: 4.2, arc: 6.3, dmg: 150, poise: 22, cancel: .8, element: 'own', energy: 6 },
  skillEmber: { dur: .75, hit: .3, lunge: 0, range: 8, arc: 1.5, dmg: 130, poise: 18, cancel: .6, element: 'ember', energy: 14 },
  skillTide: { dur: .8, hit: .3, lunge: 0, range: 5.8, arc: 6.3, dmg: 96, poise: 12, cancel: .62, element: 'tide', energy: 14 },
  ult: { dur: 1.7, hit: .95, lunge: 0, range: 8.5, arc: 6.3, dmg: 380, poise: 55, cancel: 1.5, energy: 0 },
  dodge: { dur: .62, hit: 9, lunge: 0, range: 0, arc: 0, dmg: 0, poise: 0, cancel: .5, energy: 0 },
  hit: { dur: .42, hit: 9, lunge: 0, range: 0, arc: 0, dmg: 0, poise: 0, cancel: .42, energy: 0 },
};
export const COOLDOWN = { ember: 6, tide: 8, swap: .8, dodge: .3 };
export const COST = { dodge: 24, charged: 20, sprint: 11, jump: 6 };

/** Every legal mode change. Anything not listed here is refused by `transition`. */
const LEGAL: Record<Mode, Mode[]> = {
  idle: ['combat', 'downed', 'reviving'],
  combat: ['idle', 'downed', 'reviving'],
  reviving: ['idle', 'combat', 'downed'],
  downed: ['combat', 'respawning'],
  respawning: ['idle'],
};
export function transition(p: PlayerState, to: Mode): boolean {
  if (!LEGAL[p.mode].includes(to)) return false;
  p.mode = to; p.modeT = 0; return true;
}

export function newPlayer(id: number, name: string, look: Look, x: number, z: number, yaw: number): PlayerState {
  return { id, name, look, x, y: groundY(x, z, 10), z, vx: 0, vy: 0, vz: 0, yaw, air: false, hp: MAX_HP, stamina: MAX_ST, energy: 40, el: 'ember', mode: 'idle', act: null, actT: 0, actYaw: 0, fired: false, queued: false, holdT: 0, prevB: 0,
    cdEmber: 0, cdTide: 0, cdSwap: 0, cdDodge: 0, regenT: 0, inv: 0, combatT: 0, downT: 0, revive: 0, reviver: 0, protect: 0, modeT: 0, emote: '', shards: 0, n: 0 };
}
export const EMOTES = ['dance', 'talk'];

export type StepHooks = { onAct?(p: PlayerState, a: ActionId): void; onStrike?(p: PlayerState, a: ActionId): void; aim?(p: PlayerState, lock?: number): number | null };
const turn = (from: number, to: number, max: number) => from + clamp(angDiff(to, from), -max, max);

function begin(p: PlayerState, a: ActionId, yaw: number, h?: StepHooks) { p.act = a; p.actT = 0; p.actYaw = yaw; p.fired = false; p.queued = false; p.emote = ''; h?.onAct?.(p, a); }

export function stepPlayer(p: PlayerState, i: Input, dt: number, h?: StepHooks) {
  const press = i.b & ~p.prevB; p.prevB = i.b; p.n = i.q; p.modeT += dt;
  for (const k of ['cdEmber', 'cdTide', 'cdSwap', 'cdDodge', 'inv', 'protect', 'regenT', 'combatT'] as const) p[k] = Math.max(0, p[k] - dt);
  if (p.regenT <= 0) p.stamina = Math.min(MAX_ST, p.stamina + 26 * dt);
  let mx = i.mx, mz = i.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const moving = ml > .12; const locked = p.mode === 'downed' || p.mode === 'respawning';

  if (p.mode === 'reviving') { if (!(i.b & B.USE) || moving || press & (B.ATTACK | B.DODGE | B.JUMP)) transition(p, 'combat'); }
  if (i.em !== undefined && !locked && !p.act) p.emote = EMOTES.includes(i.em) || (i.em.startsWith('sit:') && SEATS.some(s => 'sit:' + s.id === i.em && Math.hypot(s.x - p.x, s.z - p.z) < 3)) ? i.em : '';
  if (p.emote && (moving || press & ~B.USE)) p.emote = '';
  const seat = p.emote.startsWith('sit:') ? SEATS.find(s => 'sit:' + s.id === p.emote) : undefined;
  if (seat) { p.x = seat.x; p.z = seat.z; p.y = groundY(seat.x, seat.z, .2, .2); p.yaw = seat.yaw; p.vx = p.vy = p.vz = 0; p.air = false; return; }

  if (!locked && p.mode !== 'reviving') {
    if (i.b & B.ATTACK) p.holdT += dt; else p.holdT = 0;
    const cur = p.act ? ACTIONS[p.act] : null; const free = !cur || p.actT >= cur.cancel;
    const aim = () => h?.aim?.(p, i.lock) ?? (moving ? Math.atan2(mx, mz) : p.yaw);
    if (press & B.DODGE && p.cdDodge <= 0 && p.stamina >= COST.dodge && !p.air && p.act !== 'dodge' && p.act !== 'hit' && p.act !== 'ult') {
      p.stamina -= COST.dodge; p.regenT = .9; p.cdDodge = ACTIONS.dodge.dur + COOLDOWN.dodge; p.inv = Math.max(p.inv, .42); begin(p, 'dodge', moving ? Math.atan2(mx, mz) : p.yaw, h);
    } else if (press & B.SWAP && p.cdSwap <= 0) { p.el = p.el === 'ember' ? 'tide' : 'ember'; p.cdSwap = COOLDOWN.swap; }
    else if (free && !p.air) {
      if (press & B.ULT && p.energy >= MAX_EN) { p.energy = 0; p.inv = Math.max(p.inv, 1.2); begin(p, 'ult', aim(), h); }
      else if (press & B.SKILL && (p.el === 'ember' ? p.cdEmber : p.cdTide) <= 0) { if (p.el === 'ember') p.cdEmber = COOLDOWN.ember; else p.cdTide = COOLDOWN.tide; begin(p, p.el === 'ember' ? 'skillEmber' : 'skillTide', aim(), h); }
      else if (p.holdT > .42 && p.stamina >= COST.charged && p.act !== 'charged') { p.stamina -= COST.charged; p.regenT = .8; p.holdT = -9; begin(p, 'charged', aim(), h); }
      else if (press & B.ATTACK || p.queued) begin(p, p.act === 'a1' ? 'a2' : p.act === 'a2' ? 'a3' : 'a1', aim(), h);
    } else if (press & B.ATTACK && cur && p.act !== 'hit' && p.actT > .08) p.queued = true;
  }

  let tx = 0, tz = 0, accel = p.air ? 9 : 34;
  if (p.act) {
    const d = ACTIONS[p.act]; p.actT += dt; p.yaw = turn(p.yaw, p.actYaw, 22 * dt); accel = 60;
    if (p.act === 'dodge') { const v = p.actT < .46 ? 9.2 : 3; tx = Math.sin(p.actYaw) * v; tz = Math.cos(p.actYaw) * v; }
    else if (d.lunge && p.actT < d.hit) { tx = Math.sin(p.actYaw) * d.lunge; tz = Math.cos(p.actYaw) * d.lunge; }
    if (!p.fired && p.actT >= d.hit) { p.fired = true; h?.onStrike?.(p, p.act); }
    if (p.actT >= d.dur || (moving && p.actT >= d.cancel && !p.queued)) p.act = null;
  } else if (!locked && p.mode !== 'reviving' && moving) {
    const sprint = !!(i.b & B.SPRINT) && p.stamina > 1 && !(i.b & B.WALK); const v = i.b & B.WALK || ml < .55 ? SPEED.walk : sprint ? SPEED.sprint : SPEED.jog;
    if (sprint && p.combatT > 0) { p.stamina = Math.max(0, p.stamina - COST.sprint * dt); p.regenT = Math.max(p.regenT, .5); }   // free outside combat: exploring should never feel punished
    tx = mx / Math.max(.01, Math.hypot(mx, mz)) * v; tz = mz / Math.max(.01, Math.hypot(mx, mz)) * v;
    p.yaw = turn(p.yaw, Math.atan2(mx, mz), 11 * dt);
  }
  if (press & B.JUMP && !p.air && !p.act && !locked && p.mode !== 'reviving') { p.vy = 6.4; p.air = true; }
  const dvx = tx - p.vx, dvz = tz - p.vz, dv = Math.hypot(dvx, dvz), mv = accel * dt; const f = dv > mv ? mv / dv : 1; p.vx += dvx * f; p.vz += dvz * f;
  p.x += p.vx * dt; p.z += p.vz * dt; resolve(p, RADIUS);
  const g = groundY(p.x, p.z, p.y);
  if (p.air) { p.vy -= 17.5 * dt; p.y += p.vy * dt; if (p.y <= g && p.vy <= 0) { p.y = g; p.vy = 0; p.air = false; } }
  else if (p.y - g > .55) { p.air = true; p.vy = 0; } else { p.y += (g - p.y) * Math.min(1, 18 * dt); if (Math.abs(g - p.y) < .002) p.y = g; }
  // quantise: keeps client prediction and server bit-identical after JSON transport
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'actT', 'stamina', 'energy'] as const) p[k] = Math.round(p[k] * 1e4) / 1e4;
  if (p.combatT <= 0 && p.mode === 'combat' && !inArena(p.x, p.z)) transition(p, 'idle');
}
