import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Scatter } from '../../engine/perf/scatter.three.ts'
import { AWAKE, misty, lambert, softLeaf } from './mist'
import { sprigMaterial } from './leaves'
import { COTTAGE, FAR_HEARTH, HEARTH, PLAY, POND, WATER_Y, fromYard, height, inYard, isShore, noise, pathDistance, rng } from './terrain'

export type Circle = { x: number; z: number; r: number }

const dummy = new THREE.Object3D()
const near = (x: number, z: number, c: { x: number; z: number }, r: number) => Math.hypot(x - c.x, z - c.z) < r

const paint = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
const petal = (len: number, wide: number, tilt: number, turn: number, y: number, sides = 7) =>
  paint(new THREE.CircleGeometry(len, sides).scale(1, wide, 1).translate(len * 1.05, 0, 0).rotateX(-1.4).rotateZ(tilt).rotateY(turn).translate(0, y, 0), '#ffffff')
const stalk = (h: number, far = false) => paint(new THREE.CylinderGeometry(0.007, 0.011, h, far ? 3 : 4, 1, far).translate(0, h / 2, 0), '#6f9448')
const blade = (h: number, turn: number) => paint(new THREE.CircleGeometry(h / 2, 5).scale(0.2, 1, 1).translate(0, h / 2, 0).rotateX(0.4).rotateY(turn), '#7fa44c')

const ball = (r: number, w: number, h: number) => new THREE.SphereGeometry(r, w, h)
/** Four species, so a patch never looks copied and pasted. `far` is the same flower with fewer faces. */
const SPECIES: ((far: boolean) => THREE.BufferGeometry[])[] = [
  (far) => [...Array.from({ length: far ? 6 : 8 }, (_, i) => petal(0.05, far ? 0.56 : 0.42, 0.15, i * (far ? 1.047 : 0.785), 0.4, far ? 4 : 7)), paint((far ? new THREE.OctahedronGeometry(0.036) : ball(0.034, 7, 5)).translate(0, 0.42, 0), '#ffc93c'), stalk(0.4, far), blade(0.2, 0), blade(0.22, 2.2)], // daisy
  (far) => [...Array.from({ length: 4 }, (_, i) => petal(0.075, 0.85, 0.55, i * 1.57, 0.44, far ? 5 : 7)), paint((far ? new THREE.OctahedronGeometry(0.024) : ball(0.022, 6, 5)).translate(0, 0.47, 0), '#4b3b2b'), stalk(0.44, far), blade(0.18, 1)], // poppy
  (far) => [...Array.from({ length: far ? 11 : 22 }, (_, n) => { const i = far ? n * 2 + 0.5 : n; return paint(new THREE.OctahedronGeometry(far ? 0.031 : 0.024).translate(Math.cos(i * 2.4) * 0.028, 0.27 + i * 0.013, Math.sin(i * 2.4) * 0.028), '#ffffff') }), stalk(0.3, far), blade(0.26, 0.5), blade(0.24, 2.6), blade(0.22, 4.4)], // lavender
  (far) => [...Array.from({ length: 20 }, (_, i) => paint((far ? new THREE.OctahedronGeometry(0.053 - i * 0.0018) : ball(0.046 - i * 0.0016, 6, 4)).scale(1, 0.75, 1).translate(Math.cos(i * 2.2) * 0.05, 0.42 + i * 0.042, Math.sin(i * 2.2) * 0.045), '#ffffff')), stalk(1.18, far), ...Array.from({ length: 6 }, (_, i) => blade(0.34, i * 1.05))], // hollyhock
]
const TINTS = [['#fff6e4', '#fff6e4', '#f6dc86'], ['#ee7a6a', '#e8697f', '#f0a45c'], ['#9a83dc', '#8674d2', '#b48ee0'], ['#ec8f9c', '#f6c9c4', '#dd6580', '#fbeee0']]

