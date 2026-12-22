import * as THREE from 'three'
import { HEARTH } from './terrain'

/**
 * The storm's mist. Every material in the world is made here, so one set of
 * uniforms decides what is grey and silent and what has come back to life.
 * `uR` is the radius of the awakened region around the Hearth.
 */
export const mist = {
  uC: { value: new THREE.Vector2(HEARTH.x, HEARTH.z) },
  uR: { value: -20 },
  uWave: { value: 0 },
  uMist: { value: new THREE.Color('#a9b4bc') },
  uAir: { value: new THREE.Color('#cfe3ea') },
  uTime: { value: 0 },
}

export const mistGLSL = /* glsl */ `
uniform vec2 uC; uniform float uR, uWave, uTime; uniform vec3 uMist, uAir;
float edgeAt(vec2 p){
  return distance(p,uC) + sin(p.x*.17+uTime*.12)*1.6 + sin(p.y*.23-uTime*.1)*1.4;
}
vec3 applyMist(vec3 c, vec3 wp){
  float d = distance(cameraPosition, wp);
  float q = edgeAt(wp.xz);
  float asleep = smoothstep(uR-8., uR+3., q);
  float camAsleep = smoothstep(uR-6., uR+6., distance(cameraPosition.xz,uC));
  float l = dot(c, vec3(.3,.55,.15));
  c = mix(c, mix(vec3(l)*vec3(.98,1.08,1.17), c, .22), asleep);
  float path = mix(max(q-uR,0.), d, camAsleep);
  float grey = (1.-exp(-pow(path*mix(.055,.03,camAsleep),1.3)))*asleep;
  float air = (1.-exp(-pow(d*.0058,1.5)))*(1.-camAsleep*asleep);
  c = mix(c, uAir, air);
  c = mix(c, uMist, grey);
  float ring = exp(-pow((q-uR)/2.6,2.))*uWave;
  return c + vec3(1.,.55,.18)*ring*.9;
}`

/** How awake this instance is: 0 in the mist, 1 once the wave has passed over it. */
export const AWAKE = /* glsl */ `
  vec2 ip = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xz;
  float awake = 1.-smoothstep(uR-9., uR-1., distance(ip,uC));`

/** Hand-painted unevenness, so no surface is one flat colour. */
const PAINT = /* glsl */ `
float ph(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float pn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 painted(vec3 c, vec3 p){
  float n=pn(p*1.1)*.6+pn(p*5.5)*.4-.5;
  return c*(1.+n*.2)*mix(vec3(1.),vec3(1.04,1.,.93),n);
}`

export function misty<T extends THREE.Material>(m: T, vertex = '', header = ''): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mist)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform vec2 uC; uniform float uR, uTime;\n${header}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        vec4 mw = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mw = instanceMatrix * mw;
        #endif
        vWp = (modelMatrix * mw).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${mistGLSL}\n${m.userData.plain ? '' : PAINT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${m.userData.plain ? '' : 'diffuseColor.rgb = painted(diffuseColor.rgb, vWp);'}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp);`)
  }
  m.customProgramCacheKey = () => vertex + header + !!m.userData.plain
  return m
}

export const lambert = (p: THREE.MeshLambertMaterialParameters) => misty(new THREE.MeshLambertMaterial(p))

/** For things that move: skips the world-fixed paint pattern, which would slide over them. */
export function plain(p: THREE.MeshLambertMaterialParameters) {
  const m = new THREE.MeshLambertMaterial(p)
  m.userData.plain = true
  return misty(m)
}

/** Leaves and petals are lit the same on both faces, which keeps foliage soft. */
export function softLeaf<T extends THREE.Material>(m: T, key: string): T {
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);')
  }
  m.customProgramCacheKey = () => key
  return m
}
