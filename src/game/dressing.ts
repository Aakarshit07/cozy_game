import * as THREE from 'three'
import type { Dye } from '../../engine/wardrobe/index.ts'
import { height } from '../world/terrain'
import type { Circle } from '../world/plants'
import { wardrobe } from './clothes'
import type { Player } from './player'
import { save } from './save'

type Flat = { x: number; z: number }
/** What the camera needs to know about the world to find a clear view. */
type Sight = {
  spin: number; move: number; yaw: number; sun: THREE.DirectionalLight; solids: Circle[]; fences: { from: Flat; to: Flat }[]
  clearView: (from: THREE.Vector3, out: THREE.Vector3, far: number) => number
}
/** Slots that are best seen from close by. */
const CLOSE = new Set(['hat', 'hair', 'skin', 'neck'])

/** The clothes screen: remembers the outfit, shows the choices, and frames the character while they are made. */
export function makeDressing(player: Player, panel: HTMLElement, button: HTMLButtonElement) {
  wardrobe.restore(save.section('wardrobe', () => wardrobe.toJSON()))
  player.rig.dress(wardrobe.look())

  // ── the panel ─────────────────────────────────────────────────
  let slot = 'hat', part = 0, open = false, whole = false, before: Element | null = null
  panel.innerHTML = `<div class="choices"><div class="slots" role="radiogroup" aria-label="What to change"></div>
    <div class="pieces" role="radiogroup"></div>
    <div class="colours"><div class="parts" role="radiogroup" aria-label="Which part to colour"></div><div class="dyes" role="radiogroup" aria-label="Colour"></div><p class="dye"></p></div></div>
    <p class="note" aria-live="polite"></p>
    <div class="ends"><button class="surprise">Surprise me</button><button class="done">Done</button></div>`
  const find = <T extends HTMLElement>(q: string) => panel.querySelector<T>(q)!
  const slots = find('.slots'), pieces = find('.pieces'), parts = find('.parts'), dyes = find('.dyes'), dye = find('.dye'), note = find('.note')
  type Choice = { value: string; name: string; color?: string }
  /** Fills a group with radio buttons, but only when the choices differ, so focus stays where it is. */
  function fill(group: HTMLElement, choices: Choice[], chosen: string, pick: (v: string) => void) {
    const key = JSON.stringify(choices)
    if (group.dataset.key !== key) {
      group.dataset.key = key
      group.replaceChildren(...choices.map(({ value, name, color }) => {
        const label = document.createElement('label'), radio = document.createElement('input'), face = document.createElement('span')
        radio.type = 'radio'
        radio.name = group.className
        radio.value = value
        if (color) { face.style.background = color; radio.setAttribute('aria-label', name); label.title = name } else face.textContent = name
        radio.onchange = () => pick(value)
        label.append(radio, face)
        return label
      }))
    }
    for (const r of group.querySelectorAll('input')) r.checked = r.value === chosen
    group.hidden = choices.length < 2
  }
  const pieceName = (id: string) => wardrobe.piece(id)!.name.toLowerCase()
  function say(text: string) { if (note.textContent !== text) note.textContent = text }
  function render() {
    const def = wardrobe.slots.find((s) => s.id === slot)!, worn = wardrobe.outfit()[slot], hider = wardrobe.hiddenBy(slot)
    fill(slots, wardrobe.slots.map((s) => ({ value: s.id, name: s.name })), slot, (v) => {
      slot = v
      part = 0
      whole = false
      say('')
      render()
      slots.querySelector('input:checked')!.parentElement!.scrollIntoView({ block: 'nearest', inline: 'center' })
    })
    pieces.setAttribute('aria-label', def.name)
    // a piece that is out of sight is not marked as chosen, so choosing it again brings it out
    fill(pieces, [...(def.optional ? [{ value: '', name: 'None' }] : []), ...wardrobe.choices(slot).map((p) => ({ value: p.id, name: p.name }))], hider ? '-' : worn?.piece ?? '', (v) => {
      part = 0
      say('')
      const { removed } = v ? wardrobe.wear(v) : (wardrobe.remove(slot), { removed: [] })
      if (removed.length) say(`The ${removed.map(pieceName).join(' and the ')} came off to make room.`)
      else if (v) {
        const under = wardrobe.slots.find((s) => wardrobe.hiddenBy(s.id) === slot)
        if (under) say(`The ${pieceName(wardrobe.outfit()[under.id].piece)} is underneath.`)
      }
      render()
    })
    const names = (worn && wardrobe.piece(worn.piece)!.parts) ?? []
    fill(parts, names.map((name, i) => ({ value: String(i), name })), String(part), (v) => { part = Number(v); render() })
    const list = worn ? wardrobe.dyes(slot) : []
    fill(dyes, list.map((d: Dye) => ({ value: d.id, name: d.name, color: d.color })), worn?.dyes[part] ?? '', (v) => { wardrobe.recolour(slot, v, part); render() })
    dye.textContent = list.find((d) => d.id === worn?.dyes[part])?.name ?? ''
    if (hider) say(`The ${pieceName(worn.piece)} is under the ${pieceName(wardrobe.outfit()[hider].piece)}.`)
  }
  wardrobe.onChange(() => {
    player.rig.dress(wardrobe.look())
    save.flush()
  })
  find('.surprise').onclick = () => {
    part = 0
    whole = true // step back to see all of it
    wardrobe.wearAll(wardrobe.random((Math.random() * 2 ** 31) | 0, { keep: ['hair', 'skin'] }))
    say('')
    render()
  }
  // the game listens for these keys too; inside the panel they belong to the panel
  panel.addEventListener('keydown', (e) => { if (/^(Arrow|Space|Enter|KeyE)/.test(e.code)) e.stopPropagation() })

  // ── opening, closing and the view ─────────────────────────────
  let turn = 0, view: number | null = null, area = { x: 0, y: 0, w: 1, h: 1 }
  /** The part of the window the panel leaves free. */
  function measure() {
    const r = panel.getBoundingClientRect(), top = 56
    const below = r.width > innerWidth * 0.8
    area = below ? { x: 0, y: top, w: innerWidth, h: Math.max(80, r.top - top) } : { x: 0, y: 0, w: r.left, h: innerHeight }
  }
  addEventListener('resize', () => { if (open) measure() })
  function toggle(show = !open) {
    if (show === open || (show && button.disabled)) return
    open = show
    panel.hidden = !show
    button.setAttribute('aria-expanded', String(show))
    if (show) {
      before = document.activeElement
      turn = 0.45
      whole = false
      view = null
      say('')
      render()
      measure()
      slots.querySelector<HTMLInputElement>('input:checked')!.focus({ preventScroll: true })
    } else {
      save.flush()
      if (before instanceof HTMLElement) before.focus()
    }
  }
  button.onclick = () => toggle()
  button.setAttribute('aria-expanded', 'false')
  find('.done').onclick = () => toggle(false)

  const out = new THREE.Vector3(), right = new THREE.Vector3(), centre = new THREE.Vector3()
  const facing = (yaw: number, pitch: number) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  /** The direction nearest to where the camera already is that is open, and better still, with the sun on the face. */
  function findView(s: Sight, far: number) {
    const sun = Math.atan2(s.sun.position.x - s.sun.target.position.x, s.sun.position.z - s.sun.target.position.z)
    let best = s.yaw, most = -Infinity
    for (let k = -8; k < 8; k++) {
      const yaw = s.yaw + (k * Math.PI) / 8, dir = facing(yaw, 0.14)
      let room = s.clearView(centre, dir, far)
      for (let d = 0.4; d < room; d += 0.3) {
        const x = centre.x + dir.x * d, z = centre.z + dir.z * d
        if (height(x, z) > centre.y + dir.y * d - 0.3 || s.solids.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.4)) room = d
      }
      const across = (a: Flat, b: Flat, p: Flat) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
      const end = { x: centre.x + dir.x * far, z: centre.z + dir.z * far }
      const fenced = s.fences.some(({ from, to }) => across(centre, end, from) * across(centre, end, to) < 0 && across(from, to, centre) * across(from, to, end) < 0)
      const score = (room / far) * 4 - (fenced ? 1.3 : 0) - Math.abs(k) * 0.07 + Math.cos(yaw - sun) * 0.45
      if (score > most) { most = score; best = yaw }
    }
    return best
  }

  return {
    wardrobe,
    get open() { return open },
    toggle: () => toggle(),
    close: () => toggle(false),
    /** Every frame: whether the screen may be open right now. Its light on the character comes and goes gently. */
    allow(ok: boolean, dt: number) {
      if (button.disabled === ok) button.disabled = !ok
      if (!ok && open) toggle(false)
      const { show } = player.rig, to = Number(open)
      show.value = Math.abs(to - show.value) < 0.004 ? to : show.value + (to - show.value) * (1 - Math.exp(-dt * 4))
    },
    /** Places the camera so the character stands in the space beside the panel, and turns them to face it. */
    frame(dt: number, camera: THREE.PerspectiveCamera, eye: THREE.Vector3, aim: THREE.Vector3, s: Sight) {
      const close = !whole && CLOSE.has(slot), tall = close ? 1.0 : 2.05, broad = close ? 0.85 : 1.35
      const tan = Math.tan((camera.fov * Math.PI) / 360), share = area.h / innerHeight
      const far = Math.max(tall / share, broad / ((area.w / innerWidth) * camera.aspect)) / (2 * tan)
      centre.copy(player.pos).setY(player.pos.y + (close ? 1.34 : 0.9))
      view ??= findView(s, 4)
      turn += s.spin + s.move * dt * 2.6
      player.face(player.pos.x + Math.sin(view + turn), player.pos.z + Math.cos(view + turn))
      facing(view, area.w < innerWidth ? 0.1 : 0.24)
      // move sideways and down, so the middle of the free space is where the character stands
      const seen = 2 * far * tan, x = ((area.x + area.w / 2) / innerWidth - 0.5) * seen * camera.aspect, y = (0.5 - (area.y + area.h / 2) / innerHeight) * seen
      aim.copy(centre).addScaledVector(right.set(Math.cos(view), 0, -Math.sin(view)), -x)
      aim.y -= y
      eye.copy(aim).addScaledVector(out, far)
      eye.y = Math.max(eye.y, height(eye.x, eye.z) + 0.35)
    },
  }
}
