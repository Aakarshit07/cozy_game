# water

Still, painterly water for a lake of any shape. `index.ts` is plain logic; `water.three.ts` draws it in any three.js project.

```ts
import { bakeLake, basin, blobShore } from './index.ts'
import { createWater, reflects } from './water.three.ts'

const shore = blobShore([{ x: 0, z: 0, r: 6 }, { x: 5, z: 2, r: 4 }])       // or outlineShore(points)
const ground = (x, z) => basin(shore(x, z), { level: 0, deep: 1.5, bank: 1, slope: 0.4 }) // or your own terrain
const water = createWater({ lake: bakeLake({ ground, level: 0, x: 2, z: 1, half: 12 }) })
scene.add(water.mesh)
reflects(sky); reflects(nearTrees)          // only what you name is mirrored
scene.traverse((o) => o.isLight && reflects(o))

// each frame
water.update(dt, time)
water.reflect(renderer, scene, camera)      // before drawing the scene
renderer.render(scene, camera)
```

- **Shape**: shore distance is positive on land, negative in the water. `keepAshore(point, shore, gap)` stops someone walking in.
- **Rings**: `water.ripples.add(x, z, strength)`.
- **Floating**: `float(x, z, time)`, and the same motion as `FLOAT_GLSL` for instanced things.
- **Light**: set the colours in `water.light` as the day changes. They include brightness.
- **Fog**: pass `hook` with your uniforms and two GLSL functions, `waterAir` and `waterLife`.
- **Reflection**: the view from below at 288 lines, every second frame (`setLow(true)`: 160 lines, every fifth), skipped when the water is out of sight. It costs only what you pass to `reflects()`. Simple stand-ins with `reflects(o, true, true)` are drawn in the mirror and nowhere else.
- Water is one flat quad: the ground hides it outside the shore.
