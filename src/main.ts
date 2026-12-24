import * as THREE from 'three'
import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya/latin-700.css'
import './style.css'
import { mist, lambert } from './world/mist'
import { COTTAGE, FAR_HEARTH, HEARTH, HEARTH_SOLIDS, PLAY, POND, WATER_Y, ground, height, wayPast, fromYard, makeTerrain, pathDistance } from './world/terrain'
import { Sky } from './world/sky'
import { makeGrass } from './world/grass'
import { makeLook } from './game/look'
import { makeStage } from './game/stage'
import { roofOf } from '../engine/kit/index.ts'
import { createGovernor, createPacer } from '../engine/perf/index.ts'
import { makeChoppable, makeFlowers, makeTrees, makeWaterside } from './world/plants'
import { GLOW, makeHearth } from './world/buildings'
import { makeCottage } from './world/cottage'
import { COTTAGE_RECIPE } from './world/house/recipe'
import { GATE, makeYard } from './world/yard'
import { makeBirds, makeCat } from './world/critters'
import { makePond } from './world/pond'
import { Player } from './game/player'
import { Input } from './game/input'
import { Sound } from './game/audio'
import { Particles } from './game/particles'
import { makeDressing } from './game/dressing'
import { makeFarm } from './game/farm'
import { POCKET, chosen, makeChoosing } from './game/choosing'
import { save } from './game/save'
import { makeSpeed } from './game/speed'
import { makeIndoors } from './game/indoors'
import { makeRepairs } from './game/repairs'

const DAY_SECONDS = 20 * 60
const WOOD_NEEDED = 4
const HITS = 3
const REGION_RADIUS = 88
const ASLEEP = mist.uR.value
const WAKE_SECONDS = 9
const VIEW_HOME = { x: 13.4, z: -23 }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view')
const debug = new URLSearchParams(import.meta.env.DEV ? location.search : '')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.debug.checkShaderErrors = import.meta.env.DEV
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 1.05
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(36, 1, 0.3, 600)

const sky = new Sky()
const cottage = makeCottage((from, to) => scenery.swap(from, to))
const yard = makeYard(cottage.lampGlass), cat = makeCat(), birds = makeBirds(), pond = makePond()
const hearth = makeHearth(HEARTH.x, HEARTH.z)
const farHearth = makeHearth(FAR_HEARTH.x, FAR_HEARTH.z)
farHearth.group.scale.setScalar(2.4)
const trees = makeTrees(), grass = makeGrass()
const chops = [makeChoppable(10.4, 1.5, 61), makeChoppable(4.2, -8.5, 62)]
const scenery = makeStage(renderer, scene, sky.sun)
scenery.still(sky.group, makeTerrain(), grass.group, makeFlowers(), makeWaterside(), trees.group, cottage.group, yard.group, hearth.group, farHearth.group)
scenery.moving(cat.group, new THREE.Sphere(new THREE.Vector3(cat.x, 0.5, cat.z), 1))
scenery.moving(birds.group)
scenery.loose(yard.can)
scene.add(pond.group, ...chops.map((c) => c.group))

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const player = new Player(calm)
scene.add(player.group)
const sparks = new Particles(500, true), dust = new Particles(300, false)
scene.add(sparks.points, dust.points)
const sound = new Sound(), farm = makeFarm(sound, dust, DAY_SECONDS, yard.can)
scene.add(farm.group)
pond.mirrors(scene, sky, trees)
const solids = [...trees.solids, ...yard.solids, ...HEARTH_SOLIDS]
const rails = [...yard.rails, ...farm.rails].map((l) => ({ r: 0.2, ...l, x: 0, z: 0 }))
const obstacles = [...solids, ...rails]
function slideRails() {
  for (const l of rails) {
    const dx = l.to.x - l.from.x, dz = l.to.z - l.from.z
    const t = THREE.MathUtils.clamp(((player.pos.x - l.from.x) * dx + (player.pos.z - l.from.z) * dz) / (dx * dx + dz * dz), 0, 1)
    l.x = l.from.x + dx * t
    l.z = l.from.z + dz * t
  }
}
const dressing = makeDressing(player, $('clothes'), $<HTMLButtonElement>('dress'))
const chopSolids = chops.map((c) => ({ x: c.x, z: c.z, r: 0.35, slip: false }))
obstacles.push(...chopSolids)

type Log = { mesh: THREE.Mesh; age: number; mends?: boolean }
const logs: Log[] = []
const logGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.8, 10).rotateZ(Math.PI / 2)
const logMat = lambert({ color: '#c9b48f' })

