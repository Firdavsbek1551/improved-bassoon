/** Collision + layout data used by BOTH the authoritative simulation and the renderer, so what you see is what blocks you. */
export type Box = { k: 'b'; x: number; z: number; hw: number; hd: number; top: number };
export type Cyl = { k: 'c'; x: number; z: number; r: number; top: number };
export type Collider = Box | Cyl;
export type Facing = 'S' | 'N' | 'E' | 'W';
export type Lot = { x: number; z: number; w: number; d: number; floors: number; face: Facing; style: number; shop?: string };
export type Seat = { id: string; x: number; z: number; yaw: number; y: number };

export const SEA_Y = -2.1;
export const QUAY_Z = 60;
export const CITY = { x0: -112, x1: 43, z0: -148, z1: 59 };
export const BRIDGE = { hw: 3.2, z0: 59, z1: 126 };
export const ARENA = { x: 0, z: 150, r: 25 };
export const POND = { x: -72, z: 10, r: 15 };
export const SPIRE = { x: 0, z: 0, r: 7.2 };
export const SPAWN = { x: 0, z: 40, yaw: Math.PI };
export const CHECKPOINTS = [{ id: 'quay', x: 0, z: 54 }];

/** Small deterministic PRNG so scenery is identical on every machine. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const LOTS: Lot[] = [
  // north side of the plaza, flanking the boulevard
  { x: -23, z: -44, w: 22, d: 20, floors: 5, face: 'S', style: 0, shop: 'hotel' },
  { x: 23, z: -44, w: 22, d: 20, floors: 5, face: 'S', style: 1, shop: 'gallery' },
  // east terrace: cafés and shops looking west over the plaza
  { x: 52, z: -24, w: 18, d: 18, floors: 4, face: 'W', style: 2, shop: 'books' },
  { x: 52, z: -5, w: 18, d: 18, floors: 3, face: 'W', style: 3, shop: 'cafe' },
  { x: 52, z: 14, w: 18, d: 18, floors: 4, face: 'W', style: 0, shop: 'atelier' },
  { x: 52, z: 33, w: 18, d: 18, floors: 3, face: 'W', style: 1, shop: 'bakery' },
  { x: 52, z: 50.5, w: 15, d: 18, floors: 5, face: 'W', style: 2, shop: 'music' },
  // boulevard, west and east
  { x: -20, z: -66, w: 20, d: 18, floors: 4, face: 'E', style: 3, shop: 'tea' }, { x: 20, z: -66, w: 20, d: 18, floors: 5, face: 'W', style: 0, shop: 'garage' },
  { x: -20, z: -88, w: 20, d: 18, floors: 6, face: 'E', style: 2 }, { x: 20, z: -88, w: 20, d: 18, floors: 4, face: 'W', style: 3 },
  { x: -20, z: -110, w: 20, d: 18, floors: 5, face: 'E', style: 1 }, { x: 20, z: -110, w: 20, d: 18, floors: 6, face: 'W', style: 2 },
  { x: -20, z: -132, w: 20, d: 18, floors: 7, face: 'E', style: 0 }, { x: 20, z: -132, w: 20, d: 18, floors: 7, face: 'W', style: 1 },
  // row closing the park to the north
  { x: -50, z: -60, w: 20, d: 16, floors: 3, face: 'S', style: 1 }, { x: -71, z: -60, w: 20, d: 16, floors: 4, face: 'S', style: 2 }, { x: -92, z: -60, w: 20, d: 16, floors: 3, face: 'S', style: 3 },
];

const r = rng(77);
export type Tree = { x: number; z: number; s: number; rot: number; kind: 0 | 1 };
export const TREES: Tree[] = [];
const addTree = (x: number, z: number, s: number, kind: 0 | 1 = 0) => TREES.push({ x, z, s, rot: r() * 6.28, kind });
for (let i = 0; i < 6; i++) { addTree(-7.6, -36 - i * 18.5, .8 + r() * .15); addTree(7.6, -36 - i * 18.5, .8 + r() * .15); }     // boulevard
for (const a of [0.45, 0.95, 2.19, 2.69, 3.8, 5.62]) addTree(Math.cos(a) * 24, Math.sin(a) * 24, .95, 1);                       // blossom ring
for (let i = 0; i < 260 && TREES.length < 62; i++) {                                                                               // park grove
  const x = -108 + r() * 72, z = -46 + r() * 98; const pd = Math.hypot(x - POND.x, z - POND.z);
  if (pd < POND.r + 5 || Math.abs(z - parkPathZ(x)) < 4 || x > -38 || TREES.some(t => Math.hypot(t.x - x, t.z - z) < 7)) continue;
  addTree(x, z, .85 + r() * .55, r() < .22 ? 1 : 0);
}
export function parkPathZ(x: number) { return 34 + Math.sin((x + 36) * .07) * 6; }

export const LAMPS: { x: number; z: number }[] = [];
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; LAMPS.push({ x: Math.cos(a) * 17, z: Math.sin(a) * 17 }); }
for (let i = 0; i < 7; i++) { LAMPS.push({ x: -6, z: -30 - i * 18.5 + 2 }, { x: 6, z: -30 - i * 18.5 + 2 }); }
for (let x = -100; x <= 40; x += 14) if (Math.abs(x) > 5) LAMPS.push({ x, z: 56.6 });

export const SEATS: Seat[] = [];
const bench = (id: string, x: number, z: number, yaw: number) => SEATS.push({ id, x, z, yaw, y: .0 });
for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6 + .0; bench('p' + i, Math.sin(a) * 12.5, Math.cos(a) * 12.5, a); }
for (let i = 0; i < 6; i++) bench('q' + i, -78 + i * 21 + (i > 3 ? 7 : 0), 54.6, 0);
bench('k0', -53, 6, -Math.PI / 2); bench('k1', -72, 30, Math.PI); bench('k2', -92, 14, Math.PI / 2);

export const TABLES: { x: number; z: number }[] = [];
for (const [cx, cz] of [[38, -9], [38, -4], [38, 1], [35, -6.5], [35, -1.5], [38, 30], [38, 35]] as const) TABLES.push({ x: cx, z: cz });
for (const [i, t] of TABLES.entries()) { SEATS.push({ id: 't' + i + 'a', x: t.x, z: t.z - .95, yaw: 0, y: 0 }, { id: 't' + i + 'b', x: t.x, z: t.z + .95, yaw: Math.PI, y: 0 }); }

/** Ruined columns around the trial arena. h < 2 means a broken stump. */
export const RUINS: { x: number; z: number; r: number; h: number }[] = [];
for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + .22; if (Math.abs(Math.sin(a) + 1) < .06) continue; RUINS.push({ x: ARENA.x + Math.cos(a) * 21.5, z: ARENA.z + Math.sin(a) * 21.5, r: .85, h: [7.2, 1.3, 7.2, 4.1, 7.2, 2.2, 5.6][i % 7] }); }

