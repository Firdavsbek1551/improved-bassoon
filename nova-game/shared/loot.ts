/** Idempotent personal loot. A (encounter, player) pair can be paid exactly once, whatever messages arrive. */
export type Grant = { player: number; shards: number };
export class LootLedger {
  private paid = new Set<string>();
  private share = new Map<number, number>();
  /** Damage, healing and revives all count, so support play earns the same reward as damage. */
  contribute(player: number, amount: number) { this.share.set(player, (this.share.get(player) ?? 0) + amount); }
  static readonly MIN = 120;
  settle(encounter: number, present: Set<number>, rnd: () => number): Grant[] {
    const out: Grant[] = [];
    for (const [player, amount] of this.share) {
      const k = encounter + ':' + player; if (amount < LootLedger.MIN || !present.has(player) || this.paid.has(k)) continue;
      this.paid.add(k); out.push({ player, shards: 3 + Math.floor(rnd() * 3) });
    }
    this.share.clear(); return out;
  }
  reset() { this.share.clear(); }
  get contributors() { return this.share.size; }
}
