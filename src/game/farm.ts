import * as THREE from 'three'
import { createGarden } from '../../engine/crops/index.ts'
import type { Crop } from '../../engine/crops/index.ts'
import { createInventory } from '../../engine/inventory/index.ts'
import { PLOTS, STAGES, makeCropBeds } from '../world/crops'
import type { CropId } from '../world/crops'
import { save } from './save'
import { makeSeedTray } from './seeds'
import type { Sound } from './audio'
import type { Particles } from './particles'
import type { Player } from './player'

/** Time is counted in days of the valley. In play, a day lasts twenty minutes. */
type Produce = Crop & { id: CropId; many: string; /** Seeds in the pouch at the start. */ start: number; color: string }
export const CROPS: Produce[] = [
  { id: 'radish', name: 'Radish', many: 'radishes', stages: STAGES, time: 0.12, yields: [1, 2], seeds: [1, 2], start: 4, color: '#dc3f66' },
  { id: 'carrot', name: 'Carrot', many: 'carrots', stages: STAGES, time: 0.22, yields: [2, 3], seeds: [1, 2], start: 4, color: '#ee8f3f' },
  { id: 'strawberry', name: 'Strawberry', many: 'strawberries', stages: STAGES, time: 0.35, yields: [3, 5], seeds: [1, 2], again: { times: 4, time: 0.14 }, start: 2, color: '#d8343c' },
  { id: 'cabbage', name: 'Cabbage', many: 'cabbages', stages: STAGES, time: 0.45, yields: [1, 1], seeds: [1, 2], start: 3, color: '#a7c596' },
  { id: 'sunflower', name: 'Sunflower', many: 'sunflowers', stages: STAGES, time: 0.6, yields: [1, 1], seeds: [1, 3], start: 2, color: '#ffcf4a' },
  { id: 'pumpkin', name: 'Pumpkin', many: 'pumpkins', stages: STAGES, time: 0.8, yields: [1, 2], seeds: [1, 2], start: 2, color: '#ee9440' },
]
const seedsOf = (id: string) => id + '-seeds'
const DRY = 0.5, SOAK = 0.16
/** What survived the storm: plot, crop, and how far it had grown. */
const SURVIVORS: [number, CropId, number][] = [[0, 'sunflower', 0.95], [1, 'cabbage', 0.8], [3, 'carrot', 0.6], [4, 'strawberry', 0.8], [6, 'strawberry', 0.97], [7, 'radish', 0.9], [9, 'pumpkin', 0.78], [11, 'cabbage', 0.55]]
/** Time away counts, up to this many days, so a long break is a nice surprise rather than a different garden. */
const AWAY = 1
const REACH = 1.2

