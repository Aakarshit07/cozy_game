import * as THREE from 'three'
import { COTTAGE as COTTAGE_SPOT, HEARTH } from './terrain'

const chunk = THREE.ShaderChunk as Record<string, string>
chunk.lights_lambert_pars_fragment = chunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `
  float raw = dot( geometryNormal, directLight.direction );
  #ifdef SOFT_LEAF
    float dotNL = saturate( raw * .62 + .38 ) + .3 * pow( saturate( dot( -directLight.direction, geometryViewDir ) ), 3. );
  #else
    float dotNL = saturate( ( raw + .16 ) / 1.16 );
  #endif`)
chunk.lights_fragment_begin = chunk.lights_fragment_begin.replaceAll('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
    #ifdef MISTY
      directLight.color *= dapple( vWp );
    #endif`)
chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = 0.;
    for ( int i = 9; i < 14; i ++ ) shadow += textureLod( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 14, phi ) * radius, shadowCoord.z ), 0. );
    #ifdef LEAFY
      bool edge = false;
    #else
      bool edge = shadow > .01 && shadow < 4.99;
    #endif
    if ( edge ) {
      for ( int i = 0; i < 9; i ++ ) shadow += textureLod( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 14, phi ) * radius, shadowCoord.z ), 0. );
      shadow /= 14.;
    } else shadow /= 5.;`)

export const mist = {
  uC: { value: new THREE.Vector2(HEARTH.x, HEARTH.z) },
  uR: { value: -20 },
  uHome: { value: new THREE.Vector3(COTTAGE_SPOT.x, COTTAGE_SPOT.z, -20) },
  uLamp: { value: new THREE.Vector3(0, 0, -20) },
  uWave: { value: 0 },
  uMist: { value: new THREE.Color('#a9b4bc') },
  uAir: { value: new THREE.Color('#cfe3ea') },
  uTime: { value: 0 },
  uPixel: { value: 0 },
  uDusk: { value: 0 },
  uSee: { value: 0 },
  uGone: { value: 0 },
  uHid: { value: 0 },
  uPaint: { value: paintNoise() },
}

function paintNoise() {
  const N = 64, d = new Uint8Array(N ** 3)
  let s = 9
  for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24 }
  const t = new THREE.Data3DTexture(d, N, N, N)
  t.format = THREE.RedFormat
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
}

export const CLEARED = `
uniform vec2 uC; uniform float uR; uniform vec3 uHome, uLamp;
float beyond(vec2 p){ return min(distance(p,uC)-uR, min(distance(p,uHome.xy)-uHome.z, distance(p,uLamp.xy)-uLamp.z)*2.2); }`

export const mistGLSL = `${CLEARED}
uniform float uWave, uTime, uDusk, uSee, uGone, uHid; uniform vec3 uMist, uAir;
float edgeAt(vec2 p){
  return beyond(p) + sin(p.x*.17+uTime*.12)*1.6 + sin(p.y*.23-uTime*.1)*1.4;
}
float dapple(vec3 p){
  vec2 q = p.xz - p.y*vec2(.9,.95) + uTime*vec2(.12,.05);
  float n = sin(q.x*.115+1.7*sin(q.y*.07+.6)) + sin(q.y*.145+1.3*sin(q.x*.09+2.1)) + .45*sin(q.x*.41+q.y*.33) + .25*sin(q.x*.9-q.y*1.1);
  return mix(.3, 1.12, smoothstep(-.75,.05,n));
}
vec3 applyMist(vec3 c, vec3 wp){
  float d = distance(cameraPosition, wp);
  float q = edgeAt(wp.xz);
  float asleep = smoothstep(-8., 3., q);
  float camAsleep = smoothstep(-6., 6., beyond(cameraPosition.xz));
  float l = dot(c, vec3(.3,.55,.15));
  c = mix(c, vec3(l)*vec3(.42,.62,1.75), uDusk*.62*smoothstep(1.15,.55,c.r/(c.b+.002)));
  c = mix(c, mix(vec3(l)*vec3(.98,1.08,1.17), c, .22), asleep);
  float path = mix(max(q,0.), d, camAsleep);
  float grey = (1.-exp(-pow(path*mix(.055,.03,camAsleep),1.3)))*asleep;
  float air = (1.-exp(-pow(d*.0085,1.6)))*(1.-camAsleep*asleep);
  c = mix(c, uAir, air);
  c = mix(c, uMist, grey);
  float ring = exp(-pow(q/2.6,2.))*uWave;
  return c + vec3(1.,.55,.18)*ring*.9;
}`

export const AWAKE = `
  vec2 ip = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xz;
  float awake = 1.-smoothstep(-9., -1., beyond(ip));`

type See = true | 'close' | 'home'
const GAP = { true: 1, close: 0.4, home: 0.2 }, NEAR = { true: [4, 2.6], close: [4, 2.6], home: [2, 1] }, HOLE = { true: [0.25, 0.15], close: [0.25, 0.15], home: [0.4, 0.2] }
const seeThrough = (kind: See) => { const gap = GAP[`${kind}`], near = NEAR[`${kind}`], hole = HOLE[`${kind}`]; return `
  float hide = max(smoothstep(${near[0].toFixed(1)},${near[1].toFixed(1)},vViewPosition.z), smoothstep(uSee-${gap.toFixed(1)},uSee-${(gap * 2).toFixed(1)},vViewPosition.z)*${kind === 'home' ? 'uHid*' : ''}smoothstep(${hole[0]},${hole[1]},length(vViewPosition.xy)/vViewPosition.z));
  ${kind === 'home' ? 'hide = max(hide, uGone * step(length(vViewPosition), 9.5));' : ''}
  if (uSee > 0. && hide > fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;` }

const PAINT = `
uniform highp sampler3D uPaint;
float pn(vec3 x){ vec3 i=floor(x),f=x-i; return texture(uPaint,(i+f*f*(3.-2.*f)+.5)/64.).r; }
float pcell(vec3 p){ return texture(uPaint,(floor(p)+.5)/64.).r; }
vec3 painted(vec3 c, vec3 p){
  float n=pn(p*1.1)*.6+pn(p*5.5)*.4-.5;
  float grain=pn(p*vec3(19.,27.,19.))-.5;
  return c*(1.+n*.22+grain*.13)*mix(vec3(1.),vec3(1.05,1.,.9),n);
}`

export function misty<T extends THREE.Material>(m: T, vertex = '', header = ''): T {
  m.defines = { ...m.defines, MISTY: '' }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mist)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime;\n${CLEARED}\n${header}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 mw = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mw = instanceMatrix * mw;
        #endif
        vWp = (modelMatrix * mw).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${mistGLSL}\n${m.userData.plain ? '' : PAINT}`)
      .replace('#include <color_fragment>', `${m.alphaTest ? 'if (diffuseColor.a <= alphaTest) discard;' : ''}\n${m.userData.seeThrough ? seeThrough(m.userData.seeThrough) : ''}\n#include <color_fragment>\n${m.userData.plain ? '' : `${m.defines && 'LEAFY' in m.defines ? '' : 'diffuseColor.rgb = painted(diffuseColor.rgb, vWp);'}\n${m.userData.paint ?? ''}`}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp);`)
  }
  m.customProgramCacheKey = () => vertex + header + !!m.userData.plain + (m.userData.seeThrough || false) + (m.userData.paint ?? '') + m.alphaTest
  return m
}

export const lambert = (p: THREE.MeshLambertMaterialParameters) => misty(new THREE.MeshLambertMaterial(p))

export function plain(p: THREE.MeshLambertMaterialParameters) {
  const m = new THREE.MeshLambertMaterial(p)
  m.userData.plain = true
  return misty(m)
}

export function softLeaf<T extends THREE.Material>(m: T, key: string): T {
  m.defines = { ...m.defines, SOFT_LEAF: '' }
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);')
  }
  m.customProgramCacheKey = () => key
  return m
}
