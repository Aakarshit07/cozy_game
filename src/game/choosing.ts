import * as THREE from 'three'
import { ground, height } from '../world/terrain'
import { wardrobe } from './clothes'
import { LOOKS, wearLook, type Person } from './people'
import { Player } from './player'
import { save } from './save'

const NAME_LENGTH = 16
const SPOT = { x: 1.5, z: 12, yaw: 0.88, apart: 0.62 }
export const POCKET = { x: SPOT.x, z: SPOT.z, r: 15 }
const PEOPLE: { id: Person; label: string; side: -1 | 1 }[] = [{ id: 'sister', label: 'Sister', side: -1 }, { id: 'brother', label: 'Brother', side: 1 }]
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
  const right = { x: Math.cos(SPOT.yaw), z: -Math.sin(SPOT.yaw) }, front = { x: Math.sin(SPOT.yaw), z: Math.cos(SPOT.yaw) }
  const figures = PEOPLE.map((p) => {
    const it = new Player(calm)
    it.rig.dress(wardrobe.look(LOOKS[p.id]))
    it.place(SPOT.x + right.x * p.side * SPOT.apart, SPOT.z + right.z * p.side * SPOT.apart, SPOT.yaw)
    scene.add(it.group)
    return { ...p, it }
  })
  player.group.visible = false

  panel.innerHTML = `<h2 id="who">Who will you be?</h2><div class="people" role="radiogroup" aria-labelledby="who">${PEOPLE.map((p) => `<label><input type="radio" name="person" value="${p.id}" required><span>${p.label}</span></label>`).join('')}</div>
    <label class="name">Name<input name="name" type="text" maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><button disabled>Begin</button>`
  const radios = [...panel.querySelectorAll<HTMLInputElement>('input[type=radio]')], name = panel.querySelector<HTMLInputElement>('input[type=text]')!, begin = panel.querySelector('button')!
  let picked: (typeof figures)[number] | undefined, lean = 0
  function pick(id: string) {
    picked = figures.find((f) => f.id === id)
    for (const r of radios) r.checked = r.value === id
    begin.disabled = !picked
  }
  for (const r of radios) r.onchange = () => pick(r.value)
  for (const type of ['keydown', 'keyup'] as const) panel.addEventListener(type, (e) => e.stopPropagation())
  panel.onsubmit = (e) => {
    e.preventDefault()
    if (!picked) return
    who = { person: picked.id, name: tidy(name.value) }
    wearLook(picked.id)
    player.place(picked.it.pos.x, picked.it.pos.z, SPOT.yaw)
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
      radios[0].focus({ preventScroll: true })
    },
    pickAt(x: number) { pick(figures[x < innerWidth / 2 ? 0 : 1].id) },
    update(dt: number, time: number, camera: THREE.Camera) {
      for (const f of figures) {
        const other = figures.find((o) => o !== f)!
        f.it.interest = !picked || picked === f ? camera.position : { x: other.it.pos.x, z: other.it.pos.z, y: other.it.pos.y + 1.4 }
        f.it.update(dt, time + (f.side + 1) * 1.7, STILL, 0, false, [])
      }
      lean += ((picked?.side ?? 0) - lean) * (1 - Math.exp(-dt * 4))
    },
    frame(camera: THREE.PerspectiveCamera, eye: THREE.Vector3, aim: THREE.Vector3) {
      const top = innerHeight * 0.06, clear = Math.max(innerHeight * 0.3, panel.getBoundingClientRect().top - top), tan = Math.tan((camera.fov * Math.PI) / 360)
      const far = Math.max((2.15 * innerHeight) / clear, 2.3 / camera.aspect) / (2 * tan), seen = 2 * far * tan
      const middle = ground(SPOT.x, SPOT.z) + 0.9, drop = (0.5 - (top + clear / 2) / innerHeight) * seen
      aim.set(SPOT.x + right.x * lean * 0.12, middle - drop, SPOT.z + right.z * lean * 0.12)
      eye.set(aim.x + front.x * far, aim.y + 0.25, aim.z + front.z * far)
      eye.y = Math.max(eye.y, height(eye.x, eye.z) + 0.35)
    },
  }
}