export function makeFlowers() {
  const r = rng(9), group = new THREE.Group()
  const spots: { x: number; z: number; s: number; color: string }[][] = [[], [], [], []]
  const put = (k: number, x: number, z: number, s: number) => spots[k].push({ x, z, s, color: TINTS[k][(r() * TINTS[k].length) | 0] })
  for (let c = 0; c < 120; c++) {
    const cx = PLAY.x + (r() - 0.5) * 100, cz = PLAY.z + (r() - 0.5) * 100, k = (r() * 3) | 0
    for (let i = 0; i < 15; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 2.4, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
      if (inYard(x, z) || near(x, z, HEARTH, 4.6) || isShore(x, z) || pathDistance(x, z) < 1.5) continue
      put(r() < 0.8 ? k : 0, x, z, 0.5 + r() * 0.35)
    }
  }
  // cottage-garden borders: tall at the back, low in front
  const border = (x0: number, z0: number, x1: number, z1: number, n: number, depth: number) => {
    for (let i = 0; i < n; i++) {
      const t = r(), off = r(), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), px = along ? x : x + off * depth, pz = along ? z + off * depth : z
      if (Math.abs(px - 2.45) < 1.5 && pz > 6) continue
      const p = fromYard(px, pz)
      put(off < 0.14 ? 3 : (r() * 3) | 0, p.x, p.z, 0.55 + r() * 0.4)
    }
  }
  border(-7.4, 7.7, 7.4, 7.7, 95, 0.9)
  border(-7.2, 7.25, 7.4, 7.25, 40, -0.5)
  border(7.35, 7, 7.35, -0.4, 45, -0.7)
  border(-7.15, 3, -7.15, -1.4, 50, 0.7)
  border(3.35, 2.2, 3.35, -2.2, 60, 0.8)
  border(-1.05, 2.5, -0.55, 2.5, 5, 0.3)
  border(-3.4, 3.2, -2.9, 3.2, 6, 0.4)

  SPECIES.forEach((make, k) => {
    const [fine, far] = [false, true].map((f) => {
      const g = mergeGeometries(make(f)), n = g.attributes.normal
      for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3)
      return mergeVertices(g)
    })
    const mat = softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
      ${AWAKE}
      transformed *= awake*(1.-smoothstep(42.,56.,distance(ip,cameraPosition.xz)));
      transformed.x += sin(uTime*1.7+ip.x*.35+ip.y*.22)*transformed.y*transformed.y*.2;
      if (color.b < .9) vColor.rgb = color.rgb; // only the petals take the flower's colour`), 'flower')
    const places = spots[k].map((s) => {
      dummy.position.set(s.x, height(s.x, s.z), s.z)
      dummy.rotation.set((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3)
      dummy.scale.setScalar(s.s)
      dummy.updateMatrix()
      return dummy.matrix.clone()
    })
    const near = k === 3 ? 18 : 14
    group.add(new Scatter({
      places, colors: spots[k].map((s) => new THREE.Color(s.color)), reach: 0.4, band: 3, cell: 8,
      // the shader has shrunk them to nothing by 56 m
      levels: [{ until: near, parts: [{ geometry: fine, material: mat, tint: true }] }, { until: 57, parts: [{ geometry: far, material: mat, tint: true }] }],
    }).group)
  })
  return group
}

