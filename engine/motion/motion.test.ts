import test from 'node:test'
import assert from 'node:assert/strict'
import { Actions, Spring, Walker, bodyMotion, ease, gait, solveLeg, stride, travel } from './index.ts'
import type { Clip, Leg, V3 } from './index.ts'

const leg: Leg = { thigh: 0.28, shin: 0.338, heel: 0.09, toe: 0.135 }, RATES = [20, 30, 60, 144]
const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`)
type Q = [number, number, number, number]
const turn = (q: Q, v: V3): V3 => {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
}
const shinPoint = (hip: Q, knee: number, y: number, z: number): V3 => {
  const c = Math.cos(knee), s = Math.sin(knee)
  return turn(hip, [0, -leg.thigh + y * c - z * s, y * s + z * c])
}

test('springs and easing agree at every frame rate', () => {
  for (const damp of [1, 0.4]) {
    const ends = RATES.map((r) => { const s = new Spring(9, damp); for (let i = 0; i < r; i++) s.update(i < r / 2 ? 1 : -2, 1 / r); return s.value })
    for (const e of ends) near(e, ends[0], 1e-9, 'spring')
  }
  for (const r of RATES) {
    let v = 0, d = 0
    for (let i = 0; i < r; i++) { d += travel(v, 3, 7, 1 / r); v = ease(v, 3, 7, 1 / r) }
    near(d, travel(0, 3, 7, 1), 1e-9, 'distance')
  }
  const wild = new Spring(40, 0.2)
  for (let i = 0; i < 100; i++) wild.update(1, 2)
  near(wild.value, 1, 1e-6, 'a huge step settles')
})

test('a leg puts its sole on the ground, on slopes and turned aside', () => {
  for (const fwd of [-0.4, -0.2, 0, 0.2]) for (const slope of [-0.3, 0, 0.3]) for (const yaw of [-0.8, 0, 0.8]) for (const x of [-0.08, 0.06]) {
    const along: V3 = [Math.sin(yaw) * Math.cos(slope), Math.sin(slope), Math.cos(yaw) * Math.cos(slope)]
    const at: V3 = [x, -0.52, fwd], r = solveLeg({ at, along }, leg)
    if (r.miss > 0) continue
    let best = 9
    for (let p = -leg.heel; p <= leg.toe; p += 0.001) { const s = shinPoint(r.hip, r.knee, -leg.shin, p); best = Math.min(best, Math.hypot(...s.map((v, i) => v - at[i] - along[i] * p))) }
    assert.ok(best < 0.002, `missed by ${best} at ${[fwd, slope, yaw]}`)
    assert.ok(r.knee > 0 && r.knee < 2.6)
  }
})

test('an ankle keeps the foot at the angle asked for', () => {
  const l = { ...leg, ankle: 0.09 }, r = solveLeg({ at: [0, -0.56, 0.1], along: [0, 0, 1], pitch: 0.3 }, l)
  near(2 * Math.atan2(r.hip[0], r.hip[3]) + r.knee + r.ankle, 0.3, 1e-9)
})

test('the gait repeats, and nothing jumps', () => {
  for (const speed of [0.6, 1.5, 2.6, 4, 6]) for (const l of [leg, { ...leg, ankle: 0.09 }]) {
    const list = (p: number) => { const g = gait(p, speed, l); return [...g.legs.flatMap((x) => [x.hip, x.knee, x.ankle]), ...Object.values(g.pelvis), ...g.arms.flatMap((a) => [a.swing, a.elbow])] }
    list(0.3).forEach((v, i) => near(v, list(1.3)[i], 1e-9))
    for (let p = 0; p < 1; p += 1 / 400) { const a = list(p), b = list(p + 1 / 400); a.forEach((v, i) => near(v, b[i], 0.13, `speed ${speed} phase ${p.toFixed(3)} value ${i}:`)) }
  }
  assert.ok(stride(6, leg).ground < 0.5 && stride(2.4, leg).ground > 0.5, 'running flies, walking does not')
})

function course(rate: number, each?: (w: Walker, b: { x: number; z: number; yaw: number }, t: number) => void) {
  const ground = (x: number, z: number) => Math.sin(x * 0.4) * 0.3 + z * 0.08, w = new Walker(leg, 0.085, ground), b = { x: 0, z: 0, yaw: 0 }
  let v = 0, steps = 0
  for (let i = 0; i < 9 * rate; i++) {
    const t = i / rate, dt = 1 / rate, want = t < 0.5 || t >= 7 ? 0 : t < 3 ? 2.6 : 6
    const yaw = b.yaw
    b.yaw = ease(b.yaw, t < 2 ? 0 : t < 5 ? 1 : 1 + Math.PI * 0.9, 11, dt)
    const d = travel(v, want, 7, dt)
    v = ease(v, want, 7, dt)
    b.x += Math.sin((yaw + b.yaw) / 2) * d
    b.z += Math.cos((yaw + b.yaw) / 2) * d
    w.update(dt, b)
    steps += w.landed.length
    each?.(w, b, t)
  }
  return { w, b, steps }
}
test('planted feet do not move at all', () => {
  for (const rate of RATES) {
    const at: (null | [number, number, number])[] = [null, null]
    course(rate, (w) => w.feet.forEach((f, i) => {
      const was = at[i]
      if (f.planted && was) assert.deepEqual([f.x, f.z, f.yaw], was)
      at[i] = f.planted ? [f.x, f.z, f.yaw] : null
    }))
  }
})
test('the walk is the same at every frame rate', () => {
  const all = RATES.map((r) => course(r)), best = all[3]
  for (const c of all) {
    near(c.steps, best.steps, 1, 'steps')
    near(c.b.x, best.b.x, 0.05, 'x')
    near(c.w.phase % 1, best.w.phase % 1, 0.12, 'phase')
    assert.ok(c.w.feet.every((f) => f.planted), 'standing at the end')
    for (const f of c.w.feet) near(Math.hypot(f.x - c.b.x, f.z - c.b.z), 0.095, 0.09, 'feet under the body')
  }
})
test('legs never cross, however fast the direction flips', () => {
  for (const rate of RATES) for (const every of [0.1, 0.2, 0.3, 0.45, 0.8]) for (const pace of [2.4, 6]) {
    const w = new Walker(leg, 0.085, () => 0), b = { x: 0, z: 0, yaw: 1.57 }, dt = 1 / rate
    w.place(b)
    let v = 0, was = w.feet.map((f) => ({ ...f }))
    for (let t = 0; t < 5; t += dt) {
      const yaw = b.yaw, to = Math.floor(t / every) % 2 ? -1.57 : 1.57, d = travel(v, pace, 7, dt)
      v = ease(v, pace, 7, dt)
      b.yaw = ease(yaw, to, 11, dt)
      b.x += Math.sin((yaw + b.yaw) / 2) * d
      b.z += Math.cos((yaw + b.yaw) / 2) * d
      w.update(dt, b)
      const side = w.feet.map((f) => (f.x - b.x) * Math.cos(b.yaw) - (f.z - b.z) * Math.sin(b.yaw))
      assert.ok(side[1] - side[0] > 0.04, `too close at ${t.toFixed(2)} s, ${rate} a second, flip ${every}, pace ${pace}`)
      w.feet.forEach((f, i) => { if (f.planted && was[i].planted) assert.deepEqual([f.x, f.z], [was[i].x, was[i].z]) })
      was = w.feet.map((f) => ({ ...f }))
    }
  }
})
test('a run has short quick steps, high hips, a bounce, and feet that hold', () => {
  const l: Leg = { ...leg, ankle: 0.098 }, L = l.thigh + l.shin, hips: number[] = [], thighs: number[] = []
  for (const rate of RATES) {
    const w = new Walker(l, 0.085, () => 0), dt = 1 / rate
    let z = 0, steps = 0, air = 0, ticks = 0, worst = 0
    w.place({ x: 0, z, yaw: 0 })
    for (let t = 0; t < 5; t += dt) {
      z += 5.2 * dt
      w.update(dt, { x: 0, z, yaw: 0 })
      if (t < 2) continue
      const hip = L * 0.99 + w.body().pelvis.bob
      ticks++
      steps += w.landed.length
      if (w.feet.every((f) => !f.planted)) air++
      hips.push(hip / L)
      for (const f of w.feet) {
        const r = solveLeg({ at: [0, f.y + f.lift - hip, f.z - z], along: [0, 0, 1], pitch: f.pitch }, l)
        thighs.push(-2 * Math.atan2(r.hip[0], r.hip[3]))
        if (f.planted) worst = Math.max(worst, r.miss)
      }
    }
    near(steps / 3, 4.25, 0.4, `steps a second at ${rate}`)
    near((5.2 * 3) / steps / L, 1.98, 0.2, `step length at ${rate}`)
    near(air / ticks, 0.55, 0.1, `time in the air at ${rate}`)
    assert.ok(worst < 0.006, `a planted foot is pulled ${worst} at ${rate}`)
  }
  assert.ok(Math.min(...hips) > 0.89, `hips sink to ${Math.min(...hips)}`)
  near(Math.max(...hips) - Math.min(...hips), 0.1, 0.02, 'bounce')
  assert.ok(Math.max(...thighs) < 1.05, `thigh rises to ${Math.max(...thighs)}`)
})
test('running arms swing against the legs, and the back stays upright', () => {
  for (let p = 0; p < 1; p += 0.05) assert.ok(bodyMotion(p, 5.2, leg).pelvis.lean < 0.15)
  const [left, right] = bodyMotion(0.05, 5.2, leg).arms
  assert.ok(left.swing > 0.6 && right.swing < -0.2, 'the arm on the side of the front foot is behind')
  assert.ok(bodyMotion(0.05, 5.2, leg).pelvis.twist < 0, 'the shoulder follows its arm')
})
test('turning on the spot steps round; a teleport does not stride', () => {
  const w = new Walker(leg, 0.085, () => 0)
  w.update(1 / 60, { x: 0, z: 0, yaw: 0 })
  for (let i = 0; i < 90; i++) w.update(1 / 60, { x: 0, z: 0, yaw: 2 })
  for (const f of w.feet) near(f.yaw, 2, 0.2, 'yaw')
  w.update(1 / 60, { x: 50, z: 0, yaw: 0 })
  assert.ok(w.feet.every((f) => f.planted && Math.abs(f.x - 50) < 0.2))
})

const clip: Clip = { length: 0.8, in: 0.1, out: 0.2, keys: [{ at: 0, pose: { arm: 0, sink: 0 } }, { at: 0.35, pose: { arm: 1 }, ease: 'in' }, { at: 0.8, pose: { arm: 0, sink: 1 } }], events: { hit: 0.35 } }
test('events come once, on time, at every frame rate', () => {
  for (const r of RATES) {
    const a = new Actions()
    let t = 0
    const hits: number[] = []
    a.play('chop', clip, () => hits.push(t))
    for (let i = 0; i < r * 2; i++) { t += 1 / r; a.update(1 / r) }
    assert.equal(hits.length, 1)
    assert.ok(hits[0] >= 0.35 - 1e-9 && hits[0] < 0.35 + 1 / r + 1e-9)
    assert.equal(a.current, null)
    assert.equal(a.mix('arm', 7), 7)
  }
})
test('a clip cut short sends its events and fades without a snap', () => {
  const a = new Actions(), got: string[] = []
  a.play('one', clip, (e) => got.push(e))
  let was = 0
  for (let i = 0; i < 200; i++) {
    if (i === 30) a.play('two', clip, (e) => got.push('2' + e))
    a.update(1 / 144)
    const v = a.mix('arm', 0)
    near(v, was, 0.09, 'step')
    was = v
  }
  assert.deepEqual(got, ['hit', '2hit'])
})
test('only the upper body acts while walking', () => {
  const a = new Actions(['sink'])
  a.play('x', clip)
  for (let i = 0; i < 30; i++) a.update(0.01)
  a.whole = 0
  assert.equal(a.mix('sink', 0.5), 0.5)
  assert.notEqual(a.mix('arm', 0.5), 0.5)
})
