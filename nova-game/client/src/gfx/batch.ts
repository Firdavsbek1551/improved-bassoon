/** Collects thousands of small architectural parts and bakes them into a few large meshes, cut into cells for culling. */
import * as THREE from 'three';
type Buf = { p: number[]; n: number[]; u: number[]; c: number[]; i: number[] };
const CELL = 52; const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
export type Mat = string;
export class Batch {
  private bufs = new Map<string, Buf>(); frame = new THREE.Matrix4(); uvScale: Record<string, number>;
  constructor(uvScale: Record<string, number>) { this.uvScale = uvScale; }
  at(x: number, y: number, z: number, ry = 0) { this.frame.makeRotationY(ry).setPosition(x, y, z); return this; }
  private buf(mat: Mat, x: number, z: number): Buf { const k = mat + '|' + Math.floor(x / CELL) + '|' + Math.floor(z / CELL); let b = this.bufs.get(k); if (!b) this.bufs.set(k, b = { p: [], n: [], u: [], c: [], i: [] }); return b; }
  /** Axis-aligned (in the current frame) box; `skip` drops hidden faces: any of "xXyYzZ" (lower = negative side). */
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation = '#fff', skip = '', rot?: THREE.Euler) {
    const M = rot ? _m.makeRotationFromEuler(rot).setPosition(x, y, z).premultiply(this.frame) : _m.makeTranslation(x, y, z).premultiply(this.frame);
    _nm.getNormalMatrix(M); const e = M.elements, b = this.buf(mat, e[12], e[14]), s = this.uvScale[mat] ?? .25; _c.set(color); const W = w / 2, H = h / 2, D = d / 2;
    const face = (nx: number, ny: number, nz: number, q: number[][], uw: number, vh: number, uo: number, vo: number) => { const k = b.p.length / 3; _n.set(nx, ny, nz).applyMatrix3(_nm).normalize(); q.forEach((a, i) => { _v.set(a[0], a[1], a[2]).applyMatrix4(M); b.p.push(_v.x, _v.y, _v.z); b.n.push(_n.x, _n.y, _n.z); b.u.push((uo + (i === 1 || i === 2 ? uw : 0)) * s, (vo + (i > 1 ? vh : 0)) * s); b.c.push(_c.r, _c.g, _c.b); }); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const ox = x - W + e[12] * .37, oy = y - H, oz = z - D + e[14] * .37;
    if (!skip.includes('Z')) face(0, 0, 1, [[-W, -H, D], [W, -H, D], [W, H, D], [-W, H, D]], w, h, ox, oy);
    if (!skip.includes('z')) face(0, 0, -1, [[W, -H, -D], [-W, -H, -D], [-W, H, -D], [W, H, -D]], w, h, ox, oy);
    if (!skip.includes('X')) face(1, 0, 0, [[W, -H, D], [W, -H, -D], [W, H, -D], [W, H, D]], d, h, oz, oy);
    if (!skip.includes('x')) face(-1, 0, 0, [[-W, -H, -D], [-W, -H, D], [-W, H, D], [-W, H, -D]], d, h, oz, oy);
    if (!skip.includes('Y')) face(0, 1, 0, [[-W, H, D], [W, H, D], [W, H, -D], [-W, H, -D]], w, d, ox, oz);
    if (!skip.includes('y')) face(0, -1, 0, [[-W, -H, -D], [W, -H, -D], [W, -H, D], [-W, -H, D]], w, d, ox, oz);
  }
  geo(mat: Mat, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, color: THREE.ColorRepresentation = '#fff', rot?: THREE.Euler, scale: number | THREE.Vector3 = 1, uv = 1) {
    const S = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale; const M = _m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(rot ?? new THREE.Euler()), S).premultiply(this.frame); _nm.getNormalMatrix(M);
    const b = this.buf(mat, M.elements[12], M.elements[14]), k = b.p.length / 3, P = g.getAttribute('position'), Q = g.getAttribute('normal'), U = g.getAttribute('uv'), C = g.getAttribute('color'); _c.set(color);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(_v.x, _v.y, _v.z); _n.fromBufferAttribute(Q, i).applyMatrix3(_nm).normalize(); b.n.push(_n.x, _n.y, _n.z); b.u.push(U ? U.getX(i) * uv : 0, U ? U.getY(i) * uv : 0); if (C) b.c.push(_c.r * C.getX(i), _c.g * C.getY(i), _c.b * C.getZ(i)); else b.c.push(_c.r, _c.g, _c.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(k + i);
  }
  build(mats: Record<string, THREE.Material>, noCast: string[] = []): THREE.Group {
    const G = new THREE.Group(); for (const [k, b] of this.bufs) { const name = k.split('|')[0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); g.computeBoundingSphere(); const mat = mats[name]; if (!mat) throw new Error('material ' + name); const m = new THREE.Mesh(g, mat); m.castShadow = !noCast.includes(name); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = k; G.add(m); } this.bufs.clear(); return G;
  }
}
