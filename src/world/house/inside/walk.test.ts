import test from 'node:test'
import assert from 'node:assert/strict'
import { seeded, type House } from '../../../../engine/kit/index.ts'
import { stressHouse } from '../../../../tools/stress-house.ts'
import { planHouse } from '../check.ts'
import { designHouse } from '../design.ts'
import { WALL, type Box } from '../measure.ts'
import { COTTAGE_RECIPE } from '../recipe.ts'
import { COTTAGE_ROOM, boxOf, insideOf, roomProblems, sizeOf, type Room } from './room.ts'
import { doorSpots, isInside, makePassage, makeWalk, type Spot, type Walk, type Way } from './walk.ts'

const R = 0.3, STEP = 0.08, FRAME = 1 / 30, SPEED = 3
const cottage = planHouse(COTTAGE_RECIPE)
const boxes = (room: Room) => Object.values(room).map((p) => ({ ...boxOf(cottage, p), round: sizeOf(p).round }))
const furnished = () => makeWalk(cottage, boxes(COTTAGE_ROOM))
const doorOf = (house: House) => house.parts.find((p) => p.kind === 'door')!.name

function wander(walk: Walk, house: House, p: Spot, turn: number, steps = 60) {
  const within = isInside(house, p)
  for (let i = 0; i < steps; i++) {
    p.x += Math.sin(turn) * STEP
    p.z += Math.cos(turn) * STEP
    walk.keep(p)
    assert.equal(isInside(house, p), within, `crossed a shut wall at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`)
  }
}
function clear(p: Spot, all: (Box & { round?: boolean })[]) {
  return all.every((b) => {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2
    if (b.round) return Math.hypot(p.x - cx, p.z - cz) >= R + (b.x1 - b.x0) / 2 - 1e-4
    return Math.hypot(p.x - Math.min(b.x1, Math.max(b.x0, p.x)), p.z - Math.min(b.z1, Math.max(b.z0, p.z))) >= R - 1e-4
  })
}
function pass(walk: Walk, house: House, p: Spot, to: Way) {
  const name = doorOf(house), said: string[] = [], passage = makePassage(walk, house, name, (s) => said.push(s))
  passage.start(to)
  let time = 0
  for (; passage.now && time < 9; time += FRAME) {
    const go = passage.lead(FRAME, p)!
    p.x += go.x * go.amount * SPEED * FRAME
    p.z += go.z * go.amount * SPEED * FRAME
    walk.keep(p)
  }
  assert.deepEqual(said, ['open', 'shut'])
  assert.equal(isInside(house, p), to === 'in')
  return time
}

test('the furniture fits the cottage, and bad furniture is refused in plain words', () => {
  assert.deepEqual(roomProblems(cottage, COTTAGE_ROOM), [])
  const wrong = (extra: Room) => roomProblems(cottage, { ...COTTAGE_ROOM, extra: extra.extra }).join()
  assert.match(wrong({ extra: { kind: 'piano', x: 0, z: 0 } }), /unknown kind/)
  assert.match(wrong({ extra: { kind: 'table', x: 9, z: 0 } }), /outside the room/)
  assert.match(wrong({ extra: { kind: 'table', x: 0.6, z: 1.5 } }), /blocks a door/)
  assert.match(wrong({ extra: { kind: 'table', x: 2.4, z: -1 } }), /same place/)
  assert.match(wrong({ extra: { kind: 'bed', x: NaN, z: 0 } }), /no place/)
})

test('nobody walks through a shut house, from any side or any place in the room', () => {
  const walk = furnished(), r = seeded(4), room = insideOf(cottage)
  for (let i = 0; i < 400; i++) {
    const turn = r() * Math.PI * 2
    wander(walk, cottage, { x: Math.sin(i) * 5, z: Math.cos(i) * 5 }, turn)
    wander(walk, cottage, { x: room.x0 + r() * (room.x1 - room.x0), z: room.z0 + r() * (room.z1 - room.z0) }, turn)
  }
})

