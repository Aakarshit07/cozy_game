import { Actions, Walker, hipCeiling, solveLeg } from './index.ts'
import type { Clip, Leg } from './index.ts'

// A stick figure strolls over hills and waves. Bundle this for a page and it runs: it needs nothing but this folder.
const leg: Leg = { thigh: 0.45, shin: 0.45, heel: 0.08, toe: 0.14, ankle: 0.08 }
const hill = (_x: number, z: number) => Math.sin(z * 0.6) * 0.35
const walker = new Walker(leg, 0.1, hill), actions = new Actions(['crouch'])
const wave: Clip = {
  length: 1.6, in: 0.2, out: 0.3, events: { hello: 0.5 },
  keys: [{ at: 0, pose: { arm: 0 } }, { at: 0.5, pose: { arm: -2.7 }, ease: 'out' }, { at: 0.8, pose: { arm: -2.2 } }, { at: 1.1, pose: { arm: -2.7 } }, { at: 1.6, pose: { arm: 0 } }],
}

const canvas = document.body.appendChild(document.createElement('canvas')), pen = canvas.getContext('2d')!
canvas.width = 900
canvas.height = 400
let z = 0, last = 0, next = 2
/** From a joint, `length` along a limb that hangs down when `angle` is 0 */
const limb = (y: number, at: number, length: number, angle: number): [number, number] => [y - length * Math.cos(angle), at - length * Math.sin(angle)]
function line(points: [number, number][]) {
  pen.beginPath()
  for (const [y, at] of points) pen.lineTo(450 + (at - z) * 130, 270 - (y - hill(0, z)) * 130)
  pen.stroke()
}

function frame(now: number) {
  const time = now / 1000, dt = Math.min(0.05, time - last)
  last = time
  // walk, run, rest, and again
  z += dt * Math.max(0, 1.6 + 2.4 * Math.sin(time * 0.4))
  walker.update(dt, { x: 0, z, yaw: 0 })
  if (time > next) { actions.play('wave', wave, (event) => console.log(event)); next = time + 6 }
  actions.update(dt)

  const g = walker.body()
  let hip = hill(0, z) + (leg.thigh + leg.shin) * 0.99 + g.pelvis.bob
  // sink until both feet reach the ground
  for (const f of walker.feet) if (f.planted) hip = Math.min(hip, hipCeiling(f.y, f.z - z, 0, leg))

  pen.clearRect(0, 0, canvas.width, canvas.height)
  pen.lineWidth = 3
  line(Array.from({ length: 80 }, (_, i): [number, number] => [hill(0, z - 4 + i / 10), z - 4 + i / 10]))
  pen.lineWidth = 9
  pen.lineCap = pen.lineJoin = 'round'
  for (const f of walker.feet) {
    const slope = (hill(0, f.z + 0.1) - hill(0, f.z - 0.1)) / 0.2, flat = Math.hypot(1, slope)
    const bend = solveLeg({ at: [0, f.y + f.lift - hip, f.z - z], along: [0, slope / flat, 1 / flat], pitch: f.pitch, roll: f.roll }, leg)
    // seen from the side, the turn of the thigh is all about one axis
    const thigh = 2 * Math.atan2(bend.hip[0], bend.hip[3]), shin = thigh + bend.knee, foot = shin + bend.ankle
    const knee = limb(hip, z, leg.thigh, thigh), ankle = limb(...knee, leg.shin - leg.ankle!, shin)
    line([[hip, z], knee, ankle, limb(...ankle, 0.17, foot - Math.PI / 2 + 0.4)])
  }
  const neck = limb(hip, z, -0.6, g.pelvis.lean)
  line([[hip, z], neck, limb(...neck, -0.18, 0)])
  g.arms.forEach((a, i) => {
    const swing = i ? a.swing : actions.mix('arm', a.swing), elbow = limb(...neck, 0.3, swing)
    line([neck, elbow, limb(...elbow, 0.28, swing - a.elbow)])
  })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
