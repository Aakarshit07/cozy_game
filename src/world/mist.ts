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
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${mistGLSL}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp);`)
  }
  m.customProgramCacheKey = () => vertex + header
  return m
}

export const lambert = (p: THREE.MeshLambertMaterialParameters) => misty(new THREE.MeshLambertMaterial(p))