const input = new Input(canvas)
let stage: 'title' | 'choose' | 'play' | 'waking' = 'title'
let lit = false, wood = 0, laid = 0
let clock = 0.4
let skip = 0
let wake = 0, wakeTime = 0, told = false
let yaw = 0.3, pitch = 0.46, dist = 12, zoomTo = 12, zoomSpeed = 0, arm = 12, raised = 0, lift = 0.46, turned = 0.3, following = 0
const CAMERA = { close: 2.4, far: 22, low: -0.12, sky: -1.42, high: 1.15, zoom: 7, letOut: 3.5, pullIn: 14, climb: 9, descend: 5, turn: 14, settle: 0.8, steep: 1.42, spare: 0.02, feel: 0.75, feelers: 5, slope: 1.7 }

const goal = $('goal'), prompt = $<HTMLButtonElement>('prompt'), banner = $('banner')
function setGoal(text: string) {
  if (goal.textContent !== text) goal.textContent = text
  goal.classList.toggle('on', !!text)
}
let bannerOff = 0
const indoors = makeIndoors({
  scene, scenery, cottage, player, sky, light: farHearth.light, hidden: [dust.points], veil: $('veil'),
  turn: (to, far) => { yaw = to; pitch = 0.3; dist = zoomTo = arm = far; zoomSpeed = 0 },
})
function faceTowards(p: { x: number; z: number }) { yaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) }
function say(title: string, line: string, ms = 5500) {
  banner.querySelector('h2')!.textContent = title
  banner.querySelector('p')!.textContent = line
  banner.classList.add('on')
  clearTimeout(bannerOff)
  bannerOff = window.setTimeout(() => banner.classList.remove('on'), ms)
}
const repairs = makeRepairs({ cottage, scenery, messes: yard.messes, sound, dust, say, drop: (x, z, turn) => dropLog(x, z, turn, true) })
obstacles.push(...repairs.solids)
function currentGoal() {
  if (lit) return farm.started() ? repairs.goal() : 'Go home and tend the garden behind the cottage.'
  if (laid >= WOOD_NEEDED) return 'Light the Hearth.'
  if (wood + laid >= WOOD_NEEDED) return 'Carry the wood up the path to the old Hearth.'
  return `Gather wood from the pale trees by the path. ${wood + laid} of ${WOOD_NEEDED}`
}

type Action = { label: string; run: () => void; plot?: number }
function nearestAction(): Action | null {
  if (stage !== 'play' || dressing.open || player.busy) return null
  const door = indoors.action(cat), mend = lit && !door && !indoors.inside && !indoors.passing ? repairs.ready(player) : null
  if (door || indoors.inside || indoors.passing) return door
  for (const c of chops) if (!c.down && Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 2) {
    return { label: 'Chop', run: () => player.act('chop', c, () => hit(c)) }
  }
  if (!lit && Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) < 3.4) {
    if (laid >= WOOD_NEEDED) return { label: 'Light the Hearth', run: light }
    if (wood > 0) return { label: 'Lay the wood', run: lay }
  }
  if (mend) return mend
  if (Math.hypot(cat.x - player.pos.x, cat.z - player.pos.z) < 1.7) return { label: 'Pet the cat', run: () => { player.act('pet', cat); cat.pet(); sound.purr() } }
  return farm.action(player) ?? (lit ? repairs.action(player) : null)
}
let action: Action | null = null
const use = () => {
  const a = action
  action = null
  a?.run()
}
input.onUse = use
prompt.onclick = use

function hit(c: (typeof chops)[number]) {
  c.struck(player.pos)
  sound.chop()
  for (let i = 0; i < 9; i++) dust.add(c.x, player.pos.y + 0.8, c.z, { v: [0, 1.6, 0], spread: 1.4, life: 0.6, size: 0.1, g: 7, color: '#e9d3a4' })
  for (let i = 0; i < 6; i++) dust.add(c.x, player.pos.y + 3, c.z, { v: [0, -0.4, 0], spread: 0.8, life: 1.8, size: 0.07, g: 0.4, color: '#cfcaa6' })
  if (c.hits < HITS) return
  c.fell(player.pos)
  felled(chops.indexOf(c))
  sound.treeFall()
}

function felled(i: number) { chopSolids[i].r = 0; chopSolids[i].slip = true }

