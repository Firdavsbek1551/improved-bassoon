import * as THREE from 'three';
type Key = { t: number; top: string; mid: string; hor: string; sun: string; si: number; amb: string; gnd: string; ai: number; lit: string; shade: string; exp: number };
/** The day as a painter would plan it: eight colour scripts, blended. */
const K: Key[] = [
  { t: 0, top: '#081530', mid: '#14294f', hor: '#2b4a70', sun: '#9dbcf5', si: .75, amb: '#5877b5', gnd: '#2b3047', ai: .85, lit: '#54699a', shade: '#1b2b52', exp: 1.15 },
  { t: .2, top: '#14254f', mid: '#3c4a80', hor: '#8a6f8c', sun: '#a9b8ea', si: .55, amb: '#6f80b8', gnd: '#3c3a52', ai: .85, lit: '#a97f9d', shade: '#353f72', exp: 1.12 },
  { t: .265, top: '#3c6aa8', mid: '#93a9cf', hor: '#ffc79a', sun: '#ffb27a', si: 2.1, amb: '#a9b7e0', gnd: '#7a6a68', ai: 1, lit: '#ffd9bd', shade: '#8f8fb9', exp: 1.05 },
  { t: .36, top: '#2f7fd0', mid: '#79b8ea', hor: '#d3ebf5', sun: '#ffe6c2', si: 3.3, amb: '#b9d5fa', gnd: '#a3937e', ai: 1.15, lit: '#ffffff', shade: '#a9c0df', exp: 1 },
  { t: .5, top: '#2274cc', mid: '#6bb0ea', hor: '#cfeaf6', sun: '#fff3dc', si: 3.7, amb: '#bcd8fb', gnd: '#a99a85', ai: 1.2, lit: '#ffffff', shade: '#a8c2e2', exp: .97 },
  { t: .64, top: '#2f72bd', mid: '#83b4dd', hor: '#ffe3bd', sun: '#ffdca4', si: 3.5, amb: '#b6cbf0', gnd: '#a88f78', ai: 1.1, lit: '#fff3df', shade: '#a3b0d2', exp: 1 },
  { t: .725, top: '#3a5b9e', mid: '#b99fb8', hor: '#ffb070', sun: '#ff9a55', si: 2.8, amb: '#a9a9d6', gnd: '#8a6a60', ai: 1, lit: '#ffcf9c', shade: '#9a7fa3', exp: 1.05 },
  { t: .775, top: '#1f3163', mid: '#6b5a8e', hor: '#e58a74', sun: '#c79bc4', si: .8, amb: '#7f83bd', gnd: '#4d4258', ai: .9, lit: '#d98f92', shade: '#4d4a7c', exp: 1.12 },
  { t: .85, top: '#0a1836', mid: '#1b315c', hor: '#3b557f', sun: '#9dbcf5', si: .75, amb: '#5f7dbb', gnd: '#2d3148', ai: .85, lit: '#5a6fa0', shade: '#1e2f58', exp: 1.15 },
];
const C = (s: string) => new THREE.Color(s); const A = K.map(k => ({ ...k, top: C(k.top), mid: C(k.mid), hor: C(k.hor), sun: C(k.sun), amb: C(k.amb), gnd: C(k.gnd), lit: C(k.lit), shade: C(k.shade) }));
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=vn(p)*a;p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
export class Sky {
  readonly dome: THREE.Mesh; readonly light = new THREE.DirectionalLight('#fff', 3); readonly hemi = new THREE.HemisphereLight('#fff', '#888', 1); readonly fog = new THREE.FogExp2('#fff', .0026);
  readonly dir = new THREE.Vector3(0, 1, 0); night = 0; exposure = 1; readonly hor = new THREE.Color(); readonly top = new THREE.Color(); readonly mid = new THREE.Color(); readonly sun = new THREE.Color();
  readonly u = { uTop: { value: this.top }, uMid: { value: this.mid }, uHor: { value: this.hor }, uSun: { value: this.sun }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uTime: { value: 0 }, uNight: { value: 0 } };
  private pmrem: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private envT = -1; private rt?: THREE.WebGLRenderTarget;
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, shadow: number) {
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 uTop,uMid,uHor,uSun,uLit,uShade,uDir,uMoon;uniform float uTime,uNight;${NOISE}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.22,y));c=mix(c,uTop,smoothstep(.12,.75,y));
        float s=max(dot(v,uDir),0.);c+=uSun*(pow(s,6.)*.16+pow(s,60.)*.35)*(1.-uNight);c+=uSun*smoothstep(.99925,.9996,s)*9.*(1.-uNight);
        if(uNight>.01&&v.y>0.){vec2 q=v.xz/(v.y+.35)*70.;vec2 i=floor(q);float r=h21(i);vec2 o=fract(q)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.7;float st=smoothstep(.09,.0,length(o))*step(.86,r);c+=st*(.5+.5*sin(uTime*(1.+r*3.)+r*40.))*uNight*vec3(.85,.92,1.)*1.6;
          float band=fbm(v.xz/(v.y+.5)*2.2+4.)*exp(-pow((v.x*.7+v.z*.5-.15)*2.4,2.));c+=band*vec3(.10,.13,.24)*uNight;
          float m=dot(v,uMoon);c+=vec3(.8,.9,1.)*(smoothstep(.9993,.9995,m)*2.2+pow(max(m,0.),300.)*.35)*uNight;}
        if(v.y>.0){vec2 p=v.xz/(v.y+.16)*1.25+uTime*.0035;float n=fbm(p)+.32*fbm(p*3.1+9.)-.16;float cov=smoothstep(.50,.72,n);float n2=fbm(p+uDir.xz*.13)+.32*fbm((p+uDir.xz*.13)*3.1+9.)-.16;float l=clamp((n-n2)*3.2+.55,0.,1.);vec3 cc=mix(uShade,uLit,l);cc+=uSun*pow(s,10.)*.5*(1.-cov*.5)*(1.-uNight);c=mix(c,cc,cov*smoothstep(.015,.16,v.y)*.92);
          float a=atan(v.z,v.x);float bank=fbm(vec2(a*5.,v.y*9.+3.))+.4*fbm(vec2(a*17.,v.y*26.));float b=smoothstep(.0,.05,v.y)*smoothstep(.27,.05,v.y+(.78-bank)*.27);vec3 bc=mix(uShade,uLit,clamp(bank*1.1-.12+v.y*1.4,0.,1.));c=mix(c,mix(bc,uHor,smoothstep(.12,.0,v.y)),b*.85);}
        gl_FragColor=vec4(c,1.);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome); scene.fog = this.fog;
    const L = this.light; L.castShadow = shadow > 0; if (shadow) L.shadow.mapSize.set(shadow, shadow); Object.assign(L.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 }); L.shadow.bias = -.00035; L.shadow.normalBias = .05; L.shadow.intensity = .92; scene.add(L, L.target, this.hemi);
    this.pmrem = new THREE.PMREMGenerator(renderer); const e = new THREE.Mesh(this.dome.geometry, mat.clone()); (e.material as THREE.ShaderMaterial).uniforms = this.u; (e.material as THREE.ShaderMaterial).vertexShader = 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; e.scale.setScalar(50); this.envScene.add(e);
    this.envGround = new THREE.Mesh(new THREE.CircleGeometry(49, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); this.envGround.position.y = -3; this.envScene.add(this.envGround);
  }
  private envGround: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  update(time: number, clock: number, focus: THREE.Vector3, scene: THREE.Scene) {
    let i = 0; while (i < A.length - 1 && A[i + 1].t <= time) i++; const a = A[i], b = A[(i + 1) % A.length], span = (b.t - a.t + 1) % 1 || 1, f = Math.min(1, ((time - a.t + 1) % 1) / span); const m = (o: THREE.Color, k: 'top' | 'mid' | 'hor' | 'sun' | 'amb' | 'gnd' | 'lit' | 'shade') => o.lerpColors(a[k], b[k], f), n = (k: 'si' | 'ai' | 'exp') => a[k] + (b[k] - a[k]) * f;
    m(this.top, 'top'); m(this.mid, 'mid'); m(this.hor, 'hor'); m(this.sun, 'sun'); m(this.u.uLit.value, 'lit'); m(this.u.uShade.value, 'shade'); m(this.hemi.color, 'amb'); m(this.hemi.groundColor, 'gnd'); this.hemi.intensity = n('ai') * .85; this.exposure = n('exp');
    const ang = (time - .25) * Math.PI * 2, el = Math.sin(ang), sd = this.u.uDir.value.set(Math.cos(ang) * .92, el * .8, .42).normalize(); this.u.uMoon.value.set(-Math.cos(ang) * .7, Math.max(.35, -el * .8), -.55).normalize();
    this.night = THREE.MathUtils.smoothstep(-el, -.02, .2); this.u.uNight.value = this.night; this.u.uTime.value = clock; const moon = el < -.02; this.dir.copy(moon ? this.u.uMoon.value : sd); this.dir.y = Math.max(this.dir.y, .16); this.dir.normalize();
    const edge = Math.min(1, Math.abs(el + .02) * 12 + .05); this.light.color.copy(this.sun); this.light.intensity = n('si') * edge;
    const texel = 124 / (this.light.shadow.mapSize.x || 2048), q = new THREE.Vector3(Math.round(focus.x / texel / 8) * texel * 8, 0, Math.round(focus.z / texel / 8) * texel * 8); this.light.target.position.copy(q); this.light.position.copy(q).addScaledVector(this.dir, 130);
    this.fog.color.copy(this.hor).lerp(this.mid, .35); if (Math.abs(time - this.envT) > .006) { this.envT = time; this.envGround.material.color.copy(this.hemi.groundColor).multiplyScalar(.7); const old = this.rt; this.rt = this.pmrem.fromScene(this.envScene, .02, .1, 100); scene.environment = this.rt.texture; scene.environmentIntensity = .55; old?.dispose(); }
  }
}
