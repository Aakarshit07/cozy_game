import * as THREE from 'three'
import { SKIN, loft, mix, skinned, type Finish, type Shape } from '../cloth'
import type { Make } from '../clothes'
import { FACES, HEAD_Y } from '../faces'

const { smoothstep, lerp } = THREE.MathUtils
const NECK: Finish = { ...SKIN, move: 'hair', sway: (p) => (Math.hypot(p.x, p.z) < 0.085 ? 1 - smoothstep(p.y, 1.185, 1.222) : 0) }
const HEART = new THREE.Vector3(0, -0.02, -0.02), ROUND = 0.55, CROWD = 0.58
const bump = (x: number, y: number, wx: number, wy: number) => Math.exp(-(x * x) / (wx * wx) - (y * y) / (wy * wy))
const place = (g: THREE.BufferGeometry, grow: (p: THREE.Vector3) => THREE.Vector3) => {
  const at = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < at.count; i++) { grow(v.fromBufferAttribute(at, i)); at.setXYZ(i, v.x, v.y + HEAD_Y, v.z) }
  return g
}
const soften = (g: THREE.BufferGeometry) => {
  const at = g.attributes.position, lit = g.attributes.normal, p = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i)
    const k = ROUND * smoothstep(p.z, -0.02, 0.06) * smoothstep(p.y, -0.165, -0.12)
    n.fromBufferAttribute(lit, i).lerp(p.sub(HEART).normalize(), k).normalize()
    lit.setXYZ(i, n.x, n.y, n.z)
  }
  return g
}
const EAR: [size: number, out: number][] = [[0.72, -0.012], [0.94, 0.008], [1, 0.016], [0.86, 0.022], [0.64, 0.016], [0.32, 0.013], [0.01, 0.013]]
const ear = (s: number) => skinned(16, EAR.length - 1, true, (u, t, v) => {
  const a = u * Math.PI * 2, [size, out] = EAR[Math.round(t * (EAR.length - 1))], up = Math.sin(a)
  v.set(s * (out - up * size * 0.004), up * size * 0.034, -Math.cos(a) * size * lerp(0.018, 0.026, up * 0.5 + 0.5))
}, s < 0)

export const painted = (id: string): Make => ({ face }, { skin, hair, covered, grow }) => {
  const { rings, cheek, nose, eye } = FACES[id]
  const form: Shape = (p) => {
    if (p.z > 0) {
      const puff = cheek * bump(Math.abs(p.x) - 0.092, p.y + 0.075, 0.05, 0.036) * smoothstep(p.z, 0.05, 0.1)
      p.z += nose.out * (bump(p.x, p.y - nose.y, 0.016, 0.014) + 0.25 * bump(p.x, p.y - nose.y - 0.022, 0.014, 0.022)) - 0.004 * bump(Math.abs(p.x) - eye.x, p.y - eye.y, 0.036, 0.03) + puff
      p.x += Math.sign(p.x) * puff * 0.8
    }
  }
  const under = mix(hair, '#22103a', 0.4), shaded = covered('back'), rows = rings.length - 1
  const tone = (even: number, t: number) => { const a = even - CROWD * Math.sin(even), ring = t * rows; return shaded && ring < 8 && (ring < 1.5 || Math.cos(a) < 0.42) ? under : skin }
  face.add(place(soften(loft(rings, form, 46, 3, undefined, CROWD)), grow), tone, NECK)
  if (!covered('ears')) for (const s of [-1, 1]) face.add(place(ear(s).rotateY(-s * 0.42).rotateX(-0.16).translate(s * 0.153, -0.034, -0.014), grow), (_, t) => mix(skin, '#b8544a', Math.round(30 * smoothstep(t, 0.42, 0.8)) / 100), SKIN)
}
