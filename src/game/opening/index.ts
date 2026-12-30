import * as THREE from 'three'
import type { Outfit } from '../../../engine/wardrobe/index.ts'
import gathering from '../../assets/gathering.jpg'
import { glow } from '../../world/buildings'
import { mesh } from '../../world/bits'
import { makePot } from '../../world/neighbours'
import { lambert } from '../../world/mist'
import { COTTAGE, fromYard, height, toYard } from '../../world/terrain'
import type { Sound } from '../audio'
import type { makeRepairs } from '../repairs'
import type { HeldTorch } from '../torch'
import { wardrobe } from '../clothes'
import type { makeDressing } from '../dressing'
import type { makeIndoors } from '../indoors'
import type { Particles } from '../particles'
import { LOOKS, type Person } from '../people'
import type { Player } from '../player'
import { save } from '../save'
import { makeCoat } from './coat'
import { NOTES, RECIPE, SCRAP, linesFor, otherOf, wholeNote, type Line } from './lines'
import { quiltShape } from '../../world/house/inside/quilt.ts'
import { FILMS } from './film.ts'
import { makeShelf } from './shelf'
import { SILL, makeSill } from './sill'
import { createSteps, type Step } from './steps'
import { makeThoughts } from './thoughts'

export const DARK_HOUR = 0.06, LATEST = 0.1, MORNING = 0.33, DUSK = 0.79
export const LEASH = { x: COTTAGE.x, z: COTTAGE.z, r: 12.5 }
export const CLEARING = { from: -5, to: 10.5, lamp: 7.5, window: 3.6, day: 16 }
const TIMES = { lamp: 5.4, out: 1.5, sleep: 9.4, wake: 10.4, drowse: 17.6, rise: 19.2 }, OPEN = 1.4
const PARTING = { start: 1.9, open: 2.3, grow: 5.2, end: 9 }
const BED = { head: [2.6, 0.83], lean: 0.45 }, BEDSIDE = { x: 0.95, z: -0.42, yaw: 0.35 }
const WOOD = [[-1.5, 4.7, 0.4], [-3.1, 5.3, 1.2], [-4.9, 3.6, -0.5]]
const NEAR = { pegs: 1.35, byPegs: 0.95, picture: 1.5, fireplace: 1.75 }
const GLOWS: Partial<Record<Step, string>> = { first: 'door', posts: 'door', boards: 'door', reeds: 'door', find: 'door', cold: 'pegs', note: 'letter', dark: 'door', home: 'fireplace', food: 'door', pot: 'fireplace', clear: 'door', second: 'door', lamp: 'door', evening: 'fireplace', pillow: 'pillow', trail: 'door', shutter: 'door', sticks: 'door', look: 'door', rest: 'fireplace', photo: 'picture' }
const HOLD = 0.6
const COLD = { breath: 2.7, shiver: 8 }
const NIGHTSHIRT: Record<Person, Outfit[string]> = { sister: { piece: 'tunic', dyes: ['cream'] }, brother: { piece: 'jumper', dyes: ['cream', 'linen'] } }
const NIGHTWEAR: Outfit = { bottom: { piece: 'loose-trousers', dyes: ['linen'] }, feet: { piece: 'clogs', dyes: ['walnut', 'cream'] } }

const TUCK = { x: 2.34, y: 0.64, z: -1.49, long: 1.15, rise: 0.24, colours: ['#c25b52', '#e8d9b8', '#5f7fa8', '#d9a24e', '#7a9a6e'] }
const FLY = { long: 11, snore: 2.7 }
const REST = { shut: 1.8, dawn: 2.6, open: 3.4, title: 5, close: 11, up: 12.2 }
const NOTE = { x: -1.5, y: 0.735, z: 1.32, near: 1.35 }, PILLOW = { x: -2.55, y: 0.95, z: 1.42 }, FAR_ENOUGH = 7.9, SHUTTER_NEAR = 1.7

type Parts = {
  player: Player; indoors: ReturnType<typeof makeIndoors>; dressing: ReturnType<typeof makeDressing>
  sound: Sound; sparks: Particles; ui: { thought: HTMLElement; lids: HTMLElement; skip: HTMLButtonElement; photo: HTMLElement; note: HTMLElement; snore: HTMLElement; view: HTMLElement }
  torch: HeldTorch; repairs: ReturnType<typeof makeRepairs>
  say: (title: string, line: string) => void; hour: (at: number) => void
  person: () => Person; night: () => boolean; newcomer: boolean; calm: boolean; from?: string
  seeds: () => number; sow: () => void; awake: () => boolean
  drop: (x: number, z: number, turn: number) => void; turn: (yaw: number, pitch: number) => void
  chart: () => void; cut: () => void; eye: () => THREE.Vector3
}

