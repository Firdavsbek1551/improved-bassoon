import * as THREE from 'three'; import { blocks, plaster, roofTiles, wood, lawn, rock, type Surface } from './textures.ts';
export const shared = { uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 1 } };
export type Mats = Record<string, THREE.Material>;
export const UV: Record<string, number> = { plaster: .16, ashlar: .22, stone: .3, tiles: .3, wood: .45, metal: 1, cloth: 1, glass: 1, glow: 1, pave: .3, cobble: .4, rock: .08, plain: 1, tower: 1 };
export function makeMaterials(): Mats {
  const std = (s: Surface | null, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, ...(s ?? {}), ...o });
  const glass = std(null, { roughness: .07, metalness: .0, envMapIntensity: 1.5 });
  glass.onBeforeCompile = s => { s.uniforms.uNight = shared.uNight; s.vertexShader = 'varying vec2 vG;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvG=uv;'); s.fragmentShader = 'uniform float uNight;varying vec2 vG;\n' + s.fragmentShader.replace('#include <color_fragment>', `float lit=vColor.r;vec3 warm=mix(vec3(1.,.55,.22),vec3(1.,.80,.48),vColor.g);float cur=smoothstep(.02,.0,abs(fract(vG.x*2.3)-.5)-.36+.10*sin(vG.y*2.));diffuseColor.rgb=mix(vec3(.035,.06,.085),vec3(.10,.13,.15),cur*vColor.b);`).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=warm*(lit>.38?1.:.0)*(.35+lit)*(.75+.25*cur)*(uNight*1.7+.10);`); };
  const glow = std(null, { roughness: .5 }); glow.onBeforeCompile = s => { s.uniforms.uNight = shared.uNight; s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(.35+uNight*4.2);'); };
  const tower = std(null, { roughness: .16, metalness: .35, envMapIntensity: 1.3 }); tower.onBeforeCompile = s => { s.uniforms.uNight = shared.uNight; s.vertexShader = 'varying vec3 vW;varying vec3 vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;'); s.fragmentShader = `uniform float uNight;varying vec3 vW;varying vec3 vNw;float hh(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `float u=abs(vNw.x)>.5?vW.z:vW.x;vec2 c=vec2(floor(u/3.2),floor(vW.y/3.6));float r=hh(c);vec2 f=vec2(fract(u/3.2),fract(vW.y/3.6));float win=step(.12,f.x)*step(f.x,.88)*step(.22,f.y)*step(f.y,.86)*step(abs(vNw.y),.5);diffuseColor.rgb*=mix(1.12,.5,win);totalEmissiveRadiance+=win*step(.52,r)*mix(vec3(1.,.66,.36),vec3(.75,.88,1.),step(.86,r))*uNight*(.5+r)*.9;`); };
  const ns = (v: number) => ({ normalScale: new THREE.Vector2(v, v) });
  return {
    plaster: std(plaster(3), ns(.6)), ashlar: std(blocks(11, 8, 4, .010, .12, 4, .74), ns(.75)), stone: std(plaster(21), { ...ns(.45), roughness: .8 }), tiles: std(roofTiles(5), { ...ns(1), side: THREE.DoubleSide }),
    wood: std(wood(8), ns(.7)), metal: std(null, { roughness: .34, metalness: .85 }), cloth: std(null, { roughness: .92, side: THREE.DoubleSide }), glass, glow, tower,
    pave: std(blocks(31, 6, 6, .006, .11, 2.2, .8), ns(.35)), cobble: std(blocks(41, 12, 10, .012, .2, 3, .7), ns(.7)), rock: std(rock(51), ns(1.2)), plain: std(null, { roughness: .8 }), lawn: std(lawn(61), ns(.5)),
  };
}
