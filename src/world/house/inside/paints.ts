import * as THREE from 'three'
import { lambert, misty } from '../../mist'
import { leadLattice, plasterPaint } from '../paints'

export type Tint = (color: string) => THREE.Material
export type RoomPaints = { plaster: THREE.Material; pane: THREE.MeshLambertMaterial; lead: THREE.Material; tint: Tint; bits: THREE.Material; patches: THREE.Material; stripes: THREE.Material }

const LIMEWASH = '#f3ead6'

export function makeRoomPaints(): RoomPaints {
  const made = new Map<string, THREE.Material>()
  return {
    plaster: plasterPaint(LIMEWASH, false), lead: leadLattice('#7d6a58', 3.4),
    pane: misty(new THREE.MeshLambertMaterial({ color: '#30384a', emissive: '#ffffff', emissiveIntensity: 0 })),
    tint: (color) => made.get(color) ?? made.set(color, lambert({ color })).get(color)!,
    bits: lambert({}), patches: lambert({ vertexColors: true }), stripes: lambert({ color: '#efe6d2' }),
  }
}
