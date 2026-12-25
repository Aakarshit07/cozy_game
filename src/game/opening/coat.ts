import * as THREE from 'three'
import type { Outfit } from '../../../engine/wardrobe/index.ts'
import { mesh } from '../../world/bits'
import { wardrobe } from '../clothes'

export function makeCoat(look: Outfit) {
  const paint = wardrobe.look(look).find((l) => l.slot === 'outer') ?? wardrobe.look(look).find((l) => l.slot === 'top')!, [main, trim] = paint.colors
  const g = new THREE.Group(), cloth = new THREE.MeshLambertMaterial({ color: main, emissive: main, side: THREE.DoubleSide }), edge = new THREE.MeshLambertMaterial({ color: trim ?? main, emissive: trim ?? main })
  const rows = [[0, 0.05, 0.035], [-0.05, 0.13, 0.05], [-0.1, 0.185, 0.062], [-0.3, 0.175, 0.07], [-0.5, 0.2, 0.078], [-0.72, 0.25, 0.085]], sides = 28, pos: number[] = [], idx: number[] = []
  rows.forEach(([y, w, d], k) => { for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2, fold = 1 + Math.sin(a * 7 + 0.6) * 0.09 * (k / rows.length); pos.push(Math.cos(a) * w * fold, y, Math.sin(a) * d * fold) } })
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < sides; i++) { const a = k * (sides + 1) + i, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  shape.setIndex(idx)
  shape.computeVertexNormals()
  g.add(mesh(shape, cloth))
  for (const s of [-1, 1]) {
    const sleeve = mesh(new THREE.CapsuleGeometry(0.045, 0.36, 4, 10), cloth, s * 0.215, -0.3, 0.015)
    sleeve.rotation.z = s * 0.13
    g.add(sleeve, mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.05, 12), edge, s * 0.245, -0.51, 0.015))
  }
  g.add(mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 18).rotateX(Math.PI / 2).scale(1.15, 1, 0.75), edge, 0, -0.02, 0.012))
  return { group: g, shine(k: number) { cloth.emissiveIntensity = edge.emissiveIntensity = k } }
}
