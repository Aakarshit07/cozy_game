import * as THREE from 'three'
import type { Outfit } from '../../../engine/wardrobe/index.ts'
import gathering from '../../assets/gathering.jpg'
import { mesh } from '../../world/bits'
import { glow } from '../../world/buildings'
import { COTTAGE, fromYard, height, toYard } from '../../world/terrain'
import type { Sound } from '../audio'
import { wardrobe } from '../clothes'
import type { makeDressing } from '../dressing'
import type { makeIndoors } from '../indoors'
import type { Particles } from '../particles'
import { LOOKS, type Person } from '../people'
import type { Player } from '../player'
import { save } from '../save'
import { createSteps, type Step } from './steps'
import { makeThoughts } from './thoughts'

export const DARK_HOUR = 0.06, LATEST = 0.1
export const LEASH = { x: COTTAGE.x, z: COTTAGE.z, r: 12.5 }
export const CLEARING = { from: -5, to: 10.5, lamp: 7.5 }
const TIMES = { lamp: 5.4, out: 1.5, sleep: 9.4, wake: 10.4, drowse: 17.6, rise: 19.2 }, OPEN = 1.4
const PARTING = { start: 1.9, open: 2.3, grow: 5.2, end: 9 }
const BED = { head: [2.6, 0.83], lean: 0.45 }, BEDSIDE = { x: 0.95, z: -0.42, yaw: 0.35 }
const WOOD = [[-1.5, 4.7, 0.4], [-3.1, 5.3, 1.2], [-4.9, 3.6, -0.5]]
const NEAR = { pegs: 1.95, picture: 1.7, fireplace: 1.75 }
const COLD = { breath: 2.7, shiver: 8 }
const NIGHTWEAR: Outfit = { top: { piece: 'tunic', dyes: ['cream'] }, bottom: { piece: 'loose-trousers', dyes: ['linen'] }, feet: { piece: 'clogs', dyes: ['walnut', 'cream'] } }

const LINES = {
  haze: ['Where am I?', 'I can’t remember anything.'],
  cold: ['It’s so cold in here.'],
  coat: ['I can’t go out like this. I’d freeze.'],
  dressed: ['That’s better. Now, what is it like outside?'],
  dark: ['It’s so dark. And this mist, I can’t see a thing.', 'How about I start a fire? There must be some wood left over.'],
  gathered: ['That should be enough. The fireplace is inside.'],
  needsWood: ['I need some wood first.'],
  parted: ['The mist moved away from the fire.', 'There’s a picture on the wall. I can see it now.'],
  picture: ['Everyone used to gather around that big fire.', 'If this little fire cleared the house, a bigger one could clear the whole valley.'],
}

type Parts = {
  player: Player; indoors: ReturnType<typeof makeIndoors>; dressing: ReturnType<typeof makeDressing>
  sound: Sound; sparks: Particles; ui: { thought: HTMLElement; lids: HTMLElement; skip: HTMLButtonElement; photo: HTMLElement; view: HTMLElement }
  person: () => Person; newcomer: boolean; calm: boolean; from?: string
  drop: (x: number, z: number, turn: number) => void; turn: (yaw: number, pitch: number) => void
  cut: () => void; eye: () => THREE.Vector3
}

function garment(look: Outfit) {
  const paint = wardrobe.look(look).find((l) => l.slot === 'outer') ?? wardrobe.look(look).find((l) => l.slot === 'top')!, [main, trim] = paint.colors
  const g = new THREE.Group(), cloth = new THREE.MeshLambertMaterial({ color: main, emissive: main, emissiveIntensity: 0.35, side: THREE.DoubleSide }), edge = new THREE.MeshLambertMaterial({ color: trim ?? main, emissive: trim ?? main, emissiveIntensity: 0.3 })
  const rows = [[0, 0.05, 0.035], [-0.05, 0.13, 0.05], [-0.1, 0.185, 0.062], [-0.3, 0.175, 0.07], [-0.5, 0.2, 0.078], [-0.72, 0.25, 0.085]], sides = 28, pos: number[] = [], idx: number[] = []
  rows.forEach(([y, w, d], k) => { for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2, fold = 1 + Math.sin(a * 7 + 0.6) * 0.09 * (k / rows.length); pos.push(Math.cos(a) * w * fold, y, Math.sin(a) * d * fold) } })
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < sides; i++) { const a = k * (sides + 1) + i, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  shape.setIndex(idx)
  shape.computeVertexNormals()
  g.add(mesh(shape, cloth))
  for (const s of [-1, 1]) {
    const sleeve = mesh(new THREE.CapsuleGeometry(0.045, 0.36, 4, 10), cloth, s * 0.215, -0.3, 0.015)
    sleeve.rotation.z = s * 0.13
    g.add(sleeve, mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.05, 12), edge, s * 0.245, -0.51, 0.015))
  }
  g.add(mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 18).rotateX(Math.PI / 2).scale(1.15, 1, 0.75), edge, 0, -0.02, 0.012))
  return g
}

