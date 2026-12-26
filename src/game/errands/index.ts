import * as THREE from 'three'
import { mergeStill } from '../../../engine/perf/merge.three.ts'
import { LEANTO, cutAt, makeLeanTo, place, type LeanToState } from '../../world/leanto'
import { GATE_LAMP, makePathLamp } from '../../world/pathlamp'
import { PICKS, THICKET, makeThicket } from '../../world/thicket'
import { height } from '../../world/terrain'
import { glow } from '../../world/buildings'
import type { Sound } from '../audio'
import type { Opening, Step } from '../opening'
import { makeBundle } from '../opening/shelf'
import type { Particles } from '../particles'
import type { Player } from '../player'
import { save } from '../save'
import { alike, type makeStage } from '../stage'
import type { HeldTorch } from '../torch'
import { makeLooks } from './looks'

const NEAR = { cut: 1.9, build: 2, bench: 1.7, lamp: 1.9, pick: 1.5, flies: 3.4, waiting: 5 }, GROW = 3.2, WATCH = 14
type Needs = { player: Player; sound: Sound; dust: Particles; sparks: Particles; scenery: ReturnType<typeof makeStage>; torch: HeldTorch; opening: () => Opening; night: () => boolean; found: (id: string) => boolean; outside: () => boolean }
type Deed = { label: string; run: () => void } | null

