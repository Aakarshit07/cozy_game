import * as THREE from 'three'
import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/alegreya/latin-500-italic.css'
import './style.css'
import { pixelAt } from './world/slim'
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
import { HOUSES, makeNeighbours } from './world/neighbours'
import { GATE, makeYard } from './world/yard'
import { makeBirds, makeCat } from './world/critters'
import { makePond } from './world/pond'
import { Player } from './game/player'
import { Input } from './game/input'
import { Sound } from './game/audio'
import { Particles } from './game/particles'
import { makeDressing } from './game/dressing'
import { makeFarm } from './game/farm'
import { BY_FIRE, chosen, makeChoosing } from './game/choosing'
import { makeComic } from './game/comic'
import { makeChart } from './game/chart'
import { DAYLIGHT, savedAt } from './game/opening/steps'
import { makeErrands } from './game/errands'
import { makeFinds } from './game/finds'
import { makeTorch } from './game/torch'
import { save } from './game/save'
import { makeSpeed } from './game/speed'
import { AIM, makeRoute, trackAt } from './game/route'
import { pictures, touring } from './game/touring'
import { makeIndoors } from './game/indoors'
import { makeRepairs } from './game/repairs'
import { CLEARING, DARK_HOUR, LATEST, MORNING, LEASH, makeOpening } from './game/opening'
import { wearLook } from './game/people'

const DAY_SECONDS = 20 * 60
const WOOD_NEEDED = 4
const HITS = 3
const REGION_RADIUS = 88
const EMBERS = { day: 0.16, night: 0.2, size: 11 }
const WAKE_SECONDS = 9
const SUNRISE = 0.31
const COZY_HOUR = 0.93
const LIGHT = { afternoon: 0.7, night: 0.87, falling: 0.006, waiting: 0.022 }
const OUTSIDE = { x: 1.5, z: 12, yaw: 2.6 }
const ROUTE_HOUR = 0.42
const VIEW_HOME = { x: 13.4, z: -23 }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('view')
const debug = new URLSearchParams(touring ? `lit&time=${ROUTE_HOUR}` : import.meta.env.DEV ? location.search : '')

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
const neighbours = makeNeighbours()
const hearth = makeHearth(HEARTH.x, HEARTH.z)
const farHearth = makeHearth(FAR_HEARTH.x, FAR_HEARTH.z)
farHearth.group.scale.setScalar(2.4)
const trees = makeTrees(), grass = makeGrass()
const chops = [makeChoppable(10.4, 1.5, 61), makeChoppable(4.2, -8.5, 62)]
const scenery = makeStage(renderer, scene, sky.sun)
scenery.still(sky.group, makeTerrain(), grass.group, makeFlowers(), makeWaterside(), trees.group, cottage.group, yard.group, neighbours.group, hearth.group, farHearth.group)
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
const rails = [...yard.rails, ...neighbours.rails, ...farm.rails].map((l) => ({ r: 0.2, ...l, x: 0, z: 0 }))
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

type Use = 'hearth' | 'mends' | 'home'
type Log = { mesh: THREE.Mesh; age: number; use: Use }
const logs: Log[] = []
const logGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.8, 10).rotateZ(Math.PI / 2)
const logMat = lambert({ color: '#c9b48f' })

const input = new Input(canvas)
let opening: ReturnType<typeof makeOpening>
const FRESH = 'hearthwood fresh', AHEAD = 'hearthwood ahead', AFTER_HEARTH = 0.42
let stage: 'title' | 'choose' | 'comic' | 'play' | 'waking' = 'title'
const athome = () => !debug.has('lit') && (stage === 'title' || stage === 'choose' || stage === 'comic')
let lit = false, wood = 0, laid = 0
let clock = 0.4
let skip = 0
let wake = 0, wakeTime = 0, told = false, nightAt = 1
let yaw = 0.3, pitch = 0.46, dist = 12, zoomTo = 12, zoomSpeed = 0, raised = 0, tilted = 0.46, turned = 0.3, following = 0
const CAMERA = { close: 2.4, far: 22, low: -0.12, sky: -1.42, high: 1.15, zoom: 7, turn: 18, follow: 12, settle: 0.8, vanish: 6 }

