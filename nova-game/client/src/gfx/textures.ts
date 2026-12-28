/** All surface detail is synthesised here at load time: no image downloads, one consistent hand. */
import * as THREE from 'three';
import { rng } from '../../../shared/world.ts';

const N = 512;
type Field = Float32Array;
const wrap = (v: number, n: number) => ((v % n) + n) % n;
export function noise(seed: number, freq: number): (u: number, v: number) => number {
  const r = rng(seed), g = new Float32Array(freq * freq); for (let i = 0; i < g.length; i++) g[i] = r();
  return (u, v) => { const x = u * freq, y = v * freq, x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = wrap(x0, freq), b = wrap(x0 + 1, freq), c = wrap(y0, freq) * freq, d = wrap(y0 + 1, freq) * freq; return (g[c + a] * (1 - fx) + g[c + b] * fx) * (1 - fy) + (g[d + a] * (1 - fx) + g[d + b] * fx) * fy; };
}
export function fbm(seed: number, freq: number, oct = 4) { const l = Array.from({ length: oct }, (_, i) => noise(seed + i * 31, freq << i)); return (u: number, v: number) => { let s = 0, a = .5, t = 0; for (const n of l) { s += n(u, v) * a; t += a; a *= .5; } return s / t; }; }

function canvasTex(px: Uint8ClampedArray, srgb: boolean, n = N) { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d')!.putImageData(new ImageData(px as never, n, n), 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export type Surface = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
/** Builds albedo (near-white, tinted by vertex colour), normal and roughness from one height + tone function. */
export function surface(fn: (u: number, v: number) => { h: number; c: number; r: number; tint?: [number, number, number] }, bump: number): Surface {
  const H: Field = new Float32Array(N * N), col = new Uint8ClampedArray(N * N * 4), rou = new Uint8ClampedArray(N * N * 4), nor = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, s = fn((x + .5) / N, (y + .5) / N), t = s.tint ?? [1, 1, 1]; H[i] = s.h; for (let k = 0; k < 3; k++) { col[i * 4 + k] = s.c * t[k] * 255; rou[i * 4 + k] = s.r * 255; } col[i * 4 + 3] = rou[i * 4 + 3] = 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, dx = (H[y * N + wrap(x + 1, N)] - H[y * N + wrap(x - 1, N)]) * bump, dy = (H[wrap(y + 1, N) * N + x] - H[wrap(y - 1, N) * N + x]) * bump, l = 1 / Math.hypot(dx, dy, 1); nor[i] = (-dx * l * .5 + .5) * 255; nor[i + 1] = (dy * l * .5 + .5) * 255; nor[i + 2] = (l * .5 + .5) * 255; nor[i + 3] = 255; }
  return { map: canvasTex(col, true), normalMap: canvasTex(nor, false), roughnessMap: canvasTex(rou, false) };
}
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Coursed blocks with bevelled edges. rows × cols per tile, running bond. */
export function blocks(seed: number, rows: number, cols: number, gap: number, vary: number, bump = 5, soft = .55): Surface {
  const n = fbm(seed, 8, 5), big = fbm(seed + 9, 4, 3), r = rng(seed), tone = Array.from({ length: rows * cols }, () => 1 - r() * vary);
  return surface((u, v) => { const ry = v * rows, row = Math.floor(ry), sh = row % 2 ? .5 : 0, rx = u * cols + sh, c = wrap(Math.floor(rx), cols), fx = (rx % 1 + 1) % 1, fy = ry % 1, ex = Math.min(fx, 1 - fx) / cols, ey = Math.min(fy, 1 - fy) / rows, wob = (n(u, v) - .5) * gap * 1.2, e = sm(gap * .35, gap * 1.5, Math.min(ex, ey) + wob), g = n(u, v), t = tone[row * cols + c];
    return { h: e * .8 + g * .3 + t * .5, c: (soft + (1 - soft) * e) * t * (.86 + .14 * g) * (.92 + .08 * big(u, v)), r: .95 - .25 * e * t, tint: [1, .985 + .015 * t, .95 + .05 * t] }; }, bump);
}
export function plaster(seed: number): Surface { const n = fbm(seed, 6, 6), f = fbm(seed + 3, 32, 3); return surface((u, v) => { const a = n(u, v), b = f(u, v); return { h: a * .5 + b * .3, c: .9 + .1 * a, r: .86 + .1 * b }; }, 2.2); }
export function roofTiles(seed: number): Surface { const rows = 10, cols = 10, r = rng(seed), tone = Array.from({ length: 100 }, () => .78 + r() * .22), n = fbm(seed, 16, 3);
  return surface((u, v) => { const ry = v * rows, row = Math.floor(ry), fy = ry % 1, rx = u * cols + (row % 2 ? .5 : 0), c = wrap(Math.floor(rx), cols), fx = (rx % 1 + 1) % 1, lip = .5 + Math.sqrt(Math.max(0, .25 - (fx - .5) ** 2)), inside = fy < lip, t = inside ? tone[row * cols + c] : tone[wrap(row + 1, rows) * cols + wrap(c + (row % 2 ? 0 : 1), cols)]; const edge = inside ? sm(0, .12, lip - fy) : .35, round = 1 - (fx - .5) ** 2 * 2.2; return { h: (inside ? fy * .9 : 0) + round * .35, c: t * (.5 + .5 * edge) * (.85 + .15 * n(u, v)), r: .55 + .3 * (1 - t) }; }, 5); }
