import * as THREE from 'three'
import { cloneMaterial } from './material.three.ts'

export type MergeOptions = {
  /**
   * Materials with the same answer look the same except for `color`, and are drawn as one with
   * the colour kept in the vertices. Answer null for a material that must stay as it is.
   */
  alike?: (m: THREE.Material) => string | null
  /** Things to leave alone, with everything inside them. Marking them `userData.moves = true` does the same. */
  keep?: THREE.Object3D[]
}
type Coloured = THREE.Material & { color?: THREE.Color }
type Bucket = { meshes: THREE.Mesh[]; material: Coloured; tint: boolean; cast: boolean; receive: boolean; order: number }

const plain = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => {
  const m = o as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean }
  return !!m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && !m.morphTargetInfluences && !(m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry
}
function sort(meshes: THREE.Mesh[], alike?: MergeOptions['alike']) {
  const buckets = new Map<string, Bucket>()
  for (const m of meshes) {
    const material = m.material as Coloured, same = material.color && !material.vertexColors ? alike?.(material) ?? null : null
    const key = [same ?? material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, m.layers.mask].join('|')
    const b = buckets.get(key)
    if (b) b.meshes.push(m)
    else buckets.set(key, { meshes: [m], material, tint: same !== null, cast: m.castShadow, receive: m.receiveShadow, order: m.renderOrder })
  }
  return [...buckets.values()]
}
/** Joins shapes into one. `place` says where each goes; `bones` writes down which shape each point came from. */
function join(b: Bucket, place?: (m: THREE.Mesh) => THREE.Matrix4, bones?: number[]) {
  // carry along only what the material can use
  const names = new Set(b.meshes.flatMap((m) => Object.keys(m.geometry.attributes)))
  for (const n of [...names]) if (!b.meshes.every((m) => m.geometry.attributes[n])) names.delete(n)
  const uses = b.material as THREE.Material & { map?: unknown; alphaMap?: unknown }
  if (b.tint || !(uses.map || uses.alphaMap || (b.material as unknown as THREE.ShaderMaterial).isShaderMaterial)) names.delete('uv')
  if (b.tint) names.delete('color')
  let points = 0, corners = 0
  for (const { geometry: g } of b.meshes) { points += g.attributes.position.count; corners += g.index ? g.index.count : g.attributes.position.count }
  const out = new THREE.BufferGeometry(), index = points > 65535 ? new Uint32Array(corners) : new Uint16Array(corners)
  const arrays = [...names].map((n) => ({ n, size: b.meshes[0].geometry.attributes[n].itemSize, to: new Float32Array(points * b.meshes[0].geometry.attributes[n].itemSize) }))
  const color = b.tint ? new Float32Array(points * 3) : null, skin = bones ? new Uint16Array(points * 4) : null, weight = bones ? new Uint8Array(points * 4) : null
  const v = new THREE.Vector3(), normal = new THREE.Matrix3()
  let p0 = 0, c0 = 0
  b.meshes.forEach((m, k) => {
    const g = m.geometry, n = g.attributes.position.count, at = place?.(m), turned = !!at && at.determinant() < 0
    if (at) normal.getNormalMatrix(at)
    for (const { n: name, size, to } of arrays) {
      const from = g.attributes[name]
      for (let i = 0; i < n; i++) {
        if (at && (name === 'position' || name === 'normal')) {
          v.fromBufferAttribute(from, i)
          if (name === 'position') v.applyMatrix4(at)
          else v.applyMatrix3(normal).normalize()
          v.toArray(to, (p0 + i) * size)
        } else for (let j = 0; j < size; j++) to[(p0 + i) * size + j] = from.getComponent(i, j)
      }
    }
    if (color) for (let i = 0; i < n; i++) b.meshes[k].material && (m.material as unknown as { color: THREE.Color }).color.toArray(color, (p0 + i) * 3)
    if (skin && weight) for (let i = 0; i < n; i++) { skin[(p0 + i) * 4] = bones![k]; weight[(p0 + i) * 4] = 255 }
    const many = g.index ? g.index.count : n
    for (let i = 0; i < many; i++) {
      const j = turned ? i - (i % 3) + [0, 2, 1][i % 3] : i
      index[c0 + i] = p0 + (g.index ? g.index.getX(j) : j)
    }
    p0 += n
    c0 += many
  })
  for (const { n, size, to } of arrays) out.setAttribute(n, new THREE.BufferAttribute(to, size))
  if (color) out.setAttribute('color', new THREE.BufferAttribute(color, 3))
  if (skin && weight) {
    out.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4))
    out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true))
  }
  out.setIndex(new THREE.BufferAttribute(index, 1))
  return out
}
/** The bucket's material, taking its colours from the vertices if needed. One is made per look and shared. */
function dress(b: Bucket, made: Map<string, THREE.Material>, alike: MergeOptions['alike'], moving = '') {
  if (!b.tint) return b.material
  const key = moving + alike!(b.material)! // a material that serves both kinds would switch shaders twice a frame
  let m = made.get(key) as Coloured | undefined
  if (!m) {
    m = cloneMaterial(b.material)
    m.color!.set(0xffffff)
    m.vertexColors = true
    made.set(key, m)
  }
  return m
}
const shared = new WeakMap<Function, Map<string, THREE.Material>>()
const madeFor = (alike?: MergeOptions['alike']) => {
  if (!alike) return new Map<string, THREE.Material>()
  return shared.get(alike) ?? shared.set(alike, new Map()).get(alike)!
}

