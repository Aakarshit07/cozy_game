import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export class Bits {
  private m: THREE.Matrix4[] = []
  private c: THREE.Color[] = []
  private o = new THREE.Object3D()
  constructor(private geo: THREE.BufferGeometry, private mat: THREE.Material) { this.o.rotation.order = 'YXZ' }
  get count() { return this.m.length }
  add(p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1, color = '#ffffff', shade = 1) {
    this.o.position.set(...p)
    this.o.rotation.set(r[0], r[1], r[2])
    if (typeof s === 'number') this.o.scale.setScalar(s)
    else this.o.scale.set(...s)
    this.o.updateMatrix()
    this.m.push(this.o.matrix.clone())
    this.c.push(new THREE.Color(color).multiplyScalar(shade))
  }
  stick(p: THREE.Vector3, n: THREE.Vector3, spin: number, s: number, color: string, shade = 1) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin))
    this.m.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)))
    this.c.push(new THREE.Color(color).multiplyScalar(shade))
  }
  build(cast: boolean | THREE.BufferGeometry = true) {
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, Math.max(1, this.m.length))
    mesh.count = this.m.length
    this.m.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, this.c[i]) })
    mesh.castShadow = cast === true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    if (cast instanceof THREE.BufferGeometry) {
      const shade = new THREE.InstancedMesh(cast, new THREE.MeshBasicMaterial(), mesh.count)
      shade.instanceMatrix = mesh.instanceMatrix
      shade.castShadow = true
      shade.computeBoundingSphere()
      mesh.userData.shade = shade
    }
    return mesh
  }
}

export const BLOCK = new THREE.BoxGeometry(0.96, 0.96, 0.96)

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
export function chip(w: number, h: number, d: number, r: number) {
  const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], sides = [-1, 1]
  const at = (axis: number, s: number[]) => axis * 8 + (s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0)
  for (let axis = 0; axis < 3; axis++) for (const z of sides) for (const y of sides) for (const x of sides) {
    const s = [x, y, z], p = s.map((v, i) => v * (half[i] - (i === axis ? 0 : r)))
    pos.push(...p)
    nor.push(...s.map((v, i) => (i === axis ? v : 0)))
    uv.push(p[axis ? 0 : 2] / (axis ? w : d) + 0.5, p[axis === 1 ? 2 : 1] / (axis === 1 ? d : h) + 0.5)
  }
  const face = (corners: number[], out: number[]) => {
    const [a, b, c] = corners.map((k) => k * 3), e = [0, 1, 2].map((i) => pos[b + i] - pos[a + i]), f = [0, 1, 2].map((i) => pos[c + i] - pos[a + i])
    const up = (e[1] * f[2] - e[2] * f[1]) * out[0] + (e[2] * f[0] - e[0] * f[2]) * out[1] + (e[0] * f[1] - e[1] * f[0]) * out[2] > 0
    for (let i = 1; i < corners.length - 1; i++) idx.push(corners[0], corners[up ? i : i + 1], corners[up ? i + 1 : i])
  }
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, make = (p: number, q: number, s: number) => { const o = [0, 0, 0]; o[a] = p; o[b] = q; o[c] = s; return o }
    for (const s of sides) {
      face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, t]) => at(a, make(s, q, t))), make(s, 0, 0))
      for (const t of sides) face([at(a, make(s, t, -1)), at(b, make(s, t, -1)), at(b, make(s, t, 1)), at(a, make(s, t, 1))], make(s, t, 0))
    }
  }
  for (const x of sides) for (const y of sides) for (const z of sides) face([0, 1, 2].map((a) => at(a, [x, y, z])), [x, y, z])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
export const box = (w: number, h: number, d: number, r = 0.05, seg = 2) => {
  const round = Math.min(r, w / 2.1, h / 2.1, d / 2.1)
  return seg < 2 ? chip(w, h, d, round) : mergeVertices(new RoundedBoxGeometry(w, h, d, seg - 1, round))
}
export const pick = <T,>(r: () => number, list: T[]) => list[(r() * list.length) | 0]
