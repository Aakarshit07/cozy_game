import * as THREE from 'three'
import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya/latin-700.css'
import './style.css'
import { mist, lambert } from './world/mist'
import { COTTAGE, FAR_HEARTH, HEARTH, PLAY, POND, height, fromYard, makeTerrain, pathDistance } from './world/terrain'
import { Sky } from './world/sky'
import { makeGrass } from './world/grass'
import { makeLook } from './game/look'
import { makeChoppable, makeFlowers, makeTrees, makeWaterside } from './world/plants'
import { GLOW, makeHearth } from './world/buildings'
import { makeCottage } from './world/cottage'
import { GATE, makeYard } from './world/yard'
import { makeBirds, makeCat, makeDucks } from './world/critters'
import { Player } from './game/player'
import { Input } from './game/input'
import { Sound } from './game/audio'
import { Particles } from './game/particles'

const DAY_SECONDS = 20 * 60
const WOOD_NEEDED = 4
const HITS = 3
const REGION_RADIUS = 88
const WAKE_SECONDS = 9

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view')
const debug = new URLSearchParams(import.meta.env.DEV ? location.search : '')

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 1.05
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(36, 1, 0.3, 600)

const sky = new Sky()
const cottage = makeCottage()
const yard = makeYard(cottage.lampGlass), cat = makeCat(), birds = makeBirds(), ducks = makeDucks()
const hearth = makeHearth(HEARTH.x, HEARTH.z)
const farHearth = makeHearth(FAR_HEARTH.x, FAR_HEARTH.z)
farHearth.group.scale.setScalar(2.4) // a landmark you can read from across the valley
const trees = makeTrees(), grass = makeGrass()
const chops = [makeChoppable(10.4, 1.5, 61), makeChoppable(4.2, -8.5, 62)]
scene.add(sky.group, makeTerrain(), grass.group, makeFlowers(), makeWaterside(), trees.group, cottage.group, yard.group, cat.group, birds.group, ducks.group, hearth.group, farHearth.group, ...chops.map((c) => c.group))

const player = new Player()
scene.add(player.group)
const sparks = new Particles(500, true), dust = new Particles(300, false)
scene.add(sparks.points, dust.points)
const solids = [...trees.solids, ...yard.solids, { x: HEARTH.x, z: HEARTH.z, r: 2.5 }]
const chopSolids = chops.map((c) => ({ x: c.x, z: c.z, r: 0.35 }))

type Log = { mesh: THREE.Mesh; age: number }
const logs: Log[] = []
const logGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.8, 10).rotateZ(Math.PI / 2)
const logMat = lambert({ color: '#c9b48f' })

const input = new Input(canvas), sound = new Sound()
let stage: 'title' | 'play' | 'waking' = 'title'
let lit = false, wood = 0, laid = 0
let clock = 0.4 // mid-morning
let skip = 0
let wake = 0, wakeTime = 0
let yaw = 0.3, pitch = 0.46, dist = 12, zoomTo = 12
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

// ── words on screen ─────────────────────────────────────────────
const goal = $('goal'), prompt = $<HTMLButtonElement>('prompt'), banner = $('banner')
function setGoal(text: string) {
  if (goal.textContent !== text) goal.textContent = text
  goal.classList.toggle('on', !!text)
}
let bannerOff = 0
function say(title: string, line: string, ms = 5500) {
  banner.querySelector('h2')!.textContent = title
  banner.querySelector('p')!.textContent = line
  banner.classList.add('on')
  clearTimeout(bannerOff)
  bannerOff = window.setTimeout(() => banner.classList.remove('on'), ms)
}
function currentGoal() {
  if (lit) return ''
  if (laid >= WOOD_NEEDED) return 'Light the Hearth.'
  if (wood + laid >= WOOD_NEEDED) return 'Carry the wood up the path to the old Hearth.'
  return `Gather wood from the pale trees by the path. ${wood + laid} of ${WOOD_NEEDED}`
}

// ── things you can do ───────────────────────────────────────────
type Action = { label: string; run: () => void }
function nearestAction(): Action | null {
  if (stage !== 'play' || player.swing > 0) return null
  for (const c of chops) if (!c.down && Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 2) {
    return { label: 'Chop', run: () => { player.face(c.x, c.z); player.swing = 1; struck = c } }
  }
  if (!lit && Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) < 5) {
    if (laid >= WOOD_NEEDED) return { label: 'Light the Hearth', run: light }
    if (wood > 0) return { label: 'Lay the wood', run: lay }
  }
  if (Math.hypot(cat.x - player.pos.x, cat.z - player.pos.z) < 1.7) return { label: 'Pet the cat', run: () => { player.face(cat.x, cat.z); cat.pet(); sound.purr() } }
  return null
}
let struck: (typeof chops)[number] | null = null
let action: Action | null = null
const use = () => action?.run()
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
  chopSolids[chops.indexOf(c)].r = 0
  sound.treeFall()
}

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
  player.face(HEARTH.x, HEARTH.z)
  wood--
  laid++
  player.carry(wood)
  hearth.logs.children[laid - 1].visible = true
  sound.place()
}

