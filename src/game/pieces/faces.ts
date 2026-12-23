import * as THREE from 'three'
import { SKIN, loft, type Shape } from '../cloth'
import type { Make } from '../clothes'
import { FACES } from '../faces'

const bump = (x: number, y: number, wx: number, wy: number) => Math.exp(-(x * x) / (wx * wx) - (y * y) / (wy * wy))
export const painted = (id: string): Make => ({ face }, { skin, covered }) => {
  const { rings, cheek, nose } = FACES[id]
  const form: Shape = (p) => {
    if (p.z > 0) {
      p.z += nose.out * (bump(p.x, p.y - nose.y, 0.0125, 0.0135) + 0.32 * bump(p.x, p.y - nose.y - 0.024, 0.01, 0.022)) - 0.004 * bump(Math.abs(p.x) - 0.058, p.y, 0.03, 0.022)
      const puff = cheek * bump(Math.abs(p.x) - 0.088, p.y + 0.06, 0.045, 0.036)
      p.z += puff
      p.x += Math.sign(p.x) * puff * 0.8
    }
  }
  face.add(loft(rings, form, 52, 4, undefined, 0.58), skin, SKIN)
  if (!covered('ears')) for (const s of [-1, 1]) face.add(new THREE.SphereGeometry(0.03, 14, 10).scale(0.42, 1, 0.72), skin, SKIN, [s * 0.15, -0.016, -0.004], [0.15, -s * 0.35, s * 0.12])
}
