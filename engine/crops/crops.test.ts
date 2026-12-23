import test from 'node:test'
import { stripTypeScriptTypes } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGarden } from './index.ts'
import type { Crop } from './index.ts'

const crops: Crop[] = [
  { id: 'pea', name: 'Pea', stages: 5, time: 8, yields: [1, 6], seeds: [1, 3] },
  { id: 'berry', name: 'Berry', stages: 4, time: 12, yields: [2, 2], seeds: [1, 1], again: { times: 3, time: 4 }, seasons: ['summer'] },
]
const make = (more = {}) => createGarden({ crops, plots: 4, soak: 4, dry: 0.5, ...more })

test('water speeds growth, dry soil only slows it', () => {
  const g = make()
  g.plant(0, 'pea'); g.plant(1, 'pea'); g.water(1)
  g.advance(4)
  assert.equal(g.look(0)!.progress, 0.25)
  assert.equal(g.look(1)!.progress, 0.5)
  g.advance(1e9)
  assert.equal(g.look(0)!.ripe, true)
  assert.equal(g.look(0)!.progress, 1)
})
test('one long step equals many short ones, exactly', () => {
  const a = make(), b = make()
  for (const g of [a, b]) { g.plant(0, 'pea'); g.advance(1); g.water(0); g.plant(1, 'berry'); g.water(2) }
  a.advance(6)
  for (let i = 0; i < 6 * 256; i++) b.advance(1 / 256)
  assert.deepEqual(a.toJSON(), b.toJSON())
})
test('steps of awkward lengths agree to a billionth', () => {
  const a = make(), b = make()
  let spent = 0
  for (const g of [a, b]) { g.plant(0, 'berry'); g.water(0) }
  for (let i = 0; i < 5000; i++) { const d = (i % 7) * 0.00037; spent += d; b.advance(d) }
  a.advance(spent)
  assert.ok(Math.abs(a.look(0)!.progress - b.look(0)!.progress) < 1e-9)
})
test('watering before planting counts, and watering again tops up rather than adding', () => {
  const g = make()
  g.water(0); g.advance(2); g.plant(0, 'pea'); g.advance(4)
  assert.equal(g.look(0)!.progress, 3 / 8)
  g.water(1); g.water(1)
  assert.equal(g.wet(1), 1)
})
test('ready() is when it ripens', () => {
  const g = make()
  g.plant(0, 'pea'); g.water(0)
  const t = g.ready(0)!
  assert.equal(t, 12)
  g.advance(t - 0.001); assert.equal(g.look(0)!.ripe, false)
  g.advance(0.001); assert.equal(g.look(0)!.ripe, true)
  assert.equal(g.ready(0), 0)
  assert.equal(g.ready(1), null)
})
test('every stage is announced once, or only the newest after a long step', () => {
  const g = make()
  g.plant(0, 'pea')
  const seen: number[] = []
  for (let i = 0; i < 400; i++) for (const n of g.advance(0.1)) seen.push(n.stage)
  assert.deepEqual(seen, [1, 2, 3, 4])
  g.plant(1, 'pea')
  assert.deepEqual(g.advance(100), [{ plot: 1, crop: 'pea', stage: 4, ripe: true }])
})
test('harvest needs a ripe plant, stays in range and always returns seeds', () => {
  const g = make({ seed: 9 }), amounts = new Set<number>()
  g.plant(0, 'pea')
  assert.equal(g.harvest(0), null)
  for (let i = 0; i < 300; i++) {
    g.advance(16)
    const h = g.harvest(0)!
    amounts.add(h.amount)
    assert.ok(h.seeds >= 1 && h.seeds <= 3)
    assert.equal(g.look(0), null)
    assert.equal(g.harvest(0), null)
    g.plant(0, 'pea')
  }
  assert.deepEqual([...amounts].sort(), [1, 2, 3, 4, 5, 6])
})
test('plants that ripen again do so, then finish with their seeds', () => {
  const g = make()
  g.plant(0, 'berry'); g.advance(24)
  assert.deepEqual(g.harvest(0), { crop: 'berry', amount: 2, seeds: 0, stays: true })
  assert.equal(g.look(0)!.stage, 2)
  g.advance(8); assert.equal(g.harvest(0)!.stays, true)
  g.advance(8); assert.deepEqual(g.harvest(0), { crop: 'berry', amount: 2, seeds: 1, stays: false })
  assert.equal(g.look(0), null)
})
test('refuses taken plots, unknown crops, wrong seasons and plots that do not exist', () => {
  const g = make()
  assert.equal(g.plant(0, 'berry', 'winter'), false)
  assert.equal(g.plant(0, 'berry', 'summer'), true)
  assert.equal(g.plant(0, 'pea'), false)
  assert.equal(g.plant(1, 'nope'), false)
  for (const i of [-1, 4, 0.5, NaN]) { assert.equal(g.plant(i, 'pea'), false); assert.equal(g.water(i), false); assert.equal(g.look(i), null); assert.equal(g.harvest(i), null); assert.equal(g.wet(i), 0) }
  for (const t of [-5, NaN, Infinity]) assert.deepEqual(g.advance(t), [])
  assert.equal(g.time, 0)
})
test('saving half way changes nothing that follows', () => {
  const play = (stop: boolean) => {
    let g = make({ seed: 5 })
    const got: unknown[] = []
    for (let i = 0; i < 200; i++) {
      for (let p = 0; p < 4; p++) {
        const h = g.harvest(p)
        if (h) got.push(h)
        g.plant(p, p % 2 ? 'pea' : 'berry')
        if ((i + p) % 5 === 0) g.water(p)
      }
      g.advance(1.25)
      if (stop) g = make({ seed: 1, saved: JSON.parse(JSON.stringify(g)) })
    }
    return got
  }
  assert.ok(play(false).length > 50)
  assert.deepEqual(play(true), play(false))
})
test('old and broken saves never crash', () => {
  const g = make({ saved: { time: 3, dice: 2, plots: [{ wet: 1, crop: 'turnip', grown: 3 }, { crop: 'pea', grown: 1e99, picked: -4 }, null, { crop: 'berry', grown: 'x', wet: NaN, picked: 99 }, { crop: 'pea' }] } })
  assert.equal(g.look(0), null)
  assert.equal(g.wet(0), 0.25)
  assert.equal(g.look(1)!.ripe, true)
  assert.equal(g.look(3)!.stage, 0)
  for (const bad of [null, 4, 'x', [], {}, { time: 1 }, { time: 'x', plots: [] }, { time: -1, plots: [] }, { time: 1, plots: 'x' }]) assert.equal(make({ saved: bad }).time, 0)
  const bigger = make({ plots: 9, saved: JSON.parse(JSON.stringify(g)) })
  assert.equal(bigger.look(1)!.crop, 'pea')
  assert.equal(bigger.plant(8, 'pea'), true)
})
test('mistakes in the crop list are told at once', () => {
  for (const wrong of [{ stages: 1 }, { time: 0 }, { yields: [3, 1] }, { seeds: [0.5, 1] }, { again: { times: 2, time: 99 } }]) assert.throws(() => createGarden({ crops: [{ ...crops[0], ...wrong } as Crop], plots: 1, soak: 1 }), /pea/)
  assert.throws(() => createGarden({ crops: [crops[0], crops[0]], plots: 1, soak: 1 }))
})
test('a thousand plots cost little', () => {
  const g = make({ plots: 1000 })
  for (let i = 0; i < 1000; i++) g.plant(i, 'berry')
  const t = performance.now()
  for (let i = 0; i < 1000; i++) g.advance(0.001)
  const each = (performance.now() - t) / 1000
  assert.ok(each < 2, `${each} ms a step`)
})
test('the README example works as written', async () => {
  const code = stripTypeScriptTypes(readFileSync(new URL('./README.md', import.meta.url), 'utf8').match(/```ts\n([\s\S]*?)```/)![1])
    .replace("'./engine/crops/index.ts'", `'${new URL('./index.ts', import.meta.url)}'`)
  const page = 'data:text/javascript,' + encodeURIComponent(code + '\nexport { garden, got, later }')
  const { garden, got, later } = await import(page)
  assert.equal(got.crop, 'basil')
  assert.equal(garden.look(0), null)
  assert.deepEqual(later.toJSON(), garden.toJSON())
})