/**
 * Joins everything under `root` that never moves on its own into one mesh per look.
 * The whole of `root` may still be moved, turned and hidden.
 */
export function mergeStill(root: THREE.Object3D, o: MergeOptions = {}) {
  const found: THREE.Mesh[] = [], keep = new Set(o.keep), made = madeFor(o.alike)
  const walk = (x: THREE.Object3D) => {
    if (keep.has(x) || x.userData.moves || !x.visible) return
    if (plain(x) && !x.children.length) found.push(x)
    x.children.forEach(walk)
  }
  walk(root)
  root.updateWorldMatrix(true, true)
  const home = root.matrixWorld.clone().invert()
  for (const b of sort(found, o.alike)) {
    if (b.meshes.length < 2) continue
    const m = new THREE.Mesh(join(b, (x) => new THREE.Matrix4().multiplyMatrices(home, x.matrixWorld)), dress(b, made, o.alike))
    m.castShadow = b.cast
    m.receiveShadow = b.receive
    m.renderOrder = b.order
    for (const x of b.meshes) x.removeFromParent()
    root.add(m)
  }
  // groups that are now empty only cost time
  const empty: THREE.Object3D[] = []
  root.traverse((x) => { if (x !== root && x.type === 'Group' && !x.children.length && !keep.has(x) && !x.userData.moves) empty.push(x) })
  for (const x of empty) x.removeFromParent()
  return root
}

/**
 * Draws many small moving pieces as one. Each piece keeps its own position, turn and size, and
 * your code goes on moving the pieces exactly as before. Hide a single piece by scaling it to
 * nothing: `visible` only works on `root`. `bounds`, in world space, lets it be skipped when
 * out of sight; without it, it is always drawn.
 */
export function mergeMoving(root: THREE.Object3D, o: MergeOptions & { bounds?: THREE.Sphere } = {}) {
  const found: THREE.Mesh[] = [], keep = new Set(o.keep), made = madeFor(o.alike)
  const walk = (x: THREE.Object3D) => {
    if (keep.has(x)) return
    if (plain(x)) found.push(x)
    x.children.forEach(walk)
  }
  walk(root)
  if (found.length < 2) return root
  const skeleton = new THREE.Skeleton(found as unknown as THREE.Bone[], found.map(() => new THREE.Matrix4()))
  for (const b of sort(found, o.alike)) {
    const m = new THREE.SkinnedMesh(join(b, undefined, b.meshes.map((x) => found.indexOf(x))), dress(b, made, o.alike, 'moving '))
    m.bindMode = THREE.DetachedBindMode
    m.bind(skeleton, new THREE.Matrix4())
    // the pieces already carry their place in the world
    m.matrixWorldAutoUpdate = false
    m.castShadow = b.cast
    m.receiveShadow = b.receive
    m.renderOrder = b.order
    if (o.bounds) m.boundingSphere = o.bounds
    else m.frustumCulled = false
    root.add(m)
  }
  for (const x of found) Object.assign(x, { isMesh: false }) // still there to be moved, no longer drawn
  return root
}
