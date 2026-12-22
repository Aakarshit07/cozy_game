import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { AWAKE, misty, lambert, softLeaf } from './mist'
import { COTTAGE, FAR_HEARTH, HEARTH, PLAY, POND, groundColor, WATER_Y, fromYard, height, inYard, isShore, noise, pathDistance, rng, toYard } from './terrain'

export type Circle = { x: number; z: number; r: number }

const dummy = new THREE.Object3D()
const near = (x: number, z: number, c: { x: number; z: number }, r: number) => Math.hypot(x - c.x, z - c.z) < r

export function makeGrass() {
  const r = rng(4)
  const pos: number[] = [], nor: number[] = [], shade: number[] = []
  for (let b = 0; b < 6; b++) {
    const a = r() * 6.28, d = r() * 0.24, cx = Math.cos(a) * d, cz = Math.sin(a) * d
    const f = r() * 6.28, w = 0.035 + r() * 0.02, h = 0.26 + r() * 0.24, lean = 0.1 + r() * 0.14
    const wx = Math.cos(f) * w, wz = Math.sin(f) * w, lx = -Math.sin(f) * lean, lz = Math.cos(f) * lean
    const p = [
      [cx - wx, 0, cz - wz], [cx + wx, 0, cz + wz], [cx - wx * 0.7 + lx * 0.35, h * 0.55, cz - wz * 0.7 + lz * 0.35],
      [cx + wx * 0.7 + lx * 0.35, h * 0.55, cz + wz * 0.7 + lz * 0.35], [cx + lx, h, cz + lz],
    ]
    for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4]) {
      pos.push(...p[i])
      nor.push(0, 1, 0)
      const s = 0.84 + (p[i][1] / h) * 0.42
      shade.push(s, s, s * 0.92)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
  const mat = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
    ${AWAKE}
    transformed *= 1.-smoothstep(36.,50.,distance(ip,cameraPosition.xz));
    transformed.y *= mix(.62,1.,awake);
    float sway = transformed.y*transformed.y*(.5+.5*awake);
    transformed.x += sin(uTime*1.7+ip.x*.35+ip.y*.22)*sway*.32;
    transformed.z += cos(uTime*1.3+ip.y*.4)*sway*.2;`)
  // both faces of a blade are lit from above, like the ground they grow from
  const base = mat.onBeforeCompile
  mat.onBeforeCompile = (s, rn) => {
    base.call(mat, s, rn)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);')
  }
  mat.customProgramCacheKey = () => 'grass'

  // Cut into tiles so off-screen grass costs nothing.
  const group = new THREE.Group()
  const tile = 18, c = new THREE.Color()
  for (let tx = -3; tx < 4; tx++) for (let tz = -4; tz < 3; tz++) {
    const list: [number, number][] = []
    for (let i = 0; i < 1300; i++) {
      const x = PLAY.x + (tx + r()) * tile, z = PLAY.z + 8 + (tz + r()) * tile
      if (!near(x, z, PLAY, 60) || near(x, z, COTTAGE, 4.9) || near(x, z, HEARTH, 4.4)) continue
      if (isShore(x, z) || pathDistance(x, z) < 1.15 + r() * 0.5) continue
      const yd = toYard(x, z)
      if (Math.abs(yd.x + 4.9) < 1.95 && Math.abs(yd.z - 5.2) < 1.75) continue // vegetable patch
      if (noise(x * 2.3, z * 2.3 + 40) < -0.35 && r() < 0.7) continue
      list.push([x, z])
    }
    if (!list.length) continue
    const m = new THREE.InstancedMesh(g, mat, list.length)
    list.forEach(([x, z], i) => {
      dummy.position.set(x, height(x, z) - 0.02, z)
      dummy.rotation.set(0, r() * 6.28, 0)
      const s = 0.6 + r() * 0.5
      dummy.scale.set(s, inYard(x, z) ? s * 0.55 : s, s) // the garden lawn is kept short
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      groundColor(x, z, c).multiplyScalar(0.98 + r() * 0.14)
      m.setColorAt(i, c)
    })
    m.receiveShadow = true
    m.computeBoundingSphere()
    group.add(m)
  }
  /** Skip whole tiles once their grass has shrunk away in the distance. */
  const cull = (eye: THREE.Vector3) => {
    for (const m of group.children as THREE.InstancedMesh[]) {
      const b = m.boundingSphere!
      m.visible = Math.hypot(b.center.x - eye.x, b.center.z - eye.z) < 50 + b.radius
    }
  }
  /** Thin the grass out evenly on slower computers. */
  const density = (k: number) => { for (const m of group.children as THREE.InstancedMesh[]) m.count = Math.round(m.instanceMatrix.count * k) }
  return { group, cull, density }
}

const paint = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
const petal = (len: number, wide: number, tilt: number, turn: number, y: number) =>
  paint(new THREE.CircleGeometry(len, 7).scale(1, wide, 1).translate(len * 1.05, 0, 0).rotateX(-1.4).rotateZ(tilt).rotateY(turn).translate(0, y, 0), '#ffffff')
const stalk = (h: number) => paint(new THREE.CylinderGeometry(0.007, 0.011, h, 4).translate(0, h / 2, 0), '#6d9a3f')
const blade = (h: number, turn: number) => paint(new THREE.CircleGeometry(h / 2, 5).scale(0.2, 1, 1).translate(0, h / 2, 0).rotateX(0.4).rotateY(turn), '#7ba845')

/** Four species, so a patch never looks copied and pasted. */
const SPECIES = [
  () => [...Array.from({ length: 8 }, (_, i) => petal(0.05, 0.42, 0.15, i * 0.785, 0.4)), paint(new THREE.SphereGeometry(0.034, 7, 5).translate(0, 0.42, 0), '#ffc93c'), stalk(0.4), blade(0.2, 0), blade(0.22, 2.2)], // daisy
  () => [...Array.from({ length: 4 }, (_, i) => petal(0.075, 0.85, 0.55, i * 1.57, 0.44)), paint(new THREE.SphereGeometry(0.022, 6, 5).translate(0, 0.47, 0), '#4b3b2b'), stalk(0.44), blade(0.18, 1)], // poppy
  () => [...Array.from({ length: 22 }, (_, i) => paint(new THREE.OctahedronGeometry(0.024).translate(Math.cos(i * 2.4) * 0.028, 0.27 + i * 0.013, Math.sin(i * 2.4) * 0.028), '#ffffff')), stalk(0.3), blade(0.26, 0.5), blade(0.24, 2.6), blade(0.22, 4.4)], // lavender
  () => [...Array.from({ length: 11 }, (_, i) => paint(new THREE.SphereGeometry(0.058 - i * 0.0032, 6, 5).scale(1, 0.75, 1).translate(Math.cos(i * 2.2) * 0.05, 0.42 + i * 0.075, Math.sin(i * 2.2) * 0.05), '#ffffff')), stalk(1.18), ...Array.from({ length: 6 }, (_, i) => blade(0.34, i * 1.05))], // hollyhock
]
const TINTS = [['#fff6e6', '#fff6e6', '#ffe27a'], ['#ff8f6b', '#f0705c', '#ffb25e'], ['#b49cf0', '#9d8be6', '#d3a8ee'], ['#f7a3b4', '#fbd0d4', '#d9708c', '#fff1e4']]

export function makeFlowers() {
  const r = rng(9), group = new THREE.Group()
  const spots: { x: number; z: number; s: number; color: string }[][] = [[], [], [], []]
  const put = (k: number, x: number, z: number, s: number) => spots[k].push({ x, z, s, color: TINTS[k][(r() * TINTS[k].length) | 0] })
  for (let c = 0; c < 190; c++) {
    const cx = PLAY.x + (r() - 0.5) * 100, cz = PLAY.z + (r() - 0.5) * 100, k = (r() * 3) | 0
    for (let i = 0; i < 15; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 2.4, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
      if (inYard(x, z) || near(x, z, HEARTH, 4.6) || isShore(x, z) || pathDistance(x, z) < 1.5) continue
      put(r() < 0.8 ? k : 0, x, z, 0.75 + r() * 0.55)
    }
  }
  // cottage-garden borders: tall at the back, low in front
  const border = (x0: number, z0: number, x1: number, z1: number, n: number, depth: number) => {
    for (let i = 0; i < n; i++) {
      const t = r(), off = r(), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), px = along ? x : x + off * depth, pz = along ? z + off * depth : z
      if (Math.abs(px - 2.45) < 1.5 && pz > 6) continue
      const p = fromYard(px, pz)
      put(off < 0.35 ? 3 : (r() * 3) | 0, p.x, p.z, 0.75 + r() * 0.45)
    }
  }
  border(-7.4, 7.7, 7.4, 7.7, 230, 0.9)
  border(-7.2, 7.25, 7.4, 7.25, 80, -0.5)
  border(7.35, 7, 7.35, -0.4, 90, -0.7)
  border(-7.15, 3, -7.15, -1.4, 50, 0.7)
  border(3.35, 2.2, 3.35, -2.2, 60, 0.8)
  border(-1.05, 2.5, -0.55, 2.5, 5, 0.3)
  border(-3.4, 3.2, -2.9, 3.2, 6, 0.4)

  SPECIES.forEach((make, k) => {
    const g = mergeGeometries(make()), n = g.attributes.normal
    for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3)
    const mat = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
      ${AWAKE}
      transformed *= awake*(1.-smoothstep(42.,56.,distance(ip,cameraPosition.xz)));
      transformed.x += sin(uTime*1.7+ip.x*.35+ip.y*.22)*transformed.y*transformed.y*.2;
      if (color.b < .9) vColor.rgb = color.rgb; // only the petals take the flower's colour`)
    const m = new THREE.InstancedMesh(g, softLeaf(mat, 'flower'), spots[k].length)
    spots[k].forEach((s, i) => {
      dummy.position.set(s.x, height(s.x, s.z), s.z)
      dummy.rotation.set((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3)
      dummy.scale.setScalar(s.s)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, new THREE.Color(s.color))
    })
    m.frustumCulled = false
    m.receiveShadow = true
    group.add(m)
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
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 20, 0.25, 5.8).rotateX(-Math.PI / 2), lambert({ color: '#6fae58', side: THREE.DoubleSide }), 34)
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
  const frond: THREE.BufferGeometry[] = []
  for (let f = 0; f < 8; f++) for (let k = 1; k < 9; k++) for (const s of [-1, 1]) {
    const t = k / 9, l = 0.17 * Math.sin(Math.PI * (0.18 + t * 0.8))
    frond.push(paint(new THREE.CircleGeometry(l, 5).scale(0.3, 1, 1).translate(0, l, 0).rotateX(-1.3).rotateY(s * 1.35).translate(0, Math.sin(t * 2.2) * 0.42, t * 0.62).rotateY(f * 0.785), k % 2 ? '#6b9d45' : '#79ab4d'))
  }
  const ferns = new THREE.InstancedMesh(mergeGeometries(frond), softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), 'fern'), 110)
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