test('every place in the room can be left again, and nobody stands in the furniture', () => {
  const walk = furnished(), solid = boxes(COTTAGE_ROOM), { door } = { door: doorSpots(cottage, 'door').in }, room = insideOf(cottage), CELL = 0.12
  const key = (p: Spot) => `${Math.round(p.x / CELL)},${Math.round(p.z / CELL)}`, seen = new Map([[key(door), door]]), next = [door]
  for (let p = next.pop(); p; p = next.pop()) for (let a = 0; a < 8; a++) {
    const q = { x: p.x + Math.sin((a * Math.PI) / 4) * CELL, z: p.z + Math.cos((a * Math.PI) / 4) * CELL }
    walk.keep(q)
    if (!seen.has(key(q))) { seen.set(key(q), q); next.push(q) }
  }
  for (const p of seen.values()) assert.ok(clear(p, solid), `stands in furniture at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`)
  for (let x = room.x0; x < room.x1; x += 0.1) for (let z = room.z0; z < room.z1; z += 0.1) {
    const p = { x, z }
    for (let i = 0; i < 8; i++) walk.keep(p)
    const near = [...seen.values()].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < CELL * 1.6)
    assert.ok(near, `stuck at ${p.x.toFixed(2)}, ${p.z.toFixed(2)} from ${x.toFixed(2)}, ${z.toFixed(2)}`)
  }
})

test('in and out of the cottage from a hundred places without waiting', () => {
  for (let i = 0; i < 100; i++) {
    const walk = furnished(), { door } = doorSpots(cottage, 'door'), turn = ((i % 20) / 19 - 0.5) * 2, far = 0.75 + (i % 5) * 0.28
    const p = { x: door.x + Math.sin(turn) * far, z: door.z + Math.cos(turn) * far + 0.2 }
    walk.keep(p)
    assert.ok(pass(walk, cottage, p, 'in') < 3, `slow to go in from ${turn.toFixed(2)}, ${far}`)
    p.x += turn
    walk.keep(p)
    assert.ok(pass(walk, cottage, p, 'out') < 3, `slow to go out from ${turn.toFixed(2)}`)
  }
})

test('the door leads in and out of 200 designed houses and 200 stress houses', () => {
  for (let seed = 1; seed <= 200; seed++) for (const recipe of [designHouse(seed), stressHouse(seed)]) {
    const house = planHouse(recipe), walk = makeWalk(house, []), { out } = doorSpots(house, doorOf(house)), p = { ...out }
    walk.keep(p)
    assert.ok(Math.hypot(p.x - out.x, p.z - out.z) < 0.01, `house ${seed}: the place before the door is not free`)
    assert.ok(pass(walk, house, p, 'in') < 3, `house ${seed}`)
    wander(walk, house, { ...p }, seed)
    assert.ok(pass(walk, house, p, 'out') < 3, `house ${seed}`)
  }
})

test('someone held in the doorway still arrives, and a shut door leaves nobody in the wall', () => {
  const walk = furnished(), passage = makePassage(walk, cottage, 'door', () => {}), p = { ...doorSpots(cottage, 'door').out }
  passage.start('in')
  for (let t = 0; t < 9 && passage.now; t += FRAME) passage.lead(FRAME, p)
  assert.equal(passage.now, null)
  assert.ok(isInside(cottage, p))
  for (let z = cottage.size.depth / 2 - WALL - 0.3; z < cottage.size.depth / 2 + 0.3; z += 0.02) {
    const q = { x: 0.6, z }
    for (let i = 0; i < 4; i++) walk.keep(q)
    const was = { ...q }
    walk.keep(q)
    assert.ok(Math.hypot(q.x - was.x, q.z - was.z) < 0.001, `trembles at ${z.toFixed(2)}`)
    assert.ok(q.z < cottage.size.depth / 2 - WALL - R + 0.01 || q.z > cottage.size.depth / 2, `in the wall from ${z.toFixed(2)}`)
  }
})