export function makeFarm(sound: Sound, dust: Particles, daySeconds: number, canAtRest: THREE.Object3D) {
  const saved = save.section('farm', () => ({ garden, bag, chosen, begun, at: awake ? Date.now() : null })) as { begun?: unknown; garden?: unknown; bag?: unknown; chosen?: unknown; at?: unknown } | undefined
  let awake = false // once the Hearth is lit, time passes here even while nobody is playing
  const known = !!saved && typeof saved === 'object'
  const garden = createGarden({ crops: CROPS, plots: PLOTS.length, soak: SOAK, dry: DRY, seed: 7, saved: known ? saved.garden : undefined })
  const bag = createInventory(known ? saved.bag : undefined)
  let chosen: CropId = CROPS.find((c) => known && c.id === saved.chosen)?.id ?? 'radish'
  if (garden.time === 0) {
    const plan = SURVIVORS.map(([plot, id, k]) => ({ plot, id, needs: (k * garden.crop(id)!.time) / DRY })).sort((a, b) => b.needs - a.needs)
    plan.forEach((p, i) => { garden.plant(p.plot, p.id); garden.advance(p.needs - (plan[i + 1]?.needs ?? 0)) })
  } else if (known && typeof saved.at === 'number') garden.advance(Math.min(AWAY, Math.max(0, (Date.now() - saved.at) / 1000 / daySeconds)))
  // Whatever an old save held, there is always something to plant of every kind.
  for (const c of CROPS) if (!bag.count(seedsOf(c.id)) && !PLOTS.some((_, i) => garden.look(i)?.crop === c.id)) bag.add(seedsOf(c.id), c.start)
  if (!known) for (const c of CROPS) bag.add(seedsOf(c.id), Math.max(0, c.start - bag.count(seedsOf(c.id))))

  const beds = makeCropBeds(), spots = beds.spots
  const middle = spots.reduce((m, s) => ({ x: m.x + s.x / spots.length, z: m.z + s.z / spots.length }), { x: 0, z: 0 })
  const tray = makeSeedTray(CROPS, (id) => { chosen = id })
  const held = new THREE.Group() // the watering can turns to face forward in the hand
  held.position.set(-0.046, -0.26, 0.052)
  beds.can.rotation.y = -Math.PI / 2
  beds.can.position.set(0, -0.12, 0.08)
  held.add(beds.can)
  const level = new THREE.Quaternion(), lean = new THREE.Quaternion(), sideways = new THREE.Vector3(1, 0, 0), spout = new THREE.Vector3()
  let tip = 0
  let pouring = false, acting = false, nextDrop = 0, told = 0, near = false
  let target = 0, begun = known && saved.begun === true
  const redraw = (i: number) => beds.show(i, garden.look(i), garden.wet(i))
  PLOTS.forEach((_, i) => redraw(i))

  const seeds = (id: string) => bag.count(seedsOf(id))
  /** The chosen seed, or the next kind along once those run out. */
  function toPlant() {
    const from = CROPS.findIndex((c) => c.id === chosen)
    return CROPS.map((_, i) => CROPS[(from + i) % CROPS.length]).find((c) => seeds(c.id) > 0)
  }
  const puff = (i: number, color: string, n: number, up: number, size = 0.09) => {
    const s = spots[i]
    for (let k = 0; k < n; k++) dust.add(s.x + (Math.random() - 0.5) * 0.3, s.y + 0.08, s.z + (Math.random() - 0.5) * 0.3, { v: [0, up, 0], spread: 0.45, life: 0.7, size, g: 4, color })
  }

  type Doing = { plot: number; label: string; run: () => void }
  function doing(i: number, player: Player): Doing | null {
    const now = garden.look(i)
    const act = (label: string, run: () => void): Doing => ({ plot: i, label, run })
    /** Plays the move, and does the deed when the hands get there. */
    const when = (move: 'plant' | 'water' | 'harvest', moment: string, deed: () => void) => {
      acting = true
      player.act(move, spots[i], (e) => { if (e === moment) { acting = false; deed() } else if (e === 'stop') pouring = false })
    }
    if (!now) {
      const c = toPlant()
      return c ? act(`Plant ${c.name.toLowerCase()}`, () => when('plant', 'set', () => {
        if (!garden.plant(i, c.id)) return
        bag.take(seedsOf(c.id))
        sound.plant()
        puff(i, '#8a6a50', 8, 0.9)
        redraw(i)
        beds.bounce(i)
        save.flush()
      })) : null
    }
    const crop = CROPS.find((c) => c.id === now.crop)!
    if (now.ripe) return act(`Pick ${crop.yields[1] > 1 ? crop.many : crop.name.toLowerCase()}`, () => when('harvest', 'pull', () => {
      const got = garden.harvest(i)
      if (!got) return
      bag.add(got.crop, got.amount)
      bag.add(seedsOf(got.crop), got.seeds)
      told = 5
      sound.harvest()
      puff(i, crop.color, 9, 2.1, 0.11)
      puff(i, '#a9ba52', 7, 1.6)
      redraw(i)
      if (got.stays) beds.bounce(i)
      save.flush()
    }))
    return garden.wet(i) > 0 ? null : act('Water', () => when('water', 'pour', () => {
      // one can reaches the neighbours in the same row too, which keeps this a pleasure
      PLOTS.forEach((p, k) => { if (p.z === PLOTS[i].z && Math.abs(p.x - PLOTS[i].x) < 0.8) { garden.water(k); redraw(k) } })
      pouring = true
      target = i
      sound.pour()
      save.flush()
    }))
  }

  return {
    group: beds.group, rails: beds.rails, garden, bag, spots,
    /** The one thing to do from where the player stands, favouring what is in front. */
    action(player: Player): Doing | null {
      if (!near || acting || pouring || player.busy) return null
      const turn = player.group.rotation.y, ax = player.pos.x + Math.sin(turn) * 0.45, az = player.pos.z + Math.cos(turn) * 0.45
      let best: Doing | null = null, least = Infinity
      spots.forEach((s, i) => {
        if (Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > REACH) return
        const d = Math.hypot(s.x - ax, s.z - az), a = d < least ? doing(i, player) : null
        if (a) { best = { ...a, run: () => { begun = true; a.run() } }; least = d }
      })
      return best
    },
    /** Whether the player has done anything here yet. */
    started: () => begun,
    /** Number keys choose a seed, Q moves to the next. */
    key(code: string) {
      if (!near) return
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(code), left = CROPS.filter((c) => seeds(c.id) > 0)
      if (n) { const c = CROPS[+n[1] - 1]; if (c && seeds(c.id)) chosen = c.id }
      if (code === 'KeyQ' && left.length) chosen = left[(left.findIndex((c) => c.id === toPlant()?.id) + 1) % left.length].id
    },
    /** `days` is how much of a day has gone by: 0 while the garden sleeps. Call after the player has moved. */
    update(dt: number, days: number, open: boolean, player: Player, aimed: { plot?: number } | null) {
      const away = Math.hypot(middle.x - player.pos.x, middle.z - player.pos.z)
      near = open && away < 3.1
      if (days > 0) awake = true
      let heard = false
      for (const n of garden.advance(days)) {
        beds.bounce(n.plot)
        if (away < 14 && !heard) { sound.sprout(n.ripe); heard = true }
        if (away < 14) puff(n.plot, n.ripe ? '#ffe7a3' : '#b9cf6a', n.ripe ? 7 : 4, 1.1, 0.07)
      }
      PLOTS.forEach((_, i) => redraw(i))
      beds.aim(aimed?.plot ?? null)
      beds.update(dt, player.pos, player.speed)

      const hand = player.rig.elbows[1]
      if (held.parent !== hand) hand.add(held)
      const inHand = player.doing === 'water'
      canAtRest.visible = !(beds.can.visible = inHand)
      if (inHand) {
        // hold the can level whatever the arm does, then tip it
        tip += ((pouring ? 0.7 : 0) - tip) * (1 - Math.exp(-dt * 9))
        hand.updateWorldMatrix(true, false) // the arm has moved since the last picture
        level.setFromRotationMatrix(hand.matrixWorld).invert().multiply(player.group.quaternion)
        held.quaternion.copy(level).multiply(lean.setFromAxisAngle(sideways, tip))
        nextDrop = Math.max(-0.05, nextDrop - dt)
        while (pouring && tip > 0.4 && nextDrop <= 0) {
          nextDrop += 0.009
          const s = spots[target]
          held.localToWorld(spout.set((Math.random() - 0.5) * 0.06, 0.07, 0.46))
          dust.add(spout.x, spout.y, spout.z, { v: [(s.x - spout.x) * 2.2, -0.2, (s.z - spout.z) * 2.2], spread: 0.22, life: 0.42, size: 0.034, g: 6, color: '#dff2f7', a: 0.8 })
        }
      }

      told = Math.max(0, told - dt)
      const have = CROPS.filter((c) => bag.count(c.id)).map((c) => `${bag.count(c.id)} ${bag.count(c.id) > 1 ? c.many : c.name.toLowerCase()}`)
      tray.show(near, toPlant()?.id ?? chosen, seeds)
      tray.basket((near || told > 0) && have.length ? `Basket: ${have.join(', ')}` : '')
    },
  }
}
