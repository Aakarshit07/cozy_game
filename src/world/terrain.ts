import * as THREE from 'three'
import { solidCorners } from '../../engine/perf/index.ts'
import { basin, blobShore, keepAshore } from '../../engine/water/index.ts'
import { misty } from './mist'
import { planHouse } from './house/check'
import { floorOf } from './house/measure'
import { COTTAGE_RECIPE } from './house/recipe'

export const COTTAGE = { x: -7, z: 5, turn: 0.5 }
export const YARD = { left: -7.4, right: 7.6, front: 7.5, back: -9.4, garden: { x: 2.8, z: -6.3, wide: 3.7, deep: 3.3 } }
export const HEARTH = { x: 20, z: -36 }
export const HEARTH_PLAN = {
  turn: -0.54,
  steps: [{ r: 3.5, h: 0.34, y: 0 }, { r: 2.8, h: 0.34, y: 0.34 }, { r: 2.15, h: 0.34, y: 0.68 }],
  pillars: [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 + Math.PI / 4),
  pillar: { out: 1.92, r: 0.4 },
  bowl: 1.05,
  sunk: 0.34,
  edge: 0.2,
}
export const NEIGHBOURS = [
  { x: 5.5, z: 18, turn: -2.45, seed: 12 },
  { x: 18, z: 12.5, turn: -2.2, seed: 5 },
]
export const byNeighbour = (x: number, z: number, r: number) => NEIGHBOURS.some((n) => Math.hypot(x - n.x, z - n.z) < r)
export function besideHouse(i: number, x: number, z: number) {
  const n = NEIGHBOURS[i], c = Math.cos(n.turn), s = Math.sin(n.turn)
  return { x: n.x + x * c + z * s, z: n.z - x * s + z * c }
}
export const FAR_HEARTH = { x: -52, z: -122 }
export const POND = { x: -20, z: -24, r: 10 }
export const PLAY = { x: 7, z: -15, r: 50 }
export const WATER_Y = -0.75

export function fromYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
  return { x: COTTAGE.x + x * c + z * s, z: COTTAGE.z - x * s + z * c }
}
export function toYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}
export const inYard = (x: number, z: number) => { const p = toYard(x, z); return p.x > YARD.left - 0.2 && p.x < YARD.right + 0.2 && p.z > YARD.back - 0.3 && p.z < YARD.front + 0.3 }

