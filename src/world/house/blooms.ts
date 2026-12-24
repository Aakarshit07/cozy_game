import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AWAKE, misty, softLeaf } from '../mist'

export function vineLeaf() {
  const rim: [number, number][] = [
    [0, 0.06], [0.07, 0.085], [0.115, 0.03], [0.1, -0.04], [0.05, -0.11], [0, -0.17],
    [-0.05, -0.11], [-0.1, -0.04], [-0.115, 0.03], [-0.07, 0.085],
  ]
  const pos: number[] = [], col: number[] = []
  rim.forEach(([x, y], i) => {
    const [x2, y2] = rim[(i + 1) % rim.length]
    pos.push(0, -0.03, 0, x2, -y2, Math.abs(x2) * 0.35, x, -y, Math.abs(x) * 0.35)
    col.push(0.86, 0.86, 0.86, 1.1, 1.1, 1.04, 1.1, 1.1, 1.04)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 0 ? v * 3 : i % 3 === 1 ? 0.3 : 1)), 3))
  return g
}
export function roseGeometry() {
  const cup = (r: number, h: number, z: number, turn: number) => new THREE.ConeGeometry(r, h, 9, 1, true).rotateX(-Math.PI / 2).rotateZ(turn).translate(0, 0, z)
  const g = mergeGeometries([cup(0.1, 0.07, 0.035, 0), cup(0.07, 0.07, 0.055, 0.5), cup(0.04, 0.06, 0.075, 0.9)])
  const n = g.attributes.normal, shade: number[] = []
  for (let i = 0; i < n.count; i++) {
    n.setXYZ(i, 0, 0.25, 0.97)
    const s = 0.8 + Math.min(1, Math.hypot(g.attributes.position.getX(i), g.attributes.position.getY(i)) / 0.1) * 0.28
    shade.push(s, s * 0.98, s * 0.98)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
  return g.scale(0.5, 0.5, 0.6)
}
export const clearing = () => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.userData.seeThrough = true
  return m
}
export const bloomMat = () => softLeaf(misty(clearing(), `${AWAKE}\n transformed *= .12+.88*awake;`), 'bloom')
