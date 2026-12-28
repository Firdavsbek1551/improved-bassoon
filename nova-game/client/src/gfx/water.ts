import * as THREE from 'three'; import { Reflector } from 'three/examples/jsm/objects/Reflector.js'; import { NOISE, type Sky } from './sky.ts'; import { ARENA, QUAY_Z, SEA_Y } from '../../../shared/world.ts';
const frag = (refl: boolean, sea: boolean) => `varying vec3 w;varying vec4 rp;uniform sampler2D tDiffuse;uniform vec3 uTop,uMid,uHor,uSun,uDir,uFog;uniform float uTime,uNight,uR;uniform vec2 uC;${NOISE}
float wave(vec2 p){float t=uTime;return vn(p*.16+vec2(t*.12,t*.07))*1.1+vn(p*.42+vec2(-t*.21,t*.16))*.5+vn(p*1.15+vec2(t*.35,-t*.3))*.2+vn(p*2.9-vec2(t*.5,t*.62))*.075;}
void main(){vec3 V=cameraPosition-w;float dist=length(V);V/=dist;float e=.12+dist*.004;float h=wave(w.xz),hx=wave(w.xz+vec2(e,0.)),hz=wave(w.xz+vec2(0.,e));float flat_=1./(1.+dist*.012);vec3 N=normalize(vec3((h-hx)/e*${sea ? '.34' : '.12'}*flat_,1.,(h-hz)/e*${sea ? '.34' : '.12'}*flat_));
${sea ? `float shore=min(w.z-${QUAY_Z.toFixed(1)},length(w.xz-vec2(${ARENA.x.toFixed(1)},${ARENA.z.toFixed(1)}))-${(ARENA.r + 3).toFixed(1)});` : 'float shore=uR-length(w.xz-uC);'}
float depth=1.-exp(-max(shore,0.)*${sea ? '.10' : '.22'});vec3 day=mix(${sea ? 'vec3(.12,.56,.56),vec3(.012,.155,.27)' : 'vec3(.20,.42,.34),vec3(.03,.16,.17)'},depth);vec3 body=day*mix(vec3(1.),vec3(.10,.16,.30),uNight)*(.55+.45*clamp(uDir.y*2.,0.,1.));body+=vec3(.0,.10,.09)*max(h-1.05,0.)*(1.-uNight);
vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 sky=mix(uHor,uMid,smoothstep(0.,.22,R.y));sky=mix(sky,uTop,smoothstep(.12,.75,R.y));
${refl ? 'vec2 ruv=rp.xy/rp.w+N.xz*.055;vec3 rf=texture2D(tDiffuse,ruv).rgb;sky=mix(sky,rf,.92);' : ''}
float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(body,sky,clamp(F*1.05,0.,.94));
vec3 H=normalize(uDir+V);vec3 Ng=normalize(vec3(N.x*1.6,1.,N.z*1.6));c+=uSun*pow(max(dot(Ng,H),0.),420.)*(uNight>.5?1.2:7.);
float fl=vn(w.xz*1.3+uTime*.25)*.6+vn(w.xz*3.7-uTime*.4)*.4;float ring=sin(shore*2.3-uTime*1.3+fl*4.)*.5+.5;float foam=smoothstep(1.7,.0,shore+fl*1.4-.6)*.9+smoothstep(4.5,.4,shore)*ring*smoothstep(.52,.75,fl)*.5;${sea ? 'foam+=smoothstep(1.42,1.62,h)*smoothstep(.45,.8,fl)*.22*flat_;' : 'foam*=.35;'}
c=mix(c,vec3(.93,.97,.98)*mix(1.,.22,uNight)*(.6+.4*clamp(uDir.y*2.,0.,1.)),clamp(foam,0.,.9));
float fg=1.-exp(-pow(dist*.0021,2.));c=mix(c,uFog,fg);gl_FragColor=vec4(c,${sea ? '1.' : 'clamp(.55+depth*.4+F,0.,1.)'});}`;
const vert = 'varying vec3 w;varying vec4 rp;uniform mat4 textureMatrix;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;rp=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*q;}';
export function makeWater(sky: Sky, reflect: number): { sea: THREE.Mesh; pond(x: number, z: number, r: number, y: number): THREE.Mesh } {
  const common = () => ({ uTop: sky.u.uTop, uMid: sky.u.uMid, uHor: sky.u.uHor, uSun: sky.u.uSun, uDir: { value: sky.dir }, uTime: sky.u.uTime, uNight: sky.u.uNight, uFog: { value: sky.fog.color } });
  const g = new THREE.PlaneGeometry(3000, 1500, 1, 1); let sea: THREE.Mesh;
  if (reflect) { const r = new Reflector(g, { textureWidth: innerWidth * reflect | 0, textureHeight: innerHeight * reflect | 0, clipBias: .02, multisample: 0, shader: { name: 'sea', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uC: { value: new THREE.Vector2() }, uR: { value: 0 } }, vertexShader: vert, fragmentShader: frag(true, true) } as never }); Object.assign((r.material as THREE.ShaderMaterial).uniforms, common()); sea = r; }
  else sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...common(), tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, uC: { value: new THREE.Vector2() }, uR: { value: 0 } }, vertexShader: vert, fragmentShader: frag(false, true) }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, SEA_Y, QUAY_Z + 749.5);
  return { sea, pond(x, z, r, y) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...common(), tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, uC: { value: new THREE.Vector2(x, z) }, uR: { value: r } }, vertexShader: vert, fragmentShader: frag(false, false) })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; } };
}