export const COLLIDERS: Collider[] = [];
for (const l of LOTS) { const side = l.face === 'E' || l.face === 'W'; COLLIDERS.push({ k: 'b', x: l.x, z: l.z, hw: (side ? l.d : l.w) / 2, hd: (side ? l.w : l.d) / 2, top: 999 }); }
COLLIDERS.push({ k: 'c', x: 0, z: 0, r: SPIRE.r, top: 1.05 }, { k: 'c', x: 0, z: 0, r: 2.6, top: 999 });
for (const t of TREES) COLLIDERS.push({ k: 'c', x: t.x, z: t.z, r: .32 * t.s, top: 999 });
for (const l of LAMPS) COLLIDERS.push({ k: 'c', x: l.x, z: l.z, r: .22, top: 999 });
for (const t of TABLES) COLLIDERS.push({ k: 'c', x: t.x, z: t.z, r: .5, top: .78 });
for (const c of RUINS) COLLIDERS.push({ k: 'c', x: c.x, z: c.z, r: c.r, top: c.h });

// uniform grid: a player only tests colliders in its own cell
const CELL = 12; const grid = new Map<number, Collider[]>(); const key = (cx: number, cz: number) => (cx + 500) * 1000 + cz + 500;
for (const c of COLLIDERS) { const ex = (c.k === 'b' ? c.hw : c.r) + 1.5, ez = (c.k === 'b' ? c.hd : c.r) + 1.5;
  for (let i = Math.floor((c.x - ex) / CELL); i <= Math.floor((c.x + ex) / CELL); i++) for (let j = Math.floor((c.z - ez) / CELL); j <= Math.floor((c.z + ez) / CELL); j++) { const k = key(i, j); const l = grid.get(k); if (l) l.push(c); else grid.set(k, [c]); } }