export function wood(seed: number): Surface { const n = fbm(seed, 4, 5), g = noise(seed + 5, 64); return surface((u, v) => { const p = Math.floor(u * 5), fx = u * 5 % 1, e = sm(0, .05, Math.min(fx, 1 - fx)), s = g(u * .97, v * .06 + p * .37 % 1) * .6 + n(u, v * .25) * .4; return { h: e + s * .4, c: (.6 + .4 * e) * (.72 + .28 * s) * (.88 + .12 * ((p * 7 % 5) / 5)), r: .62 + .25 * s }; }, 3); }
export function lawn(seed: number): Surface { const n = fbm(seed, 8, 6), f = noise(seed + 2, 128); return surface((u, v) => { const a = n(u, v), b = f(u, v); return { h: b, c: .62 + .28 * a + .14 * b, r: .95 }; }, 3); }
export function rock(seed: number): Surface { const n = fbm(seed, 4, 7), m = fbm(seed + 8, 8, 4); return surface((u, v) => { const a = Math.abs(n(u, v) - .5) * 2, b = m(u, v); return { h: a * 2 + b, c: .62 + .38 * sm(0, .5, a) * (.7 + .3 * b), r: .92 }; }, 6); }

/** A painted clump of leaves with alpha; blossoms use the same brush with rounder petals. */
export function leafClump(seed: number, petals: boolean): THREE.Texture {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, r = rng(seed);
  for (let i = 0; i < 130; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * n * .4, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, s = (petals ? 9 : 12) * (.7 + r() * .7), l = 58 + (i / 130) * 42; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `hsl(0 0% ${l}%)`; g.beginPath(); if (petals) for (let k = 0; k < 5; k++) { g.moveTo(0, 0); g.ellipse(Math.cos(k * 1.257) * s * .5, Math.sin(k * 1.257) * s * .5, s * .5, s * .36, k * 1.257, 0, 6.29); } else { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .62, s, 0); g.quadraticCurveTo(0, s * .62, -s, 0); } g.fill(); g.restore(); }
  const im = g.getImageData(0, 0, n, n); for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) im.data[i] = im.data[i + 1] = im.data[i + 2] = 190; g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function radial(stops: [number, string][], n = 128) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [a, b] of stops) q.addColorStop(a, b); g.fillStyle = q; g.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