function follow(log: THREE.Mesh, dt: number) {
  const p = log.position, dx = player.pos.x - p.x, dz = player.pos.z - p.z, far = Math.hypot(dx, dz) || 1, go = Math.min(far, dt * Math.max(7, far * 1.5))
  p.set(p.x + (dx / far) * go, 0, p.z + (dz / far) * go)
  p.y = height(p.x, p.z) + 0.14
}
const paleLog = lambert({ color: '#ded5c4', emissive: '#d9c98e', emissiveIntensity: 0.3 }), logEnd = lambert({ color: '#dcae6c', emissive: '#c08a48', emissiveIntensity: 0.25 })
function dropLog(x: number, z: number, turn: number, mends = false) {
  const m = new THREE.Mesh(logGeo, [mends ? logMat : paleLog, logEnd, logEnd])
  m.position.set(x, height(x, z) + 0.14, z)
  m.rotation.y = turn
  m.castShadow = true
  scene.add(m)
  logs.push({ mesh: m, age: 0, mends })
}
function leafFall(c: (typeof chops)[number], count: number, up: number) {
  for (let i = 0; i < count; i++) {
    const d = 1.6 + Math.random() * 2.4, side = (Math.random() - 0.5) * 2.6, px = c.x + Math.sin(c.away) * d + Math.cos(c.away) * side, pz = c.z + Math.cos(c.away) * d - Math.sin(c.away) * side
    dust.add(px, height(px, pz) + 0.2 + Math.random() * 1.3, pz, { v: [0, up, 0], spread: 1, life: 1.3 + Math.random(), size: 0.055 + Math.random() * 0.04, g: 1.5, color: ['#b9b78c', '#cfcaa6', '#a3a878'][i % 3] })
  }
}
function treeEvent(c: (typeof chops)[number], what: ReturnType<(typeof chops)[number]['update']>) {
  if (what === 'land') { sound.thump(); leafFall(c, 34, 1.3) }
  if (what !== 'logs') return
  sound.place()
  for (let i = 0; i < WOOD_NEEDED / chops.length; i++) {
    const { x, z, turn } = c.log(i)
    dropLog(x, z, turn)
    for (let k = 0; k < 5; k++) dust.add(x, height(x, z) + 0.2, z, { v: [0, 0.6, 0], spread: 0.7, life: 0.7, size: 0.14, g: 1, color: '#e9d3a4' })
  }
}

function lay() {
  wood--
  const log = hearth.logs.children[laid++], left = wood
  player.act('lay', HEARTH, () => { player.carry(left); log.visible = true; sound.place() })
  save.flush()
}

function light() {
  player.act('light', HEARTH, wakeValley)
}

function wakeValley() {
  lit = true
  stage = 'waking'
  wakeTime = 0
  told = false
  sound.ignite()
  save.flush()
  for (let i = 0; i < 90; i++) sparks.add(HEARTH.x, hearth.y0 + 2.1, HEARTH.z, { v: [0, 3.4, 0], spread: 2, life: 2.4, size: 0.12, g: 0.6, color: '#ffae4a' })
}

function region(x: number, z: number, r: number) { mist.uC.value.set(x, z); mist.uR.value = r }
let choosing: ReturnType<typeof makeChoosing> | null = null
$('play').onclick = () => {
  $('title').classList.add('gone')
  sound.start()
  if (!choosing) return begin()
  stage = 'choose'
  region(POCKET.x, POCKET.z, POCKET.r)
  $('veil').classList.add('lift')
  choosing.open()
  moveCamera(0, 0, true)
}
canvas.addEventListener('click', (e) => { if (stage === 'choose') choosing!.pickAt(e.clientX) })
function chose() {
  choosing = null
  region(HEARTH.x, HEARTH.z, ASLEEP)
  $('veil').classList.replace('lift', 'lift-again')
  begin()
  moveCamera(0, 0, true)
}
function begin() {
  stage = 'play'
  const tree = chops.find((c) => !c.down)
  if (!lit && wood + laid < WOOD_NEEDED && tree) faceTowards(tree)
  else if (!lit) faceTowards(HEARTH)
  if (!lit) pitch = 0.3
  $('tools').hidden = false
  canvas.focus()
}
const mute = () => { $('mute').textContent = sound.toggle() ? 'Sound off' : 'Sound on' }
const skipAhead = () => { if (stage === 'play') skip = 0.125 }
$('mute').onclick = mute
$('time').onclick = skipAhead
input.onKey = (k) => {
  if (k === 'KeyM') mute()
  if (k === 'KeyT') skipAhead()
  if (k === 'KeyC') dressing.toggle()
  if (k === 'Escape') dressing.close()
  if (k === 'KeyP' && !$('tools').hidden) speed.toggle()
  if (!dressing.open) farm.key(k)
}

