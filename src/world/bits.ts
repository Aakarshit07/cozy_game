import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Collects many small pieces (stones, shingles, leaves) and draws them in one go. */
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
  /** Lay a piece flat against a surface: its +Z faces along `n`. */
  stick(p: THREE.Vector3, n: THREE.Vector3, spin: number, s: number, color: string, shade = 1) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin))
    this.m.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)))
    this.c.push(new THREE.Color(color).multiplyScalar(shade))
  }
  /** `shade` is a simpler shape for the soft shadow: a box for anything box-like. */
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

/** What a rounded block looks like to a soft shadow. */
export const BLOCK = new THREE.BoxGeometry(0.96, 0.96, 0.96)

export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
export const box = (w: number, h: number, d: number, r = 0.05, seg = 2) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
export const pick = <T,>(r: () => number, list: T[]) => list[(r() * list.length) | 0]