const PATH = new THREE.CatmullRomCurve3(
  [[-4.4, 9.6], [1, 11], [8, 5], [7, -6], [12, -17], [14, -26], [20, -36]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
).getSpacedPoints(90)

export const PATH_POINTS = PATH.filter((_, i) => i % 6 === 0).map(({ x, z }) => ({ x, z }))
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

const pools = blobShore([[-4.4, 1.6, 5.4], [4.9, -2.6, 5], [0.2, 0.4, 5.1], [2, 5.4, 3.1]].map(([x, z, r]) => ({ x: POND.x + x, z: POND.z + z, r })), 2.4)
export const shoreDistance = (x: number, z: number) =>
  pools(x, z) + Math.sin(x * 1.15 + z * 0.5) * 0.2 + Math.sin(z * 1.45 - x * 0.7 + 1) * 0.17
export const isShore = (x: number, z: number) => shoreDistance(x, z) < 0.75
export const stayAshore = (p: { x: number; z: number }) => keepAshore(p, shoreDistance, -0.12)

const LEVEL = { from: 4.6, to: 10 }, PLATEAU = { from: 5.4, to: 9 }
function hills(x: number, z: number) {
  let h = noise(x, z) * 1.5
  const near = Math.hypot(x - HEARTH.x, z - HEARTH.z)
  if (near < LEVEL.to) h += (noise(HEARTH.x, HEARTH.z) * 1.5 - h) * (1 - smooth(LEVEL.from, LEVEL.to, near))
  h *= smooth(9, 17, Math.hypot(x - COTTAGE.x, z - COTTAGE.z))
  h += 3.6 * (1 - smooth(5.5, 20, near))
  for (const n of NEIGHBOURS) { const d = Math.hypot(x - n.x, z - n.z); if (d < PLATEAU.to) h += (noise(n.x, n.z) * 1.5 * smooth(9, 17, Math.hypot(n.x - COTTAGE.x, n.z - COTTAGE.z)) - h) * (1 - smooth(PLATEAU.from, PLATEAU.to, d)) }
  const s = shoreDistance(x, z)
  if (s < 9) {
    const slope = 0.34 + 0.14 * Math.sin(x * 0.31 + 0.8) * Math.cos(z * 0.27)
    const low = basin(s, { level: WATER_Y, deep: 1.5, bank: 0.85, slope })
    h = s < 0 ? low : low + (Math.max(h, WATER_Y + 0.3) - low) * smooth(1, 9, s)
  }
  const out = Math.hypot(x - PLAY.x, z - PLAY.z)
  h += smooth(54, 130, out) * (15 + 9 * Math.sin(Math.atan2(z - PLAY.z, x - PLAY.x) * 5 + 1) + noise(x * 1.7, z * 1.7) * 5)
  return h
}
const FAR_FLOOR = hills(FAR_HEARTH.x, FAR_HEARTH.z)
export function height(x: number, z: number) {
  const h = hills(x, z), f = Math.hypot(x - FAR_HEARTH.x, z - FAR_HEARTH.z)
  return h + (FAR_FLOOR - h) * (1 - smooth(LEVEL.from, LEVEL.to, f)) + 9 * (1 - smooth(6, 45, f))
}

const HEARTH_FLOOR = height(HEARTH.x, HEARTH.z)
const cottageFloor = floorOf(planHouse(COTTAGE_RECIPE))
function atHome(x: number, z: number) {
  const p = toYard(x, z)
  return Math.max(height(x, z), Math.abs(p.x) < 4 && Math.abs(p.z) < 4 ? cottageFloor(p.x, p.z) : 0)
}
export function ground(x: number, z: number) {
  if (Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < 5.7) return atHome(x, z)
  const land = height(x, z), d = Math.hypot(x - HEARTH.x, z - HEARTH.z)
  if (d > HEARTH_PLAN.steps[0].r + HEARTH_PLAN.edge) return land
  let top = land
  for (const s of HEARTH_PLAN.steps) {
    const up = 1 - smooth(s.r, s.r + HEARTH_PLAN.edge, d)
    top += (Math.max(top, HEARTH_FLOOR + s.y + s.h - 0.05) - top) * up
  }
  return top
}
const out = (a: number, d: number) => ({ x: HEARTH.x + Math.cos(a + HEARTH_PLAN.turn) * d, z: HEARTH.z - Math.sin(a + HEARTH_PLAN.turn) * d })
export const HEARTH_SOLIDS = [
  { ...HEARTH, r: HEARTH_PLAN.bowl, slip: true },
  ...HEARTH_PLAN.pillars.map((a) => ({ ...out(a, HEARTH_PLAN.pillar.out), r: HEARTH_PLAN.pillar.r, slip: true })),
]
const GAPS = HEARTH_PLAN.pillars.map((a) => out(a + Math.PI / 4, 4.2))
export function wayPast(from: { x: number; z: number }, to: { x: number; z: number }) {
  const dx = from.x - HEARTH.x, dz = from.z - HEARTH.z, d = Math.hypot(dx, dz)
  if (d < 3.6) return GAPS.reduce((a, b) => (Math.hypot(a.x - from.x, a.z - from.z) < Math.hypot(b.x - from.x, b.z - from.z) ? a : b))
  const tx = to.x - from.x, tz = to.z - from.z, far = Math.hypot(tx, tz) || 1
  const along = -(dx * tx + dz * tz) / far, side = (dx * tz - dz * tx) / far
  if (along <= 0 || along > far || Math.abs(side) > 3.8) return to
  const turn = side >= 0 ? 1 : -1, a = Math.atan2(dz, dx) + turn * 0.5
  return { x: HEARTH.x + Math.cos(a) * 4.3, z: HEARTH.z + Math.sin(a) * 4.3 }
}

const GRASS_LOW = new THREE.Color('#6f9355')
const GRASS_HIGH = new THREE.Color('#a2b86c')
const PATH_COLOR = new THREE.Color('#c4a482')
const SOIL = new THREE.Color('#86764c')
const SAND = new THREE.Color('#b3a27c')
const MUD = new THREE.Color('#6d6446')

export function groundColor(x: number, z: number, out = new THREE.Color()) {
  out.copy(GRASS_LOW).lerp(GRASS_HIGH, smooth(-0.9, 1, noise(x * 1.9 + 7, z * 1.9)))
  const s = shoreDistance(x, z)
  if (s < 2) {
    const sandy = noise(x * 5 + 3, z * 5)
    out.lerp(SOIL, 1 - smooth(0.2, 1.3 + sandy * 0.5, s))
    out.lerp(sandy > 0 ? SAND : MUD, (1 - smooth(-0.1, 0.75, s)) * 0.8)
    out.lerp(MUD, 1 - smooth(-3.2, -0.6, s))
  }
  const ragged = Math.sin(x * 2.1) * 0.13 + Math.sin(z * 2.7 + x) * 0.13
  const y = toYard(x, z)
  const wall = Math.hypot(Math.max(Math.abs(y.x) - 3.2, 0), Math.max(Math.abs(y.z) - 2.3, 0))
  if (wall < 1.6) out.lerp(SOIL, (1 - smooth(0.1, 1.5, wall)) * 0.65)
  return out.lerp(PATH_COLOR, 1 - smooth(0.75, 1.5, pathDistance(x, z) + ragged))
}

export function makeTerrain() {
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
  const whole = new THREE.BufferGeometry()
  whole.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  whole.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  whole.setIndex(idx)
  whole.computeVertexNormals()
  const land = solidCorners(pos, idx)
  const turf = new THREE.MeshLambertMaterial({ vertexColors: true })
  turf.userData.paint = `
    float green = smoothstep(.0,.12,diffuseColor.g-diffuseColor.r*.92);
    float tuft = pn(vec3(vWp.x*2.6+vWp.z*.9,2.,vWp.z*4.6-vWp.x*.6))*.6+pn(vec3(vWp.x*8.+vWp.z*2.,5.,vWp.z*13.))*.4-.5;
    diffuseColor.rgb *= 1.+tuft*.85*green;
    float shore = distance(vWp.xz,vec2(${POND.x.toFixed(1)},${POND.z.toFixed(1)}));
    if (shore < ${(POND.r + 5).toFixed(1)}) {
      float up = vWp.y-(${WATER_Y})+tuft*.05;
      diffuseColor.rgb *= mix(.74,1.,smoothstep(.02,.2,up));
      vec2 cell = floor(vWp.xz*4.2), at = fract(vWp.xz*4.2)-.5; float dice = pcell(vec3(cell,3.));
      at += (vec2(pcell(vec3(cell,7.)),pcell(vec3(cell,9.)))-.5)*.5;
      float peb = smoothstep(.0,-.08,length(at*vec2(1.,1.25))-.1-.2*fract(dice*7.))*step(.62,dice)*smoothstep(.34,.2,up)*(1.-green);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb,vec3(.34,.32,.28),.6)*(.75+.6*fract(dice*13.)), peb*.85);
    }`
  const ground = new THREE.Group(), material = misty(turf), TILE = 48, tiles = new Map<string, number[]>(), at = new THREE.Vector3()
  const cell = (v: number) => THREE.MathUtils.clamp(Math.round(v / TILE), -2, 2)
  for (let k = 0; k < land.length; k += 3) {
    const mean = (axis: number) => (pos[land[k] * 3 + axis] + pos[land[k + 1] * 3 + axis] + pos[land[k + 2] * 3 + axis]) / 3
    const key = `${cell(mean(0) - PLAY.x)},${cell(mean(2) - PLAY.z)}`, own = tiles.get(key) ?? tiles.set(key, []).get(key)!
    own.push(land[k], land[k + 1], land[k + 2])
  }
  for (const own of tiles.values()) {
    const bounds = new THREE.Box3()
    for (const i of own) bounds.expandByPoint(at.fromArray(pos, i * 3))
    const g = new THREE.BufferGeometry()
    for (const name of ['position', 'color', 'normal']) g.setAttribute(name, whole.attributes[name])
    g.setIndex(own)
    g.boundingBox = bounds
    g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere())
    const tile = new THREE.Mesh(g, material)
    tile.receiveShadow = true
    tile.userData.moves = true
    ground.add(tile)
  }
  return ground
}