const flies = Array.from({ length: 90 }, () => {
  const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * PLAY.r
  return { x: PLAY.x + Math.cos(a) * d, z: PLAY.z + Math.sin(a) * d, p: Math.random() * 6.28 }
})
const flyGeo = new THREE.BufferGeometry()
flyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flies.length * 3), 3))
const flyMat = new THREE.PointsMaterial({ color: '#e9ff8a', map: GLOW, size: 0.42, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
const flyPoints = new THREE.Points(flyGeo, flyMat)
flyPoints.frustumCulled = false
scene.add(flyPoints)
indoors.hide(flyPoints)
indoors.hide(yard.lights)

const wing = new THREE.CircleGeometry(0.1, 10).scale(1, 0.75, 1).translate(0.09, 0, 0).rotateX(-Math.PI / 2)
const swarm = new THREE.Group()
const butterflies = Array.from({ length: 14 }, (_, i) => {
  const g = new THREE.Group(), m = lambert({ color: ['#ffd76a', '#ffffff', '#ff9d7a', '#9cc4ff'][i % 4], side: THREE.DoubleSide })
  const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m)
  g.add(l, r)
  swarm.add(g)
  const a = Math.random() * 6.28, d = 6 + Math.random() * 32
  return { g, l, r, x: PLAY.x + Math.cos(a) * d, z: PLAY.z + Math.sin(a) * d, p: i * 2.1 }
})
scenery.moving(swarm)
let nextPetal = 0, nextSmoke = 0, nextEmber = 0, nextWisp = 0

function ambient(time: number) {
  const pos = flyGeo.attributes.position as THREE.BufferAttribute
  flies.forEach((f, i) => {
    const x = f.x + Math.sin(time * 0.4 + f.p) * 1.6, z = f.z + Math.cos(time * 0.33 + f.p * 2) * 1.6
    pos.setXYZ(i, x, Math.max(height(x, z), WATER_Y) + 0.8 + Math.sin(time * 0.7 + f.p * 3) * 0.5, z)
  })
  pos.needsUpdate = true
  flyMat.opacity = sky.night * wake * (0.75 + Math.sin(time * 2) * 0.2)
  const day = wake > 0.8 && sky.night < 0.4
  swarm.visible = day
  if (day) for (const b of butterflies) {
    const x = b.x + Math.sin(time * 0.35 + b.p) * 3.5, z = b.z + Math.cos(time * 0.28 + b.p * 1.7) * 3.5
    b.g.position.set(x, Math.max(height(x, z), -0.6) + 0.9 + Math.sin(time * 1.6 + b.p) * 0.3, z)
    b.g.rotation.y = time * 0.35 + b.p
    b.r.rotation.z = 0.3 + Math.abs(Math.sin(time * 11 + b.p)) * 1.1
    b.l.rotation.z = Math.PI - b.r.rotation.z
  }
  if (wake > 0.8 && sky.night < 0.6 && time > nextPetal) {
    const p = fromYard(GATE.x + (Math.random() - 0.5) * 2, GATE.z)
    dust.add(p.x, 2.7, p.z, { v: [0.5, -0.42, 0.25], spread: 0.25, life: 6, size: 0.13, color: Math.random() < 0.5 ? '#f9b9c4' : '#fff0e6' })
    const a = Math.random() * 6.28, d = 4 + Math.random() * 11
    dust.add(player.pos.x + Math.cos(a) * d, player.pos.y + 4.5, player.pos.z + Math.sin(a) * d, { v: [0.6, -0.6, 0.2], spread: 0.35, life: 7, size: 0.13, color: Math.random() < 0.6 ? '#b9c65a' : '#f0c862' })
    nextPetal = time + 0.55
  }
  if (wake > 0.7 && time > nextSmoke) {
    const c = cottage.chimney
    dust.add(c.x, c.y, c.z, { v: [0.25, 0.75, 0.1], spread: 0.1, life: 5, size: 0.5, grow: 0.42, color: sky.night > 0.5 ? '#76819a' : '#f3ece0', a: 0.38 })
    nextSmoke = time + 0.32
  }
  if (lit && time > nextEmber) {
    const burst = Math.random() < 0.06 ? 7 : 1
    for (let i = 0; i < burst; i++) sparks.add(HEARTH.x + (Math.random() - 0.5) * 0.9, hearth.y0 + 2.2, HEARTH.z + (Math.random() - 0.5) * 0.9, { v: [0.15, 1.2, 0], spread: burst > 1 ? 0.8 : 0.4, life: 2.2, size: 0.05 + Math.random() * 0.04, g: 0.1, color: Math.random() < 0.4 ? '#ffd27a' : '#ff8a30' })
    nextEmber = time + 0.12
  }
  if (lit && time > nextWisp) {
    const a = Math.random() * 6.28
    dust.add(HEARTH.x + Math.cos(a) * 0.8, hearth.y0 + 4.1, HEARTH.z + Math.sin(a) * 0.8, { v: [Math.cos(a) * 0.45 + 0.15, 0.7, Math.sin(a) * 0.45], spread: 0.1, life: 4.5, size: 0.45, grow: 0.4, color: sky.night > 0.5 ? '#6b7690' : '#e9e2d6', a: 0.2 })
    nextWisp = time + 0.7
  }
}

const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tmp = new THREE.Vector3()
const HOME = COTTAGE_RECIPE.size, HOME_ROOF = roofOf(HOME)
function inCottage(x: number, y: number, z: number, eaves = true) {
  const c = Math.cos(COTTAGE.turn), sn = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
  const lx = Math.abs(dx * c - dz * sn), lz = Math.abs(dx * sn + dz * c), roof = HOME_ROOF.heightAt(lz) + 0.6
  if (lx < HOME.width / 2 + 0.3 && lz < HOME.depth / 2 + 0.25) return y < roof
  return eaves && lx < HOME.width / 2 + 0.9 && lz < HOME.depth / 2 + 0.7 && y < roof && y > roof - 0.75
}
const towardsCamera = (turn: number, p: number, out: THREE.Vector3) => out.set(Math.sin(turn) * Math.cos(p), Math.sin(p), Math.cos(turn) * Math.cos(p))
const ray = new THREE.Vector3()
function reach(from: THREE.Vector3, out: THREE.Vector3, far: number) {
  if (lift >= CAMERA.steep - 0.05 && !inCottage(from.x + out.x * far, from.y + out.y * far, from.z + out.z * far)) return far
  return clearView(from, out, far, false)
}
function overHome(from: THREE.Vector3, low: number, eaves: boolean) {
  if (Math.hypot(from.x - COTTAGE.x, from.z - COTTAGE.z) > dist + 6) return low
  let best = low
  for (let i = -CAMERA.feelers; i <= CAMERA.feelers; i++) {
    const aside = (i / CAMERA.feelers) * CAMERA.feel, least = best + Math.abs(aside) * CAMERA.slope
    if (least >= CAMERA.steep || clearView(from, towardsCamera(turned + aside, least, ray), dist, eaves) >= dist) continue
    let a = least, b = CAMERA.steep
    for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (clearView(from, towardsCamera(turned + aside, m, ray), dist, eaves) >= dist) b = m; else a = m }
    best = b + CAMERA.spare - Math.abs(aside) * CAMERA.slope
  }
  return best
}
function clearView(from: THREE.Vector3, out: THREE.Vector3, far: number, eaves = true) {
  if (indoors.inside) return far
  for (let s = 0.2; s <= far; s += 0.2) {
    if (inCottage(from.x + out.x * s, from.y + out.y * s, from.z + out.z * s, eaves && s > 2)) return Math.max(0.6, s - 0.4)
  }
  return far
}
function moveCamera(dt: number, time: number, snap = false) {
  let ease = 1 - Math.exp(-dt * 12), up = 0
  if (stage !== 'play' || dressing.open || indoors.inside) following = 0
  if (stage === 'title') {
    const narrow = camera.aspect < 0.9
    eye.set(narrow ? 9 : 9.5 + Math.sin(time * 0.1) * 0.6, narrow ? 13 : 10.5, narrow ? 34 : 26)
    aim.set(narrow ? -3.5 : -3, narrow ? 4 : 3.4, narrow ? 3 : 3)
  } else if (stage === 'choose') {
    choosing!.frame(camera, eye, aim)
    ease = calm ? 1 : 1 - Math.exp(-dt * 5)
  } else if (stage === 'waking') {
    const k = Math.min(1, wakeTime / WAKE_SECONDS)
    if (wakeTime < 1.6) {
      eye.set(HEARTH.x - 6.5, hearth.y0 + 2.6, HEARTH.z + 10)
      aim.set(HEARTH.x, hearth.y0 + 3, HEARTH.z)
      ease = 1 - Math.exp(-dt * 2.5)
    } else {
      eye.set(HEARTH.x + 8 + k * 2, hearth.y0 + 7 + k * 5, HEARTH.z - 15 - k * 3)
      aim.set(COTTAGE.x + 14, 1.5, COTTAGE.z - 20)
      ease = calm ? 1 : 1 - Math.exp(-dt * 1.5)
    }
  } else if (dressing.open) {
    dressing.frame(dt, camera, eye, aim, { spin: input.lookX * 1.4, move: input.move().x, yaw, sun: sky.sun, clearView, solids, fences: yard.rails })
    ease = calm ? 1 : 1 - Math.exp(-dt * 4)
  } else if (indoors.inside) {
    yaw -= input.lookX
    indoors.frame(camera, eye, aim, yaw, input)
  } else {
    yaw -= input.lookX
    pitch = THREE.MathUtils.clamp(pitch + input.lookY, CAMERA.sky, CAMERA.high)
    zoomTo = THREE.MathUtils.clamp(zoomTo * Math.exp(input.zoom), CAMERA.close, CAMERA.far)
    const w = CAMERA.zoom, gap = dist - zoomTo, push = (zoomSpeed + w * gap) * dt, fade = Math.exp(-w * dt), low = Math.max(pitch, CAMERA.low)
    dist = zoomTo + (gap + push) * fade
    zoomSpeed = (zoomSpeed - w * push) * fade
    up = low - pitch
    aim.copy(player.pos).add(tmp.set(0, 1.5, 0))
    following = snap ? CAMERA.settle : Math.min(CAMERA.settle, following + dt)
    turned = following < dt * 1.5 ? yaw : turned + (yaw - turned) * (snap ? 1 : 1 - Math.exp(-dt * CAMERA.turn))
    if (following >= CAMERA.settle) { aim.lerpVectors(look, aim, snap ? 1 : ease); ease = 1 }
    else ease = 1 - Math.exp((-dt * 12) / (1 - following / CAMERA.settle))
    const least = overHome(aim, low, false), over = overHome(aim, least, true)
    lift += (over - lift) * (snap ? 1 : 1 - Math.exp(-dt * (over > lift ? CAMERA.climb : CAMERA.descend)))
    if (Math.abs(over - lift) < 0.001) lift = over
    lift = Math.max(lift, least)
    up = low - pitch + (lift - low) * THREE.MathUtils.smoothstep(low - pitch, 0, 0.3)
    const out = towardsCamera(turned, lift, tmp), free = reach(aim, out, dist)
    arm = free >= dist - 0.01 && arm >= dist - 0.3 ? dist : arm + (free - arm) * (1 - Math.exp(-dt * (free < arm ? CAMERA.pullIn : CAMERA.letOut)))
    eye.copy(aim).addScaledVector(out, arm)
    eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 0.35)
  }
  input.lookX = input.lookY = input.zoom = 0
  if (indoors.switched() || snap) ease = 1
  camera.position.lerp(eye, ease)
  look.lerp(aim, ease)
  if (stage === 'play' && !indoors.inside && ease < 1) {
    const out = tmp.copy(camera.position).sub(aim), far = out.length()
    camera.position.copy(aim).addScaledVector(out.divideScalar(far), reach(aim, out, far))
    camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 0.3)
  }
  camera.lookAt(look)
  raised += (up - raised) * ease
  if (raised > 0.001) camera.rotateX(raised)
}

