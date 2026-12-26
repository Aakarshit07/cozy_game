import * as THREE from 'three'
import { mergeMoving, mergeStill } from '../../engine/perf/merge.three.ts'
import { glow } from '../world/buildings'
import { makeFoxes } from '../world/critters'
import { HOUSES, doorOf, makeCrate, makeMushrooms, makePaper, makePot, makePrints, makeSack, makeSeedBag, makeSignpost, makeTin, makeToken } from '../world/neighbours'
import { makeBerryBush } from '../world/plants'
import { HEARTH, besideHouse, height } from '../world/terrain'
import type { Sound } from './audio'
import type { makeFarm } from './farm'
import type { Opening, Step } from './opening'
import type { Person } from './people'
import type { Player } from './player'
import { save } from './save'
import { alike } from './stage'

export const TRAIL = [{ x: HEARTH.x, z: HEARTH.z }, { x: 9, z: -49 }, { x: -8, z: -62 }, { x: -24, z: -80 }, { x: -40, z: -104 }, { x: -50, z: -119 }]
const SCRAPS = [[13.6, -18.6], [8.6, -9], [8.8, 0.6]]
const WILD: { id: 'berries' | 'mushrooms'; at?: [number, number, number]; x?: number; z?: number; log?: boolean }[] = [
  { id: 'berries', at: [0, -3.4, 4.3] }, { id: 'berries', at: [0, 3.9, 3.7] }, { id: 'mushrooms', at: [0, 1.9, 5.1], log: true },
  { id: 'berries', x: 11.6, z: -9.6 }, { id: 'berries', x: 16.4, z: -21 }, { id: 'berries', x: 2.2, z: 7.2 }, { id: 'berries', x: 12.6, z: 6.6 }, { id: 'berries', x: 24.6, z: -28 },
  { id: 'mushrooms', x: 4.2, z: -13.4 }, { id: 'mushrooms', x: 16.8, z: -13 }, { id: 'mushrooms', x: 1.6, z: -3.6 }, { id: 'mushrooms', x: 11.2, z: -31.6 },
]
const EARLY = 3, REGROW = 240, REACH = 1.55, SEEN = 26
const NAMES = { berries: 'Pick berries', mushrooms: 'Pick mushrooms' }

const quiet = (o: THREE.Object3D) => o.traverse((x) => { x.castShadow = false })

type Parts = { player: Player; sound: Sound; farm: ReturnType<typeof makeFarm>; opening: () => Opening; person: () => Person }
type Find = { id: string; when: Step; label: string; x: number; z: number; group: THREE.Object3D; run: () => void }

