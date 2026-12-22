import * as THREE from 'three'
import type { Rig } from './rig'

/** What the character is doing. `swing` runs from 1 to 0 while the axe is used; `stride` is the phase of the walk. */
export type Motion = { speed: number; stride: number; swing: number }

/** Poses the rig for this moment and moves the walk along. Returns true on a footfall. */
export function pose(rig: Rig, m: Motion, dt: number, time: number) {
  for (const e of rig.eyes) e.scale.y = time % 3.7 < 0.12 ? 0.1 : 1
  // walk cycle
  const before = Math.sin(m.stride)
  // running takes longer strides, not just quicker ones
  const gait = THREE.MathUtils.smoothstep(m.speed, 3.7, 6)
  m.stride += m.speed * dt * (2.7 - gait * 0.75)
  const w = Math.min(1, m.speed / 3.4), s = Math.sin(m.stride), c = Math.cos(m.stride)
  rig.legs[0].rotation.x = (s * (0.55 + gait * 0.3) - 0.1 - gait * 0.12) * w
  rig.legs[1].rotation.x = (-s * (0.55 + gait * 0.3) - 0.1 - gait * 0.12) * w
  // the knee folds as each leg swings through to the front
  rig.shins[0].rotation.x = (0.12 + Math.max(0, -c) * (0.75 + gait * 0.75)) * w
  rig.shins[1].rotation.x = (0.12 + Math.max(0, c) * (0.75 + gait * 0.75)) * w
  rig.arms[0].rotation.x = Math.min(0.2, -s * (0.5 + gait * 0.35)) * w - gait * 0.25
  rig.arms[1].rotation.x = Math.min(0.2, s * (0.5 + gait * 0.35)) * w - gait * 0.25
  rig.axe.rotation.x = 1.35
  rig.arms[0].rotation.z = -0.13
  rig.arms[1].rotation.z = 0.13
  rig.body.position.y = Math.abs(c) * (0.035 + gait * 0.045) * w + Math.sin(time * 2) * 0.008
  rig.body.rotation.x = w * (0.05 + gait * 0.13)
  rig.flow.value = w * (0.55 + gait * 0.45) * (rig.carried.visible ? 0.35 : 1)
  rig.head.rotation.set(Math.sin(time * 0.7) * 0.03, Math.sin(time * 0.43) * 0.22 * (1 - w), Math.sin(time * 0.31) * 0.03)
  rig.scarf.rotation.x = 0.44 + w * 0.22 + Math.sin(time * 5) * 0.1 * (0.4 + w)
  if (m.swing > 0) {
    m.swing = Math.max(0, m.swing - dt / 0.52)
    // lift, strike, hold in the wood, recover; the strike lands exactly when the hit counts (k = 0.58)
    const k = 1 - m.swing, step = THREE.MathUtils.smoothstep
    const lift = step(k, 0, 0.4), strike = step(k, 0.42, 0.58), back = step(k, 0.76, 1)
    rig.arms[1].rotation.x = (-2.35 * lift + 1.25 * strike) * (1 - back)
    rig.arms[0].rotation.x = (-1.7 * lift + 0.75 * strike) * (1 - back)
    rig.axe.rotation.x = 1.35 + (-0.5 * lift + 1.4 * strike) * (1 - back)
    rig.body.rotation.x = (-0.14 * lift + 0.36 * strike) * (1 - back)
  }
  return before * Math.sin(m.stride) < 0 && w > 0.2
}