const LEVELS = [
  { ratio: 1.75, lens: 12, smooth: 2, edges: true, shadow: 2048, grass: 1 },
  { ratio: 1.25, lens: 8, smooth: 2, edges: true, shadow: 2048, grass: 0.85 },
  { ratio: 1, lens: 0, smooth: 2, edges: false, shadow: 1024, grass: 0.5 },
  { ratio: 0.8, lens: 0, smooth: 2, edges: false, shadow: 1024, grass: 0.4 },
  { ratio: 0.62, lens: 0, smooth: 0, edges: false, shadow: 1024, grass: 0.3 },
] as const
const LOW = 2
const governor = createGovernor({ levels: LEVELS.length })
const lookAt = makeLook(renderer, scene, camera), { focus } = lookAt
const without = { mirror: false, shadows: false }
const draw = () => {
  if (!without.mirror && !indoors.inside) pond.reflect(renderer, scene, camera)
  if (!without.shadows) scenery.shadows.frame()
  indoors.draw(camera.position, lookAt.draw)
}
function setDetail() {
  const l = LEVELS[governor.level], low = governor.level >= LOW, shadow = sky.sun.shadow
  lookAt.lens(l.lens)
  lookAt.smooth(l.smooth, l.edges)
  pond.water.setLow(low)
  grass.density(l.grass)
  shadow.mapSize.set(l.shadow, l.shadow)
  shadow.radius = l.shadow / 256
  scenery.shadows.refresh()
  $('detail').textContent = low ? 'Detail low' : 'Detail high'
  resize()
}
$('detail').onclick = () => { if (speed.testing) return; governor.choose(governor.level >= LOW ? 0 : LOW); setDetail() }
const speed = makeSpeed(renderer, $('speeds'), () => ({ name: governor.level >= LOW ? 'low' : 'high', step: governor.level + 1, steps: LEVELS.length }), draw, [
  { name: 'Without the lake reflection', off: () => { without.mirror = true }, on: () => { without.mirror = false } },
  { name: 'Without moving shadows', off: () => { without.shadows = true }, on: () => { without.shadows = false } },
  { name: 'Without grass', off: () => { grass.group.visible = false }, on: () => { grass.group.visible = true } },
  { name: 'Without trees', off: () => { trees.group.visible = false }, on: () => { trees.group.visible = true } },
  { name: 'Without the cottage and yard', off: () => { cottage.group.visible = yard.group.visible = false }, on: () => { cottage.group.visible = yard.group.visible = true } },
  { name: 'Without the lake', off: () => { pond.group.visible = false }, on: () => { pond.group.visible = true } },
  { name: 'Without soft effects', off: () => lookAt.lens(0), on: setDetail },
  { name: 'Without smooth edges', off: () => lookAt.smooth(0, false), on: setDetail },
  { name: 'With extra smooth edges', off: () => lookAt.smooth(4, LEVELS[governor.level].edges), on: setDetail },
  { name: 'With a quarter of the pixels', off: () => resize(0.5), on: setDetail },
])
$('speeds').onclick = speed.toggle
function resize(part = 1) {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[governor.level].ratio) * part)
  renderer.setSize(w, h, false)
  lookAt.fit()
  camera.aspect = w / h
  camera.fov = w < h ? 50 : 36
  camera.updateProjectionMatrix()
  const px = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
  sparks.resize(px)
  dust.resize(px)
}
addEventListener('resize', () => { if (!speed.testing) resize() })

