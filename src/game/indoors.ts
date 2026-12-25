import * as THREE from 'three'
import { lambert, mist } from '../world/mist'
import type { makeCottage } from '../world/cottage'
import { makeInside } from '../world/house/inside'
import { COTTAGE_ROOM } from '../world/house/inside/room'
import { isInside, makePassage, makeWalk, type Way } from '../world/house/inside/walk'
import { homely } from '../world/house/paints'
import { doorstep, hang } from '../world/house/openings'
import type { Sky } from '../world/sky'
import { COTTAGE, fromYard, toYard } from '../world/terrain'
import type { Player } from './player'
import { alike, type makeStage } from './stage'

const DOOR = { name: 'door', near: 1.95, aside: 1.25, pull: 9, rest: 0.7 }
const VIEW = { pitch: 0.52, least: 0.02, most: 1.2, dist: 7.4, close: 4, far: 10, up: 1.05, lookUp: 1.85, nearer: 0.72, middle: 0.45 }
const FIRE = { color: '#ff9a4c', reach: 8, fade: 1.2, up: 0.55, out: 0.55, day: 3.2, night: 6.5 }
const SPILL = { x: -0.4, y: 1.7, z: 3.7, power: 11 }
const TORCH = { color: '#ffa552', power: 7, up: 0.55, reach: 12 }
const COZY = { ...fromYard(0.75, 1.75), y: 1.75, power: 0.75, lift: 1.3, fill: new THREE.Color('#ffcf9c') }
const MOON = { fill: 1.4, color: new THREE.Color('#8fb0e6') }
const LAMP = { color: '#ffb45e', power: 2.6, off: new THREE.Vector3(-0.15, 0.16, 0.05) }
const ROOM_LIGHT = { day: 1.5, night: 0.8, warm: new THREE.Color('#ffe2b8'), floor: new THREE.Color('#a9825c') }
const PANE = { day: 1.1, night: 0.55 }
const TEAR = { above: 0.4, steep: 0.42, near: 13 }
const DARK = { color: '#4a3527', lift: -0.2, around: 0.7 }
const VEIL = { from: 0.62, in: 220, hold: 110, out: 420 }, WHOLE = VEIL.in + VEIL.hold + VEIL.out
const SHADOW = { reach: 9, bias: -0.0002, normal: 0.03 }
const ENTERING = { aside: -0.15, dist: 8 }, LEAVING = { aside: 0.3, dist: 5 }

type Stage = ReturnType<typeof makeStage>
type Setting = {
  scene: THREE.Scene; scenery: Stage; cottage: ReturnType<typeof makeCottage>; player: Player; sky: Sky
  light: THREE.PointLight; hidden: THREE.Object3D[]; veil: HTMLElement; turn: (yaw: number, dist: number) => void
}

