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
import { createGovernor, createPacer } from '../engine/perf/index.ts'
import { makeChoppable, makeFlowers, makeTrees, makeWaterside } from './world/plants'
import { GLOW, makeHearth } from './world/buildings'
import { makeCottage } from './world/cottage'
import { GATE, makeYard } from './world/yard'
import { makeBirds, makeCat } from './world/critters'
import { makePond } from './world/pond'
import { Player } from './game/player'
import { Input } from './game/input'
import { Sound } from './game/audio'
import { Particles } from './game/particles'
import { makeDressing } from './game/dressing'
import { makeFarm } from './game/farm'
import { save } from './game/save'
import { makeSpeed } from './game/speed'

const DAY_SECONDS = 20 * 60
const WOOD_NEEDED = 4
const HITS = 3
const REGION_RADIUS = 88
const WAKE_SECONDS = 9
const VIEW_HOME = { x: 13.4, z: -23 }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view')
const debug = new URLSearchParams(import.meta.env.DEV ? location.search : '')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.debug.checkShaderErrors = import.meta.env.DEV // asking for errors makes the browser wait for each shader
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 1.05
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(36, 1, 0.3, 600)

const sky = new Sky()
const cottage = makeCottage()
const yard = makeYard(cottage.lampGlass), cat = makeCat(), birds = makeBirds(), pond = makePond()
const hearth = makeHearth(HEARTH.x, HEARTH.z)
const farHearth = makeHearth(FAR_HEARTH.x, FAR_HEARTH.z)
farHearth.group.scale.setScalar(2.4) // a landmark you can read from across the valley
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
/** Each stretch of fence, as one circle that slides along it to stay beside the player. No gaps to slip through. */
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

type Log = { mesh: THREE.Mesh; age: number }
const logs: Log[] = []
const logGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.8, 10).rotateZ(Math.PI / 2)
const logMat = lambert({ color: '#c9b48f' })

const input = new Input(canvas)
let stage: 'title' | 'play' | 'waking' = 'title'
let lit = false, wood = 0, laid = 0
let clock = 0.4 // mid-morning
let skip = 0
let wake = 0, wakeTime = 0, told = false
let yaw = 0.3, pitch = 0.46, dist = 12, zoomTo = 12

// ── words on screen ─────────────────────────────────────────────
const goal = $('goal'), prompt = $<HTMLButtonElement>('prompt'), banner = $('banner')
function setGoal(text: string) {
  if (goal.textContent !== text) goal.textContent = text
  goal.classList.toggle('on', !!text)
}
let bannerOff = 0
function faceTowards(p: { x: number; z: number }) { yaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) }
function say(title: string, line: string, ms = 5500) {
  banner.querySelector('h2')!.textContent = title
  banner.querySelector('p')!.textContent = line
  banner.classList.add('on')
  clearTimeout(bannerOff)
  bannerOff = window.setTimeout(() => banner.classList.remove('on'), ms)
}
function currentGoal() {
  if (lit) return farm.started() ? '' : 'Go back to the cottage and tend the garden.'
  if (laid >= WOOD_NEEDED) return 'Light the Hearth.'
  if (wood + laid >= WOOD_NEEDED) return 'Carry the wood up the path to the old Hearth.'
  return `Gather wood from the pale trees by the path. ${wood + laid} of ${WOOD_NEEDED}`
}

// ── things you can do ───────────────────────────────────────────
type Action = { label: string; run: () => void; plot?: number }
function nearestAction(): Action | null {
  if (stage !== 'play' || dressing.open || player.busy) return null
  for (const c of chops) if (!c.down && Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 2) {
    return { label: 'Chop', run: () => player.act('chop', c, () => hit(c)) }
  }
  if (!lit && Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) < 3.4) {
    if (laid >= WOOD_NEEDED) return { label: 'Light the Hearth', run: light }
    if (wood > 0) return { label: 'Lay the wood', run: lay }
  }
  if (Math.hypot(cat.x - player.pos.x, cat.z - player.pos.z) < 1.7) return { label: 'Pet the cat', run: () => { player.act('pet', cat); cat.pet(); sound.purr() } }
  return farm.action(player)
}
let action: Action | null = null
const use = () => {
  const a = action
  action = null // one press, one action: a second press before the next frame must not repeat it
  a?.run()
}
input.onUse = use
prompt.onclick = use

function hit(c: (typeof chops)[number]) {
  c.hits++
  c.shake = 1
  sound.chop()
  for (let i = 0; i < 9; i++) dust.add(c.x, player.pos.y + 0.8, c.z, { v: [0, 1.6, 0], spread: 1.4, life: 0.6, size: 0.1, g: 7, color: '#e9d3a4' })
  for (let i = 0; i < 6; i++) dust.add(c.x, player.pos.y + 3, c.z, { v: [0, -0.4, 0], spread: 0.8, life: 1.8, size: 0.13, g: 0.4, color: '#a9ba52' })
  if (c.hits < HITS) return
  c.down = true
  c.away = Math.atan2(c.x - player.pos.x, c.z - player.pos.z)
  felled(chops.indexOf(c))
  sound.treeFall()
}