/** Reeds, lily pads and ferns. */
export function makeWaterside() {
  const r = rng(71), group = new THREE.Group()
  const reedGeo = mergeGeometries([0, 1, 2, 3, 4].flatMap((i) => {
    const h = 0.9 + r() * 0.6, x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3
    const out = [paint(new THREE.CylinderGeometry(0.008, 0.016, h, 4).translate(x, h / 2, z), '#7d9a4a'), blade(h * 0.8, i * 1.3).translate(x, 0, z)]
    if (i % 2) out.push(paint(new THREE.CapsuleGeometry(0.032, 0.15, 3, 7).translate(x, h, z), '#8a5a3a'))
    return out
  }))
  const reeds = new THREE.InstancedMesh(reedGeo, softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'transformed.x += sin(uTime*1.2+instanceMatrix[3].x)*.06*position.y;'), 'reed'), 90)
  for (let i = 0; i < 90; i++) {
    const a = ((i % 6) + r() * 0.75) * 1.047, d = POND.r - 1.1 + r() * 1.4, x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d
    dummy.position.set(x, height(x, z), z)
    dummy.rotation.set(0, r() * 6.28, 0)
    dummy.scale.setScalar(0.8 + r() * 0.5)
    dummy.updateMatrix()
    reeds.setMatrixAt(i, dummy.matrix)
  }
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 20, 0.25, 5.8).rotateX(-Math.PI / 2), lambert({ color: '#74a45a', side: THREE.DoubleSide }), 34)
  const lotus = new THREE.InstancedMesh(mergeGeometries([0, 1].flatMap((ring) => Array.from({ length: 7 }, (_, i) => petal(0.1 - ring * 0.02, 0.45, 0.5 + ring * 0.5, i * 0.9 + ring * 0.4, 0.03)))), softLeaf(misty(new THREE.MeshLambertMaterial({ color: '#ffd3dc', side: THREE.DoubleSide }), `${AWAKE}\n transformed *= awake;`), 'lotus'), 12)
  for (let i = 0; i < 34; i++) {
    const a = 1 + (i % 3) * 2.1 + (r() - 0.5) * 0.8, d = 6 + r() * 2.4
    dummy.position.set(POND.x + Math.cos(a) * d, WATER_Y + 0.02, POND.z + Math.sin(a) * d)
    dummy.rotation.set(0, r() * 6.28, 0)
    dummy.scale.setScalar(0.6 + r() * 0.7)
    dummy.updateMatrix()
    pads.setMatrixAt(i, dummy.matrix)
    if (i < 12) { dummy.scale.setScalar(1.5); dummy.updateMatrix(); lotus.setMatrixAt(i, dummy.matrix) }
  }
  const frond = [0, 1, 2, 3, 4, 5, 6, 7].map((f) => {
    const g = new THREE.PlaneGeometry(0.34, 1, 2, 6), p = g.attributes.position, long = 0.62 + (f % 3) * 0.13
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5, x = p.getX(i)
      p.setXYZ(i, x, Math.sin(t * 2.3) * 0.46 * long - Math.abs(x) * 0.25, t * long)
    }
    g.rotateY(f * 0.785 + (f % 2) * 0.2)
    const n = g.attributes.normal
    for (let i = 0; i < n.count; i++) n.setXYZ(i, p.getX(i) * 0.5, 1, p.getZ(i) * 0.5)
    return g
  })
  const fernMat = sprigMaterial('fern')
  fernMat.color.set('#86a464')
  const ferns = new THREE.InstancedMesh(mergeGeometries(frond), fernMat, 110)
  for (let i = 0; i < 110; i++) {
    let x = 0, z = 0
    do {
      const a = r() * 6.283, d = Math.sqrt(r()) * 50
      x = PLAY.x + Math.cos(a) * d
      z = PLAY.z + Math.sin(a) * d
    } while (inYard(x, z) || isShore(x, z) || near(x, z, HEARTH, 6) || pathDistance(x, z) < 1.9 || noise(x * 1.4 + 20, z * 1.4) < 0 || (x > -4 && x < 14 && z > 9))
    dummy.position.set(x, height(x, z), z)
    dummy.rotation.set(0, r() * 6.28, 0)
    dummy.scale.setScalar(0.8 + r() * 0.8)
    dummy.updateMatrix()
    ferns.setMatrixAt(i, dummy.matrix)
  }
  for (const m of [reeds, pads, lotus, ferns]) { m.receiveShadow = true; m.frustumCulled = false; group.add(m) }
  return group
}

/** The average brightness of the sprig picture, so bare billow and leaf match. */
const LEAF_TONE = 0.67
type Puff = [number, number, number, number]
/**
 * A leafy mass. Smooth solid billows carry the light and shade, and a coat of sprigs
 * in the same tone gives the leafy outline. Both take their light and colour from where
 * they are in the crown, so a gap between leaves never shows a different tone behind it:
 * that difference is what makes foliage speckle.
 */