export function makeFinds({ player, sound, farm, opening, person }: Parts) {
  const group = new THREE.Group(), still = new THREE.Group(), foxes = makeFoxes(), wild = new THREE.Group()
  const saved = save.section('finds', () => ({ taken: [...taken], met })) as { taken?: unknown; met?: unknown } | undefined
  const taken = new Set(Array.isArray(saved?.taken) ? saved.taken.filter((t): t is string => typeof t === 'string') : [])
  let met = saved?.met === true
  const put = (o: THREE.Object3D, x: number, z: number, up = 0, turn = 0) => { o.position.set(x, height(x, z) + up, z); o.rotation.y = turn; group.add(o); return o }
  const byHouse = (i: number, o: THREE.Object3D, x: number, z: number, up = 0, turn = 0) => { const p = besideHouse(i, x, z); return put(o, p.x, p.z, up, HOUSES[i].turn + turn) }
  const step = () => opening().steps.step
  const pick = (id: string, then: () => void, move: 'pickup' | 'harvest' = 'pickup') => { player.act(move, all.find((f) => f.id === id)); sound.pickup(); taken.add(id); then(); save.flush() }

  const [doorA, doorB] = [doorOf(0), doorOf(1)], front = HOUSES.map((h) => h.recipe.size.depth / 2)
  still.add(byHouse(0, makeCrate(), doorA + 1.75, front[0] + 0.75, 0, 0.2), byHouse(1, makeCrate(), doorB - 1.6, front[1] + 0.8, 0, -0.25))
  const sack = byHouse(0, makeSack(), doorA + 2.4, front[0] + 1.05)
  still.add(sack)
  const pot = byHouse(0, makePot(), doorA + 1.75, front[0] + 0.75, 0.46, 0.4)
  const recipe = byHouse(0, makePaper(0.28, 0.36, true), doorA + 1.0, front[0] + 0.2, 1.4), torn = byHouse(0, makePaper(0.26, 0.12), doorA - 2.1, front[0] + 1.6, 0.42, 0.5)
  const nail = byHouse(0, makeCrate(), doorA - 2.1, front[0] + 1.45, 0, 0.7)
  nail.scale.setScalar(0.72)
  still.add(nail)
  torn.rotation.order = 'YXZ'
  torn.rotation.x = -1.1
  const onBack = makePot()
  onBack.position.set(0, 0.4, -0.32)
  onBack.rotation.x = 0.35
  player.rig.body.add(onBack)
  const tin = byHouse(1, makeTin(), doorB + 1.55, front[1] + 0.26, 0.25)
  tin.rotation.order = 'YXZ'
  const seeds = byHouse(1, makeSeedBag(), doorB - 1.6, front[1] + 0.8, 0.46)
  const post = TRAIL[1], out = Math.atan2(HEARTH.x - post.x, HEARTH.z - post.z), on = Math.atan2(TRAIL[2].x - post.x, TRAIL[2].z - post.z)
  const tokens = { sister: makeToken('button'), brother: makeToken('ribbon') }, hang = { x: post.x + Math.sin(out) * 0.13, z: post.z + Math.cos(out) * 0.13 }
  still.add(put(makeSignpost(on - out), post.x, post.z, 0, out))
  for (const t of Object.values(tokens)) put(t, hang.x, hang.z, 1.12, out)

  const paws = besideHouse(1, doorB - 0.2, front[1] + 1.5), way = Array.from({ length: 17 }, (_, i) => { const k = i / 18, bow = Math.sin(k * Math.PI) * 0.9; return { x: THREE.MathUtils.lerp(paws.x, foxes.x, k) + bow * 0.5, z: THREE.MathUtils.lerp(paws.z, foxes.z, k) - bow } })
  still.add(makePrints(way), makePrints(Array.from({ length: 15 }, (_, i) => ({ x: foxes.x - 0.9 - i * 0.33, z: foxes.z - 0.7 - i * 0.12 + Math.sin(i * 0.6) * 0.3 })), 0.6))
  group.add(foxes.group, wild)

  const EARLY_STEPS: Partial<Record<Step, Step[]>> = { first: ['food', 'first'], second: ['food', 'first', 'pot', 'clear', 'posts', 'boards', 'second'] }
  const open = (f: Find) => (EARLY_STEPS[f.when] ?? [f.when]).includes(step())
  const SETS: Partial<Record<Step, string[]>> = { first: ['pot', 'recipe', 'scrap'], second: ['seeds', 'tin'] }
  function tidy() {
    for (let now = step(), had = 0; SETS[now]; now = step()) {
      had = SETS[now]!.filter((id) => taken.has(id)).length
      if (opening().steps.got >= had) return
      opening().count(now)
    }
  }
  const after = (line: Parameters<Opening['speak']>[0]) => () => { opening().thoughts.clear(); opening().speak(line); tidy() }
  const where = (id: string, when: Step, label: string, o: THREE.Object3D, run: () => void): Find => ({ id, when, label, x: o.position.x, z: o.position.z, group: o, run })
  const all: Find[] = [
    where('pot', 'first', 'Take the pot', pot, () => pick('pot', after('pan'))),
    where('recipe', 'first', 'Read the paper by the door', recipe, () => { opening().recipe(() => pick('recipe', after('recipe'))) }),
    where('scrap', 'first', 'Pick up the scrap of paper', torn, () => { opening().scrap(0, () => pick('scrap', after('scrap'))) }),
    where('seeds', 'second', 'Take the seeds', seeds, () => pick('seeds', () => { farm.find('tomato-seeds', 3); after('seeds')() })),
    where('tin', 'second', 'Take the sheet of tin', tin, () => pick('tin', after('tin'))),
    ...SCRAPS.map(([x, z], i) => {
      const o = put(makePaper(0.3, 0.16), x, z, 0.32, i * 1.3)
      o.rotation.x = -1
      return where(`scrap ${i}`, 'page', 'Pick up the piece of paper', o, () => pick(`scrap ${i}`, () => {
        opening().count('page')
        opening().thoughts.clear()
        if (step() === 'pillow') opening().page(() => opening().speak('whole'))
        else opening().speak('found')
      }))
    }),
    { id: 'token', when: 'trail', label: 'Look at the signpost', ...hang, group: tokens.sister, run: () => pick('token', () => { opening().finish('trail'); opening().thoughts.clear(); opening().speak(person() === 'sister' ? 'button' : 'ribbon'); ended = 7 }) },
  ]
  let ended = 0
  const hints = all.map((f) => { const h = glow('#ffd08a', 0.9, 0); h.position.set(f.x, f.group.position.y + 0.12, f.z); group.add(h); return h })

  const patches = WILD.map((w, i) => {
    const p = w.at ? besideHouse(...w.at) : { x: w.x!, z: w.z! }, made = w.id === 'berries' ? makeBerryBush(i + 3, 0.85 + (i % 3) * 0.1) : makeMushrooms(i + 40, w.log)
    made.group.position.set(p.x, height(p.x, p.z), p.z)
    made.group.rotation.y = i * 1.9
    wild.add(made.group)
    const shine = glow('#ffd08a', 1, 0)
    shine.position.set(p.x, height(p.x, p.z) + 0.5, p.z)
    group.add(shine)
    return { ...p, shine, id: w.id, early: i < EARLY, group: made.group, fruit: made.fruit, gone: 0 }
  })
  for (const f of all) { mergeStill(f.group, { alike }); quiet(f.group) }
  for (const p of patches) if (p.id === 'mushrooms') { mergeStill(p.group, { alike, keep: [p.fruit] }); mergeStill(p.fruit, { alike }); quiet(p.group) }
  for (const f of foxes.group.children) { mergeMoving(f, { alike }); f.children.slice(1).forEach(quiet) }
  function gather(p: (typeof patches)[number]) {
    player.act('harvest', p, (e) => {
      if (e !== 'pull') return
      p.gone = REGROW
      sound.harvest()
      farm.find(p.id)
      if (step() !== 'food') return
      opening().finish('food')
      after('eaten')()
      save.flush()
    })
  }
  const far = (p: { x: number; z: number }) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z)

  return {
    group, still,
    solids: [...HOUSES.map((_, i) => ({ ...besideHouse(i, i ? doorB - 1.6 : doorA + 1.75, front[i] + 0.77), r: 0.42, slip: true })), ...foxes.solids, { x: nail.position.x, z: nail.position.z, r: 0.34, slip: true }, { x: sack.position.x, z: sack.position.z, r: 0.28, slip: true }, { ...post, r: 0.2, slip: true }, ...patches.filter((p) => p.id === 'berries' || p.early).map((p) => ({ x: p.x, z: p.z, r: 0.5, slip: true }))],
    action(): { label: string; run: () => void } | null {
      const find = all.filter((f) => open(f) && !taken.has(f.id) && far(f) < REACH).sort((a, b) => far(a) - far(b))[0]
      const patch = opening().steps.past('rest') ? patches.find((p) => p.gone <= 0 && p.group.visible && far(p) < REACH) : undefined, wildFood = patch ? { label: NAMES[patch.id], run: () => gather(patch) } : null
      if (wildFood && step() === 'food') return wildFood
      if (find) return find
      if (opening().steps.past('first') && far(foxes) < 2.6) return { label: 'Say hello', run: () => { foxes.greet(); player.act('pet', foxes); if (!met) { met = true; save.flush() } if (!opening().thoughts.busy) opening().speak('foxes') } }
      return wildFood
    },
    get complete() { const now = ended < 0; if (now) ended = 0; return now },
    update(dt: number, time: number, wake: number) {
      tidy()
      if (ended > 0 && (ended -= dt) <= 0) ended = -1
      for (const f of all) f.group.visible = !taken.has(f.id) && !opening().steps.past(f.when) && (f.when !== 'page' || step() === 'page')
      const mine = person() === 'sister' ? 'sister' : 'brother', shown = opening().steps.past('pillow')
      tokens.sister.visible = shown && mine === 'sister'
      tokens.brother.visible = shown && mine === 'brother'
      hints.forEach((h, i) => {
        const f = all[i]
        h.visible = open(f) && !taken.has(f.id)
        ;(h.material as THREE.SpriteMaterial).opacity = 0.26 + Math.sin(time * 2.2 + i) * 0.09
      })
      for (const p of patches) {
        if (p.gone > 0) p.gone -= dt
        const grown = p.early ? 1 : THREE.MathUtils.smoothstep(wake, 0.55, 1)
        p.group.visible = grown > 0.01 && far(p) < SEEN
        p.group.scale.setScalar(Math.max(0.01, grown) * (p.id === 'berries' ? 0.95 : 1))
        p.fruit.visible = p.gone <= 0
        p.shine.visible = p.early && p.gone <= 0 && step() === 'food'
        p.shine.material.opacity = 0.24 + Math.sin(time * 2.2) * 0.08
      }
      tin.rotation.x = -0.3 + Math.max(0, Math.sin(time * 1.3) * Math.sin(time * 5.1)) * 0.16
      onBack.visible = taken.has('pot') && !opening().steps.past('pot') && !player.busy
      foxes.group.visible = opening().steps.past('rest') && far(foxes) < 18
      if (foxes.group.visible) foxes.update(dt, time, player.pos.x, player.pos.z)
    },
    foxes: { x: foxes.x, z: foxes.z, y: height(foxes.x, foxes.z) },
    has: (id: string) => taken.has(id),
    spot: (id: string) => all.find((f) => f.id === id)!,
  }
}
