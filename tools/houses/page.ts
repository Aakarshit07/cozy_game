import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import '@fontsource/alegreya/latin-500.css'
import '@fontsource/alegreya/latin-700.css'
import './page.css'
import { lambert, mist } from '../../src/world/mist'
import { Sky } from '../../src/world/sky'
import { makeLook } from '../../src/game/look'
import { makeHouse } from '../../src/world/house/house'
import { COTTAGE_RECIPE, type HouseRecipe } from '../../src/world/house/recipe'
import { SECOND_HOUSE } from '../second-house'
import { variedHouse } from '../varied-house'

const LIGHTS = { Day: 0.42, Sunset: 0.7, Night: 0.02 }
const DAMAGED: Record<string, string> = { roof: 'torn', window: 'broken' }
const NAMES: Record<string, string> = { roof: 'roof', window: 'shutter' }
const SHADOW = 13

const $ = (id: string) => document.getElementById(id)!
const canvas = $('view') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 1.05
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.3, 600), sky = new Sky(), look = makeLook(renderer, scene, camera)
const area = sky.sun.shadow.camera
area.left = area.bottom = -SHADOW
area.right = area.top = SHADOW
area.updateProjectionMatrix()
mist.uC.value.set(0, 0)
mist.uR.value = 400
const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 48).rotateX(-Math.PI / 2), lambert({ color: '#a3b765' }))
ground.receiveShadow = true
scene.add(sky.group, ground)
look.smooth(2, true)
look.lens(12)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.enablePan = false
controls.minDistance = 6
controls.maxDistance = 30
controls.maxPolarAngle = 1.52
controls.target.set(0, 2.4, 0)

let time = LIGHTS.Day, seed = 1, home = build(COTTAGE_RECIPE)
function free(o: THREE.Object3D) {
  o.removeFromParent()
  o.traverse((x) => {
    if (!(x instanceof THREE.Mesh)) return
    x.geometry.dispose()
    if (x instanceof THREE.InstancedMesh) x.dispose()
  })
}
function build(recipe: HouseRecipe) {
  const house = makeHouse(recipe, (from, to) => { from.parent!.add(to); free(from) })
  scene.add(house.group)
  const damaged = Object.keys(recipe.states ?? {}).map((name) => {
    const kind = name === 'roof' ? 'roof' : recipe.parts[name].kind
    return { name, kind }
  })
  return { house, damaged }
}
function show(recipe: HouseRecipe) {
  free(home.house.group)
  home = build(recipe)
  repairs()
}

function button(row: string, label: string, run: (b: HTMLButtonElement) => void) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = () => run(b)
  $(row).append(b)
  return b
}
function choices(row: string, all: Record<string, () => void>) {
  const press = (on: HTMLButtonElement) => { for (const b of $(row).children) b.setAttribute('aria-pressed', String(b === on)) }
  const made = Object.entries(all).map(([label, run]) => button(row, label, (b) => { press(b); run() }))
  press(made[0])
}
function repairs() {
  $('mend').replaceChildren()
  $('mend').hidden = !home.damaged.length
  const seen: Record<string, number> = {}
  for (const { name, kind } of home.damaged) {
    const count = (seen[kind] = (seen[kind] ?? 0) + 1), many = home.damaged.filter((d) => d.kind === kind).length > 1
    const label = () => `${home.house.state(name) === DAMAGED[kind] ? 'Mend' : 'Break'} the ${NAMES[kind]}${many ? ` ${count}` : ''}`
    button('mend', label(), (b) => {
      home.house.set(name, home.house.state(name) === DAMAGED[kind] ? 'whole' : DAMAGED[kind])
      b.textContent = label()
    })
  }
}
choices('which', { 'Our cottage': () => show(COTTAGE_RECIPE), 'Bigger house': () => show(SECOND_HOUSE), 'New random house': () => show(variedHouse(seed++)) })
choices('light', Object.fromEntries(Object.entries(LIGHTS).map(([name, t]) => [name, () => { time = t }])))
repairs()

function fit() {
  const small = innerWidth <= 600
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  if (small) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.14, innerWidth, innerHeight)
  else camera.setViewOffset(innerWidth, innerHeight, -Math.min(innerWidth * 0.14, 190), 0, innerWidth, innerHeight)
  camera.updateProjectionMatrix()
  look.fit()
}
addEventListener('resize', fit)
fit()
camera.position.set(6.3, 5.6, 15.5).multiplyScalar(Math.max(1, 0.95 / camera.aspect)).clampLength(6, 29)
controls.update()

renderer.setAnimationLoop((now) => {
  mist.uTime.value = now / 1000
  controls.update()
  camera.updateMatrixWorld()
  sky.update(time, 1, controls.target, camera.position)
  home.house.update(1, sky.night)
  look.focus.value = camera.position.distanceTo(controls.target)
  look.draw()
})