/** Fluffy crown: many small leaves, lit as if they were one soft round shape. */
function crown(seed: number, puffs: [number, number, number, number][], leaves: number, size: number) {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = []
  const total = puffs.reduce((s, p) => s + p[3] ** 2, 0)
  const top = Math.max(...puffs.map((p) => p[1] + p[3])), low = Math.min(...puffs.map((p) => p[1] - p[3]))
  const n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3()
  for (const [px, py, pz, pr] of puffs) {
    for (let i = 0; i < (leaves * pr * pr) / total; i++) {
      const y = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - y * y)
      n.set(Math.cos(a) * s, y, Math.sin(a) * s)
      q.set(px, py, pz).addScaledVector(n, pr * (0.86 + r() * 0.2))
      u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize()
      v.crossVectors(n, u).addScaledVector(n, (r() - 0.3) * 0.9).normalize()
      const k = size * (0.7 + r() * 0.6)
      const p = [[-1, 0, 0], [0, -0.55, 0], [1, 0, 0], [0, 0.55, 0]].map(([x, y2]) =>
        [q.x + (u.x * x + v.x * y2) * k, q.y + (u.y * x + v.y * y2) * k, q.z + (u.z * x + v.z * y2) * k])
      const hgt = (q.y - low) / (top - low)
      const b = 0.62 + hgt * 0.5 + (r() - 0.5) * 0.12
      for (const j of [0, 1, 2, 0, 2, 3]) {
        pos.push(...p[j])
        nor.push(n.x, n.y * 0.8 + 0.35, n.z)
        col.push(b * (0.92 + hgt * 0.16), b, b * (1.02 - hgt * 0.16))
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  // a solid heart to each puff so you never see straight through the tree
  const cores = puffs.map(([x, y, z, s]) => {
    const c = new THREE.IcosahedronGeometry(s * 0.88, 1).translate(x, y, z)
    c.deleteAttribute('uv')
    c.setAttribute('color', new THREE.Float32BufferAttribute(new Array(c.attributes.position.count * 3).fill(0.62), 3))
    return c
  })
  return { leaves: g, core: mergeGeometries(cores) }
}

const mergeBoth = (c: ReturnType<typeof crown>) => mergeGeometries([c.leaves, c.core])
const leafMat = () => {
  const m = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
    #ifdef USE_INSTANCING
      vec2 ip = instanceMatrix[3].xz;
    #else
      vec2 ip = modelMatrix[3].xz;
    #endif
    transformed.x += sin(uTime*1.1+ip.x+position.y*.8)*.035*position.y*.4;
    transformed.z += cos(uTime*.9+ip.y+position.x*1.4)*.03;`)
  return softLeaf(m, 'leaf')
}

const KINDS = [
  { puffs: [[0, 3.5, 0, 1.35], [0.95, 3, 0.35, 1], [-0.85, 3.05, 0.4, 1.05], [0.1, 2.85, -0.95, 1], [0.15, 4.45, 0.1, 0.9]], trunk: 2.9, tints: ['#6f9f3f', '#82ab45', '#5f9345'] },
  { puffs: [[0, 3, 0, 1.05], [0.15, 4.1, 0.05, 1], [-0.05, 5.1, 0, 0.75], [0.35, 2.4, 0.3, 0.75]], trunk: 2.6, tints: ['#9bb84a', '#a9bd52', '#8bb052'] },
] as { puffs: [number, number, number, number][]; trunk: number; tints: string[] }[]

function trunkGeo(h: number) {
  const g = new THREE.CylinderGeometry(0.13, 0.3, h, 9, 6)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5
    p.setX(i, p.getX(i) + Math.sin(t * 3) * 0.1)
  }
  g.translate(0, h / 2 - 0.1, 0)
  g.computeVertexNormals()
  return g
}

export function makeTrees() {
  const r = rng(21), solids: Circle[] = [], group = new THREE.Group()
  const spots: { x: number; z: number; s: number; k: number; far: boolean }[] = []
  let guard = 0
  while (spots.length < 190 && guard++ < 9000) {
    const far = spots.length > 95
    const a = r() * 6.283, d = far ? 53 + r() * 60 : Math.sqrt(r()) * 56
    const x = PLAY.x + Math.cos(a) * d, z = PLAY.z + Math.sin(a) * d
    if (near(x, z, COTTAGE, 11.5) || near(x, z, HEARTH, 12) || near(x, z, POND, POND.r + 3.5) || near(x, z, FAR_HEARTH, 12)) continue
    if (pathDistance(x, z) < 4.2 || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue
    if (!far && noise(x * 1.4 + 20, z * 1.4) < -0.05) continue // clearings between the groves
    if (x > -6 && x < 22 && z > 8 && z < 30) continue // keep the opening view open
    spots.push({ x, z, s: 0.95 + r() * 0.65, k: r() < 0.68 ? 0 : 1, far })
    solids.push({ x, z, r: 0.5 })
  }
  const bark = lambert({ color: '#8a6a4d' }), coreMat = lambert({ vertexColors: true })
  // Trees on the far slopes use fewer, larger leaves.
  for (const far of [false, true]) KINDS.forEach((kind, k) => {
    const mine = spots.filter((s) => s.k === k && s.far === far)
    const crownGeo = crown(30 + k, kind.puffs, far ? 240 : 1350, far ? 0.4 : 0.185)
    const tops = new THREE.InstancedMesh(crownGeo.leaves, leafMat(), mine.length)
    const cores = new THREE.InstancedMesh(crownGeo.core, coreMat, mine.length)
    const stems = new THREE.InstancedMesh(trunkGeo(kind.trunk), bark, mine.length)
    mine.forEach((s, i) => {
      dummy.position.set(s.x, height(s.x, s.z), s.z)
      dummy.rotation.set(0, r() * 6.28, 0)
      dummy.scale.set(s.s, s.s * (0.92 + r() * 0.2), s.s)
      dummy.updateMatrix()
      tops.setMatrixAt(i, dummy.matrix)
      stems.setMatrixAt(i, dummy.matrix)
      cores.setMatrixAt(i, dummy.matrix)
      const tint = new THREE.Color(kind.tints[(r() * 3) | 0])
      tops.setColorAt(i, tint)
      cores.setColorAt(i, tint)
    })
    for (const m of [tops, stems, cores]) {
      m.castShadow = m !== tops && !far // the solid heart of the tree is enough for its shadow
      m.receiveShadow = true
      m.frustumCulled = false
      group.add(m)
    }
  })

  // Bushes and stones soften the edges of the groves.
  const bush = new THREE.InstancedMesh(mergeBoth(crown(55, [[0, 0.35, 0, 0.55], [0.5, 0.28, 0.1, 0.42], [-0.45, 0.25, 0.15, 0.4]], 520, 0.115)), leafMat(), 70)
  const round = new THREE.IcosahedronGeometry(0.5, 4)
  round.deleteAttribute('uv')
  round.deleteAttribute('normal')
  const stoneGeo = mergeVertices(round)
  const sp = stoneGeo.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const f = 1 + Math.sin(sp.getX(i) * 6) * 0.08 + Math.cos(sp.getZ(i) * 7 + sp.getY(i) * 4) * 0.08
    sp.setXYZ(i, sp.getX(i) * f * 1.2, sp.getY(i) * f * 0.7, sp.getZ(i) * f)
  }
  stoneGeo.computeVertexNormals()
  const stones = new THREE.InstancedMesh(stoneGeo, lambert({ color: '#a7a599' }), 60)
  const place = (m: THREE.InstancedMesh, i: number, min: number, max: number, sink: number) => {
    let x = 0, z = 0
    do {
      const a = r() * 6.283, d = Math.sqrt(r()) * 56
      x = PLAY.x + Math.cos(a) * d
      z = PLAY.z + Math.sin(a) * d
    } while (inYard(x, z) || near(x, z, HEARTH, 7) || pathDistance(x, z) < 2.1 || isShore(x, z) || (x > -4 && x < 14 && z > 9))
    dummy.position.set(x, height(x, z) + sink, z)
    dummy.rotation.set(0, r() * 6.28, 0)
    dummy.scale.setScalar(min + r() * (max - min))
    dummy.updateMatrix()
    m.setMatrixAt(i, dummy.matrix)
  }
  for (let i = 0; i < 70; i++) {
    place(bush, i, 0.8, 1.7, 0)
    bush.setColorAt(i, new THREE.Color(['#6f9f3f', '#5c8f49', '#8aa848'][(r() * 3) | 0]))
  }
  for (let i = 0; i < 60; i++) place(stones, i, 0.3, 1.2, 0)
  for (const m of [bush, stones]) {
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    group.add(m)
  }
  return { group, solids }
}

/** The young trees beside the path that you can chop. */
export function makeChoppable(x: number, z: number, seed: number) {
  const group = new THREE.Group(), falling = new THREE.Group()
  const top = new THREE.Mesh(mergeBoth(crown(seed, KINDS[1].puffs, 1200, 0.18)), leafMat())
  ;(top.material as THREE.MeshLambertMaterial).color.set('#b3c257')
  const stem = new THREE.Mesh(trunkGeo(2.6), lambert({ color: '#d9cdb8' }))
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.4, 10).translate(0, 0.15, 0), lambert({ color: '#c9b48f' }))
  falling.add(top, stem)
  falling.position.y = 0.12
  falling.scale.setScalar(0.8)
  group.add(falling, stump)
  group.traverse((o) => { o.castShadow = o.receiveShadow = true })
  group.position.set(x, height(x, z), z)
  return { group, falling, x, z, hits: 0, down: false, fall: 0, shake: 0, away: 0 }
}
export type Choppable = ReturnType<typeof makeChoppable>
