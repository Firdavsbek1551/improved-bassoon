import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';

export type AvatarLook = { body: 'f' | 'm'; hair: string; outfit: string; eyes: string };
type AnimIndex = { fps: number; bones: string[]; clips: { name: string; frames: number; offset: number }[] };

let animIndex: AnimIndex; let animData: Int16Array;

export async function loadAnims(base: string) {
  const [j, b] = await Promise.all([fetch(base + 'anims.json').then(r => r.json()), fetch(base + 'anims.bin').then(r => r.arrayBuffer())]);
  animIndex = j; animData = new Int16Array(b);
}

/** Clip bound to VRM humanoid node names. `reverse` replays a swing backwards (used as a back-slash). */
function makeClip(vrm: VRM, name: string, id: string, from = 0, to = 1, reverse = false): THREE.AnimationClip {
  const c = animIndex.clips.find(x => x.name === name); if (!c) throw new Error('clip ' + name);
  const nb = animIndex.bones.length, stride = 3 + nb * 4;
  const a = Math.floor(from * (c.frames - 1)), z = Math.ceil(to * (c.frames - 1)), n = z - a + 1;
  const times = new Float32Array(n), pos = new Float32Array(n * 3), q = animIndex.bones.map(() => new Float32Array(n * 4));
  const flip = vrm.meta.metaVersion === '0' ? -1 : 1;
  const hipH = vrm.humanoid.normalizedRestPose.hips!.position![1];
  for (let i = 0; i < n; i++) {
    times[i] = i / animIndex.fps;
    const o = c.offset + (reverse ? z - i : a + i) * stride;
    pos[i * 3] = animData[o] / 8000 * hipH * flip; pos[i * 3 + 1] = animData[o + 1] / 8000 * hipH; pos[i * 3 + 2] = animData[o + 2] / 8000 * hipH * flip;
    for (let k = 0; k < nb; k++) for (let m = 0; m < 4; m++) q[k][i * 4 + m] = animData[o + 3 + k * 4 + m] / 32767 * (m % 2 === 0 ? flip : 1);
  }
  const tracks: THREE.KeyframeTrack[] = [];
  animIndex.bones.forEach((bone, k) => {
    const node = vrm.humanoid.getNormalizedBoneNode(bone as never); if (!node) return;
    tracks.push(new THREE.QuaternionKeyframeTrack(node.name + '.quaternion', times as never, q[k] as never));
    if (bone === 'hips') tracks.push(new THREE.VectorKeyframeTrack(node.name + '.position', times as never, pos as never));
  });
  return new THREE.AnimationClip(id, (n - 1) / animIndex.fps, tracks);
}

export type AnimDef = { clip: string; loop?: boolean; from?: number; to?: number; reverse?: boolean; speed?: number };
export const ANIMS: Record<string, AnimDef> = {
  idle: { clip: 'Idle_Loop', loop: true }, walk: { clip: 'Walk_Loop', loop: true }, jog: { clip: 'Jog_Fwd_Loop', loop: true }, sprint: { clip: 'Sprint_Loop', loop: true },
  jump: { clip: 'Jump_Start' }, fall: { clip: 'Jump_Loop', loop: true }, land: { clip: 'Jump_Land' },
  roll: { clip: 'Roll' }, guard: { clip: 'Sword_Idle', loop: true },
  slash1: { clip: 'Sword_Attack', from: .13, to: .56 }, slash2: { clip: 'Sword_Attack', reverse: true, from: .13, to: .5 }, slash3: { clip: 'Sword_Attack', from: .1, to: .72 },
  cast: { clip: 'Spell_Simple_Shoot' }, charge: { clip: 'Spell_Simple_Idle_Loop', loop: true },
  hit: { clip: 'Hit_Chest' }, down: { clip: 'Death01' }, kneel: { clip: 'Fixing_Kneeling', loop: true },
  sit: { clip: 'Sitting_Idle_Loop', loop: true }, sitTalk: { clip: 'Sitting_Talking_Loop', loop: true }, talk: { clip: 'Idle_Talking_Loop', loop: true },
  dance: { clip: 'Dance_Loop', loop: true }, use: { clip: 'Interact' }, swim: { clip: 'Swim_Fwd_Loop', loop: true },
};