/** What is left is a low stump, which you walk round. */
function felled(i: number) { chopSolids[i].r = 0; chopSolids[i].slip = true }

function dropLogs(c: (typeof chops)[number]) {
  for (let i = 0; i < WOOD_NEEDED / chops.length; i++) {
    const m = new THREE.Mesh(logGeo, logMat), d = 1.1 + i * 0.9
    const x = c.x + Math.sin(c.away) * d + (i - 0.5) * 0.4, z = c.z + Math.cos(c.away) * d
    m.position.set(x, height(x, z) + 0.14, z)
    m.rotation.y = c.away + 0.6 + i
    m.castShadow = true
    scene.add(m)
    logs.push({ mesh: m, age: 0 })
  }
  for (let i = 0; i < 26; i++) dust.add(c.x + Math.sin(c.away) * 2.4 + (Math.random() - 0.5) * 2, height(c.x, c.z) + 0.4, c.z + Math.cos(c.away) * 2.4 + (Math.random() - 0.5) * 2, { v: [0, 0.7, 0], spread: 0.8, life: 1.5, size: 0.17, g: 0.7, color: '#a9ba52' })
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

// ── start, sound, time ──────────────────────────────────────────
$('play').onclick = () => {
  stage = 'play'
  const tree = chops.find((c) => !c.down)
  if (!lit && wood + laid < WOOD_NEEDED && tree) faceTowards(tree)
  else if (!lit) faceTowards(HEARTH)
  if (!lit) pitch = 0.3
  $('title').classList.add('gone')
  $('tools').hidden = false
  sound.start()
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

// ── ambient life: fireflies, butterflies, smoke ─────────────────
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
  if (wake > 0.8 && sky.night < 0.6 && time > nextPetal) { // petals drift from the rose arch, leaves from the trees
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

// ── camera ──────────────────────────────────────────────────────
const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tmp = new THREE.Vector3()
/** Is this point inside the cottage: its walls, or its steep roof and overhanging eaves? */
function inCottage(x: number, y: number, z: number, eaves = true) {
  const c = Math.cos(COTTAGE.turn), sn = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
  const lx = Math.abs(dx * c - dz * sn), lz = Math.abs(dx * sn + dz * c), roof = 6.2 - lz * 1.1
  if (lx < 3.5 && lz < 2.55) return y < roof
  return eaves && lx < 4.1 && lz < 3 && y < roof && y > roof - 0.75
}
/** How far the camera can back away before it would enter the cottage. Eaves right overhead do not count, or there would be no room at all beneath them. */
function clearView(from: THREE.Vector3, out: THREE.Vector3, far: number) {
  for (let s = 0.2; s <= far; s += 0.2) {
    if (inCottage(from.x + out.x * s, from.y + out.y * s, from.z + out.z * s, s > 2)) return Math.max(0.6, s - 0.4)
  }
  return far
}
function moveCamera(dt: number, time: number, snap = false) {
  let ease = 1 - Math.exp(-dt * 12)
  if (stage === 'title') {
    const narrow = camera.aspect < 0.9
    eye.set(narrow ? 9 : 9.5 + Math.sin(time * 0.1) * 0.6, narrow ? 13 : 10.5, narrow ? 34 : 26)
    aim.set(narrow ? -3.5 : -3, narrow ? 4 : 3.4, narrow ? 3 : 3)
  } else if (stage === 'waking') {
    // Rise behind the Hearth and look back over the valley as it wakes.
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
  } else {
    yaw -= input.lookX
    pitch = THREE.MathUtils.clamp(pitch + input.lookY, -0.12, 1.15)
    zoomTo = THREE.MathUtils.clamp(zoomTo + input.zoom, 3.5, 22)
    dist += (zoomTo - dist) * (1 - Math.exp(-dt * 8))
    aim.copy(player.pos).add(tmp.set(0, 1.5, 0))
    // By the cottage wall there is no room behind the player, so look down from above instead.
    const want = Math.min(dist, 5), out = tmp
    const tilt = (p: number) => out.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p))
    let best = pitch, room = clearView(aim, tilt(pitch), want)
    for (let p = pitch + 0.06; room < want && p < 1.42; p += 0.06) {
      const d = clearView(aim, tilt(p), want)
      if (d > room + 0.05) { room = d; best = p }
    }
    tilt(best)
    eye.copy(aim).addScaledVector(out, clearView(aim, out, dist))
    eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 0.35)
  }
  input.lookX = input.lookY = input.zoom = 0
  if (snap) ease = 1
  camera.position.lerp(eye, ease)
  look.lerp(aim, ease)
  if (stage === 'play') { // easing cuts corners, so check where the camera really is as well
    const out = tmp.copy(camera.position).sub(aim), far = out.length()
    camera.position.copy(aim).addScaledVector(out.divideScalar(far), clearView(aim, out, far))
    camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 0.3)
  }
  camera.lookAt(look)
}