export function makeIndoors({ scene, scenery, cottage, player, sky, light, hidden, veil, turn }: Setting) {
  const { site } = cottage, room = makeInside(site, COTTAGE_ROOM, alike), walk = makeWalk(site.house, room.boxes)
  const passage = makePassage(walk, site.house, DOOR.name, swing), away = [cottage.group, ...hidden]
  const at = new THREE.Vector3(), hole = tearSpot(), dark = darkness()
  const { shadow } = sky.sun, usual = { reach: shadow.camera.right, bias: shadow.bias, normal: shadow.normalBias }
  let rest = 0, inside = false, aside = false, switched = false, veiled = false, full = false, roof = cottage.state('roof'), swinging = false, pitch = VIEW.pitch, dist = VIEW.dist
  const stay = new THREE.Group(), front = site.house.parts.find((p) => p.name === DOOR.name)!
  hang({ group: stay }, front, 0, 0).add(...doorstep(site.paints))
  stay.position.copy(cottage.group.position)
  stay.rotation.copy(cottage.group.rotation)
  stay.traverse((o) => { o.castShadow = false })
  stay.visible = false
  scene.add(stay)
  room.group.position.copy(cottage.group.position)
  room.group.rotation.copy(cottage.group.rotation)
  scene.add(room.group)
  const within = () => inside && !aside
  for (const l of [light, ...site.lamps]) scene.attach(l)
  light.color.set(FIRE.color)
  light.distance = FIRE.reach
  light.decay = FIRE.fade
  room.group.updateMatrixWorld(true)
  const byFire = room.group.localToWorld(room.hearth().clone().add(at.set(0, FIRE.up, FIRE.out)))
  light.position.copy(byFire)
  player.keep = (p) => {
    const local = toYard(p.x, p.z)
    walk.keep(local)
    const back = fromYard(local.x, local.z)
    p.x = back.x
    p.z = back.z
  }

  function tearSpot() {
    const { tear } = site.recipe
    if (!tear) return null
    const { y, out } = site.house.roof.at(tear.down)
    return new THREE.Vector3(tear.at, y, out)
  }
  function darkness() {
    const { recipe: { tear }, house: { roof: slope } } = site
    if (!tear) return null
    const { y, out } = slope.at(tear.down, DARK.lift), it = new THREE.Mesh(new THREE.PlaneGeometry(tear.wide * 2 + DARK.around, tear.tall * 2 + DARK.around), homely(lambert({ color: DARK.color })))
    it.position.set(tear.at, y, out)
    it.rotation.x = slope.slope - Math.PI / 2
    it.receiveShadow = true
    cottage.group.add(it)
    return it
  }
  function swing(state: 'open' | 'shut') {
    const from = cottage.section(DOOR.name).rotation.y
    cottage.set(DOOR.name, state)
    cottage.section(DOOR.name).userData.rest = cottage.section(DOOR.name).rotation.y
    cottage.section(DOOR.name).rotation.y = from
    swinging = true
  }
  function turnLeaf(dt: number) {
    const leaf = cottage.section(DOOR.name)
    if (swinging) {
      const rest = leaf.userData.rest as number
      leaf.rotation.y += (rest - leaf.rotation.y) * (1 - Math.exp(-DOOR.pull * dt))
      if (Math.abs(rest - leaf.rotation.y) < 0.01) {
        leaf.rotation.y = rest
        swinging = false
        scenery.shadows.refresh()
      }
    }
    for (const l of room.leaves()) l.rotation.y = leaf.rotation.y
  }
  function closerShadows(on: boolean) {
    const { shadow } = sky.sun, { camera } = shadow, reach = on ? SHADOW.reach : usual.reach
    Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    camera.updateProjectionMatrix()
    shadow.bias = on ? SHADOW.bias : usual.bias
    shadow.normalBias = on ? SHADOW.normal : usual.normal
    scenery.shadows.refresh()
  }
  function cross(now: boolean) {
    inside = now
    closerShadows(now)
    switched = true
    const { aside, dist: away } = now ? ENTERING : LEAVING
    turn(COTTAGE.turn + aside, away)
    if (now) { pitch = VIEW.pitch; dist = VIEW.dist }
  }
  function lower() {
    veiled = true
    veil.style.background = `#${mist.uMist.value.getHexString()}`
    veil.animate([{ opacity: 0 }, { opacity: 1, offset: VEIL.in / WHOLE }, { opacity: 1, offset: (VEIL.in + VEIL.hold) / WHOLE }, { opacity: 0 }], { duration: WHOLE, easing: 'ease-in-out' })
  }
  function towards({ x, z }: { x: number; z: number }) {
    const dx = x - player.pos.x, dz = z - player.pos.z, far = Math.hypot(dx, dz), yaw = player.group.rotation.y
    return far * (1.25 - (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (far + 0.01))
  }
  function throughTheRoof(camera: THREE.Vector3) {
    if (!hole || roof !== 'torn') return false
    room.group.worldToLocal(at.copy(camera)).sub(hole)
    full = at.y / at.length() > TEAR.steep
    return at.y > TEAR.above && at.z > 0 && at.length() < TEAR.near
  }
  function glimpse(camera: THREE.Vector3) {
    const ajar = swinging || cottage.state(DOOR.name) === 'open', peek = !within() && throughTheRoof(camera), show = within() || ajar || (peek && full)
    room.group.visible = show || peek
    if (dark) dark.visible = !room.group.visible && roof === 'torn'
    if (room.group.visible) room.look(camera, show)
    return show
  }

  return {
    get inside() { return inside },
    get passing() { return !!passage.now },
    room,
    hide(o: THREE.Object3D) { away.push(o) },
    set(p: number, d: number) { pitch = p; dist = d },
    away(on: boolean) { aside = on; closerShadows(!on); switched = true },
    switched() { const was = switched; switched = false; return was },
    action(cat: { x: number; z: number }) {
      if (passage.now || rest > 0) return null
      const p = toYard(player.pos.x, player.pos.z), { door } = passage.spots, far = Math.hypot(p.x - door.x, p.z - door.z)
      if (far > DOOR.near || Math.abs(p.x - door.x) > DOOR.aside) return null
      if (!inside && (p.z < door.z || towards(cat) < towards(fromYard(door.x, door.z)))) return null
      const to: Way = inside ? 'out' : 'in'
      return { label: inside ? 'Go out' : 'Go in', run: () => passage.start(to) }
    },
    lead(dt: number, dir: THREE.Vector3) {
      if (!passage.now) return null
      const p = toYard(player.pos.x, player.pos.z), was = { ...p }, go = passage.lead(dt, p)
      if (p.x !== was.x || p.z !== was.z) { const w = fromYard(p.x, p.z); player.place(w.x, w.z, player.group.rotation.y) }
      if (!passage.now) { veiled = false; rest = DOOR.rest }
      if (!veiled && passage.now?.step === 'through' && Math.abs(p.z - passage.spots.door.z) < VEIL.from) lower()
      if (!go) return null
      const a = fromYard(go.x, go.z), o = fromYard(0, 0)
      dir.set(a.x - o.x, 0, a.z - o.z)
      return go.amount
    },
    walked() {
      const now = isInside(site.house, toYard(player.pos.x, player.pos.z))
      if (now !== inside) cross(now)
    },
    frame(camera: THREE.PerspectiveCamera, eye: THREE.Vector3, aim: THREE.Vector3, yaw: number, input: { lookY: number; zoom: number }) {
      pitch = THREE.MathUtils.clamp(pitch + input.lookY, VIEW.least, VIEW.most)
      dist = THREE.MathUtils.clamp(dist * Math.exp(input.zoom), VIEW.close, VIEW.far)
      const c = 1 - VIEW.middle, down = THREE.MathUtils.smoothstep(pitch, VIEW.least, VIEW.pitch), far = dist * Math.max(1, 1.15 / camera.aspect) * THREE.MathUtils.lerp(VIEW.nearer, 1, down)
      aim.set(COTTAGE.x + (player.pos.x - COTTAGE.x) * c, THREE.MathUtils.lerp(VIEW.lookUp, VIEW.up, down), COTTAGE.z + (player.pos.z - COTTAGE.z) * c)
      eye.set(aim.x + Math.sin(yaw) * Math.cos(pitch) * far, aim.y + Math.sin(pitch) * far, aim.z + Math.cos(yaw) * Math.cos(pitch) * far)
    },
    update(dt: number, time: number, wake: number, camera: THREE.Vector3, fire = wake, lamp = 0, torch: { at: THREE.Vector3; flame: number } | null = null, cozy = false) {
      turnLeaf(dt)
      rest = Math.max(0, rest - dt)
      if (roof !== cottage.state('roof')) { roof = cottage.state('roof'); room.redraw() }
      const show = glimpse(camera)
      light.distance = !show && torch ? TORCH.reach : FIRE.reach
      if (!show) {
        const out = fromYard(SPILL.x, SPILL.z)
        light.position.set(out.x, SPILL.y, out.z)
        light.color.set(FIRE.color)
        light.intensity = fire * (1 - wake) * sky.night * SPILL.power
        if (torch) {
          light.position.copy(torch.at)
          light.position.y += TORCH.up
          light.color.set(TORCH.color)
          light.intensity = torch.flame * TORCH.power * (1 + Math.sin(time * 13) * 0.05 + Math.sin(time * 7.3) * 0.05)
        }
      }
      if (!room.group.visible) return
      const glow = room.burn(Math.max(fire, wake > 0.05 ? Math.min(1, wake * 2) : 0), time, sky.night)
      const lit = lamp > glow
      if (show && lit) light.position.copy(room.group.localToWorld(at.copy(room.spot('nightstand')).add(LAMP.off)))
      else if (show) light.position.copy(byFire)
      if (show && cozy) light.position.set(COZY.x, COZY.y, COZY.z)
      if (show) light.color.set(lit ? LAMP.color : FIRE.color)
      if (show) light.intensity = (lit ? lamp * LAMP.power : glow * THREE.MathUtils.lerp(FIRE.day, FIRE.night, sky.night) * (cozy ? COZY.power : 1))
      room.pane.emissive.copy(sky.fill.color).lerp(sky.sun.color, 0.3 * wake)
      room.pane.emissiveIntensity = THREE.MathUtils.lerp(PANE.day, PANE.night, sky.night) * (0.6 + 0.4 * wake)
      if (!within()) return
      for (const l of site.lamps) l.intensity = 0
      if (cozy) sky.fill.color.lerp(COZY.fill, 0.75)
      sky.fill.intensity *= (cozy ? COZY.lift : 1) * THREE.MathUtils.lerp(ROOM_LIGHT.day, ROOM_LIGHT.night, sky.night) * THREE.MathUtils.lerp(MOON.fill, 1, Math.max(wake, fire))
      sky.fill.color.lerp(MOON.color, 0.4 * (1 - Math.max(wake, fire)))
      sky.fill.color.lerp(ROOM_LIGHT.warm, 0.25 * wake)
      sky.fill.groundColor.lerp(ROOM_LIGHT.floor, 0.6 * wake)
    },
    draw(camera: THREE.Vector3, picture: () => void) {
      glimpse(camera)
      if (!within()) return picture()
      for (const o of away) o.visible = false
      scenery.shadows.unseen(away)
      stay.visible = true
      picture()
      stay.visible = false
      scenery.shadows.unseen([])
      for (const o of away) o.visible = true
    },
  }
}