const loader = new GLTFLoader();
loader.register(p => {
  // <img>-based decoding works under stricter CSPs than fetch()ing blob: URLs, which ImageBitmapLoader does.
  (p as unknown as { textureLoader: THREE.TextureLoader }).textureLoader = new THREE.TextureLoader(p.options.manager);
  return new VRMLoaderPlugin(p);
});
const buffers = new Map<string, Promise<ArrayBuffer>>();
const fetchBuf = (url: string) => { let b = buffers.get(url); if (!b) buffers.set(url, b = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); })); return b; };

export class Avatar {
  readonly root = new THREE.Group();
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = ''; private blinkT = 2 + Math.random() * 3;
  private mats: { m: THREE.Material & Record<string, any>; kind: string }[] = [];
  readonly hand: THREE.Object3D; readonly head: THREE.Object3D;
  height = 1.6;

  static async load(url: string): Promise<Avatar> {
    const buf = await fetchBuf(url);
    const gltf = await loader.parseAsync(buf.slice(0), '');
    return new Avatar(gltf.userData.vrm as VRM);
  }
  constructor(readonly vrm: VRM) {
    VRMUtils.removeUnnecessaryVertices(vrm.scene); VRMUtils.combineSkeletons(vrm.scene); VRMUtils.rotateVRM0(vrm);
    vrm.scene.traverse(o => {
      const me = o as THREE.Mesh; o.frustumCulled = false; if (!me.isMesh) return;
      me.castShadow = true; me.receiveShadow = true;
      for (const m of Array.isArray(me.material) ? me.material : [me.material]) {
        const x = m as THREE.Material & Record<string, any>;
        const n = x.name; x.userData.base = x.color?.clone(); x.userData.shade = x.shadeColorFactor?.clone();
        this.mats.push({ m: x, kind: /HAIR/i.test(n) ? 'hair' : /Iris/i.test(n) ? 'eyes' : /Tops|Bottoms|Neck/i.test(n) ? 'outfit' : /Shoes/i.test(n) ? 'shoes' : 'other' });
        if (x.isMToonMaterial) { x.shadingToonyFactor = .82; x.shadingShiftFactor = -.12; x.giEqualizationFactor = .75; if (!x.isOutline) x.parametricRimLiftFactor = .02; }
      }
    });
    this.root.add(vrm.scene);
    this.mixer = new THREE.AnimationMixer(vrm.scene);
    this.hand = vrm.humanoid.getRawBoneNode('rightHand')!; this.head = vrm.humanoid.getRawBoneNode('head')!;
    vrm.scene.updateMatrixWorld(true); this.height = this.head.getWorldPosition(new THREE.Vector3()).y + .18;
  }
  setLook(l: Partial<AvatarLook>) {
    for (const { m, kind } of this.mats) {
      const c = kind === 'hair' ? l.hair : kind === 'eyes' ? l.eyes : kind === 'outfit' ? l.outfit : undefined; if (!c || !m.color) continue;
      const col = new THREE.Color(c);
      if (m.isOutline) { m.outlineColorFactor?.copy(col).multiplyScalar(.25); }
      m.color.copy(col); m.shadeColorFactor?.copy(col).multiply(new THREE.Color(.62, .56, .7));
    }
  }
  /** Invisible to the camera yet still casting a shadow — first-person mode. */
  setGhost(on: boolean) { for (const { m } of this.mats) { m.colorWrite = !on; m.depthWrite = !on; } }
  action(name: string) {
    let a = this.actions.get(name);
    if (!a) {
      const d = ANIMS[name];
      a = this.mixer.clipAction(makeClip(this.vrm, d.clip, name, d.from, d.to, d.reverse));
      if (!d.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(name, a);
    }
    return a;
  }
  play(name: string, fade = .18, speed = 1, restart = false) {
    const a = this.action(name); a.timeScale = speed;
    if (this.current === name && !restart) return;
    const prev = this.current ? this.actions.get(this.current) : undefined;
    this.current = name;
    if (prev && prev !== a) prev.fadeOut(fade);
    a.reset().setEffectiveWeight(1).fadeIn(prev && prev !== a ? fade : 0).play();
  }
  get playing() { return this.current; }
  duration(name: string) { return this.action(name).getClip().duration; }
  expression(name: string, v: number) { this.vrm.expressionManager?.setValue(name, v); }
  update(dt: number) {
    this.mixer.update(dt);
    this.blinkT -= dt; const em = this.vrm.expressionManager;
    if (em) { em.setValue('blink', this.blinkT < .14 && this.blinkT > 0 ? Math.sin((.14 - this.blinkT) / .14 * Math.PI) : 0); if (this.blinkT < 0) this.blinkT = 1.6 + Math.random() * 4; }
    this.vrm.update(dt);
  }
}