// ── size and quality ────────────────────────────────────────────
/** From best looking to fastest. The first two differ only on close inspection. */
const LEVELS = [
  { ratio: 1.75, lens: 2, shadow: 2048, grass: 1 },
  { ratio: 1.25, lens: 1, shadow: 2048, grass: 0.85 },
  { ratio: 1, lens: 0, shadow: 1024, grass: 0.5 },
  { ratio: 0.8, lens: 0, shadow: 1024, grass: 0.4 },
  { ratio: 0.62, lens: 0, shadow: 1024, grass: 0.3 },
] as const
const LOW = 2
// If a computer struggles, soften the picture instead of dropping frames, and bring it back when there is room.
const governor = createGovernor({ levels: LEVELS.length })
const lookAt = makeLook(renderer, scene, camera), { composer, focus } = lookAt
const draw = () => {
  pond.reflect(renderer, scene, camera)
  scenery.shadows.frame()
  lookAt.draw()
}
function setDetail() {
  const l = LEVELS[governor.level], low = governor.level >= LOW, shadow = sky.sun.shadow
  lookAt.lens(l.lens)
  pond.water.setLow(low)
  grass.density(l.grass)
  shadow.mapSize.set(l.shadow, l.shadow)
  shadow.radius = l.shadow / 256
  scenery.shadows.refresh()
  $('detail').textContent = low ? 'Detail low' : 'Detail high'
  resize()
}
$('detail').onclick = () => { governor.choose(governor.level >= LOW ? 0 : LOW); setDetail() }
const speed = makeSpeed(renderer, $('speeds'), () => ({ name: governor.level >= LOW ? 'low' : 'high', step: governor.level + 1, steps: LEVELS.length }))
$('speeds').onclick = speed.toggle
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[governor.level].ratio))
  renderer.setSize(w, h, false)
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.setSize(w, h)
  camera.aspect = w / h
  camera.fov = w < h ? 50 : 36
  camera.updateProjectionMatrix()
  const px = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
  sparks.resize(px)
  dust.resize(px)
}
addEventListener('resize', resize)

// ── the loop ────────────────────────────────────────────────────
const dir = new THREE.Vector3()
let edgeTold = 0
function step(dt: number, time: number) {
  mist.uTime.value = time
  const dayPart = clock > 0.23 && clock < 0.77
  let passed = (dt / DAY_SECONDS) * (dayPart ? 0.54 / 0.65 : 0.46 / 0.35) // in days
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
      // turn towards home, where there is something to do
      faceTowards(COTTAGE)
      pitch = 0.3
      dist = zoomTo = 8
    }
  }

  dressing.allow(stage === 'play' && !player.busy, dt)
  const m = stage === 'play' && !dressing.open && !player.busy ? input.move() : { x: 0, y: 0, amount: 0 }
  dir.set(m.x * Math.cos(yaw) + m.y * Math.sin(yaw), 0, m.y * Math.cos(yaw) - m.x * Math.sin(yaw))
  // While the valley wakes, stroll out to the path to look at it. It also leaves a clear view home afterwards.
  let going = m.amount
  if (stage === 'waking' && wakeTime > 2.6 && !player.busy) {
    const left = Math.hypot(VIEW_HOME.x - player.pos.x, VIEW_HOME.z - player.pos.z), next = wayPast(player.pos, VIEW_HOME)
    dir.set(next.x - player.pos.x, 0, next.z - player.pos.z).normalize()
    going = left > 0.6 ? Math.min(1, left) : 0
  }
  // Short strides, so a slow frame cannot carry you past the middle of a fence.
  const strides = Math.max(1, Math.ceil(dt / 0.02 - 0.01))
  let footfall = false
  for (let i = 0; i < strides; i++) {
    slideRails()
    footfall = player.update(dt / strides, time, dir, going, input.run && stage === 'play', obstacles) || footfall
  }
  if (footfall) sound.footstep(pathDistance(player.pos.x, player.pos.z) < 1.3)
  if (player.atEdge && m.amount > 0.3 && time > edgeTold) {
    say('', lit ? 'The mist is still too thick beyond here.' : 'The mist is too thick to go on.', 2600)
    edgeTold = time + 9
  }

  for (const c of chops) {
    c.shake = Math.max(0, c.shake - dt * 2.6)
    c.falling.rotation.z = Math.sin(time * 34) * 0.035 * c.shake
    if (c.down && c.fall < 1.7) {
      const was = c.fall
      c.fall += dt
      const k = Math.min(1, c.fall / 1.05), a = k * k * 1.5
      c.falling.rotation.set(Math.cos(c.away) * a, 0, -Math.sin(c.away) * a)
      if (was < 1.05 && c.fall >= 1.05) dropLogs(c)
      if (c.fall > 1.05) c.falling.scale.setScalar(Math.max(0.001, 0.8 * (1 - (c.fall - 1.05) / 0.5)))
      if (c.fall > 1.6) c.falling.visible = false
    }
  }
  for (let i = logs.length - 1; i >= 0; i--) {
    const l = logs[i]
    l.age += dt
    const d = Math.hypot(l.mesh.position.x - player.pos.x, l.mesh.position.z - player.pos.z)
    if (l.age > 0.7 && d < 1.7) {
      scene.remove(l.mesh)
      logs.splice(i, 1)
      wood++
      player.carry(wood)
      player.act('pickup')
      sound.pickup()
      save.flush()
    }
  }

  // the nearest thing worth a glance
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
  mist.uSee.value = stage === 'play' ? camera.position.distanceTo(player.pos) : 0
  grass.update(camera, player.pos)
  focus.value = camera.position.distanceTo(stage === 'waking' ? hearth.group.position : player.pos)
  sky.update(clock, wake, stage === 'waking' ? tmp.set(HEARTH.x - 4, 0, HEARTH.z + 14) : stage === 'title' ? tmp.set(0, 0, 0) : player.pos, camera.position)
  const fireNear = lit ? Math.max(0, 1 - Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) / 18) : 0
  pond.update(dt, time, player, wake, sky)
  sound.update(time, wake, fireNear, sky.night, pond.nearness(player.pos))
}