const dir = new THREE.Vector3()
let edgeTold = 0
function step(dt: number, time: number) {
  mist.uTime.value = time
  const dayPart = clock > 0.23 && clock < 0.77
  let passed = (dt / DAY_SECONDS) * (dayPart ? 0.54 / 0.65 : 0.46 / 0.35)
  if (skip > 0) {
    const s = Math.min(skip, dt * 0.05)
    passed += s
    skip -= s
  }
  clock = (clock + passed) % 1

  if (stage === 'waking') {
    wakeTime += dt
    const k = THREE.MathUtils.clamp((wakeTime - 1.4) / WAKE_SECONDS, 0, 1)
    wake = k
    mist.uR.value = -8 + (REGION_RADIUS + 8) * (k * k * (3 - 2 * k))
    mist.uWave.value = Math.sin(Math.min(1, k * 1.02) * Math.PI) * 0.7
    if (wakeTime > 5.5 && !told) {
      told = true
      say('The meadow wakes', 'Your garden by the cottage is waking too.', 6500)
    }
    if (wakeTime > WAKE_SECONDS + (Math.hypot(VIEW_HOME.x - player.pos.x, VIEW_HOME.z - player.pos.z) < 3 ? 3 : 9)) {
      stage = 'play'
      mist.uWave.value = 0
      faceTowards(COTTAGE)
      pitch = 0.3
      dist = zoomTo = arm = 8
      zoomSpeed = 0
    }
  }

  choosing?.update(dt, time, camera)
  dressing.allow(stage === 'play' && !player.busy, dt)
  const m = stage === 'play' && !dressing.open && !player.busy ? input.move() : { x: 0, y: 0, amount: 0 }
  dir.set(m.x * Math.cos(yaw) + m.y * Math.sin(yaw), 0, m.y * Math.cos(yaw) - m.x * Math.sin(yaw))
  let going = m.amount
  if (stage === 'waking' && wakeTime > 2.6 && !player.busy) {
    const left = Math.hypot(VIEW_HOME.x - player.pos.x, VIEW_HOME.z - player.pos.z), next = wayPast(player.pos, VIEW_HOME)
    dir.set(next.x - player.pos.x, 0, next.z - player.pos.z).normalize()
    going = left > 0.6 ? Math.min(1, left) : 0
  }
  going = indoors.lead(dt, dir) ?? going
  const strides = Math.max(1, Math.ceil(dt / 0.02 - 0.01))
  let footfall = false
  for (let i = 0; i < strides; i++) {
    slideRails()
    footfall = player.update(dt / strides, time, dir, going, input.run && stage === 'play' && !indoors.passing, indoors.inside || indoors.passing ? [] : obstacles) || footfall
  }
  indoors.walked()
  if (footfall) sound.footstep(pathDistance(player.pos.x, player.pos.z) < 1.3)
  if (player.atEdge && m.amount > 0.3 && time > edgeTold) {
    say('', lit ? 'The mist is still too thick beyond here.' : 'The mist is too thick to go on.', 2600)
    edgeTold = time + 9
  }

  for (const c of chops) {
    const what = c.update(dt, time)
    if (what) treeEvent(c, what)
    if (c.down && !c.gone && Math.random() < dt * 22) leafFall(c, 1, 0.2)
  }
  for (let i = logs.length - 1; i >= 0; i--) {
    const l = logs[i]
    l.age += dt
    if (l.mends && l.age > 3 && !indoors.inside) follow(l.mesh, dt)
    const d = Math.hypot(l.mesh.position.x - player.pos.x, l.mesh.position.z - player.pos.z)
    if (l.age > 0.7 && d < 1.7) {
      scene.remove(l.mesh)
      logs.splice(i, 1)
      if (l.mends) repairs.taken(player)
      else player.carry(++wood)
      if (!player.busy) player.act('pickup')
      sound.pickup()
      save.flush()
    }
  }

  let near = 6
  player.interest = null
  for (const p of [{ x: cat.x, z: cat.z, y: cat.group.position.y + 0.4 }, ...chops.filter((c) => !c.down), ...logs.map((l) => l.mesh.position), ...(lit ? [] : [{ x: HEARTH.x, z: HEARTH.z, y: hearth.y0 + 1 }])]) {
    const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z)
    if (d < near) { near = d; player.interest = p }
  }

  action = nearestAction()
  farm.update(dt, lit ? passed : 0, lit && stage === 'play' && !dressing.open, player, action)
  prompt.hidden = !action
  if (action && prompt.dataset.for !== action.label) {
    prompt.dataset.for = action.label
    prompt.innerHTML = matchMedia('(pointer: coarse)').matches ? action.label : `<b>E</b>${action.label}`
  }
  setGoal(stage === 'play' && !dressing.open ? currentGoal() : '')

  chops.forEach((c) => c.pale(1 - wake))
  hearth.setAwake(lit ? Math.min(1, (stage === 'waking' ? wakeTime / 3 : 1)) : 0, time, sky.night)
  farHearth.setAwake(0, time)
  hearth.beam.uniforms.uA.value = stage === 'waking' ? THREE.MathUtils.smoothstep(wakeTime, 0.6, 1.6) * (1 - THREE.MathUtils.smoothstep(wakeTime, 5, 9)) * 0.45 : 0
  cottage.update(wake, sky.night)
  yard.update(wake, sky.night)
  cat.update(dt, time, player.pos.x, player.pos.z)
  if (birds.update(dt, time, player.pos, wake > 0.95, sky.night)) sound.flutter()

  ambient(time)
  sparks.update(dt)
  dust.update(dt)
  moveCamera(dt, time)
  mist.uSee.value = stage === 'play' && !indoors.inside ? camera.position.distanceTo(player.pos) : 0
  grass.update(camera, player.pos)
  focus.value = camera.position.distanceTo(stage === 'waking' ? hearth.group.position : stage === 'choose' ? tmp.set(POCKET.x, 1, POCKET.z) : player.pos)
  sky.update(clock, wake, stage === 'waking' ? tmp.set(HEARTH.x - 4, 0, HEARTH.z + 14) : stage === 'title' ? tmp.set(0, 0, 0) : player.pos, camera.position)
  indoors.update(dt, time, wake, camera.position)
  const fireNear = lit ? Math.max(0, 1 - Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) / 18) : 0
  pond.update(dt, time, player, wake, sky)
  sound.update(time, wake, fireNear, sky.night, pond.nearness(player.pos))
}

