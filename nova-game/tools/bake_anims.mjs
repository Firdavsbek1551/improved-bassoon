// Retargets Quaternius' Universal Animation Library (CC0) onto the VRM humanoid and writes a compact binary.
// usage: node tools/bake_anims.mjs AnimationLibrary_Godot_Standard.gltf public/assets/anims
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self = globalThis; globalThis.ProgressEvent = class { constructor(t, o) { Object.assign(this, { type: t }, o); } };
const [, , src, dst] = process.argv;
const g = JSON.parse(fs.readFileSync(src, 'utf8'));
for (const b of g.buffers) if (!b.uri.startsWith('data:')) b.uri = 'data:application/octet-stream;base64,' + fs.readFileSync(path.join(path.dirname(src), b.uri)).toString('base64');
delete g.images; delete g.textures; delete g.samplers;
for (const m of g.materials ?? []) { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; delete m.pbrMetallicRoughness; }
const gltf = await new Promise((ok, no) => new GLTFLoader().parse(JSON.stringify(g), '', ok, no));
const F = ['Thumb:thumb', 'Index:f_index', 'Middle:f_middle', 'Ring:f_ring', 'Little:f_pinky'];
const map = [['hips', 'DEF-hips', null], ['spine', 'DEF-spine.001', 'hips'], ['chest', 'DEF-spine.002', 'spine'], ['upperChest', 'DEF-spine.003', 'chest'], ['neck', 'DEF-neck', 'upperChest'], ['head', 'DEF-head', 'neck']];
for (const [s, S] of [['left', 'L'], ['right', 'R']]) {
  map.push([s + 'Shoulder', 'DEF-shoulder.' + S, 'upperChest'], [s + 'UpperArm', 'DEF-upper_arm.' + S, s + 'Shoulder'], [s + 'LowerArm', 'DEF-forearm.' + S, s + 'UpperArm'], [s + 'Hand', 'DEF-hand.' + S, s + 'LowerArm'],
    [s + 'UpperLeg', 'DEF-thigh.' + S, 'hips'], [s + 'LowerLeg', 'DEF-shin.' + S, s + 'UpperLeg'], [s + 'Foot', 'DEF-foot.' + S, s + 'LowerLeg'], [s + 'Toes', 'DEF-toe.' + S, s + 'Foot']);
  for (const f of F) { const [a, b] = f.split(':'); const seg = a === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal'];
    seg.forEach((n, i) => map.push([s + a + n, `DEF-${b}.0${i + 1}.${S}`, i ? s + a + seg[i - 1] : s + 'Hand'])); }
}
const find = n => gltf.scene.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
const nodes = map.map(m => { const o = find(m[1]); if (!o) throw Error('no bone ' + m[1]); return o; });
const mixer = new THREE.AnimationMixer(gltf.scene);
const pose = (clip, t) => { mixer.stopAllAction(); const a = mixer.clipAction(clip); a.reset().setLoop(THREE.LoopOnce).play(); a.clampWhenFinished = true; mixer.setTime(t); gltf.scene.updateMatrixWorld(true); };
const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
pose(gltf.animations.find(a => a.name === 'A_TPose'), 0);
const rest = nodes.map(wq), hip0 = nodes[0].getWorldPosition(new THREE.Vector3());
const FPS = 30, out = [], clips = []; let off = 0;
for (const clip of gltf.animations) {
  if (/TPose|_RM$|Pistol_(Aim|Rel|Shoot|Idle)|Crouch|Torch|Push/.test(clip.name)) continue;
  const n = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const a = new Int16Array(n * (3 + map.length * 4)); let k = 0;
  for (let f = 0; f < n; f++) {
    pose(clip, Math.min(clip.duration - 1e-4, f / FPS));
    const p = nodes[0].getWorldPosition(new THREE.Vector3());
    for (const v of [(p.x - hip0.x) / hip0.y, p.y / hip0.y, (p.z - hip0.z) / hip0.y]) a[k++] = Math.max(-32767, Math.min(32767, Math.round(v * 8000)));
    const D = {};
    map.forEach(([name, , par], i) => {
      const d = D[name] = wq(nodes[i]).multiply(rest[i].clone().invert());
      const l = par ? D[par].clone().invert().multiply(d) : d.clone(); if (l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w);
      for (const v of [l.x, l.y, l.z, l.w]) a[k++] = Math.round(v * 32767);
    });
  }
  out.push(Buffer.from(a.buffer)); clips.push({ name: clip.name, frames: n, offset: off }); off += a.length;
}
fs.writeFileSync(dst + '.bin', Buffer.concat(out));
fs.writeFileSync(dst + '.json', JSON.stringify({ fps: FPS, bones: map.map(m => m[0]), clips }));
console.log(clips.map(c => c.name + ':' + c.frames).join(' '), (off * 2 / 1024 | 0) + 'KB', 'hip', hip0.toArray(), 'thigh L x', nodes[map.findIndex(m => m[0] === 'leftUpperLeg')].getWorldPosition(new THREE.Vector3()).x);
