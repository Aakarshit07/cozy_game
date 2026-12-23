import * as THREE from 'three'
import { createGrid } from './index.ts'
import { cloneMaterial } from './material.three.ts'

export interface Viewed {
  view(camera: THREE.Camera): void
}

export type ScatterPart = {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  tint?: boolean
  receive?: boolean
}
export type ScatterLevel = {
  until?: number
  parts: ScatterPart[]
}
export type ScatterOptions = {
  places: THREE.Matrix4[]
  colors?: THREE.Color[]
  levels: ScatterLevel[]
  shadow?: { geometry: THREE.BufferGeometry; side?: THREE.Side }[]
  reach?: number
  band?: number
  cell?: number
}

const IGN = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))'
function melt<T extends THREE.Material>(from: T, band: THREE.Vector4): T {
  const m = cloneMaterial(from), base = m.onBeforeCompile, key = m.customProgramCacheKey
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.uniforms.uBand = { value: band }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAway;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAway = distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz, cameraPosition);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAway; uniform vec4 uBand;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vAway < uBand.y || vAway > uBand.z) {
          float grain = ${IGN};
          if (grain >= (vAway-uBand.x)/(uBand.y-uBand.x) || grain < (vAway-uBand.z)/(uBand.w-uBand.z)) discard;
        }`)
  }
  m.customProgramCacheKey = () => key.call(from) + '|melt'
  return m
}

const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), eye = new THREE.Vector3(), sphere = new THREE.Sphere()

class Drawn {
  meshes: THREE.InstancedMesh[] = []
  ids: Uint32Array
  was: Uint32Array
  count = 0
  before = -1
  matrices: THREE.InstancedBufferAttribute
  colors: THREE.InstancedBufferAttribute | null
  constructor(max: number, tint: boolean) {
    this.ids = new Uint32Array(max)
    this.was = new Uint32Array(max)
    this.matrices = new THREE.InstancedBufferAttribute(new Float32Array(max * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute
    this.colors = tint ? new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute : null
  }
  mesh(geometry: THREE.BufferGeometry, material: THREE.Material, tint: boolean) {
    const m = new THREE.InstancedMesh(geometry, material, 0)
    m.instanceMatrix = this.matrices
    if (tint) m.instanceColor = this.colors
    m.frustumCulled = false
    if (material.alphaTest > 0) m.renderOrder = 1
    this.meshes.push(m)
    return m
  }
  send(matrices: Float32Array, colors: Float32Array | null) {
    let same = this.count === this.before
    for (let i = 0; same && i < this.count; i++) same = this.ids[i] === this.was[i]
    if (same) return
    const to = this.matrices.array, tint = this.colors?.array
    for (let i = 0; i < this.count; i++) {
      const id = this.ids[i]
      for (let k = 0; k < 16; k++) to[i * 16 + k] = matrices[id * 16 + k]
      if (tint && colors) for (let k = 0; k < 3; k++) tint[i * 3 + k] = colors[id * 3 + k]
    }
    for (const [a, size] of [[this.matrices, 16], [this.colors, 3]] as const) if (a && this.count) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.count * size)
      a.needsUpdate = true
    }
    for (const m of this.meshes) { m.count = this.count; m.visible = this.count > 0 }
    this.before = this.count
    const swap = this.was
    this.was = this.ids
    this.ids = swap
  }
}

export class Scatter implements Viewed {
  group = new THREE.Group()
  shade = new THREE.Group()
  private matrices: Float32Array
  private colors: Float32Array | null = null
  private spheres: Float32Array
  private cells: { x: number; y: number; z: number; r: number; ids: number[]; away: number }[]
  private levels: { from: number; until: number; drawn: Drawn }[]
  private cast: Drawn | null = null

  constructor(o: ScatterOptions) {
    const n = o.places.length, reach = o.reach ?? 0, band = o.band ?? 6
    this.matrices = new Float32Array(n * 16)
    o.places.forEach((m, i) => m.toArray(this.matrices, i * 16))
    if (o.colors) {
      this.colors = new Float32Array(n * 3)
      o.colors.forEach((c, i) => c.toArray(this.colors!, i * 3))
    }
    const shape = new THREE.Box3()
    for (const l of o.levels) for (const p of l.parts) { p.geometry.computeBoundingBox(); shape.union(p.geometry.boundingBox!) }
    const mid = shape.getCenter(new THREE.Vector3()), around = shape.getSize(new THREE.Vector3()).length() / 2, at = new THREE.Vector3()
    this.spheres = new Float32Array(n * 4)
    const grid = createGrid<number>(o.cell ?? 12)
    o.places.forEach((m, i) => {
      at.copy(mid).applyMatrix4(m)
      this.spheres.set([at.x, at.y, at.z, around * m.getMaxScaleOnAxis() + reach], i * 4)
      grid.add(at.x, at.z, i)
    })
    const box = new THREE.Box3(), one = new THREE.Vector3()
    this.cells = grid.cells().map((c) => {
      box.makeEmpty()
      for (const i of c.items) for (const s of [-1, 1]) box.expandByPoint(one.fromArray(this.spheres, i * 4).addScalar(s * this.spheres[i * 4 + 3]))
      box.getBoundingSphere(sphere)
      return { x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, r: sphere.radius, ids: c.items, away: 0 }
    })
    this.levels = o.levels.map((l, i) => {
      const from = i ? o.levels[i - 1].until! : 0, ends = l.until !== undefined, until = l.until ?? Infinity, more = i < o.levels.length - 1
      const drawn = new Drawn(n, l.parts.some((p) => p.tint))
      const edge = new THREE.Vector4(i ? from - band : -2, i ? from : -1, more ? until - band : 1e8, more ? until : 1e9)
      for (const p of l.parts) {
        const m = drawn.mesh(p.geometry, i || more ? melt(p.material, edge) : p.material, !!p.tint)
        m.receiveShadow = p.receive ?? true
        this.group.add(m)
      }
      return { from: i ? from - band : 0, until: ends ? until : Infinity, drawn }
    })
    if (o.shadow?.length) {
      this.cast = new Drawn(n, false)
      for (const s of o.shadow) {
        const m = this.cast.mesh(s.geometry, new THREE.MeshBasicMaterial({ side: s.side ?? THREE.FrontSide }), false)
        m.castShadow = true
        this.shade.add(m)
      }
    }
    this.group.userData.viewed = this
    this.group.userData.shade = this.shade
    this.shade.userData.viewed = { view: (c: THREE.Camera) => this.viewShade(c) }
  }

  view(camera: THREE.Camera) {
    this.look(camera)
    for (const l of this.levels) l.drawn.count = 0
    const s = this.spheres, m = this.matrices
    for (const c of this.cells) c.away = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2
    this.cells.sort((a, b) => a.away - b.away)
    for (const c of this.cells) {
      if (!sees(c.x, c.y, c.z, c.r)) continue
      for (const i of c.ids) {
        if (!sees(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3])) continue
        const x = m[i * 16 + 12] - eye.x, y = m[i * 16 + 13] - eye.y, z = m[i * 16 + 14] - eye.z, d = x * x + y * y + z * z
        for (const l of this.levels) if (d >= l.from * l.from && d <= l.until * l.until) l.drawn.ids[l.drawn.count++] = i
      }
    }
    for (const l of this.levels) l.drawn.send(m, this.colors)
  }
  private viewShade(camera: THREE.Camera) {
    if (!this.cast) return
    this.look(camera)
    this.cast.count = 0
    const s = this.spheres
    for (const c of this.cells) if (sees(c.x, c.y, c.z, c.r)) for (const i of c.ids) {
      if (sees(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3])) this.cast.ids[this.cast.count++] = i
    }
    this.cast.send(this.matrices, null)
  }
  private look(camera: THREE.Camera) {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    eye.setFromMatrixPosition(camera.matrixWorld)
  }
}
const sees = (x: number, y: number, z: number, r: number) => {
  for (const p of frustum.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return false
  return true
}

export function scatterFrom(mesh: THREE.InstancedMesh, o: Partial<ScatterOptions> = {}) {
  mesh.updateWorldMatrix(true, false)
  const places = Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m.premultiply(mesh.matrixWorld) })
  const colors = mesh.instanceColor ? places.map((_, i) => { const c = new THREE.Color(); mesh.getColorAt(i, c); return c }) : undefined
  return new Scatter({
    places, colors, levels: [{ parts: [{ geometry: mesh.geometry, material: mesh.material as THREE.Material, tint: !!colors, receive: mesh.receiveShadow }] }],
    shadow: mesh.castShadow ? [{ geometry: mesh.geometry, side: (mesh.material as THREE.Material).side }] : undefined, ...o,
  })
}
