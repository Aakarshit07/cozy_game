import * as THREE from 'three'
import { mesh } from '../../world/bits'
import { lambert } from '../../world/mist'
import { save } from '../save'

export const SILL = { x: 2.93, y: 1.17, z: 0.27, from: { x: 2, z: 0.2 }, near: 1.1 }
export function makeSill() {
  let planted = false, grown = -1
  planted = save.section('sill', () => planted) === true
  const group = new THREE.Group(), sprout = new THREE.Group(), clay = lambert({ color: '#dfe6e2' }), band = lambert({ color: '#5f7fa8' }), soil = lambert({ color: '#5d4634' }), green = lambert({ color: '#7faa4e', side: THREE.DoubleSide })
  const cup = [[0, 0], [0.04, 0], [0.052, 0.02], [0.058, 0.085], [0.052, 0.085], [0.046, 0.03], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)), handle = mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 14), clay, 0, 0.047, 0.072)
  handle.rotation.y = Math.PI / 2
  group.add(mesh(new THREE.LatheGeometry(cup, 20), clay), mesh(new THREE.CylinderGeometry(0.0585, 0.0575, 0.012, 20, 1, true), band, 0, 0.066, 0), handle, mesh(new THREE.CircleGeometry(0.05, 18).rotateX(-Math.PI / 2), soil, 0, 0.074, 0), sprout)
  sprout.add(mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.09, 6).translate(0, 0.045, 0), green))
  for (const s of [-1, 1]) { const leaf = mesh(new THREE.SphereGeometry(0.035, 10, 6).scale(0.55, 0.12, 1).translate(0, 0, 0.032), green, 0, 0.088, 0); leaf.rotation.set(-0.45, s * Math.PI / 2, 0, 'YXZ'); sprout.add(leaf) }
  sprout.position.y = 0.07
  group.position.set(SILL.x, SILL.y, SILL.z)
  return {
    group,
    get planted() { return planted },
    plant() { planted = true; save.flush() },
    update(dt: number, awake: boolean) {
      group.visible = planted
      const to = planted && awake ? 1 : 0
      grown = grown < 0 ? to : grown + (to - grown) * (1 - Math.exp(-dt * 1.2))
      sprout.visible = grown > 0.02
      sprout.scale.setScalar(Math.max(0.02, grown))
    },
  }
}