function crown(seed: number, puffs: Puff[], cards: number, size: number, detail = 2, fewer: number[] = []) {
  const r = rng(seed), top = Math.max(...puffs.map((p) => p[1] + p[3])), low = Math.min(...puffs.map((p) => p[1] - p[3]))
  const mid = new THREE.Vector3(0, (top + low) / 2, 0), n = new THREE.Vector3(), d = new THREE.Vector3()
  type Build = { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] }
  const build = (): Build => ({ pos: [], nor: [], uv: [], col: [], idx: [] })
  /** How far out of each billow a point is: 0 at its middle, 1 on its skin. */
  const reach = (p: THREE.Vector3, o: Puff) => Math.hypot(p.x - o[0], p.y - o[1], p.z - o[2]) / o[3]
  const buried = (p: THREE.Vector3, own: Puff, deep: number) => puffs.some((o) => o !== own && reach(p, o) < deep)
  const vertex = (out: Build, p: THREE.Vector3, u: number, v: number, gain = 1) => {
    // light the billows as they are, but let neighbours melt together and the whole crown read as one form
    n.set(0, 0, 0)
    let one = 9, two = 9
    for (const o of puffs) {
      const s = reach(p, o), w = Math.exp(-4.8 * s * s) / o[3]
      n.x += (p.x - o[0]) * w; n.y += (p.y - o[1]) * w; n.z += (p.z - o[2]) * w
      if (s < one) { two = one; one = s } else if (s < two) two = s
    }
    n.normalize().multiplyScalar(0.8).addScaledVector(d.copy(p).sub(mid).normalize(), 0.35).normalize()
    const h = THREE.MathUtils.clamp((p.y - low) / (top - low), 0, 1), fold = THREE.MathUtils.smoothstep(two, 0.85, 1.45)
    const b = (0.36 + h * 0.5 + (n.y * 0.5 + 0.5) * 0.6) * (0.7 + fold * 0.3) * gain
    out.pos.push(p.x, p.y, p.z)
    out.nor.push(n.x, n.y * 0.85 + 0.2, n.z)
    out.uv.push(u, v)
    out.col.push(b * (0.78 + n.y * 0.1 + h * 0.24), b, b * (1.22 - h * 0.36 - n.y * 0.08))
  }
  const finish = (o: Build) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3))
    g.setIndex(o.idx)
    return g
  }

  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], v = new THREE.Vector3()
  /** The billows, at any fineness. Neighbouring faces share their corners. */
  const billows = (detail: number) => {
    const solid = build()
    for (const o of puffs) {
      const ball = new THREE.IcosahedronGeometry(o[3] * 0.82, detail).translate(o[0], o[1], o[2]).attributes.position, known = new Map<string, number>()
      for (let i = 0; i < ball.count; i += 3) {
        corner.forEach((v, j) => {
          v.fromBufferAttribute(ball, i + j)
          // lumpy, so no billow is a perfect ball
          const swell = 1 + (Math.sin(v.x * 3.1 + v.y * 1.7) * Math.sin(v.z * 2.9 - v.y * 2.3 + 1) * 0.15 + Math.sin(v.x * 6.3 - v.z * 4.1) * Math.sin(v.y * 5.7 + v.z * 3) * 0.07)
          v.set(o[0] + (v.x - o[0]) * swell, o[1] + (v.y - o[1]) * swell, o[2] + (v.z - o[2]) * swell)
        })
        if (corner.every((v) => buried(v, o, 0.74))) continue
        for (const v of corner) {
          const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`
          let at = known.get(key)
          if (at === undefined) { at = solid.pos.length / 3; known.set(key, at); vertex(solid, v, 0, 0, LEAF_TONE) }
          solid.idx.push(at)
        }
      }
    }
    return finish(solid)
  }

  // Each entry of `fewer` keeps one sprig in so many, and makes it larger to cover the same crown.
  const coats = [1, ...fewer].map((every) => ({ every, grow: Math.pow(every, 0.42), coat: build() }))
  let made = 0
  const out = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3()
  const total = puffs.reduce((s, p) => s + p[3] ** 2, 0)
  for (const o of puffs) for (let i = 0, many = (cards * o[3] ** 2) / total, spin = r() * 6.283; i < many; i++) {
    // an even spiral over each billow, so no bald patches
    const y = 1 - ((i + r()) / many) * 1.9, a = spin + i * 2.39996 + (r() - 0.5) * 0.5, s = Math.sqrt(Math.max(0, 1 - y * y))
    out.set(Math.cos(a) * s, y, Math.sin(a) * s)
    q.set(o[0], o[1], o[2]).addScaledVector(out, o[3] * (0.84 + r() * 0.22 + Math.max(0, Math.sin(a * 3 + o[0] * 5) * Math.sin(y * 4 + o[2] * 5)) * 0.16))
    if (buried(q, o, 0.82)) continue
    // sprigs face roughly outwards, but loosely, so the outline stays feathery
    f.copy(out).add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.3)).normalize()
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(f).normalize()
    v.crossVectors(f, u)
    const k = size * (0.7 + r() * 0.6)
    for (const { every, grow, coat } of coats) if (made % every === 0) {
      const at = coat.pos.length / 3
      for (const [x, y2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) vertex(coat, corner[0].copy(q).addScaledVector(u, x * k * grow).addScaledVector(v, y2 * k * grow), x * 0.5 + 0.5, y2 * 0.5 + 0.5)
      coat.idx.push(at, at + 1, at + 2, at, at + 2, at + 3)
    }
    made++
  }
  return { leaves: coats.map((c) => finish(c.coat)), core: billows(detail), billows }
}

/** A chiselled boulder: broad flat faces rather than a smooth pebble. */
const STONE = misty(new THREE.MeshLambertMaterial({ color: '#a69d9c', flatShading: true }))
export function rockGeometry(seed: number, detail = 3) {
  const r = rng(seed), g = new THREE.IcosahedronGeometry(0.5, detail), p = g.attributes.position, v = new THREE.Vector3()
  const cuts = Array.from({ length: 15 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.35, r() - 0.5).normalize(), d: 0.3 + r() * 0.13 }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    for (const c of cuts) { const over = v.dot(c.n) - c.d; if (over > 0) v.addScaledVector(c.n, -over) }
    p.setXYZ(i, v.x * 1.45, v.y * 1.05, v.z * 1.2)
  }
  g.computeVertexNormals()
  return g
}

const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
    vec2 ip = instanceMatrix[3].xz;
  #else
    vec2 ip = modelMatrix[3].xz;
  #endif
  transformed.x += sin(uTime*.9+ip.x+position.y*.7)*.02*position.y + sin(uTime*2.3+position.x*5.+position.z*4.)*.012;
  transformed.z += cos(uTime*.8+ip.y+position.x*1.2)*.018*position.y;`
const leafMat = (seeThrough = true) => sprigMaterial('tree', SWAY, true, seeThrough)
/** The solid billows sway and take the light exactly as their leaves do. */
const billowMat = (seeThrough = true) => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.userData.seeThrough = seeThrough
  return softLeaf(misty(m, SWAY), 'billow' + seeThrough)
}

/** Lobes gathered around a few limbs, so no crown is a plain ball. */
function lobes(seed: number, n: number, wide: number, y0: number, y1: number, size: number): Puff[] {
  const r = rng(seed), out: Puff[] = [[0, (y0 + y1) / 2, 0, size * 1.25]]
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = i * 2.4 + r() * 0.6, y = y0 + (y1 - y0) * t
    const reach = wide * Math.sin(Math.PI * (0.2 + t * 0.72)) * (0.75 + r() * 0.4)
    out.push([Math.cos(a) * reach, y, Math.sin(a) * reach, size * (i % 3 ? 0.62 + r() * 0.3 : 1.08 + r() * 0.24) * (1 - t * 0.22)])
  }
  return out
}
const KINDS = [
  { puffs: lobes(3, 9, 1.65, 2.3, 4.45, 1.16), fork: 1.9, tints: ['#7da25c', '#92b064', '#6f9a62'], share: 0.42 }, // broad oak
  { puffs: lobes(8, 9, 0.95, 1.85, 5.05, 0.92), fork: 1.7, tints: ['#9cb36a', '#a9b870', '#8aa868'], share: 0.24 }, // tall lime
  { puffs: lobes(14, 8, 1.3, 1.65, 3.35, 0.98), fork: 1.3, tints: ['#78a070', '#88a96a', '#9caf6a'], share: 0.34 }, // low apple
] as { puffs: Puff[]; fork: number; tints: string[]; share: number }[]

/** The forest wall: broad crowns that billow right down to the ground. */
const FOREST = [lobes(61, 9, 1.95, 1, 4.8, 1.38), lobes(67, 9, 1.5, 1, 5.7, 1.26), lobes(71, 8, 1.95, 0.8, 3.7, 1.32)]

/** A trunk with flared roots that forks into the crown. */
function trunk(kind: (typeof KINDS)[number], seed: number, far = false) {
  const r = rng(seed), parts: THREE.BufferGeometry[] = []
  const limb = (pts: [number, number, number][], r0: number, r1: number, sides: number) => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg = far ? 4 : 8
    const g = new THREE.TubeGeometry(c, seg, 1, sides), p = g.attributes.position, at = new THREE.Vector3()
    for (let i = 0; i <= seg; i++) {
      c.getPointAt(i / seg, at)
      const w = (r0 + (r1 - r0) * Math.pow(i / seg, 0.75)) * (r0 > 0.2 && i / seg < 0.25 ? 1 + (2 - (i / seg) * 8) * 0.22 : 1)
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j
        p.setXYZ(k, at.x + (p.getX(k) - at.x) * w, at.y + (p.getY(k) - at.y) * w, at.z + (p.getZ(k) - at.z) * w)
      }
    }
    g.computeVertexNormals()
    parts.push(g)
  }
  const f = kind.fork, bend = (r() - 0.5) * 0.3
  limb([[0, -0.15, 0], [bend * 0.4, f * 0.5, 0.04], [bend, f, 0], [bend * 0.6, f + 1.1, 0.05]], 0.23, 0.09, far ? 6 : 9)
  for (let i = 1; i < 6; i++) {
    const p = kind.puffs[i]
    limb([[bend * 0.8, f * (0.72 + r() * 0.3), 0], [p[0] * 0.45, (f + p[1]) / 2 - 0.05, p[2] * 0.45], [p[0] * 0.9, p[1], p[2] * 0.9]], 0.1, 0.025, far ? 3 : 6)
  }
  return mergeGeometries(parts)
}