export const nearby = (x: number, z: number): Collider[] => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function terrainY(x: number, z: number): number {
  const ad = Math.hypot(x - ARENA.x, z - ARENA.z);
  if (ad < ARENA.r + 1.5) return .5;
  if (z > BRIDGE.z0 && Math.abs(x) <= BRIDGE.hw + .6) { const t = (z - BRIDGE.z0) / (BRIDGE.z1 - BRIDGE.z0); return .5 * smooth(0, 1, t) + Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * 3.2; }
  if (z > QUAY_Z) return SEA_Y - 3;
  const pd = Math.hypot(x - POND.x, z - POND.z); if (pd < POND.r) return -.85 * smooth(POND.r, POND.r - 5, pd);
  if (x < -40) { const roll = smooth(-40, -52, x) * smooth(58, 48, z) * smooth(-51, -42, z); return roll * (.55 + .55 * Math.sin(x * .09 + 1) * Math.cos(z * .08)) * smooth(POND.r, POND.r + 9, pd); }
  return 0;
}
/** Ground under a point, including low objects (≤ step height) one can stand on. */
export function groundY(x: number, z: number, y: number, step = .4): number {
  let g = terrainY(x, z);
  for (const c of nearby(x, z)) { if (c.top > y + step || c.top < g) continue; const inside = c.k === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r : Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd; if (inside) g = c.top; }
  return g;
}
/** Pushes a capsule out of obstacles and back inside the walkable world. */
export function resolve(p: { x: number; y: number; z: number }, radius: number) {
  for (let it = 0; it < 2; it++) for (const c of nearby(p.x, p.z)) {
    if (p.y >= c.top - .4) continue;
    if (c.k === 'c') { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + radius; if (d < m) { if (d < 1e-5) p.x += m; else { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } } }
    else { const dx = p.x - c.x, dz = p.z - c.z, ox = c.hw + radius - Math.abs(dx), oz = c.hd + radius - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += dx < 0 ? -ox : ox; else p.z += dz < 0 ? -oz : oz; } }
  }
  const ad = Math.hypot(p.x - ARENA.x, p.z - ARENA.z), onBridge = Math.abs(p.x) < BRIDGE.hw + .5 && p.z > 55 && p.z < ARENA.z;
  if (p.z > 75 && ad < ARENA.r + 6) { if (ad > ARENA.r - radius && !(onBridge && p.z < BRIDGE.z1 + 3)) { p.x = ARENA.x + (p.x - ARENA.x) / ad * (ARENA.r - radius); p.z = ARENA.z + (p.z - ARENA.z) / ad * (ARENA.r - radius); } else if (onBridge && ad > ARENA.r - radius) p.x = clamp(p.x, -BRIDGE.hw + radius, BRIDGE.hw - radius); }
  else if (p.z > CITY.z1 - radius) { if (Math.abs(p.x) < BRIDGE.hw) p.x = clamp(p.x, -BRIDGE.hw + radius, BRIDGE.hw - radius); else if (p.z > 75) p.x = clamp(p.x, -BRIDGE.hw + radius, BRIDGE.hw - radius); else p.z = CITY.z1 - radius; }
  else { p.x = clamp(p.x, CITY.x0, CITY.x1); p.z = Math.max(CITY.z0, p.z); }
}
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const inArena = (x: number, z: number) => Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 1;
export const angDiff = (a: number, b: number) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export type Landmark = { id: string; x: number; z: number; r: number };
export const DISCOVERIES: Landmark[] = [{ id: 'spire', x: 0, z: 0, r: 12 }, { id: 'pond', x: POND.x, z: POND.z, r: 21 }, { id: 'overlook', x: -100, z: 52, r: 8 }, { id: 'boulevard', x: 0, z: -118, r: 14 }, { id: 'arena', x: 0, z: 150, r: 20 }];
export const regionAt = (x: number, z: number) => z > 126 ? 'arena' : z > 60 ? 'bridge' : z > 46 && x > -40 ? 'quay' : x < -38 ? 'park' : z < -34 ? 'boulevard' : x > 26 ? 'terrace' : 'plaza';
