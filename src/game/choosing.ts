import * as THREE from 'three'
import { COTTAGE, fromYard, ground } from '../world/terrain'
import { wardrobe } from './clothes'
import { LOOKS, wearLook, type Person } from './people'
import { Player } from './player'
import { save } from './save'

const NAME_LENGTH = 16
const SPOT = { ...fromYard(-0.5, 0.35), yaw: COTTAGE.turn + 0.5 }
export const BY_FIRE = SPOT
const PEOPLE: { id: Person; label: string; about: string }[] = [
  { id: 'sister', label: 'Sister', about: 'A mage. Quick to shout, and quicker to help.' },
  { id: 'brother', label: 'Brother', about: 'A warrior. Kind, brave, and usually lost.' },
]
const STILL = new THREE.Vector3()

type Who = { person: Person; name: string }
const tidy = (name: unknown) => (typeof name === 'string' ? [...name.replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('') : '')
function read(raw: unknown): Who | null {
  const { person, name } = (raw ?? {}) as Partial<Who>
  return typeof person === 'string' && Object.hasOwn(LOOKS, person) ? { person, name: tidy(name) } : null
}

let who: Who | null = null
who = read(save.section('who', () => who))
export const chosen = () => who

export function makeChoosing(scene: THREE.Scene, player: Player, panel: HTMLFormElement, calm: boolean, done: () => void) {
  const figures = PEOPLE.map((p) => {
    const it = new Player(calm)
    it.rig.dress(wardrobe.look(LOOKS[p.id]))
    it.place(SPOT.x, SPOT.z, SPOT.yaw)
    it.rig.axe.visible = false
    scene.add(it.group)
    return { ...p, it }
  })
  player.group.visible = false

  panel.innerHTML = `<h2 id="who">Who will you be?</h2><div class="people" role="radiogroup" aria-labelledby="who">${PEOPLE.map((p) => `<label><input type="radio" name="person" value="${p.id}" required><span>${p.label}</span></label>`).join('')}</div>
    <p class="about" aria-live="polite"></p>
    <label class="name">Your name<input name="name" type="text" maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><button>Play</button>`
  const radios = [...panel.querySelectorAll<HTMLInputElement>('input[type=radio]')], name = panel.querySelector<HTMLInputElement>('input[type=text]')!, about = panel.querySelector('.about')!
  let picked = figures[0]
  function pick(id: string) {
    picked = figures.find((f) => f.id === id) ?? picked
    for (const r of radios) r.checked = r.value === picked.id
    for (const f of figures) f.it.group.visible = f === picked
    about.textContent = picked.about
  }
  pick(picked.id)
  for (const r of radios) r.onchange = () => pick(r.value)
  for (const type of ['keydown', 'keyup'] as const) panel.addEventListener(type, (e) => e.stopPropagation())
  panel.onsubmit = (e) => {
    e.preventDefault()
    who = { person: picked.id, name: tidy(name.value) }
    wearLook(picked.id)
    player.group.visible = true
    for (const { it } of figures) {
      scene.remove(it.group)
      it.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    }
    panel.hidden = true
    name.blur()
    save.flush()
    done()
  }

  return {
    open() {
      panel.hidden = false
      radios.find((r) => r.checked)!.focus({ preventScroll: true })
    },
    update(dt: number, time: number, camera: THREE.Camera) {
      picked.it.interest = camera.position
      picked.it.update(dt, time, STILL, 0, false, [])
    },
    frame(camera: THREE.PerspectiveCamera, eye: THREE.Vector3, aim: THREE.Vector3) {
      const box = panel.getBoundingClientRect(), beside = box.left > innerWidth * 0.35, wide = beside ? box.left : innerWidth, high = beside ? innerHeight : box.top
      const tan = Math.tan((camera.fov * Math.PI) / 360), far = Math.max((1.95 * innerHeight) / Math.max(high, 1), (1.25 * innerWidth) / Math.max(wide, 1) / camera.aspect) / (2 * tan), seen = 2 * far * tan
      const across = (0.5 - wide / 2 / innerWidth) * seen * camera.aspect, drop = (0.5 - high / 2 / innerHeight) * seen
      const right = { x: Math.cos(SPOT.yaw), z: -Math.sin(SPOT.yaw) }, front = { x: Math.sin(SPOT.yaw), z: Math.cos(SPOT.yaw) }
      aim.set(SPOT.x + right.x * across, ground(SPOT.x, SPOT.z) + 0.88 - drop, SPOT.z + right.z * across)
      eye.set(aim.x + front.x * far, aim.y + 0.22, aim.z + front.z * far)
    },
  }
}