export function makeOpening(it: Parts) {
  const { player, indoors, dressing, sound, sparks, ui, torch, repairs } = it, { room } = indoors
  const steps = createSteps(it.from ? { step: it.from, order: 3 } : save.section('opening', () => steps), it.newcomer), thoughts = makeThoughts(ui.thought)
  const at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), basis = new THREE.Matrix4(), lean = new THREE.Quaternion(), home = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), COTTAGE.turn)
  const flame = glow('#ffc76a', 0.34, 0), core = glow('#fff1c4', 0.1, 0), hint = glow('#ffd08a', 1, 0), clothes = new THREE.Group()
  let scene1 = -1, parting = -1, opened = -1, fire = steps.warm ? 1 : 0, breath = 1, shiver = 3, choosingClothes = false, looking: 'photo' | 'note' | null = null, reading: (() => void) | null = null, held = 0, fly = -1, resting = -1, snored = 0, warned = false, walked = 0, admired = false, wasOut = false, coat: ReturnType<typeof makeCoat> | null = null, seenIn = false, cutTo = '', lidsAt = -1
  const letter = mesh(new THREE.PlaneGeometry(0.24, 0.3).rotateX(-Math.PI / 2), lambert({ color: '#f6ecd2', emissive: '#f6ecd2', emissiveIntensity: 0.12, side: THREE.DoubleSide }), NOTE.x, NOTE.y, NOTE.z)
  letter.rotation.y = 0.5
  letter.castShadow = letter.visible = false
  const tucked = mesh(quiltShape({ wide: 0.98, long: TUCK.long, drop: 0.3, foot: 0.05, round: 0.07, across: 7, along: 7, colours: TUCK.colours, seed: 3 }), lambert({ vertexColors: true, side: THREE.DoubleSide }), TUCK.x, TUCK.y, TUCK.z)
  const folds = tucked.geometry.attributes.position
  for (let i = 0; i < folds.count; i++) folds.setY(i, folds.getY(i) + TUCK.rise * Math.exp(-((folds.getX(i) / 0.27) ** 2)) * (1 - THREE.MathUtils.smoothstep(folds.getZ(i), 0.1, TUCK.long)))
  tucked.geometry.computeVertexNormals()
  tucked.rotation.y = -Math.PI / 2
  room.group.add(flame, core, hint, clothes, letter, tucked)
  const speak = (line: Line) => thoughts.think(...linesFor(line, it.person()))
  const spot = (name: string, dx = 0, dy = 0, dz = 0) => room.group.localToWorld(at.copy(room.spot(name)).add(new THREE.Vector3(dx, dy, dz)))
  const local = (o: THREE.Object3D, name: string, dz = 0) => o.position.copy(room.spot(name)).setZ(room.spot(name).z + dz)

  function hang() {
    clothes.clear()
    coat = null
    if (steps.past('cold')) return
    coat = makeCoat(LOOKS[it.person()])
    local(coat.group, 'pegs', 0.02)
    clothes.add(coat.group)
  }
  function lids(open: number) {
    const v = THREE.MathUtils.clamp(open, 0, 1)
    if (Math.abs(v - lidsAt) < 0.002) return
    lidsAt = v
    ui.lids.style.setProperty('--open', v.toFixed(3))
    ui.lids.hidden = v > 0.995
    ui.view.style.filter = v > 0.995 || it.calm || scene1 < TIMES.wake || scene1 > TIMES.rise ? '' : `blur(${((1 - v) * 7 + 1.5).toFixed(1)}px)`
  }
  function finish(step: Step) { if (steps.finish(step)) save.flush() }
  function lie() {
    const w = fromYard(BED.head[0], -1.49)
    basis.makeBasis(at.set(0, 0, 1), eye.set(1, 0, 0), aim.set(0, 1, 0))
    player.group.quaternion.setFromRotationMatrix(basis).premultiply(home)
    player.group.quaternion.multiply(lean.setFromAxisAngle(at.set(1, 0, 0), BED.lean))
    player.group.position.set(0, -1.44, 0).applyQuaternion(player.group.quaternion).add(at.set(w.x, 0.12 + BED.head[1], w.z))
    for (const e of player.rig.eyes) e.scale.y = 0.05
  }
  function standUp() {
    const w = fromYard(BEDSIDE.x, BEDSIDE.z)
    player.group.rotation.set(0, 0, 0)
    player.place(w.x, w.z, COTTAGE.turn + BEDSIDE.yaw)
    it.turn(COTTAGE.turn + 0.45, 0.42)
  }
  function rise() {
    scene1 = -1
    ui.skip.hidden = true
    ui.view.style.filter = ''
    lids(1)
    if (fly >= 0) { fly = -1; indoors.away(false) }
    ui.snore.hidden = true
    it.say('', '')
    if (steps.step !== 'asleep') return
    finish('asleep')
    thoughts.clear()
    standUp()
    it.cut()
    speak('cold')
    player.act('shiver')
  }
  function scatter() { for (const [x, z, turn] of WOOD) { const w = fromYard(x, z); it.drop(w.x, w.z, turn) } }

  function dress() {
    player.act('pickup')
    wardrobe.wearAll(LOOKS[it.person()])
    clothes.clear()
    sound.pickup()
    choosingClothes = true
  }
  function kindle() {
    const f = room.group.localToWorld(room.hearth().clone())
    player.act('lay', f, () => {
      steps.spend()
      player.carry(0)
      sound.place()
      player.act('light', f, () => {
        parting = 0
        sound.kindle()
        finish('home')
      })
    })
  }
  function open(what: 'photo' | 'note', text = NOTES[otherOf(it.person())], then: (() => void) | null = null) {
    looking = what
    reading = then
    held = 0
    if (what === 'note') ui.note.querySelector('p')!.innerHTML = text.join('<br>')
    ui.note.dataset.long = String(what === 'note' && text.length > 5)
    ui.note.dataset.by = otherOf(it.person())
    ui[what].hidden = false
    sound.pickup()
    ui[what].querySelector('button')!.focus({ preventScroll: true })
  }
  function closePicture() {
    if (!looking || held < HOLD) return
    const was = looking
    looking = null
    ui[was].hidden = true
    ui.view.focus()
    if (steps.step === was) thoughts.clear()
    if (reading) { const then = reading; reading = null; return then() }
    if (was === 'note' && steps.step === 'note') { finish('note'); speak('note') }
    if (was === 'photo' && steps.step === 'photo') { finish('photo'); speak('picture') }
  }
  function mendShutter() { repairs.fix('shutter', player, () => { finish('shutter'); speak('mended') }) }
  function lightTorch() {
    if (torch.lit) return torch.putOut()
    if (!it.night()) return thoughts.busy ? undefined : speak('daylight')
    if (!torch.light()) return thoughts.busy ? undefined : speak('noSticks')
    if (steps.step === 'torch') { finish('torch'); thoughts.clear(); speak('torch') }
  }
  function rest() {
    player.face(room.group.localToWorld(at.copy(room.hearth())).x, at.z)
    thoughts.clear()
    if (torch.lit) torch.putOut()
    resting = 0
  }
  function sunrise(dt: number) {
    const was = resting
    resting += dt
    const past = (t: number) => was < t && resting >= t, t = resting
    if (past(REST.dawn)) { cutTo = 'yard'; indoors.away(true); it.cut() }
    if (past(REST.title)) { if (steps.step === 'evening') it.say('Day two', 'A bigger fire'); else it.say('Chapter one', 'The village around you') }
    if (t > REST.dawn) it.hour(THREE.MathUtils.lerp(0.225, MORNING, THREE.MathUtils.smoothstep(t, REST.dawn, REST.up)))
    lids(t < REST.shut ? 1 - t / REST.shut : t < REST.dawn ? 0 : t < REST.open ? (t - REST.dawn) / (REST.open - REST.dawn) : t < REST.close ? 1 : 1 - (t - REST.close) / (REST.up - REST.close))
    if (t < REST.up) return
    resting = -1
    cutTo = ''
    indoors.away(false)
    it.cut()
    const next = steps.step === 'evening' ? 'day two' : 'morning'
    finish(steps.step)
    it.hour(MORNING)
    opened = 0
    speak(next)
  }
  function snore(dt: number, vol: number) {
    ui.snore.hidden = vol <= 0
    ui.snore.style.opacity = String(Math.min(1, vol * 1.2))
    if (vol > 0 && (snored -= dt) < 0) { snored = FLY.snore; sound.snore(vol) }
  }
  ui.photo.querySelector('img')!.src = gathering
  ui.photo.querySelector('button')!.onclick = closePicture
  ui.note.querySelector('button')!.onclick = closePicture
  for (const box of [ui.photo, ui.note]) box.onclick = (e) => { if (e.target === box) closePicture() }
  ui.skip.onclick = () => rise()
  const near = (name: string, reach: number) => {
    const p = toYard(player.pos.x, player.pos.z), s = name === 'fireplace' ? room.hearth() : name === 'letter' ? NOTE : room.spot(name)
    return Math.hypot(p.x - s.x, p.z - s.z) < reach
  }
  const byBed = () => { const p = toYard(player.pos.x, player.pos.z); return Math.hypot(p.x - PILLOW.x - 0.7, p.z - PILLOW.z) < 1.7 }
  const pan = makePot()
  pan.position.copy(room.hearth()).add(at.set(0.78, 0.02, 0.5))
  room.group.add(pan)
  const shelf = makeShelf()
  shelf.group.position.copy(room.hearth())
  const sill = makeSill()
  room.group.add(shelf.group, sill.group)
  function setDown() {
    player.act('lay', room.group.localToWorld(at.copy(room.hearth())), () => { sound.place(); finish('pot'); thoughts.clear(); speak('hook') })
  }
  const byShutter = () => { const s = repairs.spot('shutter'); return Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < SHUTTER_NEAR }
  function film(name: keyof typeof FILMS, k: number, toEye: THREE.Vector3, toAim: THREE.Vector3, above = true) {
    const shot = FILMS[name](k), a = fromYard(shot.eye[0], shot.eye[2]), b = fromYard(shot.aim[0], shot.aim[2])
    toEye.set(a.x, shot.eye[1] + (above ? height(a.x, a.z) : 0), a.z)
    toAim.set(b.x, shot.aim[1], b.z)
  }
  hang()

  return {
    steps, thoughts, closePicture, lightTorch, speak, finish,
    count(step: Step) { const done = steps.gather(step); save.flush(); return done },
    recipe(then: () => void) { open('note', RECIPE, then) },
    scrap(i: number, then: () => void) { open('note', [SCRAP[otherOf(it.person())][i]], then) },
    page(then: () => void) { open('note', wholeNote(otherOf(it.person())), then) },
    get free() { return steps.past('photo') },
    get fire() { return fire },
    get playing() { return fly >= 0 || scene1 >= 0 || parting >= 0 || resting >= 0 },
    get outside() { return fly >= 0 || cutTo === 'yard' },
    get flying() { return fly >= 0 },
    get window() { return fly >= 0 ? 0.75 : fire },
    get rousing() { return opened >= 0 },
    get mayDress() { return steps.past('cold') || choosingClothes },
    get looking() { return !!looking },
    get mayTorch() { return steps.past('sticks') },
    get lamp() { return scene1 >= 0 ? this.flicker() : 0 },
    flicker() {
      const dying = THREE.MathUtils.clamp((scene1 - TIMES.lamp) / TIMES.out, 0, 1)
      if (dying >= 1) return 0
      return (1 - dying) ** 1.5 * (1 + Math.sin(scene1 * 11) * 0.05 + Math.sin(scene1 * 23 + 1) * 0.04 + dying * Math.sin(scene1 * 31) * 0.5)
    },
    begin() {
      if (steps.past('photo')) return
      hang()
      if (steps.step === 'asleep') {
        wardrobe.wearAll({ hair: LOOKS[it.person()].hair, skin: LOOKS[it.person()].skin, top: NIGHTSHIRT[it.person()], ...NIGHTWEAR })
        fly = 0
        snored = 1.4
        ui.skip.hidden = false
        indoors.away(true)
        lie()
        it.say('Prologue', 'The dark house')
        save.flush()
      } else if (steps.inside) standUp()
      else {
        const w = fromYard(0.6, 4.6)
        player.place(w.x, w.z, COTTAGE.turn)
        it.turn(COTTAGE.turn + Math.PI, 0.35)
        if (steps.step === 'wood') scatter()
        player.carry(steps.got)
      }
      if (steps.step === 'shutter' && repairs.mending.done('shutter')) finish('shutter')
      if (steps.step === 'sticks') for (let i = 0, n = torch.rules.sticks; i < n; i++) steps.gather('sticks')
      if (steps.past('rest')) it.hour(steps.past('second') && !steps.past('evening') ? DUSK : MORNING)
    },
    get goal() {
      if (steps.step === 'lamp' && !it.night()) return 'Go back to the old lantern by the gate.'
      if (steps.step === 'lamp' && !torch.lit) return torch.rules.sticks ? 'Light a torch, then light the lantern by the gate.' : 'Gather a small stick for a torch.'
      if (steps.step !== 'look' || torch.lit) return steps.goal
      return torch.rules.sticks ? 'Light the torch, then see how far the mist has moved.' : 'Gather a small stick for the torch.'
    },
    use() { if (looking) closePicture(); else if (scene1 >= TIMES.wake) thoughts.next() },
    blocks() { return steps.step === 'cold' },
    action(): { label: string; run: () => void } | null {
      const { step } = steps
      if ((step === 'torch' || (step === 'look' && !torch.lit && !indoors.inside)) && torch.rules.sticks > 0) return { label: 'Light a torch', run: lightTorch }
      if (step === 'shutter' && !indoors.inside && !indoors.passing && byShutter()) return { label: 'Mend the shutter', run: mendShutter }
      if (!indoors.inside) return null
      if (step === 'note' && near('letter', NOTE.near)) return { label: 'Read the note', run: () => open('note') }
      if ((step === 'rest' || step === 'evening') && near('fireplace', NEAR.fireplace)) return { label: 'Rest by the fire', run: rest }
      if (step === 'pot' && near('fireplace', NEAR.fireplace)) return { label: 'Put down the pot', run: setDown }
      if (steps.past('second')) {
        const p = toYard(player.pos.x, player.pos.z)
        if (Math.hypot(p.x - SILL.from.x, p.z - SILL.from.z) < SILL.near) {
          if (sill.planted) return { label: 'Look at the cup', run: () => { if (!thoughts.busy) speak(it.awake() ? 'sprout' : 'soil') } }
          if (it.seeds() > 0) return { label: 'Plant a tomato seed in the chipped cup', run: () => player.act('plant', room.group.localToWorld(at.set(SILL.x, 0, SILL.z)), (e) => { if (e === 'set' && !sill.planted) { sill.plant(); it.sow(); sound.plant(); thoughts.clear(); speak(it.awake() ? 'late seed' : 'sill') } }) }
        }
      }
      if (step === 'pillow' && byBed()) return { label: 'Look under the pillow', run: it.chart }
      if (steps.step === 'cold' && near('pegs', NEAR.pegs)) return { label: 'Put on warm clothes', run: dress }
      if (steps.past('rest') && near('pegs', NEAR.byPegs)) return { label: 'Look at the coat pegs', run: () => { if (!thoughts.busy) speak('pegs') } }
      if (steps.past('cold') && near('picture', NEAR.picture)) return { label: 'Look at the picture', run: () => { if (steps.past('evening')) open('photo'); else if (steps.past('food')) { if (!thoughts.busy) speak('soot') } else if (steps.past('rest')) { if (!thoughts.busy) speak('later') } else if (!thoughts.busy) speak('tooDark') } }
      if (steps.step === 'home' && near('fireplace', NEAR.fireplace)) return { label: 'Light the fire', run: kindle }
      if (!steps.past('home') && steps.past('cold') && near('fireplace', NEAR.fireplace)) return { label: 'Look at the fireplace', run: () => { if (!thoughts.busy) speak('needsWood') } }
      return null
    },
    tell(line: string) { if (!thoughts.busy) thoughts.think(line) },
    tooCold() { if (!thoughts.busy) speak('coat') },
    gather() {
      if (!steps.gather('wood')) return
      player.carry(steps.got)
      if (steps.step === 'home') speak('gathered')
      save.flush()
    },
    stick() {
      if (!steps.gather('sticks')) return
      if (steps.step === 'torch') speak('sticks')
      save.flush()
    },
    burnedOut() { if (!thoughts.busy) speak('out') },
    light(ease: (k: number) => number) {
      if (parting < 0) return null
      const k = THREE.MathUtils.clamp((parting - PARTING.open) / PARTING.grow, 0, 1)
      return { k, r: CLEARING.from + (CLEARING.to - CLEARING.from) * ease(k), wave: Math.sin(Math.min(1, k * 1.02) * Math.PI) * 0.26 }
    },
    update(dt: number, time: number) {
      letter.visible = !steps.past('note')
      pan.visible = steps.past('pot')
      if (!dressing.open) thoughts.update(dt)
      tucked.visible = steps.step === 'asleep' && scene1 < TIMES.sleep + 0.5
      held += dt
      if (fly >= 0) {
        fly += dt
        snore(dt, 0.12 + 0.88 * THREE.MathUtils.smoothstep(fly, 1, FLY.long))
        lids(Math.min(1, fly / 1.2, (FLY.long - fly) / 0.8))
        if (fly >= FLY.long) { fly = -1; scene1 = 0; indoors.away(false); it.cut(); lids(0) }
      } else snore(dt, scene1 >= 0 && scene1 < TIMES.lamp ? 1 : 0)
      if (resting >= 0) sunrise(dt)
      if (scene1 >= 0) {
        const was = scene1
        scene1 += dt
        const past = (t: number) => was < t && scene1 >= t
        if (past(TIMES.lamp + TIMES.out)) for (let i = 0; i < 5; i++) { const s = spot('nightstand', 0, 0.12); sparks.add(s.x, s.y, s.z, { v: [0, 0.16, 0], spread: 0.03, life: 2.6, size: 0.05, grow: 0.07, color: '#8b93a5', a: 0.06 }) }
        if (past(TIMES.lamp)) sound.puff()
        if (past(TIMES.wake)) { speak('haze'); it.cut() }
        const t = scene1
        if (t < TIMES.sleep) lids(Math.min(t / 1.6, (TIMES.sleep - t) / 1.1))
        else if (t < TIMES.wake) lids(0)
        else if (t < TIMES.drowse) lids(t < TIMES.wake + 1.7 ? Math.max(0, Math.sin((t - TIMES.wake) / 1.7 * Math.PI)) * 0.4 : Math.min(0.72, (t - TIMES.wake - 1.7) * 0.45) - (Math.abs(t - TIMES.wake - 4.4) < 0.16 ? 0.72 : 0))
        else if (t < TIMES.rise) lids(0.72 * (1 - (t - TIMES.drowse) / 0.9))
        else { rise(); opened = 0; lids(0) }
      } else if (opened >= 0) {
        opened += dt
        lids(opened / OPEN)
        if (opened > OPEN) opened = -1
      }
      player.rig.axe.visible = steps.past('cold')
      if (parting >= 0) {
        parting += dt
        fire = Math.min(1, fire + dt / 1.6)
        const to = parting < PARTING.start || parting > PARTING.end ? '' : 'yard'
        if (to !== cutTo) { cutTo = to; indoors.away(!!to); it.cut() }
        if (parting > PARTING.end + 0.6) {
          parting = -1
          speak('parted')
        }
      } else fire = steps.warm ? 1 : 0
      if (choosingClothes && !player.busy && player.doing !== 'pickup') { if (!dressing.open) dressing.toggle(); choosingClothes = false; finish('cold'); speak('dressed') }
      if (steps.step === 'dark') {
        seenIn ||= indoors.inside
        if (seenIn && !indoors.inside && !indoors.passing) { thoughts.clear(); finish('dark'); speak('dark'); scatter() }
      }
      if (steps.step === 'look' && !indoors.inside) {
        const far = Math.hypot(player.pos.x - COTTAGE.x, player.pos.z - COTTAGE.z)
        if (torch.lit) walked += player.speed > 0.4 ? dt : 0
        if (far > FAR_ENOUGH && walked > 3 && torch.lit) { finish('look'); thoughts.clear(); speak('edge') }
        else if (far > FAR_ENOUGH && !torch.lit && !warned && !thoughts.busy) { warned = true; speak('noTorch') }
      }
      if (steps.step === 'evening') wasOut ||= !indoors.inside
      if (steps.step === 'evening' && wasOut && indoors.inside && !indoors.passing && !admired) { admired = true; thoughts.clear(); speak('shelf') }
      sill.update(dt, it.awake())
      shelf.tin.visible = steps.past('second')
      shelf.seeds.visible = steps.past('second')
      shelf.bundle.visible = steps.past('reeds')
      shelf.recipe.visible = steps.past('pot')
      const burn = this.lamp
      local(flame, 'nightstand')
      local(core, 'nightstand')
      ;(flame.material as THREE.SpriteMaterial).opacity = burn * 0.85
      ;(core.material as THREE.SpriteMaterial).opacity = burn
      flame.visible = core.visible = burn > 0
      const goal = GLOWS[steps.step] ?? ''
      const behind = toYard(it.eye().x, it.eye().z).z
      hint.visible = !!goal && !this.playing && indoors.inside && goal !== 'pegs' && (goal === 'door' ? behind < 1.6 : behind > -1.9)
      clothes.visible = indoors.inside && behind > -1.9
      coat?.shine(0.16 + Math.sin(time * 2.2) * 0.07)
      if (goal === 'door') hint.position.set(0.6, 1.2, 1.95)
      else if (goal === 'letter') hint.position.set(NOTE.x, NOTE.y + 0.15, NOTE.z)
      else if (goal === 'pillow') hint.position.set(PILLOW.x, PILLOW.y, PILLOW.z)
      else if (goal === 'fireplace') hint.position.copy(room.hearth()).add(at.set(0, 0.35, 0.3))
      else if (goal) local(hint, goal, 0.12)
      ;(hint.material as THREE.SpriteMaterial).opacity = 0.2 + Math.sin(time * 2.2) * 0.07
      if (steps.warm || steps.step === 'asleep' || this.playing) return
      if ((breath -= dt) < 0) {
        breath = COLD.breath
        const a = player.group.rotation.y, s = Math.sin(a), c = Math.cos(a), y = player.pos.y + 1.38
        for (let i = 0; i < 4; i++) sparks.add(player.pos.x + s * 0.24, y, player.pos.z + c * 0.24, { v: [s * 0.24, 0.09, c * 0.24], spread: 0.05, life: 1.5, size: 0.09, grow: 0.17, color: '#93a6c4', a: 0.08 })
      }
      if (player.speed < 0.1 && !player.doing && !dressing.open) { if ((shiver -= dt) < 0) { shiver = COLD.shiver; player.act('shiver') } }
      else shiver = Math.max(shiver, 3)
    },
    pose(dt: number) {
      if (steps.step !== 'asleep' || (scene1 < 0 && fly < 0)) return false
      player.group.visible = scene1 < TIMES.sleep + 0.5
      lie()
      player.rig.settle(dt)
      return true
    },
    awake() { player.group.visible = true },
    frame(toEye: THREE.Vector3, toAim: THREE.Vector3) {
      if (fly >= 0) {
        film('flight', THREE.MathUtils.smootherstep(fly, 0, FLY.long), toEye, toAim, false)
      } else if (resting >= 0 && cutTo) {
        film('sunrise', THREE.MathUtils.clamp((resting - REST.dawn) / (REST.up - REST.dawn), 0, 1), toEye, toAim)
      } else if (parting >= 0 || resting >= 0) {
        if (cutTo) {
          film('parting', THREE.MathUtils.clamp((parting - PARTING.start) / (PARTING.end - PARTING.start), 0, 1), toEye, toAim)
        } else {
          const a = fromYard(0.5, 1.5), f = fromYard(-1.55, -1.3)
          toEye.set(a.x, 1.75, a.z)
          toAim.set(f.x, 0.75, f.z)
        }
      } else if (scene1 < TIMES.sleep + 0.5) {
        const k = THREE.MathUtils.smoothstep(scene1, 0, TIMES.sleep), a = fromYard(THREE.MathUtils.lerp(-0.7, 0.35, k), THREE.MathUtils.lerp(0.95, 0.25, k)), b = fromYard(2.45, -1.02)
        toEye.set(a.x, THREE.MathUtils.lerp(1.7, 1.42, k), a.z)
        toAim.set(b.x, 0.8, b.z)
      } else {
        const sway = Math.sin(scene1 * 0.7) * 0.12, a = fromYard(2.45, -1.45), b = fromYard(-1.2 + sway, 0.1 + sway)
        toEye.set(a.x, 1.08, a.z)
        toAim.set(b.x, 1.45 + Math.sin(scene1 * 0.5) * 0.1, b.z)
      }
    },
  }
}
export type Opening = ReturnType<typeof makeOpening>
export { type Step }