export function makeOpening(it: Parts) {
  const { player, indoors, dressing, sound, sparks, ui } = it, { room } = indoors
  const steps = createSteps(it.from ? { step: it.from } : save.section('opening', () => steps), it.newcomer), thoughts = makeThoughts(ui.thought)
  const at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), basis = new THREE.Matrix4(), lean = new THREE.Quaternion(), home = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), COTTAGE.turn)
  const flame = glow('#ffc76a', 0.34, 0), core = glow('#fff1c4', 0.1, 0), hint = glow('#ffd08a', 1, 0), clothes = new THREE.Group()
  let scene1 = -1, parting = -1, opened = -1, fire = steps.warm ? 1 : 0, breath = 1, shiver = 3, choosingClothes = false, looking = false, seenIn = false, cutTo = '', lidsAt = -1, told = steps.past('dark')
  room.group.add(flame, core, hint, clothes)
  const spot = (name: string, dx = 0, dy = 0, dz = 0) => room.group.localToWorld(at.copy(room.spot(name)).add(new THREE.Vector3(dx, dy, dz)))
  const local = (o: THREE.Object3D, name: string, dz = 0) => o.position.copy(room.spot(name)).setZ(room.spot(name).z + dz)

  function hang() {
    clothes.clear()
    if (steps.past('cold')) return
    const g = garment(LOOKS[it.person()])
    local(g, 'pegs', 0.02)
    clothes.add(g)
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
    if (steps.step !== 'asleep') return
    finish('asleep')
    thoughts.clear()
    standUp()
    it.cut()
    thoughts.think(...LINES.cold)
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
  function openPicture() {
    looking = true
    ui.photo.hidden = false
    sound.pickup()
    ui.photo.querySelector('button')!.focus({ preventScroll: true })
  }
  function closePicture() {
    if (!looking) return
    looking = false
    ui.photo.hidden = true
    ui.view.focus()
    if (steps.step !== 'photo') return
    finish('photo')
    thoughts.think(...LINES.picture)
  }
  ui.photo.querySelector('img')!.src = gathering
  ui.photo.querySelector('button')!.onclick = closePicture
  ui.photo.onclick = (e) => { if (e.target === ui.photo) closePicture() }
  ui.skip.onclick = () => rise()
  const near = (name: string, reach: number) => {
    const p = toYard(player.pos.x, player.pos.z), s = name === 'fireplace' ? room.hearth() : room.spot(name)
    return Math.hypot(p.x - s.x, p.z - s.z) < reach
  }
  hang()

  return {
    steps, thoughts, closePicture,
    get fire() { return fire },
    get playing() { return scene1 >= 0 || parting >= 0 },
    get outside() { return parting >= 0 && cutTo === 'yard' },
    get looking() { return looking },
    get lamp() { return scene1 >= 0 ? this.flicker() : 0 },
    flicker() {
      const dying = THREE.MathUtils.clamp((scene1 - TIMES.lamp) / TIMES.out, 0, 1)
      if (dying >= 1) return 0
      return (1 - dying) ** 1.5 * (1 + Math.sin(scene1 * 11) * 0.05 + Math.sin(scene1 * 23 + 1) * 0.04 + dying * Math.sin(scene1 * 31) * 0.5)
    },
    begin() {
      if (steps.done) return
      hang()
      if (steps.step === 'asleep') {
        wardrobe.wearAll({ hair: LOOKS[it.person()].hair, skin: LOOKS[it.person()].skin, ...NIGHTWEAR })
        scene1 = 0
        ui.skip.hidden = false
        lids(0)
        lie()
        save.flush()
      } else if (steps.inside) standUp()
      else {
        const w = fromYard(0.6, 4.6)
        player.place(w.x, w.z, COTTAGE.turn)
        it.turn(COTTAGE.turn + Math.PI, 0.35)
        if (steps.step === 'wood') scatter()
        player.carry(steps.got)
      }
    },
    use() { if (looking) closePicture(); else if (scene1 >= TIMES.wake) thoughts.next() },
    blocks() { return steps.step === 'cold' },
    action(): { label: string; run: () => void } | null {
      if (steps.done && !indoors.inside) return null
      if (!indoors.inside) return null
      if (steps.step === 'cold' && near('pegs', NEAR.pegs)) return { label: 'Put on warm clothes', run: dress }
      if (steps.past('home') && near('picture', NEAR.picture)) return { label: 'Look at the picture', run: openPicture }
      if (steps.step === 'home' && near('fireplace', NEAR.fireplace)) return { label: 'Light the fire', run: kindle }
      if (!steps.past('home') && steps.past('cold') && near('fireplace', NEAR.fireplace)) return { label: 'Look at the fireplace', run: () => thoughts.think(...LINES.needsWood) }
      return null
    },
    tooCold() { if (!thoughts.busy) thoughts.think(...LINES.coat) },
    gather() {
      if (!steps.gather()) return
      player.carry(steps.got)
      if (steps.step === 'home') thoughts.think(...LINES.gathered)
      save.flush()
    },
    light(ease: (k: number) => number) {
      if (parting < 0) return null
      const k = THREE.MathUtils.clamp((parting - PARTING.open) / PARTING.grow, 0, 1)
      return { k, r: CLEARING.from + (CLEARING.to - CLEARING.from) * ease(k), wave: Math.sin(Math.min(1, k * 1.02) * Math.PI) * 0.26 }
    },
    update(dt: number, time: number) {
      thoughts.update(dt)
      if (scene1 >= 0) {
        const was = scene1
        scene1 += dt
        const past = (t: number) => was < t && scene1 >= t
        if (past(TIMES.lamp + TIMES.out)) for (let i = 0; i < 5; i++) { const s = spot('nightstand', 0, 0.12); sparks.add(s.x, s.y, s.z, { v: [0, 0.16, 0], spread: 0.03, life: 2.6, size: 0.05, grow: 0.07, color: '#8b93a5', a: 0.06 }) }
        if (past(TIMES.lamp)) sound.puff()
        if (past(TIMES.wake)) { thoughts.think(...LINES.haze); it.cut() }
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
          thoughts.think(...LINES.parted)
        }
      } else fire = steps.warm ? 1 : 0
      if (choosingClothes && !player.busy && player.doing !== 'pickup') { if (!dressing.open) dressing.toggle(); choosingClothes = false; finish('cold') }
      if (steps.step === 'dark') {
        if (indoors.inside && !dressing.open && !told) { told = true; thoughts.think(...LINES.dressed) }
        seenIn ||= indoors.inside
        if (seenIn && !indoors.inside && !indoors.passing) { thoughts.clear(); finish('dark'); thoughts.think(...LINES.dark); scatter() }
      }
      const burn = this.lamp
      local(flame, 'nightstand')
      local(core, 'nightstand')
      ;(flame.material as THREE.SpriteMaterial).opacity = burn * 0.85
      ;(core.material as THREE.SpriteMaterial).opacity = burn
      flame.visible = core.visible = burn > 0
      const goal = steps.step === 'cold' ? 'pegs' : steps.step === 'photo' && parting < 0 ? 'picture' : steps.step === 'home' ? 'fireplace' : steps.step === 'dark' ? 'door' : ''
      const behind = toYard(it.eye().x, it.eye().z).z
      hint.visible = !!goal && indoors.inside && (goal === 'door' ? behind < 1.6 : behind > -1.9)
      if (goal === 'door') hint.position.set(0.6, 1.2, 1.95)
      else if (goal === 'fireplace') hint.position.copy(room.hearth()).add(at.set(0, 0.35, 0.3))
      else if (goal) { local(hint, goal, goal === 'pegs' ? -0.03 : 0.12); if (goal === 'pegs') hint.position.y -= 0.35 }
      ;(hint.material as THREE.SpriteMaterial).opacity = 0.2 + Math.sin(time * 2.2) * 0.07
      if (steps.warm || steps.step === 'asleep' || this.playing) return
      if ((breath -= dt) < 0) {
        breath = COLD.breath
        const a = player.group.rotation.y, s = Math.sin(a), c = Math.cos(a), y = player.pos.y + 1.38
        for (let i = 0; i < 4; i++) sparks.add(player.pos.x + s * 0.24, y, player.pos.z + c * 0.24, { v: [s * 0.24, 0.09, c * 0.24], spread: 0.05, life: 1.5, size: 0.09, grow: 0.17, color: '#93a6c4', a: 0.05 })
      }
      if (player.speed < 0.1 && !player.doing && !dressing.open) { if ((shiver -= dt) < 0) { shiver = COLD.shiver; player.act('shiver') } }
      else shiver = Math.max(shiver, 3)
    },
    pose(dt: number) {
      if (steps.step !== 'asleep' || scene1 < 0) return false
      player.group.visible = scene1 < TIMES.sleep + 0.5
      lie()
      player.rig.settle(dt)
      return true
    },
    awake() { player.group.visible = true },
    frame(toEye: THREE.Vector3, toAim: THREE.Vector3) {
      if (parting >= 0) {
        if (cutTo) {
          const k = THREE.MathUtils.clamp((parting - PARTING.start) / (PARTING.end - PARTING.start), 0, 1), a = fromYard(4 + k * 1.5, 19 + k * 5)
          toEye.set(a.x, height(a.x, a.z) + 5.5 + k * 3.5, a.z)
          toAim.set(COTTAGE.x, 1.6, COTTAGE.z)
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