export function makeTrees() {
  const r = rng(21), solids: Circle[] = [], group = new THREE.Group()
  const spots: { x: number; z: number; s: number; k: number; far: boolean }[] = []
  let guard = 0
  while (spots.length < 330 && guard++ < 30000) {
    const far = spots.length > 46
    const a = r() * 6.283, d = far ? (spots.length < 200 ? 48 + r() * 13 : 64 + r() * 55) : Math.sqrt(r()) * 50
    const x = PLAY.x + Math.cos(a) * d, z = PLAY.z + Math.sin(a) * d
    if (near(x, z, COTTAGE, 11.5) || near(x, z, HEARTH, 12) || near(x, z, POND, POND.r + 3.5) || near(x, z, FAR_HEARTH, 12)) continue
    if (pathDistance(x, z) < 4.2 || spots.some((s) => Math.hypot(s.x - x, s.z - z) < (far ? 4 : 3.8))) continue
    if (!far && noise(x * 1.4 + 20, z * 1.4) < 0.05) continue // groves with clearings between them
    if (x > -6 && x < 22 && z > 8 && z < 34) continue // keep the opening view open
    const p = r(), k = p < KINDS[0].share ? 0 : p < KINDS[0].share + KINDS[1].share ? 1 : 2
    spots.push({ x, z, s: far ? 1.55 + r() * 0.8 : 0.95 + r() * 0.55, k, far })
    if (d < 56) solids.push({ x, z, r: far ? 0.7 : 0.45 })
  }
  const bark = lambert({ color: '#8d7a66' }), coreMat = billowMat()
  bark.userData.seeThrough = true
  const leaf = leafMat()
  // Trees on the far slopes use fewer, larger sprigs.
  for (const far of [false, true]) KINDS.forEach((kind, k) => {
    const mine = spots.filter((s) => s.k === k && s.far === far), tints: THREE.Color[] = []
    const geo = crown(30 + k, far ? FOREST[k] : kind.puffs, far ? 720 : 1250, far ? 0.5 : 0.34, far ? 1 : 2, [2, 4])
    const places = mine.map((s) => {
      dummy.position.set(s.x, height(s.x, s.z), s.z)
      dummy.rotation.set((r() - 0.5) * 0.08, r() * 6.28, (r() - 0.5) * 0.08)
      dummy.scale.set(s.s * (0.94 + r() * 0.14), s.s * (0.9 + r() * 0.22), s.s)
      dummy.updateMatrix()
      tints.push(new THREE.Color(kind.tints[(r() * 3) | 0]).multiplyScalar(0.94 + r() * 0.12))
      return dummy.matrix.clone()
    })
    // the crowns of the far forest reach the ground, so from a distance their trunks are hidden
    const slim = trunk(kind, 50 + k, true), soft = geo.billows(1)
    const level = (i: number, core: THREE.BufferGeometry, stem?: THREE.BufferGeometry) => [{ geometry: geo.leaves[i], material: leaf, tint: true }, { geometry: core, material: coreMat, tint: true }, ...(stem ? [{ geometry: stem, material: bark }] : [])]
    group.add(new Scatter({
      places, colors: tints, reach: 0.5, band: 7, cell: 16,
      levels: [{ until: far ? 34 : 24, parts: level(0, geo.core, trunk(kind, 50 + k)) }, { until: far ? 72 : 52, parts: level(1, soft, slim) }, { parts: level(2, soft, far ? undefined : slim) }],
      shadow: far ? undefined : [{ geometry: soft }, { geometry: slim }], // the smooth billows cast the shade; leaf cards would pepper it with holes
    }).group)
  })

  // Bushes and stones soften the edges of the groves.
  const shrub = crown(55, [[0, 0.38, 0, 0.5], [0.45, 0.3, 0.12, 0.38], [-0.42, 0.27, 0.15, 0.36], [0.05, 0.3, -0.35, 0.36]], 300, 0.2, 2, [2])
  const place = (min: number, max: number) => {
    let x = 0, z = 0
    do {
      const a = r() * 6.283, d = Math.sqrt(r()) * 56
      x = PLAY.x + Math.cos(a) * d
      z = PLAY.z + Math.sin(a) * d
    } while (inYard(x, z) || near(x, z, HEARTH, 7) || pathDistance(x, z) < 2.1 || isShore(x, z) || (x > -4 && x < 14 && z > 9))
    dummy.position.set(x, height(x, z), z)
    dummy.rotation.set(0, r() * 6.28, 0)
    dummy.scale.setScalar(min + r() * (max - min))
    dummy.updateMatrix()
    return dummy.matrix.clone()
  }
  const bushes: THREE.Matrix4[] = [], tints: THREE.Color[] = []
  for (let i = 0; i < 90; i++) {
    bushes.push(place(0.8, 1.6))
    tints.push(new THREE.Color(['#7f9f60', '#739668', '#96ac66'][(r() * 3) | 0]))
  }
  const sprigs = leafMat(false), billow = billowMat(false), softShrub = shrub.billows(1)
  group.add(new Scatter({
    places: bushes, colors: tints, reach: 0.2, band: 5, cell: 16,
    levels: [
      { until: 28, parts: [{ geometry: shrub.leaves[0], material: sprigs, tint: true }, { geometry: shrub.core, material: billow, tint: true }] },
      { parts: [{ geometry: shrub.leaves[1], material: sprigs, tint: true }, { geometry: softShrub, material: billow, tint: true }] },
    ],
    shadow: [{ geometry: softShrub }],
  }).group)
  const stone = rockGeometry(5), pebble = rockGeometry(5, 1)
  group.add(new Scatter({
    places: Array.from({ length: 60 }, () => place(0.3, 1.2)), cell: 16, band: 4,
    levels: [{ until: 16, parts: [{ geometry: stone, material: STONE }] }, { parts: [{ geometry: rockGeometry(5, 2), material: STONE }] }],
    shadow: [{ geometry: pebble }],
  }).group)
  return { group, solids }
}

/** The young trees beside the path that you can chop. */
export function makeChoppable(x: number, z: number, seed: number) {
  const group = new THREE.Group(), falling = new THREE.Group()
  const geo = crown(seed, KINDS[1].puffs, 1000, 0.32), tint = '#d8d68a'
  const top = new THREE.Mesh(geo.leaves[0], leafMat()), core = new THREE.Mesh(geo.core, billowMat())
  for (const m of [top, core]) m.material.color.set(tint)
  const stem = new THREE.Mesh(trunk(KINDS[1], seed), lambert({ color: '#ded5c4' }))
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.4, 10).translate(0, 0.15, 0), lambert({ color: '#c9b48f' }))
  stem.material.userData.seeThrough = true
  falling.add(top, core, stem)
  falling.position.y = 0.12
  falling.scale.setScalar(0.8)
  group.add(falling, stump)
  group.traverse((o) => { o.receiveShadow = true; o.castShadow = o !== top })
  group.position.set(x, height(x, z), z)
  return { group, falling, x, z, hits: 0, down: false, fall: 0, shake: 0, away: 0 }
}
export type Choppable = ReturnType<typeof makeChoppable>
