// Developer tool: contact sheet of avatars/poses. Open /lab.html?a=avatar_f,npc_a&p=idle,slash1&t=.4
import * as THREE from 'three'; import { Avatar, loadAnims } from './avatar.ts';
const q = new URLSearchParams(location.search); const as = (q.get('a') ?? 'avatar_f').split(','), ps = (q.get('p') ?? 'idle').split(','), t = +(q.get('t') ?? .3);
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#9fb6bd'); const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(2, 3, 4); s.add(sun, new THREE.HemisphereLight('#cfe4ff', '#a59a88', 1.4));
await loadAnims('./assets/'); let i = 0; const n = as.length * ps.length;
for (const a of as) for (const p of ps) { const v = await Avatar.load(`./assets/${a}.glb`); v.root.position.x = (i++ - (n - 1) / 2) * 1.25; if (q.get('hair')) v.setLook({ hair: '#' + q.get('hair'), outfit: '#' + q.get('outfit') }); v.root.rotation.y = +(q.get('r') ?? 0); s.add(v.root); v.play(p); for (let k = 0; k < 10; k++) v.update(t / 10); v.root.updateMatrixWorld(true); }
const c = new THREE.PerspectiveCamera(+(q.get('f') ?? 28), innerWidth / innerHeight, .1, 100); c.position.set(0, +(q.get('y') ?? 1), +(q.get('d') ?? 5)); c.lookAt(0, +(q.get('y') ?? .9), 0); r.render(s, c); document.title = 'ready';