setDetail()
if (debug.has('time')) clock = Number(debug.get('time'))
if (debug.has('lit')) {
  lit = true
  wake = 1
  mist.uR.value = REGION_RADIUS
  for (const l of hearth.logs.children) l.visible = true
}
const story = save.section('story', () => ({ lit, clock, laid, down: chops.map((c) => c.down) })) as { lit?: unknown; clock?: unknown; laid?: unknown; down?: unknown } | undefined
function fellBefore(i: number) {
  chops[i].felled()
  felled(i)
}
if (story?.lit === true && !lit) {
  lit = true
  wake = 1
  mist.uR.value = REGION_RADIUS
  laid = WOOD_NEEDED
  for (const l of hearth.logs.children) l.visible = true
  chops.forEach((_, i) => fellBefore(i))
  player.carry(repairs.wood)
  if (typeof story.clock === 'number' && story.clock >= 0 && story.clock < 1) clock = story.clock
  $('title').querySelector('p')!.textContent = `${chosen()?.name ? `Welcome back, ${chosen()!.name}. ` : ''}The valley is awake, and your garden has been growing.`
}
else if (story && !lit && Array.isArray(story.down)) {
  chops.forEach((_, i) => { if ((story.down as unknown[])[i] === true) fellBefore(i) })
  const cut = chops.filter((c) => c.down).length * (WOOD_NEEDED / chops.length)
  laid = Math.min(cut, Math.max(0, Math.floor(Number(story.laid) || 0)))
  wood = cut - laid
  player.carry(wood)
  hearth.logs.children.forEach((l, i) => { l.visible = i < laid })
}
if ((lit || wood + laid > 0) && !debug.has('lit')) {
  const again = $<HTMLButtonElement>('again')
  let sure = false
  again.hidden = false
  again.onclick = () => {
    if (sure && save.startOver()) return location.reload()
    again.textContent = sure ? 'This browser would not let go of the old story' : 'Forget this story and choose again?'
    sure = true
  }
  again.onblur = () => { sure = false; again.textContent = 'Start over' }
}
if (!chosen() && !lit && wood + laid === 0) choosing = makeChoosing(scene, player, $<HTMLFormElement>('choose'), calm, chose)
addEventListener('pagehide', save.flush)
document.addEventListener('visibilitychange', () => { if (document.hidden) save.flush() })

