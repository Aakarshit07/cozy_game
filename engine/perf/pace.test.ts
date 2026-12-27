import test from 'node:test'
import assert from 'node:assert/strict'
import { createGovernor, createMeter, createPacer, spread } from './index.ts'

const noise = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 2 ** 32
}

function watch(rate: number, seconds: number, { cost = 0, jitter = 0, limited = true, start = 0 } = {}) {
  const pacer = createPacer(), random = noise(7), drawn: number[] = [], beats: number[] = []
  for (let beat = 0; beat < rate * seconds;) {
    const now = start + beat / rate + (random() - 0.5) * 2 * jitter
    if (!limited || pacer.due(now)) {
      drawn.push(now)
      beats.push(beat)
      beat += Math.max(1, Math.ceil(cost * rate - 1e-9))
    } else beat++
  }
  return { drawn, beats }
}
const settled = (beats: number[], rate: number) => beats.filter((b) => b > rate)
const gapsOf = (list: number[]) => list.slice(1).map((n, i) => n - list[i])

test('screens near 60 draw every time, even with a shaky timer', () => {
  for (const rate of [24, 30, 50, 59, 59.94, 60, 60.3, 61, 62]) for (const jitter of [0, 0.001, 0.002, 0.004]) {
    const { beats } = watch(rate, 60, { jitter })
    assert.equal(beats.length, Math.ceil(rate * 60), `${rate} Hz, ${jitter} s of jitter`)
  }
})
test('faster screens average 60 for as long as they run', () => {
  for (const rate of [75, 90, 100, 119.88, 120, 120.3, 144, 165, 180, 240, 360]) for (const jitter of [0, 0.001]) {
    const { beats } = watch(rate, 600, { jitter }), after = settled(beats, rate)
    const mean = after.length / 599
    assert.ok(Math.abs(mean - 60) < 1.6, `${rate} Hz with ${jitter} s of jitter drew ${mean.toFixed(2)}`)
  }
})
test('skips are spread evenly', () => {
  for (const rate of [75, 90, 120, 144, 165, 240]) {
    const gaps = gapsOf(settled(watch(rate, 120).beats, rate)), least = Math.floor(rate / 60), most = Math.ceil(rate / 60)
    assert.ok(gaps.every((g) => g === least || g === most), `${rate} Hz has gaps of ${[...new Set(gaps)]}`)
    for (let i = 0; i + 20 <= gaps.length; i++) {
      const sum = gaps.slice(i, i + 20).reduce((a, b) => a + b, 0)
      assert.ok(Math.abs(sum - rate / 3) <= 1, `${rate} Hz took ${sum} beats for 20 frames`)
    }
  }
})
test('120 stays an exact every-other-frame rhythm when the timer shakes', () => {
  for (const rate of [119.88, 120, 120.3]) {
    const gaps = gapsOf(settled(watch(rate, 300, { jitter: 0.0008 }).beats, rate))
    assert.ok(gaps.every((g) => g === 2))
  }
})
test('timers rounded to a millisecond, or to nothing useful, still work', () => {
  for (const rate of [60, 75, 120, 144]) {
    const pacer = createPacer()
    let drawn = 0
    for (let i = 0; i < rate * 60; i++) if (pacer.due(Math.floor((i * 1000) / rate) / 1000)) drawn++
    assert.ok(Math.abs(drawn / 60 - 60) < 1.6, `${rate} Hz drew ${drawn / 60}`)
  }
  const pacer = createPacer()
  for (let i = 0; i < 1000; i++) assert.ok(pacer.due(Math.floor(i / 6) / 10))
})
test('a screen that changes speed is followed within a second', () => {
  const pacer = createPacer()
  let now = 0
  const run = (rate: number, seconds: number) => {
    let drawn = 0
    for (let i = 0; i < rate * seconds; i++) if (pacer.due(now += 1 / rate)) drawn++
    return drawn / seconds
  }
  for (const rate of [60, 120, 60, 144, 75, 60, 165]) {
    run(rate, 1)
    assert.ok(Math.abs(run(rate, 5) - 60) < 1.6, `after changing to ${rate}`)
  }
})
test('coming back to a hidden tab draws at once', () => {
  const pacer = createPacer()
  let now = 0
  for (let i = 0; i < 500; i++) pacer.due(now += 1 / 144)
  assert.ok(pacer.due(now + 30))
})
test('movement covers the same distance on every screen', () => {
  for (const rate of [60, 75, 90, 120, 144, 165]) {
    const { drawn } = watch(rate, 60)
    let last = drawn[0], walked = 0
    for (const now of drawn) { walked += 2.4 * Math.min(0.05, now - last); last = now }
    assert.ok(Math.abs(walked - 2.4 * 60) < 0.1, `${rate} Hz walked ${walked}`)
  }
})
test('a computer that can only just keep up is not held below what it can do', () => {
  for (const rate of [60, 75, 90, 120, 144, 165]) for (let ms = 1; ms <= 45; ms++) {
    const free = watch(rate, 60, { cost: ms / 1000, limited: false }).beats.length / 60
    const held = watch(rate, 60, { cost: ms / 1000 }).beats.length / 60
    assert.ok(held > Math.min(60, free) - 1.6, `${rate} Hz, ${ms} ms: ${held} against ${free}`)
    assert.ok(held < 62, `${rate} Hz, ${ms} ms: ${held}`)
  }
})
test('the governor decides the same with the limit as without it', () => {
  const settle = (rate: number, ms: number, limited: boolean) => {
    const pacer = createPacer(), governor = createGovernor({ levels: 5 }), ease = [1, 0.8, 0.6, 0.5, 0.4]
    let last = 0, lowest = 0
    for (let beat = 0; beat < rate * 60;) {
      const now = beat / rate
      if (limited && !pacer.due(now)) { beat++; continue }
      governor.tick(now - last)
      last = now
      lowest = Math.max(lowest, governor.level)
      beat += Math.max(1, Math.ceil((ms / 1000) * ease[governor.level] * rate - 1e-9))
    }
    return { lowest, level: governor.level }
  }
  for (const rate of [60, 75, 90, 120, 144, 165]) for (let ms = 1; ms <= 60; ms++) {
    const free = settle(rate, ms, false), held = settle(rate, ms, true)
    assert.equal(held.lowest, free.lowest, `${rate} Hz, ${ms} ms`)
    if (ms <= 13) assert.equal(held.lowest, 0)
  }
})
test('the meter gives averages and the slowest of the last few seconds only', () => {
  const meter = createMeter(4)
  assert.equal(meter.read(), null)
  meter.add(9, { calls: 1, triangles: 1 })
  assert.equal(meter.read(), null)
  meter.add(0.2, { calls: 100, triangles: 1000 })
  for (let i = 0; i < 60; i++) meter.add(1 / 60, { calls: i % 2 ? 100 : 200, triangles: 1000 })
  assert.equal(meter.read()!.slowest, 0.2)
  for (let i = 0; i < 2000; i++) meter.add(1 / 60, { calls: i % 2 ? 100 : 200, triangles: 1000 })
  const now = meter.read()!
  assert.ok(Math.abs(now.rate - 60) < 0.01)
  assert.ok(Math.abs(now.slowest - 1 / 60) < 1e-9)
  assert.ok(Math.abs(now.calls - 150) < 1)
  assert.equal(now.triangles, 1000)
  meter.clear()
  assert.equal(meter.read(), null)
})
test('the meter stays within its memory however fast frames come', () => {
  const meter = createMeter(4, 32)
  for (let i = 0; i < 1000; i++) meter.add(0.001, { calls: i, triangles: 0 })
  assert.ok(Math.abs(meter.read()!.rate - 1000) < 1e-6)
  assert.equal(meter.read()!.calls, 983.5)
})
test('a spread gives the middle, the slow twentieth and the worst, whatever the order', () => {
  const times = Array.from({ length: 100 }, (_, i) => ((i * 37) % 100) + 1), kept = [...times]
  assert.deepEqual(spread(times), { typical: 50, slow: 95, worst: 100 })
  assert.deepEqual(times, kept)
  assert.deepEqual(spread([7]), { typical: 7, slow: 7, worst: 7 })
  assert.deepEqual(spread([]), { typical: 0, slow: 0, worst: 0 })
})
