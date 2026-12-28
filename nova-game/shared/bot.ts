/** Companion brain. It has no privileges: it reads the same public state and emits the same `Input` a human would. */
import { B, type Input, type PlayerState } from './player.ts';
import { inAttack } from './enemy.ts';
import { ARENA, angDiff } from './world.ts';
import type { Sim } from './sim.ts';

export class Bot {
  private q = 0; private n = 0; private strafe = 1; private swapT = 3; private reactT = 0; private seen = -1;
  constructor(private sim: Sim, readonly id: number, private leader: () => PlayerState | undefined) {}
  think() {
    const me = this.sim.players.get(this.id)?.s; if (!me) return; this.n++;
    const i: Input = { q: ++this.q, mx: 0, mz: 0, yaw: 0, b: 0 }; const e = this.sim.enemies[0], L = this.leader();
    const go = (x: number, z: number, stop: number, run = false) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (d < stop) return true; i.mx = dx / d; i.mz = dz / d; if (run) i.b |= B.SPRINT; return false; };
    const pulse = (b: number, every = 4) => { if (this.n % every === 0) i.b |= b; };
    const down = [...this.sim.players.values()].map(p => p.s).find(s => s.id !== me.id && s.mode === 'downed');
    const fight = e.mode !== 'dead' && e.mode !== 'dormant' && L && L.z > 126;
    if (me.mode === 'downed') { if (me.downT > 14) i.b |= B.RESPAWN; }
    else {
      if (e.mode === 'windup' && this.seen !== e.seq) { this.seen = e.seq; this.reactT = .38 + Math.random() * .4; }     // human-like reaction delay
      this.reactT -= 1 / 30; const danger = e.mode === 'windup' && this.reactT < 0 && inAttack(e, me.x, me.z, .8);
      if (danger) {
        if (e.atk === 'halo') go(e.x, e.z, 1.6, true); else if (e.atk === 'lance') { const s = (me.x - e.ax) * Math.cos(e.ayaw) - (me.z - e.az) * Math.sin(e.ayaw) >= 0 ? 1 : -1; i.mx = Math.cos(e.ayaw) * s; i.mz = -Math.sin(e.ayaw) * s; }
        else { const dx = me.x - e.ax, dz = me.z - e.az, d = Math.hypot(dx, dz) || 1; i.mx = dx / d; i.mz = dz / d; }
        if (e.dur - e.t < .35) pulse(B.DODGE, 2);
      } else if (down && Math.hypot(down.x - me.x, down.z - me.z) < 45) { if (go(down.x, down.z, 1.6, true)) i.b |= B.USE; }
      else if (fight) {
        const d = Math.hypot(e.x - me.x, e.z - me.z); this.swapT -= 1 / 30;
        if (d > 3) go(e.x, e.z, 2.9, d > 9);
        else if (me.energy >= 100) pulse(B.ULT); else if ((me.el === 'ember' ? me.cdEmber : me.cdTide) <= 0) pulse(B.SKILL);
        else if (this.swapT < 0) { this.swapT = 5; i.b |= B.SWAP; } else if (this.n % 90 < 58) pulse(B.ATTACK, 7);
        else { const a = Math.atan2(me.x - e.x, me.z - e.z); i.mx = Math.cos(a) * this.strafe; i.mz = -Math.sin(a) * this.strafe; if (this.n % 90 === 89) this.strafe *= -1; i.b |= B.WALK; }
      } else if (L && L.mode !== 'respawning') {
        const back = L.yaw + 2.5; const tx = L.x + Math.sin(back) * 1.9, tz = L.z + Math.cos(back) * 1.9, d = Math.hypot(tx - me.x, tz - me.z);
        if (d > 1.1 && (d > 3 || Math.hypot(L.vx, L.vz) > .5)) { let gx = tx, gz = tz; if (L.z > 62 !== me.z > 62 && Math.abs(me.x) > 2.2) { gx = 0; gz = me.z > 62 ? ARENA.z - 20 : 54; } go(gx, gz, .4, d > 9); if (d < 2.2 && Math.hypot(L.vx, L.vz) < 2.4) i.b |= B.WALK; }
        else if (Math.abs(angDiff(L.yaw, me.yaw)) < 0) i.b |= 0;
      }
    }
    this.sim.input(this.id, i);
  }
}
