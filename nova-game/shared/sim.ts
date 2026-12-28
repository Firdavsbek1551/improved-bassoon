import { AOI_RADIUS, DT, DAY_SECONDS } from './config.ts';
import { ACTIONS, B, DOWN_BLEED, MAX_EN, MAX_HP, PROTECT_TIME, RESPAWN_TIME, REVIVE_HP, REVIVE_TIME, COMBAT_LINGER, newPlayer, stepPlayer, transition, type ActionId, type Element, type Input, type Look, type PlayerState, type StepHooks } from './player.ts';
import { ATTACKS, AURA, BASE_HP, DEAD, STEAM, inAttack, newWarden, stepEnemy, type Enemy } from './enemy.ts';
import { LootLedger } from './loot.ts';
import { CHECKPOINTS, SPAWN, angDiff, inArena, rng } from './world.ts';

export type Ev =
  | { e: 'hit'; x: number; y: number; z: number; n: number; el: Element | null; crit: boolean; by: number; tgt: number }
  | { e: 'hurt'; id: number; n: number } | { e: 'evade'; id: number } | { e: 'heal'; id: number; n: number }
  | { e: 'react'; kind: 'steam'; x: number; y: number; z: number; by: number }
  | { e: 'act'; id: number; a: ActionId; yaw: number; el: Element }
  | { e: 'strike'; id: number; atk: string; x: number; z: number; yaw: number }
  | { e: 'stagger' | 'dead' | 'wake'; id: number } | { e: 'down' | 'revived' | 'respawn'; id: number; by?: number }
  | { e: 'loot'; id: number; shards: number };
export type Remote = Pick<PlayerState, 'id' | 'name' | 'look' | 'x' | 'y' | 'z' | 'yaw' | 'air' | 'hp' | 'el' | 'mode' | 'act' | 'actT' | 'emote' | 'revive' | 'protect' | 'bot'> & { v: number };
export type Snapshot = { t: 's'; tick: number; time: number; me: PlayerState; ps: Remote[]; es: Enemy[]; ev: Ev[] };
type Slot = { s: PlayerState; q: Input[]; last: Input; idle: number; budget: number; ev: Ev[]; stats: { dropped: number } };

/** Authoritative world: owns every outcome. Clients only ever submit `Input`. */
export class Sim {
  tick = 0; time: number; nextId = 1;
  readonly players = new Map<number, Slot>(); readonly enemies: Enemy[] = [newWarden(1)];
  readonly threat = new Map<number, number>(); readonly loot = new LootLedger();
  private rnd: () => number; private hooks: StepHooks;
  constructor(seed = 1, time = .36) {
    this.rnd = rng(seed); this.time = time;
    this.hooks = { aim: (p, lock) => this.aim(p, lock), onAct: (p, a) => this.emit({ e: 'act', id: p.id, a, yaw: p.actYaw, el: p.el }, p.x, p.z), onStrike: (p, a) => this.strike(p, a) };
  }
  join(name: string, look: Look, bot = false, at: { x: number; z: number; yaw: number } = SPAWN): PlayerState {
    const id = this.nextId++; const a = id * 2.4, r = id === 1 ? 0 : 2.2; const s = newPlayer(id, name, look, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, at.yaw); if (bot) s.bot = true;
    this.players.set(id, { s, q: [], last: { q: 0, mx: 0, mz: 0, yaw: 0, b: 0 }, idle: 0, budget: 4, ev: [], stats: { dropped: 0 } }); return s;
  }
  leave(id: number) { this.players.delete(id); this.threat.delete(id); }
  /** Bounded queue + one-step-per-tick budget: sending inputs faster does not make anyone move faster. */
  input(id: number, i: Input) { const p = this.players.get(id); if (!p) return; const lastQ = p.q.length ? p.q[p.q.length - 1].q : p.s.n; if (i.q <= lastQ) return; if (p.q.length >= 12) { p.stats.dropped++; p.q.shift(); } p.q.push(i); }