function light() {
  lit = true
  stage = 'waking'
  wakeTime = 0
  player.face(HEARTH.x, HEARTH.z)
  sound.ignite()
  for (let i = 0; i < 90; i++) sparks.add(HEARTH.x, hearth.y0 + 2.4, HEARTH.z, { v: [0, 3.4, 0], spread: 2, life: 2.4, size: 0.12, g: 0.6, color: '#ffae4a' })
}

// ── start, sound, time ──────────────────────────────────────────
$('play').onclick = () => {
  stage = 'play'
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
const butterflies = Array.from({ length: 14 }, (_, i) => {
  const g = new THREE.Group(), m = lambert({ color: ['#ffd76a', '#ffffff', '#ff9d7a', '#9cc4ff'][i % 4], side: THREE.DoubleSide })
  const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m)
  g.add(l, r)
  scene.add(g)
  const a = Math.random() * 6.28, d = 6 + Math.random() * 32
  return { g, l, r, x: PLAY.x + Math.cos(a) * d, z: PLAY.z + Math.sin(a) * d, p: i * 2.1 }
})
let nextPetal = 0, nextSmoke = 0, nextEmber = 0

function ambient(time: number) {
  const pos = flyGeo.attributes.position as THREE.BufferAttribute
  flies.forEach((f, i) => {
    const x = f.x + Math.sin(time * 0.4 + f.p) * 1.6, z = f.z + Math.cos(time * 0.33 + f.p * 2) * 1.6
    pos.setXYZ(i, x, height(x, z) + 0.8 + Math.sin(time * 0.7 + f.p * 3) * 0.5, z)
  })
  pos.needsUpdate = true
  flyMat.opacity = sky.night * wake * (0.75 + Math.sin(time * 2) * 0.2)
  const day = wake > 0.8 && sky.night < 0.4
  for (const b of butterflies) {
    b.g.visible = day
    if (!day) continue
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
    sparks.add(HEARTH.x + (Math.random() - 0.5) * 0.9, hearth.y0 + 2.5, HEARTH.z + (Math.random() - 0.5) * 0.9, { v: [0, 1.3, 0], spread: 0.35, life: 2, size: 0.07, color: '#ffa03c' })
    nextEmber = time + 0.14
  }
}

// ── camera ──────────────────────────────────────────────────────
const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), tmp = new THREE.Vector3()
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
  } else {
    yaw -= input.lookX
    pitch = THREE.MathUtils.clamp(pitch + input.lookY, -0.12, 1.15)
    zoomTo = THREE.MathUtils.clamp(zoomTo + input.zoom, 3.5, 22)
    dist += (zoomTo - dist) * (1 - Math.exp(-dt * 8))
    aim.copy(player.pos).add(tmp.set(0, 1.5, 0))
    const out = tmp.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    let d = dist
    for (let i = 1; i <= 12; i++) { // do not look through the cottage
      const s = (dist * i) / 12, x = aim.x + out.x * s, z = aim.z + out.z * s, y = aim.y + out.y * s
      const c = Math.cos(COTTAGE.turn), sn = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
      const lx = Math.abs(dx * c - dz * sn), lz = Math.abs(dx * sn + dz * c)
      if (lx < 4.1 && lz < 3.4 && y < 5.4 - lz * 0.9) { d = Math.max(1.6, s - dist / 12); break }
    }
    eye.copy(aim).addScaledVector(out, d)
    eye.y = Math.max(eye.y, height(eye.x, eye.z) + 0.35)
  }
  input.lookX = input.lookY = input.zoom = 0
  if (snap) ease = 1
  camera.position.lerp(eye, ease)
  look.lerp(aim, ease)
  camera.lookAt(look)
}

// ── size and quality ────────────────────────────────────────────
let quality = 1, simple = false
const { composer, focus } = makeLook(renderer, scene, camera)
/** The lens effects are the first thing to go on a computer that struggles. */
const draw = () => (quality > 0.8 && !simple ? composer.render() : renderer.render(scene, camera))
function setDetail(low: boolean) {
  simple = low
  grass.density(low ? 0.5 : 1)
  const size = low ? 1024 : 2048, shadow = sky.sun.shadow
  if (shadow.mapSize.x !== size) {
    shadow.mapSize.set(size, size)
    shadow.map?.dispose()
    shadow.map = null
  }
  $('detail').textContent = low ? 'Detail low' : 'Detail high'
  resize()
}
$('detail').onclick = () => { quality = 1; setDetail(!simple) }
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, simple ? 1 : 1.75) * quality)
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
// If a computer struggles, soften the picture instead of dropping frames.
// One hiccup (loading, a hidden tab) must not count: it takes three slow spells in a row.
let slow = 0, frames = 0, spells = 0, uptime = 0, hiccup = false
function watchSpeed(dt: number) {
  uptime += Math.min(dt, 0.25)
  if (dt > 0.25 && !hiccup) { hiccup = true; return }
  hiccup = dt > 0.25
  if (uptime < 4) return
  frames++
  slow += dt
  if (frames < 60 && slow < 3) return
  const avg = slow / frames
  frames = slow = 0
  spells = avg > 1 / 27 ? spells + 1 : 0
  if (spells < 3) return
  spells = 0
  if (!simple) setDetail(true)
  else if (quality > 0.6) { quality -= 0.15; resize() }
}

