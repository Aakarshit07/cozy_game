import { fromYard, height } from '../world/terrain'
import { FALLEN, makeStorm, sectionAt, type Mess } from '../world/storm'
import type { makeCottage } from '../world/cottage'
import type { makeStage } from './stage'
import type { Particles } from './particles'
import type { Player } from './player'
import type { Sound } from './audio'
import { createMending } from './mending'
import { save } from './save'

type Repair = { id: string; name: string; logs: number; at: [number, number]; reach: number; part?: string; puff: [number, number, number]; title: string; line: string }
export const REPAIRS: Repair[] = [
  { id: 'shutter', name: 'shutter', logs: 0, at: [-1.45, 2.75], reach: 1.7, part: 'bench window', puff: [-1.3, 1.4, 2.6], title: 'The shutter hangs straight', line: 'No more rattling in the wind.' },
  { id: 'fence', name: 'fence', logs: 4, at: [-5, 7.5], reach: 1.9, puff: [-5, 0.6, 7.5], title: 'The fence stands again', line: 'The yard feels like a yard once more.' },
  { id: 'roof', name: 'roof', logs: 6, at: [2.5, 2.7], reach: 1.8, part: 'roof', puff: [1.9, 3.6, 1.7], title: 'The roof is whole', line: 'The cottage is snug again, whatever the weather brings.' },
]

type Needs = {
  cottage: ReturnType<typeof makeCottage>; scenery: ReturnType<typeof makeStage>; messes: Record<string, Mess>; sound: Sound; dust: Particles
  say: (title: string, line: string) => void; drop: (x: number, z: number, turn: number) => void
}
export function makeRepairs({ cottage, scenery, messes, sound, dust, say, drop }: Needs) {
  const mending = createMending(REPAIRS, FALLEN, save.section('repairs', () => mending))
  const storm = makeStorm(messes)
  let drawn = storm.draw(mending.left, mending.done), loose = 0
  storm.root.add(drawn)
  scenery.still(storm.root)
  for (const r of REPAIRS) if (r.part && mending.done(r.id)) cottage.set(r.part, 'whole')
  const spots = REPAIRS.map((r) => fromYard(...r.at))
  const sections = FALLEN.map((t) => Array.from({ length: t.logs }, (_, i) => { const s = sectionAt(t, i); return fromYard(s.x, s.z) }))
  const solids = sections.map((all) => all.map((s) => ({ ...s, r: 0.33, slip: false })))
  const clear = (k: number) => solids[k].forEach((s, i) => { if (i >= mending.left(k)) { s.r = 0; s.slip = true } })
  FALLEN.forEach((_, k) => clear(k))
  const held = () => (mending.next ? mending.wood - loose : 0)
  function redraw() {
    const fresh = storm.draw(mending.left, mending.done)
    scenery.swap(drawn, fresh)
    drawn = fresh
  }
  function chop(k: number, player: Player) {
    const end = sections[k][mending.left(k) - 1]
    player.act('chop', end, () => {
      if (!mending.cut(k)) return
      loose++
      sound.chop()
      clear(k)
      redraw()
      drop(end.x, end.z, FALLEN[k].turn)
      const y = height(end.x, end.z)
      for (let i = 0; i < 14; i++) dust.add(end.x, y + 0.35, end.z, { v: [0, 1.7, 0], spread: 1.4, life: 0.6, size: 0.1, g: 7, color: i % 3 ? '#e9d3a4' : '#8b6d52' })
      save.flush()
    })
  }
  function mend(r: Repair, player: Player, then?: () => void) {
    const at = spots[REPAIRS.indexOf(r)]
    if (held() < r.logs) return say('', `The ${r.name} needs ${r.logs} logs, and you have ${held()}. ${lacking()}`)
    player.act('lay', at, () => {
      if (!mending.mend(r.id)) return
      player.carry(held())
      if (r.part) cottage.set(r.part, 'whole')
      redraw()
      sound.place()
      sound.chop()
      const [x, up, z] = r.puff, p = fromYard(x, z), y = height(p.x, p.z) + up
      for (let i = 0; i < 26; i++) dust.add(p.x + (Math.random() - 0.5) * 1.3, y + (Math.random() - 0.5) * 0.6, p.z + (Math.random() - 0.5) * 0.8, { v: [0, 0.7, 0], spread: 0.9, life: 1.3, size: 0.15, g: 0.9, color: i % 2 ? '#e9d3a4' : '#fff0d2' })
      if (then) then()
      else say(r.title, mending.next ? r.line : `${r.line} Everything the storm broke is mended.`)
      save.flush()
    })
  }
  const from = (s: { x: number; z: number }, player: Player) => Math.hypot(s.x - player.pos.x, s.z - player.pos.z)
  function ready(player: Player) {
    const r = REPAIRS.find((r, i) => !mending.done(r.id) && held() >= r.logs && from(spots[i], player) < r.reach)
    return r ? { label: `Mend the ${r.name}`, run: () => mend(r, player) } : null
  }
  const lacking = () => FALLEN.some((_, k) => mending.left(k) > 0) ? `Cut up the trees the storm brought down.` : `One is still lying on the grass.`
  return {
    ready,
    fix: (id: string, player: Player, then: () => void) => mend(REPAIRS.find((r) => r.id === id)!, player, then),
    spot: (id: string) => spots[REPAIRS.findIndex((r) => r.id === id)],
    solids: solids.flat(),
    get wood() { return held() },
    mending,
    taken(player: Player) { loose--; player.carry(held()) },
    action(player: Player) {
      const k = FALLEN.findIndex((_, i) => mending.left(i) > 0 && from(sections[i][mending.left(i) - 1], player) < 1.8)
      if (k >= 0) return { label: 'Cut a log', run: () => chop(k, player) }
      const short = REPAIRS.find((r, i) => !mending.done(r.id) && from(spots[i], player) < r.reach)
      return short ? { label: `Look at the ${short.name}`, run: () => mend(short, player) } : null
    },
    goal() {
      const next = mending.next && REPAIRS.find((r) => r.id === mending.next!.id)
      if (!next) return ''
      if (held() < next.logs && loose && !FALLEN.some((_, k) => mending.left(k) > 0)) return 'Pick up the last log.'
      return held() >= next.logs ? `Mend the ${next.name}.` : `Cut the fallen trees around the cottage into logs for the ${next.name}. ${held()} of ${next.logs}`
    },
  }
}