resize()
if (debug.has('time')) clock = Number(debug.get('time'))
if (debug.has('lit')) {
  lit = true
  wake = 1
  mist.uR.value = REGION_RADIUS
  for (const l of hearth.logs.children) l.visible = true
}
// ── what is remembered between visits ───────────────────────────
const story = save.section('story', () => ({ lit, clock, laid, down: chops.map((c) => c.down) })) as { lit?: unknown; clock?: unknown; laid?: unknown; down?: unknown } | undefined
function fellBefore(i: number) {
  const c = chops[i]
  c.down = true
  c.fall = 2
  c.falling.visible = false
  felled(i)
}
if (story?.lit === true && !lit) {
  lit = true
  wake = 1
  mist.uR.value = REGION_RADIUS
  laid = WOOD_NEEDED
  for (const l of hearth.logs.children) l.visible = true
  chops.forEach((_, i) => fellBefore(i))
  if (typeof story.clock === 'number' && story.clock >= 0 && story.clock < 1) clock = story.clock
  $('title').querySelector('p')!.textContent = 'The valley is awake, and your garden has been growing.'
}
else if (story && !lit && Array.isArray(story.down)) {
  // every tree felled so far gave its wood, so whatever is not in the Hearth is on your back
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
    if (sure && save.startOver(['wardrobe'])) return location.reload()
    again.textContent = sure ? 'This browser would not let go of the old story' : 'Forget everything but your clothes?'
    sure = true
  }
  again.onblur = () => { sure = false; again.textContent = 'Start over' }
}
addEventListener('pagehide', save.flush)
document.addEventListener('visibilitychange', () => { if (document.hidden) save.flush() })

moveCamera(0, 0, true)
await scenery.prepare(camera, lookAt.target)
let last = performance.now(), time = 0
const pacer = createPacer(60)
if (import.meta.env.DEV) Object.assign(window, { game: { dressing, farm, pond, governor, setDetail, scenery, view: (e: number[], l: number[]) => { camera.position.set(e[0], e[1], e[2]); camera.lookAt(l[0], l[1], l[2]); camera.updateMatrixWorld(); mist.uSee.value = 0; grass.update(camera, player.pos); sky.update(clock, wake, tmp.set(l[0], 0, l[2]), camera.position); focus.value = camera.position.distanceTo(tmp.set(l[0], l[1], l[2])) }, draw, composer, sky, scene, player, camera, renderer, hearth, chops, step, cam: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = zoomTo = d }, state: () => ({ stage, lit, wood, laid, clock, wake, action: action?.label }), POND } })
renderer.setAnimationLoop((now) => {
  if (!pacer.due(now / 1000)) return
  const seconds = (now - last) / 1000, dt = Math.min(0.05, seconds)
  if (governor.tick(seconds)) setDetail()
  last = now
  time += dt
  step(dt, time)
  speed.frame(seconds, draw)
})