export function makeErrands({ player, sound, dust, sparks, scenery, torch, opening, night, found, outside }: Needs) {
  const saved = save.section('errands', () => ({ picked: [...picked] })) as { picked?: unknown } | undefined
  const picked = new Set(Array.isArray(saved?.picked) ? saved.picked.filter((t): t is string => typeof t === 'string') : [])
  const leanto = makeLeanTo(), lamp = makePathLamp(GATE_LAMP), thicket = makeThicket(), looks = makeLooks(), bundle = makeBundle(), still = new THREE.Group(), group = new THREE.Group()
  const steps = () => opening().steps, step = () => steps().step
  const far = (p: { x: number; z: number }) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z)
  const count = (id: Step, most: number) => (steps().past(id) ? most : step() === id ? steps().got : 0)
  const now = (): LeanToState => ({ cut: count('clear', LEANTO.cuts), posts: count('posts', LEANTO.posts), boards: count('boards', LEANTO.boards) })
  const key = (s: LeanToState) => `${s.cut} ${s.posts} ${s.boards}`
  let drawn = leanto.draw({ cut: 0, posts: 0, boards: 0 }), shown = '0 0 0', burn = -1, watching = 0, warned = false
  bundle.position.set(0, 0.52, -0.26)
  bundle.rotation.z = 0.9
  bundle.scale.setScalar(1.15)
  mergeStill(bundle, { alike })
  player.rig.body.add(bundle)
  leanto.root.add(drawn)
  still.add(leanto.root, lamp.still)
  const plants = (['reeds', 'poles'] as const).flatMap((kind) => thicket[kind].spots.slice(0, PICKS[kind]).map((s, i) => ({ ...s, id: `${kind} ${i}`, kind, i })))
  for (const p of plants) if (picked.has(p.id)) thicket[p.kind].show(p.i, false)
  const hint = glow('#ffd08a', 1.1, 0), hints = plants.map((p) => { const h = glow('#ffd08a', 0.9, 0); h.position.set(p.x, height(p.x, p.z) + 0.7, p.z); return h })
  group.add(looks.group, lamp.group, thicket.group, hint, ...hints)

  const trunk = Array.from({ length: LEANTO.cuts }, (_, i) => ({ ...cutAt(i + 1), r: 0.36, slip: true }))
  const slump = [-0.55, 0.55].map((x) => ({ ...place(x, 0.1), r: 0.5, slip: false }))
  const solids = [...trunk, ...slump, ...[-0.55, 0, 0.55].map((x) => ({ ...place(x, -0.45), r: 0.42, slip: false })), ...[-1, 1].map((s) => ({ ...place(s * 1.12, 0.72), r: 0.18, slip: true })), lamp.solid, thicket.solid]

  const puff = (p: { x: number; z: number }, up: number, colours: string[]) => { const y = height(p.x, p.z) + up; for (let i = 0; i < 16; i++) dust.add(p.x + (Math.random() - 0.5) * 0.8, y, p.z + (Math.random() - 0.5) * 0.8, { v: [0, 1.1, 0], spread: 1.1, life: 0.8, size: 0.11, g: 3, color: colours[i % colours.length] }) }
  const did = (id: Step, line: Parameters<Opening['speak']>[0]) => { if (!opening().count(id) || step() === id) return; opening().thoughts.clear(); opening().speak(line) }
  function cut() {
    const at = cutAt(LEANTO.cuts - steps().got)
    player.act('chop', at, () => { sound.chop(); puff(at, 0.5, ['#e9d3a4', '#8b6d52', '#7d974f']); did('clear', 'cleared') })
  }
  function raise() {
    const at = place(steps().got ? 1.12 : -1.12, 0.72)
    player.act('lay', at, () => { sound.place(); sound.thump(); puff(at, 0.1, ['#b9a98a', '#8a7a5a']); did('posts', 'posts') })
  }
  function roof() {
    const at = place([-0.66, 0.22, 0.88][steps().got], 0.72)
    player.act('lay', at, () => { sound.place(); sound.chop(); puff(at, 1.9, ['#e9d3a4', '#b08d64']); did('boards', 'bench'); if (steps().past('boards')) opening().speak(found('tin') ? 'already' : 'elsewhere') })
  }
  function kindle() {
    player.act('light', lamp, (e) => {
      if (e !== 'flare') return
      burn = 0
      sound.kindle()
      for (let i = 0; i < 18; i++) sparks.add(lamp.x, height(lamp.x, lamp.z) + 1.75, lamp.z, { v: [0, 0.7, 0], spread: 0.6, life: 1.2, size: 0.05, color: '#ffc46a' })
      opening().finish('lamp')
      opening().thoughts.clear()
      opening().speak('path')
    })
  }
  function pick(p: (typeof plants)[number]) {
    player.act('harvest', p, (e) => {
      if (e !== 'pull') return
      picked.add(p.id)
      thicket[p.kind].show(p.i, false)
      sound.harvest()
      did('reeds', 'bundle')
      save.flush()
    })
  }
  const nextSpot = () => {
    const s = step()
    if (s === 'clear') return { ...cutAt(LEANTO.cuts - steps().got), up: 0.9 }
    if (s === 'posts') return { ...place(steps().got ? 1.12 : -1.12, 1.3), up: 0.4 }
    if (s === 'boards') return { ...place(0, 0.75), up: 1 }
    return null
  }

  return {
    group, still, solids, lamp: GATE_LAMP,
    get waiting() { return step() === 'lamp' && far(lamp) < NEAR.waiting },
    get burn() { return Math.min(1, burn / GROW) },
    action(): Deed {
      const s = step()
      if (s === 'clear' && far(cutAt(LEANTO.cuts - steps().got)) < NEAR.cut) return { label: 'Cut the tree away', run: cut }
      if (s === 'posts' && far(place(0, 1.2)) < NEAR.build) return { label: 'Raise a post', run: raise }
      if (s === 'boards' && far(place(0, 1)) < NEAR.build) return { label: 'Lift the roof boards', run: roof }
      if (s === 'lamp' && far(lamp) < NEAR.lamp) {
        if (torch.lit) return { label: 'Light the lamp', run: kindle }
        if (night() && torch.rules.sticks > 0) return { label: 'Light a torch', run: opening().lightTorch }
        return { label: 'Look at the lamp', run: () => { if (!opening().thoughts.busy) opening().speak('wick') } }
      }
      if (s === 'reeds') {
        const p = plants.filter((p) => !picked.has(p.id) && far(p) < NEAR.pick).sort((a, b) => far(a) - far(b))[0]
        if (p) return { label: p.kind === 'reeds' ? 'Gather reeds' : 'Cut a pole', run: () => pick(p) }
      }
      if (steps().past('boards') && far(place(0, 0.5)) < NEAR.bench) return { label: 'Look at the workbench', run: () => { if (!opening().thoughts.busy) opening().speak(steps().past('reeds') ? 'plans' : 'tools') } }
      if (steps().past('reeds') && night() && watching <= 0 && far(THICKET) < NEAR.flies) return { label: 'Watch the fireflies', run: () => { watching = WATCH; opening().thoughts.clear() } }
      const look = steps().past('rest') ? looks.near(player.pos) : undefined
      if (look) return { label: look.label, run: () => { looks.push(look.id); if (look.id === 'duck') sound.place(); if (!opening().thoughts.busy) opening().speak(look.line) } }
      return null
    },
    update(dt: number, time: number, dark: number) {
      const state = now(), s = step()
      if (key(state) !== shown) {
        const fresh = leanto.draw(state)
        scenery.swap(drawn, fresh)
        drawn = fresh
        shown = key(state)
        trunk.forEach((t, i) => { t.r = i < LEANTO.cuts - state.cut ? 0.36 : 0 })
        slump.forEach((t) => { t.r = state.boards === LEANTO.boards ? 0 : 0.5 })
      }
      if (s === 'lamp' && !warned && dark > 0.12 && !opening().thoughts.busy) { warned = true; opening().speak('dusk') }
      if (s === 'reeds') while (step() === 'reeds' && steps().got < picked.size) opening().count('reeds')
      if (steps().past('lamp')) burn = burn < 0 ? GROW : Math.min(GROW, burn + dt)
      else burn = -1
      lamp.update(Math.max(0, Math.min(1, burn / 0.8)), dark, time, s === 'lamp')
      if (watching > 0 && ((watching -= dt) <= 0 || far(THICKET) > 7)) { watching = 0; if (far(THICKET) <= 7) opening().speak('flies') }
      thicket.update(time, steps().past('lamp') ? dark : 0, watching > 0 ? THREE.MathUtils.smoothstep(Math.min(WATCH - watching, watching), 0, 2.5) : 0, player.pos)
      looks.update(dt)
      bundle.visible = s === 'evening' && outside() && !player.busy
      const next = nextSpot(), beat = 0.24 + Math.sin(time * 2.2) * 0.08
      hint.visible = !!next
      if (next) { hint.position.set(next.x, height(next.x, next.z) + next.up, next.z); hint.material.opacity = beat }
      hints.forEach((h, i) => { h.visible = s === 'reeds' && !picked.has(plants[i].id); h.material.opacity = beat })
    },
    spot: (id: string) => looks.spot(id) ?? (id === 'lamp' ? lamp : id === 'bench' ? place(0, 1.1) : plants.find((p) => p.id === id)!),
  }
}
export type Errands = ReturnType<typeof makeErrands>