// ── the loop ────────────────────────────────────────────────────
const dir = new THREE.Vector3()
let edgeTold = 0
function step(dt: number, time: number) {
  mist.uTime.value = time
  const dayPart = clock > 0.23 && clock < 0.77
  clock = (clock + (dt / DAY_SECONDS) * (dayPart ? 0.54 / 0.65 : 0.46 / 0.35)) % 1
  if (skip > 0) {
    const s = Math.min(skip, dt * 0.05)
    clock = (clock + s) % 1
    skip -= s
  }

  if (stage === 'waking') {
    wakeTime += dt
    const k = THREE.MathUtils.clamp((wakeTime - 1.4) / WAKE_SECONDS, 0, 1)
    wake = k
    mist.uR.value = -8 + (REGION_RADIUS + 8) * (k * k * (3 - 2 * k))
    mist.uWave.value = Math.sin(Math.min(1, k * 1.02) * Math.PI) * 0.7
    if (wakeTime > 5.5 && !banner.classList.contains('on')) say('The meadow wakes', 'Beyond the hills, another Hearth is still cold.', 6500)
    if (wakeTime > WAKE_SECONDS + 3) {
      stage = 'play'
      mist.uWave.value = 0
      // turn towards the next cold Hearth on the horizon
      yaw = Math.atan2(player.pos.x - FAR_HEARTH.x, player.pos.z - FAR_HEARTH.z)
      pitch = 0.16
    }
  }

  const m = stage === 'play' && player.swing <= 0 ? input.move() : { x: 0, y: 0, amount: 0 }
  dir.set(m.x * Math.cos(yaw) + m.y * Math.sin(yaw), 0, m.y * Math.cos(yaw) - m.x * Math.sin(yaw))
  const before = player.swing
  if (player.update(dt, time, dir, m.amount, input.run, [...solids, ...chopSolids])) sound.footstep(pathDistance(player.pos.x, player.pos.z) < 1.3)
  if (struck && before > 0.42 && player.swing <= 0.42) { hit(struck); struck = null }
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
      sound.pickup()
    }
  }

  action = nearestAction()
  prompt.hidden = !action
  if (action && prompt.dataset.for !== action.label) {
    prompt.dataset.for = action.label
    prompt.innerHTML = matchMedia('(pointer: coarse)').matches ? action.label : `<b>E</b>${action.label}`
  }
  setGoal(stage === 'play' ? currentGoal() : '')

  hearth.setAwake(lit ? Math.min(1, (stage === 'waking' ? wakeTime / 3 : 1)) : 0, time, sky.night)
  farHearth.setAwake(0, time)
  hearth.beam.uniforms.uA.value = stage === 'waking' ? THREE.MathUtils.smoothstep(wakeTime, 0.6, 1.6) * (1 - THREE.MathUtils.smoothstep(wakeTime, 5, 9)) * 0.45 : 0
  cottage.update(wake, sky.night)
  yard.update(wake, sky.night)
  cat.update(dt, time, player.pos.x, player.pos.z)
  ducks.update(time, wake > 0.8)
  if (birds.update(dt, time, player.pos, wake > 0.95, sky.night)) sound.flutter()

  ambient(time)
  sparks.update(dt)
  dust.update(dt)
  moveCamera(dt, time)
  grass.update(camera, player.pos)
  focus.value = camera.position.distanceTo(stage === 'waking' ? hearth.group.position : player.pos)
  sky.update(clock, wake, stage === 'waking' ? tmp.set(HEARTH.x - 4, 0, HEARTH.z + 14) : stage === 'title' ? tmp.set(0, 0, 0) : player.pos, camera.position)
  const fireNear = lit ? Math.max(0, 1 - Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) / 18) : 0
  sound.update(time, wake, fireNear, sky.night)
}

resize()
if (debug.has('time')) clock = Number(debug.get('time'))
if (debug.has('lit')) {
  lit = true
  wake = 1
  mist.uR.value = REGION_RADIUS
}
let last = performance.now(), time = 0
moveCamera(0, 0, true)
if (import.meta.env.DEV) Object.assign(window, { game: { watchSpeed, view: (e: number[], l: number[]) => { camera.position.set(e[0], e[1], e[2]); camera.lookAt(l[0], l[1], l[2]); camera.updateMatrixWorld(); grass.update(camera, player.pos); sky.update(clock, wake, tmp.set(l[0], 0, l[2]), camera.position); focus.value = camera.position.distanceTo(tmp.set(l[0], l[1], l[2])) }, draw, composer, sky, scene, player, camera, renderer, hearth, chops, step, cam: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = zoomTo = d }, state: () => ({ stage, lit, wood, laid, clock, wake, action: action?.label }), POND } })
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000)
  watchSpeed((now - last) / 1000)
  last = now
  time += dt
  step(dt, time)
  draw()
})
