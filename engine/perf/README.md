# perf

Draws a large world cheaply: only what is seen, simpler from afar, joined where nothing moves, and with shadows
that are drawn again only when they change. `index.ts` is plain TypeScript; the `*.three.ts` files need three.js
(written against r188) and work on its `WebGLRenderer` with Lambert, Phong, Standard and Basic materials.

```ts
import * as THREE from 'three'
import { createGovernor, createPacer } from './engine/perf/index.ts'
import { Scatter } from './engine/perf/scatter.three.ts'
import { mergeMoving, mergeStill } from './engine/perf/merge.three.ts'
import { cacheShadows } from './engine/perf/shadows.three.ts'

const renderer = new THREE.WebGLRenderer(), scene = new THREE.Scene()
document.body.append(renderer.domElement)
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200)
camera.position.set(0, 4, 20)
const sun = new THREE.DirectionalLight('#fff', 3)
sun.position.set(20, 30, 10)
sun.castShadow = true
scene.add(sun, sun.target, new THREE.HemisphereLight())

// a forest: every tree is culled on its own and melts between two levels of detail
const green = new THREE.MeshLambertMaterial({ color: '#7a5' }), simple = new THREE.ConeGeometry(1, 3, 6)
const forest = new Scatter({
  places: Array.from({ length: 2000 }, () => new THREE.Matrix4().setPosition(Math.random() * 200 - 100, 1.5, Math.random() * 200 - 100)),
  levels: [{ until: 25, parts: [{ geometry: new THREE.ConeGeometry(1, 3, 24), material: green }] }, { parts: [{ geometry: simple, material: green }] }],
  shadow: [{ geometry: simple }],
})

// a house of many parts, joined into one mesh per look; and a creature that moves
const house = new THREE.Group(), cat = new THREE.Group()
for (let i = 0; i < 40; i++) house.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), green), { castShadow: true }).translateY(i % 8).translateX(i / 8))
for (let i = 0; i < 4; i++) cat.add(new THREE.Mesh(new THREE.SphereGeometry(0.3), green).translateX(i * 0.4))
scene.add(forest.group, mergeStill(house), mergeMoving(cat))

const shadows = cacheShadows(renderer, scene, sun)
shadows.still(forest.group, house)
scene.onBeforeRender = (_r, _s, eye) => forest.view(eye) // for every camera, reflections included

const ratios = [2, 1.25, 0.8], governor = createGovernor({ levels: ratios.length }), pacer = createPacer(60)
let last = performance.now()
renderer.setAnimationLoop((now) => {
  if (!pacer.due(now / 1000)) return
  if (governor.tick((now - last) / 1000)) renderer.setPixelRatio(ratios[governor.level])
  last = now
  cat.position.x = Math.sin(now / 1000) * 5
  shadows.frame()
  renderer.render(scene, camera)
})
```

## Rules

- **Scatter** places are in world space, so its group stays at the origin. If a shader moves vertices, give `reach`
  (metres). `until` is where a level ends, `band` how many metres it melts over. `scatterFrom(mesh)` turns an
  ordinary `InstancedMesh` into one that is culled.
- **mergeStill** leaves alone anything marked `userData.moves = true`, instanced meshes, and whatever is hidden.
  `alike(material)` may say which materials differ only in colour; they are then drawn together, colour in the vertices.
- **mergeMoving** keeps every piece where your code moves it. Scale a piece to nothing to hide it. Give `bounds` to cull.
- **cacheShadows** handles one directional or spot light. Whatever is not named in `still()` counts as moving, which is
  always right and costs more. Move the light in small steps, not a little every frame. Call `refresh()` after changing
  a still thing. To replace part of one, `forget()` the old piece and pass the new one to `still()`. Things given to `unseen()` are hidden from the picture but keep their shadows. It takes over `renderer.shadowMap.render`, so check it when three.js is upgraded.
- **Governor** levels go from best (0) to fastest. It ignores single hiccups, tries a better level after a calm spell,
  waits longer each time that fails, and returns to the best level if none of the lower ones helped.
  `choose(level)` is for a menu. Give it the time between drawn frames, never between skipped ones.
- **Pacer** answers whether to draw this time. It learns how often the screen asks and skips evenly, counting the
  screen's own beats, so it neither drifts nor trips over a shaky timer. Screens up to 66 Hz always draw. On 75 and
  90 Hz the average is 60, but some frames stay up twice as long as others.

- **inspectShape** counts what is wrong in one mesh: triangles with no surface, missing numbers, corners with no light
  direction, and connected pieces that face inwards. Soft lighting bent over part of a piece is not a fault.
  `dropEmpty(geometry)` in `trim.three.ts` removes the triangles with no surface.

## Also here

`createGrid` (what is near a point), `createPool` (a fixed number of reused things), `createBudget` (long work a few
milliseconds at a time), `createMeter` (average and slowest frame of the last few seconds), `eachTile` (ground that repeats round the camera), and
`countPasses(renderer, scene, camera).during(draw)`, which counts calls and triangles for shadow, world, other
cameras and screen effects.
