import * as THREE from 'three'
import { mesh } from './bits'
import { glow } from './buildings'
import { lambert } from './mist'
import { YARD, fromYard, height } from './terrain'

const LANTERN = { x: 4.05, z: YARD.front + 0.35, up: 1.4 }
export const GATE_LAMP = { ...fromYard(LANTERN.x, LANTERN.z), up: LANTERN.up, clears: 15.5 }
export const LAMPLIGHT = new THREE.Vector3(LANTERN.x, height(GATE_LAMP.x, GATE_LAMP.z) + LANTERN.up + 0.35, LANTERN.z + 0.5)

export function makeGateLamp() {
  const { x, z } = GATE_LAMP, y = height(x, z) + LANTERN.up, group = new THREE.Group()
  const glass = lambert({ color: '#f5dfae', emissive: '#ffb14e', emissiveIntensity: 0 })
  const pane = mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.23, 12), glass, x, y, z), halo = glow('#ffa648', 3, 0), core = glow('#fff1c4', 0.45, 0)
  pane.castShadow = pane.visible = false
  halo.position.set(x, y, z)
  core.position.copy(halo.position)
  group.add(pane, halo, core)
  return {
    group, x, z,
    update(burn: number, night: number, time: number, wanted: boolean) {
      const lively = burn * (0.94 + Math.sin(time * 9) * 0.03 + Math.sin(time * 17) * 0.03)
      pane.visible = core.visible = burn > 0
      glass.emissiveIntensity = lively * 1.3
      halo.material.opacity = lively * (0.18 + night * 0.32) + (wanted ? 0.16 + Math.sin(time * 2.2) * 0.07 : 0)
      core.material.opacity = lively * 0.9
      halo.visible = halo.material.opacity > 0.01
    },
  }
}