  emit(ev: Ev, x?: number, z?: number, only?: number) { for (const p of this.players.values()) { if (p.s.bot || (only !== undefined && p.s.id !== only)) continue; if (x !== undefined && Math.hypot(p.s.x - x, p.s.z - z!) > AOI_RADIUS) continue; if (p.ev.length < 200) p.ev.push(ev); } }

  step() {
    this.tick++; this.time = (this.time + DT / DAY_SECONDS) % 1;
    for (const p of this.players.values()) {
      p.budget = Math.min(6, p.budget + 1); let n = p.q.length > 3 ? 2 : p.q.length ? 1 : 0; n = Math.min(n, p.budget);
      if (!n) { if (++p.idle > 8) stepPlayer(p.s, { ...p.last, q: p.s.n, mx: 0, mz: 0, b: 0, em: undefined }, DT, this.hooks); }
      while (n--) { p.idle = 0; p.budget--; p.last = p.q.shift()!; stepPlayer(p.s, p.last, DT, this.hooks); }
      this.lifecycle(p);
    }
    for (const e of this.enemies) this.stepEnemy(e);
  }

  private lifecycle(p: Slot) {
    const s = p.s, held = p.last.b;
    if (s.mode === 'downed') {
      s.downT += DT; const r = s.reviver ? this.players.get(s.reviver)?.s : undefined;
      if (r && r.mode === 'reviving' && Math.hypot(r.x - s.x, r.z - s.z) < 2.6) {
        s.revive += DT / REVIVE_TIME;
        if (s.revive >= 1 && transition(s, 'combat')) { s.hp = Math.round(MAX_HP * REVIVE_HP); s.protect = PROTECT_TIME / 2; s.combatT = COMBAT_LINGER; s.revive = 0; s.reviver = 0; transition(r, 'combat'); this.loot.contribute(r.id, 400); this.emit({ e: 'revived', id: s.id, by: r.id }, s.x, s.z); return; }
      } else { s.reviver = 0; s.revive = Math.max(0, s.revive - DT * .05); /* mostly survives an interruption, or two people could never save each other mid-fight */ }
      if (((held & B.RESPAWN && s.downT > 1) || s.downT > DOWN_BLEED) && transition(s, 'respawning')) { const o = s.reviver ? this.players.get(s.reviver)?.s : undefined; if (o) transition(o, 'combat'); s.reviver = 0; s.revive = 0; }
    } else if (s.mode === 'respawning') {
      if (s.modeT >= RESPAWN_TIME && transition(s, 'idle')) { const c = CHECKPOINTS[0]; s.x = c.x; s.z = c.z; s.y = 0; s.vx = s.vy = s.vz = 0; s.yaw = 0; s.hp = MAX_HP; s.stamina = 100; s.protect = PROTECT_TIME; s.combatT = 0; this.emit({ e: 'respawn', id: s.id }, s.x, s.z); }
    } else if (s.mode === 'reviving') {
      if (![...this.players.values()].some(o => o.s.reviver === s.id)) transition(s, 'combat');
    } else {
      if (held & B.USE && !s.act && !s.air) { const t = this.reviveTarget(s); if (t && transition(s, 'reviving')) { t.reviver = s.id; s.yaw = Math.atan2(t.x - s.x, t.z - s.z); s.emote = ''; } }
      if (s.mode === 'idle' && s.hp < MAX_HP) s.hp = Math.min(MAX_HP, s.hp + 60 * DT);
    }
  }
  reviveTarget(s: PlayerState) { let best: PlayerState | undefined, bd = 2.3; for (const { s: o } of this.players.values()) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (o !== s && o.mode === 'downed' && !o.reviver && d < bd) { bd = d; best = o; } } return best; }

  /** Soft targeting: the locked enemy, else the closest one roughly in front. */
  private aim(p: PlayerState, lock?: number): number | null {
    let best: Enemy | undefined, score = 9; for (const e of this.enemies) { if (e.mode === 'dead') continue; const d = Math.hypot(e.x - p.x, e.z - p.z); const s = lock === e.id ? 0 : d; if (d < (lock === e.id ? 22 : 7.5) && s < score) { score = s; best = e; } }
    return best ? Math.atan2(best.x - p.x, best.z - p.z) : null;
  }
  private enterCombat(p: PlayerState) { p.combatT = COMBAT_LINGER; if (p.mode === 'idle') transition(p, 'combat'); }

  private strike(p: PlayerState, a: ActionId) {
    const d = ACTIONS[a]; const el: Element | null = d.element === 'own' ? p.el : a === 'ult' ? p.el : (d.element as Element | undefined) ?? null;
    if (a === 'skillTide') for (const { s } of this.players.values()) if (s.mode !== 'downed' && s.mode !== 'respawning' && Math.hypot(s.x - p.x, s.z - p.z) < d.range) { const n = Math.min(MAX_HP - s.hp, Math.round(MAX_HP * .12)); if (n > 0) { s.hp += n; this.emit({ e: 'heal', id: s.id, n }, s.x, s.z); if (inArena(p.x, p.z)) this.loot.contribute(p.id, n * .5); } }
    for (const e of this.enemies) {
      if (e.mode === 'dead') continue; const dx = e.x - p.x, dz = e.z - p.z, dist = Math.hypot(dx, dz) - 1.1; if (dist > d.range || Math.abs(angDiff(Math.atan2(dx, dz), p.actYaw)) > d.arc / 2 + .15 && dist > .6) continue;
      this.damage(e, p, d.dmg, d.poise, el); p.energy = Math.min(MAX_EN, p.energy + d.energy); this.enterCombat(p);
      if (a === 'ult' && e.hp > 0) this.apply(e, p, p.el === 'ember' ? 'tide' : 'ember');   // the finisher carries both affinities, so it always reacts
    }
  }
  damage(e: Enemy, p: PlayerState, base: number, poise: number, el: Element | null) {
    const crit = this.rnd() < .12; const n = Math.round(base * (.94 + this.rnd() * .12) * (crit ? 1.6 : 1) * (e.mode === 'stagger' ? 1.5 : 1));
    const real = Math.min(e.hp, n); e.hp -= real; this.loot.contribute(p.id, real); this.threat.set(p.id, (this.threat.get(p.id) ?? 0) * .97 + n);
    if (e.mode === 'dormant') { e.mode = 'chase'; e.t = 0; this.emit({ e: 'wake', id: e.id }, e.x, e.z); }
    this.emit({ e: 'hit', x: e.x, y: e.y + 1.7, z: e.z, n, el, crit, by: p.id, tgt: e.id }, e.x, e.z);
    if (e.mode !== 'stagger') { e.poise -= poise; if (e.poise <= 0 && e.hp > 0) { e.poise = 0; e.mode = 'stagger'; e.t = 0; e.atk = null; this.emit({ e: 'stagger', id: e.id }, e.x, e.z); } }
    if (e.hp <= 0) return this.kill(e); if (e.hp < e.max * .5) e.phase = 2; if (el) this.apply(e, p, el);
  }
  /** Elemental status. A second, different affinity consumes the first and detonates Steam. */
  private apply(e: Enemy, p: PlayerState, el: Element) {
    if (!e.aura || e.aura === el) { e.aura = el; e.auraT = AURA; return; }
    e.aura = null; e.auraT = 0; e.steamT = STEAM; p.energy = Math.min(MAX_EN, p.energy + 12); p.cdSwap = 0;
    this.emit({ e: 'react', kind: 'steam', x: e.x, y: e.y + 1.2, z: e.z, by: p.id }, e.x, e.z); this.damage(e, p, 140, 26, null);
  }
  private kill(e: Enemy) {
    if (e.mode === 'dead') return; e.mode = 'dead'; e.t = 0; e.atk = null; e.aura = null; this.emit({ e: 'dead', id: e.id }, e.x, e.z);
    const present = new Set([...this.players.values()].filter(p => inArena(p.s.x, p.s.z)).map(p => p.s.id));
    for (const g of this.loot.settle(e.enc, present, this.rnd)) { const s = this.players.get(g.player)!.s; s.shards += g.shards; this.emit({ e: 'loot', id: s.id, shards: g.shards }, undefined, undefined, s.id); }
    this.threat.clear();
  }
  private stepEnemy(e: Enemy) {
    const alive = [...this.players.values()].map(p => p.s).filter(s => inArena(s.x, s.z) && s.mode !== 'downed' && s.mode !== 'respawning');
    if (e.mode === 'dead') { e.t += DT; if (e.t > DEAD) Object.assign(e, newWarden(e.id), { enc: e.enc + 1 }); return; }
    if (e.mode === 'dormant' && e.hp === e.max) { const n = Math.max(1, alive.length); e.max = e.hp = Math.round(BASE_HP * (1 + .55 * (n - 1))); }
    if (!alive.length && e.mode !== 'dormant') { Object.assign(e, newWarden(e.id), { enc: e.enc + 1, seq: e.seq }); this.threat.clear(); this.loot.reset(); return; }  // full reset: no chipping it down across deaths
    const was = e.mode; stepEnemy(e, DT, alive, this.threat, this.rnd, () => this.enemyStrike(e)); if (was === 'dormant' && e.mode === 'chase') this.emit({ e: 'wake', id: e.id }, e.x, e.z);
    if (e.mode !== 'dormant') for (const s of alive) this.enterCombat(s);
  }
  private enemyStrike(e: Enemy) {
    const a = ATTACKS[e.atk!]; this.emit({ e: 'strike', id: e.id, atk: e.atk!, x: e.ax, z: e.az, yaw: e.ayaw }, e.x, e.z);
    for (const { s } of this.players.values()) if (inAttack(e, s.x, s.z) && !(s.air && s.y > e.y + 1.3 && e.atk === 'sweep')) this.hurt(s, Math.round(a.dmg * (e.steamT > 0 ? .7 : 1)));
  }
  hurt(s: PlayerState, n: number) {
    if (s.mode === 'downed' || s.mode === 'respawning' || s.protect > 0) return; if (s.inv > 0) { this.emit({ e: 'evade', id: s.id }, s.x, s.z); s.energy = Math.min(MAX_EN, s.energy + 8); return; }
    s.hp = Math.max(0, s.hp - n); this.emit({ e: 'hurt', id: s.id, n }, s.x, s.z); this.enterCombat(s); if (s.mode === 'reviving') transition(s, 'combat');
    if (s.hp <= 0) { if (transition(s, 'downed')) { s.act = null; s.queued = false; s.downT = 0; s.revive = 0; s.reviver = 0; s.emote = ''; this.emit({ e: 'down', id: s.id }, s.x, s.z); } }
    else if (s.act !== 'ult') { s.act = 'hit'; s.actT = 0; s.actYaw = s.yaw; s.fired = true; s.queued = false; }
  }
  snapshot(id: number): Snapshot | null {
    const p = this.players.get(id); if (!p) return null; const ev = p.ev; p.ev = []; const r2 = (v: number) => Math.round(v * 100) / 100; const ps: Remote[] = [];
    for (const { s } of this.players.values()) if (s.id !== id && Math.hypot(s.x - p.s.x, s.z - p.s.z) < AOI_RADIUS) ps.push({ id: s.id, name: s.name, look: s.look, bot: s.bot, x: r2(s.x), y: r2(s.y), z: r2(s.z), yaw: r2(s.yaw), v: r2(Math.hypot(s.vx, s.vz)), air: s.air, hp: Math.round(s.hp), el: s.el, mode: s.mode, act: s.act, actT: r2(s.actT), emote: s.emote, revive: r2(s.revive), protect: r2(s.protect) });
    const es = this.enemies.filter(e => Math.hypot(e.x - p.s.x, e.z - p.s.z) < AOI_RADIUS).map(e => { const c = { ...e }; for (const k of ['x', 'y', 'z', 'yaw', 't', 'dur', 'ax', 'az', 'ayaw', 'auraT', 'steamT', 'poise'] as const) c[k] = r2(c[k]); return c; });
    return { t: 's', tick: this.tick, time: this.time, me: { ...p.s }, ps, es, ev };
  }
}