moveCamera(0, 0, true)
await scenery.prepare(camera, lookAt.target)
let last = performance.now(), time = 0
const pacer = createPacer(60)
if (import.meta.env.DEV) Object.assign(window, { game: { cottage, repairs, indoors, dressing, farm, pond, governor, setDetail, scenery, view: (e: number[], l: number[]) => { camera.position.set(e[0], e[1], e[2]); camera.lookAt(l[0], l[1], l[2]); camera.updateMatrixWorld(); mist.uSee.value = 0; grass.update(camera, player.pos); sky.update(clock, wake, tmp.set(l[0], 0, l[2]), camera.position); focus.value = camera.position.distanceTo(tmp.set(l[0], l[1], l[2])) }, draw, lookAt, sky, scene, player, camera, renderer, hearth, chops, step, cam: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = zoomTo = d }, state: () => ({ stage, lit, wood, laid, clock, wake, action: action?.label }), POND } })
renderer.setAnimationLoop((now) => {
  if (speed.testing) { last = now; return }
  if (!pacer.due(now / 1000)) return
  const seconds = (now - last) / 1000, dt = Math.min(0.05, seconds)
  if (governor.tick(seconds)) setDetail()
  last = now
  time += dt
  step(dt, time)
  speed.frame(seconds, draw)
})
