import * as THREE from 'three'
import { misty } from './mist'

export const COTTAGE = { x: -7, z: 5, turn: 0.5 }
export const HEARTH = { x: 20, z: -36 }
export const FAR_HEARTH = { x: -52, z: -122 }
export const POND = { x: -20, z: -24, r: 10 }
/** The area you can walk in this first scene. */
export const PLAY = { x: 7, z: -15, r: 50 }
export const WATER_Y = -0.75

/** Yard coordinates (x along the cottage front, z out from the door) to world. */
export function fromYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
  return { x: COTTAGE.x + x * c + z * s, z: COTTAGE.z - x * s + z * c }
}
export function toYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}
export const inYard = (x: number, z: number) => { const p = toYard(x, z); return p.x > -7.6 && p.x < 7.8 && p.z > -3.5 && p.z < 7.8 }

const PATH = new THREE.CatmullRomCurve3(
  [[-4.4, 9.6], [1, 11], [8, 5], [7, -6], [12, -17], [14, -26], [20, -36]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
).getSpacedPoints(90)

export function pathDistance(x: number, z: number) {
  let best = 1e9
  for (const p of PATH) best = Math.min(best, (p.x - x) ** 2 + (p.z - z) ** 2)
  return Math.sqrt(best)
}

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function noise(x: number, z: number) {
  return (Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + Math.sin(x * 0.053 - z * 0.071 + 2) * 1.3 + Math.sin(x * 0.29 + z * 0.23) * 0.25) / 2.55
}

/** Sand and reeds only belong around the pond, not in every dip of the meadow. */
export const isShore = (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z) < POND.r + 3 && height(x, z) < -0.4

export function height(x: number, z: number) {
  let h = noise(x, z) * 1.5
  h *= smooth(6, 15, Math.hypot(x - COTTAGE.x, z - COTTAGE.z))
  h += 3.6 * (1 - smooth(5.5, 20, Math.hypot(x - HEARTH.x, z - HEARTH.z)))
  const p = Math.hypot(x - POND.x, z - POND.z)
  h = h * smooth(POND.r - 2, POND.r + 8, p) - 1.9 * (1 - smooth(POND.r - 5, POND.r + 2.5, p))
  const out = Math.hypot(x - PLAY.x, z - PLAY.z)
  h += smooth(54, 130, out) * (15 + 9 * Math.sin(Math.atan2(z - PLAY.z, x - PLAY.x) * 5 + 1) + noise(x * 1.7, z * 1.7) * 5)
  const f = Math.hypot(x - FAR_HEARTH.x, z - FAR_HEARTH.z)
  return h + 9 * (1 - smooth(6, 45, f))
}

const GRASS_LOW = new THREE.Color('#6f9355')
const GRASS_HIGH = new THREE.Color('#a2b86c')
const PATH_COLOR = new THREE.Color('#c4a482')
const SOIL = new THREE.Color('#86764c')
const SAND = new THREE.Color('#c0ad84')

export function groundColor(x: number, z: number, out = new THREE.Color()) {
  out.copy(GRASS_LOW).lerp(GRASS_HIGH, smooth(-0.9, 1, noise(x * 1.9 + 7, z * 1.9)))
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 5) out.lerp(SAND, 1 - smooth(-0.75, -0.35, height(x, z)))
  const ragged = Math.sin(x * 2.1) * 0.13 + Math.sin(z * 2.7 + x) * 0.13
  const y = toYard(x, z)
  // worn earth and soft shade where the walls meet the ground
  const wall = Math.hypot(Math.max(Math.abs(y.x) - 3.2, 0), Math.max(Math.abs(y.z) - 2.3, 0))
  if (wall < 1.6) out.lerp(SOIL, (1 - smooth(0.1, 1.5, wall)) * 0.65)
  return out.lerp(PATH_COLOR, 1 - smooth(0.75, 1.5, pathDistance(x, z) + ragged))
}

export function makeTerrain() {
  // Fine polar grid near the play area, coarse in the far hills.
  const rings = 170, sides = 260
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const c = new THREE.Color()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    const r = t * 56 + Math.pow(t, 5) * 190
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const x = PLAY.x + Math.cos(a) * r, z = PLAY.z + Math.sin(a) * r
      pos.push(x, height(x, z), z)
      groundColor(x, z, c)
      col.push(c.r, c.g, c.b)
      if (i < rings) {
        const k = i * sides + j, n = i * sides + ((j + 1) % sides)
        idx.push(k, n, k + sides, n, n + sides, k + sides)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const turf = new THREE.MeshLambertMaterial({ vertexColors: true })
  // tufts of light and shade, so the lawn still reads as grass where the blades thin out
  turf.userData.paint = /* glsl */ `
    float green = smoothstep(.0,.12,diffuseColor.g-diffuseColor.r*.92);
    float tuft = pn(vec3(vWp.x*2.6+vWp.z*.9,2.,vWp.z*4.6-vWp.x*.6))*.6+pn(vec3(vWp.x*8.+vWp.z*2.,5.,vWp.z*13.))*.4-.5;
    diffuseColor.rgb *= 1.+tuft*.85*green;`
  const ground = new THREE.Mesh(g, misty(turf))
  ground.receiveShadow = true

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(POND.r + 3, 64).rotateX(-Math.PI / 2),
    misty(new THREE.MeshPhongMaterial({ color: '#4f7f7c', specular: '#fff2d8', shininess: 90, transparent: true, opacity: 0.86 }), /* glsl */ `
`),
  )
  // the pond mirrors the sky at a low angle, like still water does
  const wm = water.material as THREE.Material, wbase = wm.onBeforeCompile
  wm.onBeforeCompile = (s, r) => {
    wbase.call(wm, s, r)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `normal = normalize((viewMatrix*vec4(
      (pn(vec3(vWp.x*.9,uTime*.35,vWp.z*2.4))+.5*pn(vec3(vWp.x*2.6,uTime*.6,vWp.z*6.))-.75)*.09, 1.,
      (pn(vec3(vWp.x*.9+31.,uTime*.35,vWp.z*2.4))+.5*pn(vec3(vWp.x*2.6+17.,uTime*.6,vWp.z*6.))-.75)*.12, 0.)).xyz);`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float fres = pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.2);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uAir*vec3(.3,.42,.36), uAir*.95, smoothstep(.3,.75,fres)), smoothstep(.0,.35,fres)*.85); gl_FragColor.a = mix(.8,.97,fres);`)
  }
  wm.customProgramCacheKey = () => 'water'
  water.position.set(POND.x, WATER_Y, POND.z)
  const group = new THREE.Group()
  group.add(ground, water)
  return group
}
