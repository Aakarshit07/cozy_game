import * as THREE from 'three'
import { box, mesh } from './bits'
import { glow } from './buildings'
import { lambert } from './mist'
import { fromYard, height } from './terrain'

const LAMP = { x: 5.05, z: 8.55 }, GLASS = 1.72
export const GATE_LAMP = { ...fromYard(LAMP.x, LAMP.z), clears: 15.5 }
export const LAMPLIGHT = new THREE.Vector3(LAMP.x - 0.1, height(GATE_LAMP.x, GATE_LAMP.z) + GLASS + 0.25, LAMP.z + 0.4)

export function makePathLamp({ x, z }: { x: number; z: number }) {
  const group = new THREE.Group(), still = new THREE.Group(), wood = lambert({ color: '#7a5c42' }), iron = lambert({ color: '#4d474f' }), tin = lambert({ color: '#8b9599' }), stone = lambert({ color: '#a9a094' })
  const glass = lambert({ color: '#cfd8d2', emissive: '#ffb45e', emissiveIntensity: 0 }), y = height(x, z)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, s = mesh(new THREE.IcosahedronGeometry(0.13, 1).scale(1.2, 0.75, 1), stone, Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17); s.rotation.y = i * 1.9; still.add(s) }
  still.add(mesh(box(0.13, 1.5, 0.13, 0.025, 1), wood, 0, 0.75, 0), mesh(box(0.3, 0.05, 0.3, 0.012, 1), iron, 0, 1.52, 0))
  for (const a of [-1, 1]) for (const b of [-1, 1]) still.add(mesh(box(0.025, 0.36, 0.025, 0.005, 1), iron, a * 0.115, 1.72, b * 0.115))
  still.add(mesh(new THREE.ConeGeometry(0.26, 0.2, 4).rotateY(Math.PI / 4), tin, 0, 2, 0), mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 14), iron, 0, 2.13, 0), mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 10), tin, 0, 1.58, 0), mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.07, 6), lambert({ color: '#f6ecd2' }), 0, 1.65, 0))
  still.position.set(x, y, z)
  still.rotation.y = 0.4
  const pane = mesh(new THREE.BoxGeometry(0.19, 0.3, 0.19), glass, x, y + GLASS, z), halo = glow('#ffa648', 3.4, 0), core = glow('#fff1c4', 0.5, 0)
  pane.rotation.y = 0.4
  pane.castShadow = false
  pane.visible = false
  halo.position.set(x, y + GLASS + 0.02, z)
  core.position.copy(halo.position)
  group.add(pane, halo, core)
  return {
    group, still, x, z, solid: { x, z, r: 0.3, slip: true },
    update(burn: number, night: number, time: number, wanted: boolean) {
      const lively = burn * (0.94 + Math.sin(time * 9) * 0.03 + Math.sin(time * 17) * 0.03)
      pane.visible = burn > 0
      glass.emissiveIntensity = lively * 1.3
      halo.material.opacity = lively * (0.18 + night * 0.32) + (wanted ? 0.16 + Math.sin(time * 2.2) * 0.07 : 0)
      core.material.opacity = lively * 0.9
      halo.visible = halo.material.opacity > 0.01
      core.visible = burn > 0
    },
  }
}