new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${$('tools').getBoundingClientRect().bottom + 4}px`)).observe($('tools'))
const goal = $('goal'), prompt = $<HTMLButtonElement>('prompt'), banner = $('banner')
function setGoal(text: string) {
  if (goal.textContent !== text) goal.textContent = text
  goal.classList.toggle('on', !!text)
}
let bannerOff = 0
const indoors = makeIndoors({
  scene, scenery, cottage, player, sky, light: farHearth.light, hidden: [dust.points], veil: $('veil'),
  turn: (to, far) => { yaw = to; pitch = 0.3; dist = zoomTo = far; zoomSpeed = 0 },
})
function faceTowards(p: { x: number; z: number }) { yaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) }
function say(title: string, line: string, ms = 5500) {
  banner.querySelector('h2')!.textContent = title
  banner.querySelector('p')!.textContent = line
  banner.classList.add('on')
  clearTimeout(bannerOff)
  bannerOff = window.setTimeout(() => banner.classList.remove('on'), ms)
}
const repairs = makeRepairs({ cottage, scenery, messes: yard.messes, sound, dust, say, drop: (x, z, turn) => dropLog(x, z, turn, 'mends') })
obstacles.push(...repairs.solids)
const torch = makeTorch({ player, sound, sparks }), torchAt = new THREE.Vector3(), comic = makeComic($('comic'), sound)
scene.add(torch.group)
const finds = makeFinds({ player, sound, farm, opening: () => opening, person: () => chosen()?.person ?? 'sister' })
scene.add(finds.group)
scenery.still(finds.still)
indoors.hide(finds.group)
indoors.hide(finds.still)
indoors.hide(neighbours.group)
obstacles.push(...finds.solids)
const errands = makeErrands({ player, sound, dust, sparks, scenery, torch, opening: () => opening, night: () => torch.rules.dark(sky.night), found: finds.has, outside: () => !indoors.inside })
scene.add(errands.group)
scenery.still(errands.still)
indoors.hide(errands.group)
indoors.hide(errands.still)
obstacles.push(...errands.solids)
mist.uLamp.value.set(errands.lamp.x, errands.lamp.z, CLEARING.from * 4)
const chart = makeChart($('chart'), () => player.pos, () => { canvas.focus(); if (opening.steps.step === 'pillow') { opening.finish('pillow'); opening.speak('chart') } })
indoors.hide(torch.group)
function currentGoal() {
  if (opening.goal) return opening.goal
  if (lit) return farm.started() ? repairs.goal() : 'Go home and tend the garden behind the cottage.'
  if (laid >= WOOD_NEEDED) return 'Light the Hearth.'
  if (wood + laid >= WOOD_NEEDED) return 'Carry the wood up the path to the old Hearth.'
  return `Gather wood from the pale trees by the path. ${wood + laid} of ${WOOD_NEEDED}`
}

type Action = { label: string; run: () => void; plot?: number }
function nearestAction(): Action | null {
  if (stage !== 'play' || dressing.open || player.busy || opening.rousing || opening.playing || opening.looking || chart.open) return null
  const here = opening.action()
  if (here) return here
  const door = indoors.action(cat), mend = lit && !door && !indoors.inside && !indoors.passing ? repairs.ready(player) : null
  if (door && indoors.inside && opening.blocks()) return { label: door.label, run: opening.tooCold }
  if (door || indoors.inside || indoors.passing) return door
  const find = finds.action() ?? errands.action()
  if (find) return find
  if (opening.free) for (const c of chops) if (!c.down && Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 2) {
    return { label: 'Chop', run: () => player.act('chop', c, () => hit(c)) }
  }
  if (!lit && opening.free && Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) < 3.4) {
    if (laid >= WOOD_NEEDED) return { label: 'Light the Hearth', run: light }
    if (wood > 0) return { label: 'Lay the wood', run: lay }
  }
  if (mend) return mend
  if (Math.hypot(cat.x - player.pos.x, cat.z - player.pos.z) < 1.7) return { label: 'Pet the cat', run: () => { player.act('pet', cat); cat.pet(); sound.purr() } }
  return farm.action(player) ?? (lit ? repairs.action(player) : null)
}
let action: Action | null = null
const use = () => {
  if (chart.open) return chart.close()
  if (opening.playing || opening.looking) return opening.use()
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
function dropLog(x: number, z: number, turn: number, use: Use = 'hearth') {
  const m = new THREE.Mesh(logGeo, [use === 'mends' ? logMat : paleLog, logEnd, logEnd])
  m.position.set(x, height(x, z) + 0.14, z)
  m.rotation.y = turn
  m.castShadow = true
  scene.add(m)
  logs.push({ mesh: m, age: 0, use })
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
  hearth.halo.scale.setScalar(7)
  wakeTime = 0
  nightAt = clock
  told = false
  sound.ignite()
  save.flush()
  for (let i = 0; i < 90; i++) sparks.add(HEARTH.x, hearth.y0 + 2.1, HEARTH.z, { v: [0, 3.4, 0], spread: 2, life: 2.4, size: 0.12, g: 0.6, color: '#ffae4a' })
}

function embers(time: number) {
  const m = hearth.halo.material as THREE.SpriteMaterial
  hearth.halo.scale.setScalar(EMBERS.size)
  m.opacity = THREE.MathUtils.lerp(EMBERS.day, EMBERS.night, sky.night) * (0.8 + Math.sin(time * 1.1) * 0.2)
}
let choosing: ReturnType<typeof makeChoosing> | null = null, comicSeen = false, skipping = false
comicSeen = save.section('comic', () => comicSeen) === true
const startGame = () => {
  $('title').classList.add('gone')
  sound.start()
  if (!choosing) return opening.steps.step === 'asleep' && !comicSeen ? tell() : begin()
  stage = 'choose'
  choosing.open()
}
$('play').onclick = startGame
function goAhead() {
  if (!opening.steps.past('cold')) wearLook(chosen()?.person ?? 'sister')
  if (!opening.steps.past('second') && !farm.bag.count('tomato-seeds')) farm.bag.add('tomato-seeds', 3)
  repairs.mending.mend('shutter')
  if (!save.moveOn({ comic: true, opening: savedAt('page'), story: { lit: true, clock: AFTER_HEARTH } })) return false
  try { sessionStorage.setItem(AHEAD, '1') } catch { }
  location.reload()
  return true
}
function arrive() {
  begin()
  player.place(VIEW_HOME.x, VIEW_HOME.z, Math.atan2(COTTAGE.x - VIEW_HOME.x, COTTAGE.z - VIEW_HOME.z))
  faceTowards(COTTAGE)
  pitch = 0.3
  moveCamera(0, 0, true)
  opening.speak('scraps')
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.start(), { once: true })
}
function chose() {
  choosing = null
  if (skipping && goAhead()) return
  if (!debug.has('time')) clock = DARK_HOUR
  sound.start()
  tell()
}
function tell() {
  stage = 'comic'
  comic.play(() => {
    comicSeen = true
    save.flush()
    $('veil').classList.add('lift')
    begin()
    moveCamera(0, 0, true)
  })
}
function begin() {
  stage = 'play'
  $('title').classList.add('gone')
  if (opening.free) {
    if (lit) { opening.finish('find'); opening.finish('hearth') }
    player.place(OUTSIDE.x, OUTSIDE.z, OUTSIDE.yaw)
    indoors.walked()
  }
  const tree = chops.find((c) => !c.down)
  if (!lit && wood + laid < WOOD_NEEDED && tree) faceTowards(tree)
  else if (!lit) faceTowards(HEARTH)
  if (!lit) pitch = 0.3
  $('tools').hidden = false
  opening.begin()
  cut = true
  canvas.focus()
}
const mute = () => { $('mute').textContent = sound.toggle() ? 'Sound off' : 'Sound on' }
const skipAhead = () => { if (stage === 'play' && lit) skip = 0.125 }
$('mute').onclick = mute
$('time').onclick = skipAhead
$('torch').onclick = () => opening.lightTorch()
const openMap = () => { if (chart.open) chart.close(); else if (stage === 'play' && opening.steps.past('pillow') && !opening.playing && !opening.looking && !dressing.open) chart.show() }
$('map').onclick = openMap
input.onKey = (k) => {
  if (stage === 'comic') return void comic.key(k)
  if (k === 'KeyF' && stage === 'play' && opening.mayTorch && !opening.playing && !opening.looking && !dressing.open) opening.lightTorch()
  if (k === 'KeyM') mute()
  if (k === 'KeyN') openMap()
  if (k === 'KeyT') skipAhead()
  if (k === 'KeyC' && !opening.playing) dressing.toggle()
  if (k === 'Escape') { dressing.close(); opening.closePicture(); chart.close() }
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
  if (Math.max(wake, opening.fire) > 0.7 && time > nextSmoke) {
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
let cut = false
const HOMES = [{ ...COTTAGE, size: COTTAGE_RECIPE.size }, ...HOUSES.map((h) => ({ ...h, size: h.recipe.size }))].map((h) => ({ ...h, floor: height(h.x, h.z), roof: roofOf(h.size), c: Math.cos(h.turn), s: Math.sin(h.turn) }))
function inHome({ x: hx, z: hz, size, floor, roof: top, c, s }: (typeof HOMES)[number], x: number, y: number, z: number, eaves: boolean, spare: number) {
  const dx = x - hx, dz = z - hz, up = y - floor
  if (Math.abs(dx) > 7 || Math.abs(dz) > 7) return false
  const lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c), roof = top.heightAt(lz) + 0.15 + 0.45 * spare
  if (lx < size.width / 2 + 0.3 * spare && lz < size.depth / 2 + 0.25 * spare) return up < roof
  return eaves && lx < size.width / 2 + 0.5 + 0.4 * spare && lz < size.depth / 2 + 0.5 + 0.2 * spare && up < roof && up > roof - 0.75
}
const inCottage = (x: number, y: number, z: number, eaves = true, spare = 1) => HOMES.some((h) => inHome(h, x, y, z, eaves, spare))
function hiddenByHome(up: number) {
  const { x, y, z } = camera.position, p = player.pos, steps = 60
  for (let i = 1; i < steps; i++) { const k = i / steps; if (inCottage(p.x + (x - p.x) * k, p.y + up + (y - p.y - up) * k, p.z + (z - p.z) * k, true, 0)) return true }
  return false
}
const towardsCamera = (turn: number, p: number, out: THREE.Vector3) => out.set(Math.sin(turn) * Math.cos(p), Math.sin(p), Math.cos(turn) * Math.cos(p))
function clearView(from: THREE.Vector3, out: THREE.Vector3, far: number) {
  if (indoors.inside) return far
  for (let s = 0.2; s <= far; s += 0.2) {
    if (inCottage(from.x + out.x * s, from.y + out.y * s, from.z + out.z * s, s > 2)) return Math.max(0.6, s - 0.4)
  }
  return far
}
function moveCamera(dt: number, time: number, snap = false) {
  let ease = 1 - Math.exp(-dt * 12), up = 0
  const filmed = opening?.playing
  if (stage !== 'play' || filmed || dressing.open || indoors.inside) following = 0
  if (stage === 'title') {
    const narrow = camera.aspect < 0.9, drift = calm ? 0 : Math.sin(time * 0.12) * 0.18, a = fromYard((narrow ? 1.6 : 1.05) + drift, narrow ? 6.2 : 4.4), b = fromYard(narrow ? -0.5 : 0.9, narrow ? -0.4 : -1.2)
    eye.set(a.x, narrow ? 2.6 : 2.1, a.z)
    aim.set(b.x, narrow ? 2.15 : 1.35, b.z)
  } else if (stage === 'comic') {
    ease = 0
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
  } else if (filmed) {
    opening.frame(eye, aim)
    ease = 1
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
    const w = CAMERA.zoom, gap = dist - zoomTo, push = (zoomSpeed + w * gap) * dt, fade = Math.exp(-w * dt)
    dist = zoomTo + (gap + push) * fade
    zoomSpeed = (zoomSpeed - w * push) * fade
    aim.copy(player.pos).add(tmp.set(0, 1.5, 0))
    const swing = snap || following === 0 ? 1 : 1 - Math.exp(-dt * CAMERA.turn)
    turned += (yaw - turned) * swing
    tilted += (pitch - tilted) * swing
    following = snap ? CAMERA.settle : Math.min(CAMERA.settle, following + dt)
    if (following >= CAMERA.settle) { aim.lerpVectors(look, aim, snap ? 1 : ease); ease = 1 }
    else ease = 1 - Math.exp((-dt * CAMERA.follow) / (1 - following / CAMERA.settle))
    const low = Math.max(tilted, CAMERA.low)
    up = low - tilted
    eye.copy(aim).addScaledVector(towardsCamera(turned, low, tmp), dist)
    eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 0.35)
  }
  input.lookX = input.lookY = input.zoom = 0
  if (indoors.switched() || snap || cut) ease = 1
  cut = false
  camera.position.lerp(eye, ease)
  look.lerp(aim, ease)
  const { x, y, z } = camera.position
  const out = stage === 'play' && !indoors.inside, fade = snap ? 1 : 1 - Math.exp(-dt * CAMERA.vanish)
  mist.uGone.value += ((out && inCottage(x, y, z) ? 1 : 0) - mist.uGone.value) * fade
  mist.uHid.value += ((out && (hiddenByHome(1.3) || hiddenByHome(0.5)) ? 1 : 0) - mist.uHid.value) * fade
  camera.lookAt(look)
  raised += (up - raised) * ease
  if (raised > 0.001) camera.rotateX(raised)
}

const LEVELS = [
  { ratio: 1.75, ease: 1, lens: 12, smooth: 2, edges: true, shadow: 2048, grass: 1 },
  { ratio: 1.25, ease: 0.8, lens: 8, smooth: 0, edges: true, shadow: 2048, grass: 0.85 },
  { ratio: 1, ease: 1, lens: 0, smooth: 2, edges: false, shadow: 1024, grass: 0.5 },
  { ratio: 0.8, ease: 1, lens: 0, smooth: 2, edges: false, shadow: 1024, grass: 0.4 },
  { ratio: 0.62, ease: 1, lens: 0, smooth: 0, edges: false, shadow: 1024, grass: 0.3 },
] as const
const MIDDLE = 1, LOW = 2
const sharpness = ({ ratio, ease }: { ratio: number; ease: number }) => Math.min(devicePixelRatio, ratio, ease < 1 ? Math.max(1, devicePixelRatio * ease) : ratio)
const governor = createGovernor({ levels: LEVELS.length })
const lookAt = makeLook(renderer, scene, camera), { focus } = lookAt
let mirrored = -1
const without = { mirror: false, shadows: false }
const draw = () => {
  neighbours.view(camera.position)
  if (!without.mirror && (!indoors.inside || opening?.outside || Math.abs(clock - mirrored) > 0.02) && pond.reflect(renderer, scene, camera)) mirrored = clock
  if (!without.shadows) scenery.shadows.frame()
  indoors.draw(camera.position, lookAt.draw)
}
let pinned: number | undefined
const level = () => pinned ?? governor.level
let slimmest = 0
function setDetail() {
  const l = LEVELS[level()], low = level() >= LOW, shadow = sky.sun.shadow
  lookAt.lens(l.lens)
  lookAt.smooth(l.smooth, l.edges)
  slimmest = l.smooth ? 0 : 1
  pond.water.setLow(low)
  grass.density(l.grass)
  shadow.mapSize.set(l.shadow, l.shadow)
  shadow.radius = l.shadow / 256
  scenery.shadows.refresh()
  $('detail').textContent = low ? 'Detail low' : 'Detail high'
  resize()
}
$('detail').onclick = () => { if (speed.testing) return; governor.choose(governor.level >= LOW ? 0 : LOW); setDetail() }
const trials = [
  { name: 'Without the lake reflection', off: () => { without.mirror = true }, on: () => { without.mirror = false } },
  { name: 'Without moving shadows', off: () => { without.shadows = true }, on: () => { without.shadows = false } },
  { name: 'Without grass', off: () => { grass.group.visible = false }, on: () => { grass.group.visible = true } },
  { name: 'Without trees', off: () => { trees.group.visible = false }, on: () => { trees.group.visible = true } },
  { name: 'Without the cottage and yard', off: () => { cottage.group.visible = yard.group.visible = false }, on: () => { cottage.group.visible = yard.group.visible = true } },
  { name: 'Without the lake', off: () => { pond.group.visible = false }, on: () => { pond.group.visible = true } },
  { name: 'Without soft effects', off: () => lookAt.lens(0), on: setDetail },
  { name: 'Without smooth edges', off: () => lookAt.smooth(0, false), on: setDetail },
  { name: 'With extra smooth edges', off: () => lookAt.smooth(4, LEVELS[level()].edges), on: setDetail },
  { name: 'With a quarter of the pixels', off: () => resize(0.5), on: setDetail },
]
const speed = makeSpeed(renderer, $('speeds'), () => ({ name: governor.level >= LOW ? 'low' : 'high', step: governor.level + 1, steps: LEVELS.length }), draw, trials)
$('speeds').onclick = speed.toggle
function resize(part = 1) {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(sharpness(LEVELS[level()]) * part)
  renderer.setSize(w, h, false)
  lookAt.fit()
  camera.aspect = w / h
  camera.fov = w < h ? 50 : 36
  camera.updateProjectionMatrix()
  mist.uPixel.value = slimmest * pixelAt(camera.fov, h * renderer.getPixelRatio())
  const px = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360))
  sparks.resize(px)
  dust.resize(px)
}
addEventListener('resize', () => { if (!speed.testing && !touring) resize() })

const dir = new THREE.Vector3()
let edgeTold = 0
let onRoute: number | null = null
function step(dt: number, time: number) {
  mist.uTime.value = time
  const dayPart = clock > 0.23 && clock < 0.77
  let passed = (dt / DAY_SECONDS) * (dayPart ? 0.54 / 0.65 : 0.46 / 0.35)
  if (skip > 0) {
    const s = Math.min(skip, dt * 0.05)
    passed += s
    skip -= s
  }
  const was = clock
  clock = (clock + passed) % 1
  const evening = opening.steps.past('second') && !opening.steps.past('evening')
  const due = DAYLIGHT[opening.steps.step] ?? 0
  if (!lit && stage === 'play' && !opening.playing && clock > MORNING - 0.1 && clock < due) clock = Math.min(due, clock + dt * (errands.waiting ? LIGHT.waiting : LIGHT.falling))
  const latest = !opening.steps.past('rest') ? LATEST : evening ? LIGHT.night : LIGHT.afternoon
  if (!lit && was <= latest && clock > latest) clock = latest

  if (stage === 'waking') {
    wakeTime += dt
    const k = THREE.MathUtils.clamp((wakeTime - 1.4) / WAKE_SECONDS, 0, 1)
    wake = k
    if (nightAt < SUNRISE) clock = THREE.MathUtils.lerp(nightAt, SUNRISE, THREE.MathUtils.smoothstep(k, 0, 1))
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
      dist = zoomTo = 8
      zoomSpeed = 0
      opening.finish('find')
      if (opening.steps.step === 'hearth') { opening.finish('hearth'); opening.speak('scraps') }
    }
  }

  choosing?.update(dt, time, camera)
  if (athome()) { indoors.walked(); mist.uHome.value.z = CLEARING.to }
  const free = stage === 'play' && !opening.playing && !opening.rousing && !opening.looking && !chart.open
  if (stage === 'play') {
    opening.update(dt, time)
    if (opening.steps.step === 'find' && Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) < 11) { opening.finish('find'); opening.speak('cold hearth') }
    const shine = opening.light((k) => k * k * (3 - 2 * k))
    mist.uHome.value.z = opening.flying ? CLEARING.window : shine ? shine.r : opening.lamp > 0 ? THREE.MathUtils.lerp(CLEARING.from, CLEARING.lamp, Math.min(1, opening.lamp)) : opening.steps.warm && !lit ? THREE.MathUtils.lerp(CLEARING.to, CLEARING.day, opening.steps.past('rest') || opening.outside ? 1 - sky.night : 0) : lit ? mist.uHome.value.z : CLEARING.from * 4
    if (shine) mist.uWave.value = shine.wave
  }
  player.bounds = opening.steps.past('rest') ? PLAY : LEASH
  dressing.allow(free && !player.busy && opening.mayDress, dt)
  const m = free && !dressing.open && !player.busy ? input.move() : { x: 0, y: 0, amount: 0 }
  dir.set(m.x * Math.cos(yaw) + m.y * Math.sin(yaw), 0, m.y * Math.cos(yaw) - m.x * Math.sin(yaw))
  let going = m.amount
  if (stage === 'waking' && wakeTime > 2.6 && !player.busy) {
    const left = Math.hypot(VIEW_HOME.x - player.pos.x, VIEW_HOME.z - player.pos.z), next = wayPast(player.pos, VIEW_HOME)
    dir.set(next.x - player.pos.x, 0, next.z - player.pos.z).normalize()
    going = left > 0.6 ? Math.min(1, left) : 0
  }
  going = indoors.lead(dt, dir) ?? going
  if (onRoute !== null) {
    trackAt(onRoute, camera.position, aim)
    dir.set(aim.x - player.pos.x, 0, aim.z - player.pos.z)
    const behind = dir.length()
    if (behind > 1) player.pos.addScaledVector(dir, 1 - 1 / behind)
    going = Math.min(1, behind)
    dir.normalize()
  }
  const posed = stage === 'play' && opening.pose(dt), strides = posed ? 0 : Math.max(1, Math.ceil(dt / 0.02 - 0.01))
  if (!posed && stage === 'play') opening.awake()
  let footfall = false
  for (let i = 0; i < strides; i++) {
    slideRails()
    footfall = player.update(dt / strides, time, dir, going, onRoute !== null || input.run && stage === 'play' && !indoors.passing, onRoute !== null || indoors.inside || indoors.passing ? [] : obstacles) || footfall
  }
  if (stage === 'play') {
    indoors.walked()
    if (!choosing) {
      torch.gather(opening.steps.past('shutter') && !indoors.inside, dt, opening.stick)
      if (torch.update(dt, time, sky.night) === 'out') opening.burnedOut()
    }
  }
  if (footfall) sound.footstep(pathDistance(player.pos.x, player.pos.z) < 1.3)
  if (player.atEdge && m.amount > 0.3 && time > edgeTold) {
    const line = lit || (opening.steps.warm && !opening.steps.past('rest')) ? 'The mist is still too thick beyond here.' : 'The mist is too thick to go on.'
    if (opening.free && !opening.thoughts.busy) say('', line, 2600)
    else opening.tell(line)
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
    if (l.use === 'mends' && l.age > 3 && !indoors.inside) follow(l.mesh, dt)
    const d = Math.hypot(l.mesh.position.x - player.pos.x, l.mesh.position.z - player.pos.z)
    if (l.age > 0.7 && d < 1.7) {
      scene.remove(l.mesh)
      logs.splice(i, 1)
      if (l.use === 'mends') repairs.taken(player)
      else if (l.use === 'home') opening.gather()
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
  $('time').hidden = !lit
  $('map').hidden = !opening.steps.past('pillow')
  $('dress').hidden = !opening.steps.past('cold')
  $('torch').hidden = !opening.mayTorch || (sky.night < 0.35 && !torch.lit)
  const torchLine = torch.lit ? 'Put out torch (F)' : `Torch (F), ${torch.rules.sticks} ${torch.rules.sticks === 1 ? 'stick' : 'sticks'}`
  if ($('torch').textContent !== torchLine) $('torch').textContent = torchLine
  setGoal(free && !dressing.open ? currentGoal() : '')

  chops.forEach((c) => c.pale((1 - wake) * (1 - sky.night * 0.62)))
  paleLog.emissiveIntensity = 0.3 - sky.night * 0.17
  hearth.setAwake(lit ? Math.min(1, (stage === 'waking' ? wakeTime / 3 : 1)) : 0, time, sky.night)
  farHearth.setAwake(0, time)
  if (!lit && opening.free) embers(time)
  hearth.beam.uniforms.uA.value = stage === 'waking' ? THREE.MathUtils.smoothstep(wakeTime, 0.6, 1.6) * (1 - THREE.MathUtils.smoothstep(wakeTime, 5, 9)) * 0.45 : 0
  cottage.update(wake, sky.night, opening.window)
  yard.update(wake, sky.night, errands.burn)
  cat.update(dt, time, player.pos.x, player.pos.z)
  if (birds.update(dt, time, player.pos, wake > 0.95, sky.night)) sound.flutter()

  finds.update(dt, time, wake)
  errands.update(dt, time, sky.night)
  const spread = errands.burn, eased = spread * spread * (3 - 2 * spread)
  mist.uLamp.value.z = athome() || opening.flying || spread <= 0 ? CLEARING.from * 4 : THREE.MathUtils.lerp(CLEARING.from, errands.lamp.clears, eased)
  if (spread > 0 && spread < 1) mist.uWave.value = Math.sin(spread * Math.PI) * 0.22
  else if (stage === 'play' && opening.steps.step === 'reeds' && !opening.playing) mist.uWave.value = 0
  if (finds.complete) say('Chapter one ends here', 'The road goes on, and so will the story. Your home and garden are yours to tend.', 8000)
  ambient(time)
  sparks.update(dt)
  dust.update(dt)
  if (onRoute === null) moveCamera(dt, time)
  else {
    trackAt(onRoute, camera.position, aim)
    camera.lookAt(aim.x, aim.y + AIM, aim.z)
    camera.updateMatrixWorld()
  }
  mist.uSee.value = stage === 'play' && !opening.playing && !indoors.inside ? camera.position.distanceTo(player.pos) : 0
  grass.update(camera, player.pos)
  focus.value = camera.position.distanceTo(stage === 'waking' ? hearth.group.position : athome() ? tmp.set(BY_FIRE.x, 1, BY_FIRE.z) : opening.outside ? tmp.set(COTTAGE.x, 1, COTTAGE.z) : player.pos)
  sky.update(athome() ? COZY_HOUR : clock, wake, stage === 'waking' ? tmp.set(HEARTH.x - 4, 0, HEARTH.z + 14) : athome() ? tmp.set(COTTAGE.x, 0, COTTAGE.z) : opening.outside ? tmp.set(COTTAGE.x, 0, COTTAGE.z) : player.pos, camera.position)
  indoors.update(dt, time, wake, camera.position, athome() ? 1 : opening.fire, opening.lamp, torch.lit ? { at: torch.tip(torchAt), flame: torch.flame } : null, athome())
  const atHome = athome() ? 0.55 : indoors.inside ? opening.fire * 0.55 : 0, fireNear = lit && !indoors.inside ? Math.max(0, 1 - Math.hypot(HEARTH.x - player.pos.x, HEARTH.z - player.pos.z) / 18) : atHome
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
const newcomer = !chosen() && !lit && wood + laid === 0
if (!newcomer && !lit && typeof story?.clock === 'number' && story.clock >= 0 && story.clock < 1) clock = story.clock
if (!newcomer && !debug.has('lit')) {
  const again = $<HTMLButtonElement>('again')
  let sure = false
  again.hidden = false
  again.onclick = () => {
    if (sure && save.startOver()) {
      try { sessionStorage.setItem(FRESH, '1') } catch { }
      return location.reload()
    }
    again.textContent = sure ? 'This browser would not let go of the old story' : 'Forget this story and choose again?'
    sure = true
  }
  again.onblur = () => { sure = false; again.textContent = 'Start a new game' }
}
if (!lit) {
  const ahead = $<HTMLButtonElement>('ahead'), label = ahead.textContent
  let sure = newcomer
  ahead.hidden = false
  ahead.onclick = () => {
    if (newcomer) { skipping = true; startGame() }
    else if (!sure) { sure = true; ahead.textContent = 'Skip the story in between?' }
    else if (!goAhead()) ahead.textContent = 'This browser would not save the skip'
  }
  ahead.onblur = () => { sure = newcomer; ahead.textContent = label }
}
if (newcomer) choosing = makeChoosing(scene, player, $<HTMLFormElement>('choose'), calm, chose)
opening = makeOpening({
  player, indoors, dressing, sound, sparks, calm, newcomer, from: debug.get('step') ?? undefined,
  ui: { thought: $('thought'), lids: $('lids'), skip: $<HTMLButtonElement>('skip'), photo: $('photo'), note: $('note'), snore: $('snore'), view: canvas }, torch, repairs,
  say, hour: (at) => { if (!debug.has('time')) clock = at }, night: () => torch.rules.dark(sky.night), seeds: () => farm.bag.count('tomato-seeds'), sow: () => { farm.bag.take('tomato-seeds') }, awake: () => lit,
  person: () => chosen()?.person ?? 'sister', drop: (x, z, turn) => dropLog(x, z, turn, 'home'),
  turn: (y, p) => { yaw = turned = y; pitch = tilted = p }, cut: () => { cut = true }, chart: () => { player.act('pickup'); chart.show() }, eye: () => camera.position,
})
$('play').textContent = newcomer ? 'Start a new game' : 'Continue'
if (debug.has('lit')) player.place(OUTSIDE.x, OUTSIDE.z, OUTSIDE.yaw)
else player.place(BY_FIRE.x, BY_FIRE.z, BY_FIRE.yaw)
indoors.walked()
addEventListener('pagehide', save.flush)
document.addEventListener('visibilitychange', () => { if (document.hidden) save.flush() })

moveCamera(0, 0, true)
try { if (sessionStorage.getItem(FRESH)) { sessionStorage.removeItem(FRESH); if (newcomer) startGame() } } catch { }
try { if (sessionStorage.getItem(AHEAD)) { sessionStorage.removeItem(AHEAD); if (opening.steps.step === 'page') arrive() } } catch { }
await scenery.prepare(camera, lookAt.target)
let last = performance.now(), time = 0
const pacer = createPacer(60)
if (import.meta.env.DEV) Object.assign(window, { game: { errands, torch, comic, finds, chart, neighbours, opening, cottage, repairs, indoors, dressing, farm, pond, governor, setDetail, scenery, view: (e: number[], l: number[]) => { camera.position.set(e[0], e[1], e[2]); camera.lookAt(l[0], l[1], l[2]); camera.updateMatrixWorld(); mist.uSee.value = 0; grass.update(camera, player.pos); sky.update(clock, wake, tmp.set(l[0], 0, l[2]), camera.position); focus.value = camera.position.distanceTo(tmp.set(l[0], l[1], l[2])) }, draw, lookAt, sky, scene, player, camera, renderer, hearth, chops, step, cam: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = zoomTo = d }, state: () => ({ stage, lit, wood, laid, clock, wake, action: action?.label }), POND } })
if (touring) {
  $('title').classList.add('gone')
  let ridden = 0
  void makeRoute({
    renderer, pictures, draw,
    details: [{ name: 'High detail', level: 0 }, { name: 'Middle detail', level: MIDDLE }, { name: 'Low detail', level: LOW }],
    trials: [...trials.filter((t) => ['Without soft effects', 'Without grass', 'Without trees', 'Without moving shadows'].includes(t.name)),
      { name: 'With lighter smooth edges', off: () => lookAt.smooth(0, true), on: setDetail }],
    pin: (to) => { pinned = to; setDetail() },
    start: () => {
      clock = ROUTE_HOUR
      ridden = 0
      trackAt(0, camera.position, aim)
      player.place(aim.x, aim.z, Math.PI)
    },
    move: (k, dt) => { onRoute = k; step(dt, ridden += dt) },
  }).run()
}
else renderer.setAnimationLoop((now) => {
  if (speed.testing) { last = now; return }
  if (!pacer.due(now / 1000)) return
  const seconds = (now - last) / 1000, dt = Math.min(0.05, seconds)
  if (governor.tick(seconds)) setDetail()
  last = now
  time += dt
  step(dt, time)
  speed.frame(seconds, draw)
})
