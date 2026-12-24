import * as THREE from 'three'
import { lambert, misty } from '../../mist'
import { homely, leadLattice, plasterPaint } from '../paints'

export type Tint = (color: string) => THREE.Material
export type RoomPaints = { plaster: THREE.Material; pane: THREE.MeshLambertMaterial; lead: THREE.Material; tint: Tint; bits: THREE.Material; patches: THREE.Material; stripes: THREE.Material }

const LIMEWASH = '#f3ead6'

export function makeRoomPaints(): RoomPaints {
  const made = new Map<string, THREE.Material>()
  return {
    plaster: homely(plasterPaint(LIMEWASH, false)), lead: homely(leadLattice('#7d6a58', 3.4)),
    pane: homely(misty(new THREE.MeshLambertMaterial({ color: '#30384a', emissive: '#ffffff', emissiveIntensity: 0 }))),
    tint: (color) => made.get(color) ?? made.set(color, homely(lambert({ color }))).get(color)!,
    bits: homely(lambert({})), patches: homely(lambert({ vertexColors: true })), stripes: homely(lambert({ color: '#efe6d2' })),
  }
}
