import * as THREE from 'three'
import type { Viewed } from './scatter.three.ts'

/**
 * Keeps the shadows of still things from one frame to the next. They are drawn again only when
 * the light has moved or `refresh()` is called; each frame then starts from a copy and adds
 * just the things that move. Anything not named with `still()` counts as moving, so new things
 * are always right, and naming them makes them cheap.
 *
 * Move the light in small steps rather than a little every frame, or nothing is saved.
 * An object may bring simpler shapes for its shadow in `userData.shade`.
 */
export function cacheShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene, light: THREE.DirectionalLight | THREE.SpotLight) {
  const map = renderer.shadowMap, draw = map.render.bind(map), shadow = light.shadow
  const root = () => Object.assign(new THREE.Group(), { matrixWorldAutoUpdate: false })
  const stillRoot = root(), movingRoot = root(), nothing: THREE.Object3D[] = []
  const known = new Set<THREE.Object3D>(), viewed: Viewed[] = [], seen = new THREE.Matrix4(), now = new THREE.Matrix4()
  let kept: THREE.WebGLRenderTarget | null = null, live: THREE.WebGLRenderTarget | null = null, stale = true, due = false, redraws = 0
  map.autoUpdate = false
  const pass = (lights: THREE.Light[], from: THREE.Object3D, camera: THREE.Camera) => {
    map.needsUpdate = true
    draw(lights as never, from as THREE.Scene, camera)
  }
  map.render = (lights: THREE.Light[], from: THREE.Scene, camera: THREE.Camera) => {
    if (!due || !map.enabled || !lights.length || from !== scene) return
    due = false
    if (kept && kept.width !== shadow.mapSize.x) {
      for (const t of [kept, live]) { t?.depthTexture?.dispose(); t?.dispose() }
      kept = live = null
    }
    now.copy(light.matrixWorld).multiply(light.target.matrixWorld)
    if (stale || !kept || !now.equals(seen)) {
      seen.copy(now)
      stale = false
      redraws++
      shadow.updateMatrices(light as never)
      for (const v of viewed) v.view(shadow.camera)
      shadow.map = kept
      pass(lights, stillRoot, camera)
      kept = shadow.map as THREE.WebGLRenderTarget
    }
    if (!live) {
      shadow.map = null
      movingRoot.children = nothing
      pass(lights, movingRoot, camera)
      live = shadow.map as unknown as THREE.WebGLRenderTarget
    }
    renderer.copyTextureToTexture(kept!.depthTexture!, live!.depthTexture!)
    shadow.map = live
    movingRoot.children = moving
    moving.length = 0
    for (const x of scene.children) if (!known.has(x)) moving.push(x)
    // draw on top of the copy instead of wiping it
    const clear = renderer.clear
    renderer.clear = () => {}
    try { pass(lights, movingRoot, camera) } finally { renderer.clear = clear }
  }
  const moving: THREE.Object3D[] = []
  return {
    /** How often the still shadows have been drawn, for tests. */
    get redraws() { return redraws },
    /** Call once a frame, just before the main picture. Reflections drawn earlier use the shadows of the frame before. */
    frame() { due = true },
    /** The still things have changed: one was added, removed, or grew. */
    refresh() { stale = true },
    /** Top-level objects whose shadows can be kept. */
    still(...objects: THREE.Object3D[]) {
      for (const x of objects) {
        x.updateWorldMatrix(true, true)
        known.add(x)
        stillRoot.children.push(x)
        x.traverse((y) => {
          const shade = y.userData.shade as THREE.Object3D | undefined
          if (!shade) return
          shade.matrixAutoUpdate = shade.matrixWorldAutoUpdate = false
          shade.matrixWorld.copy(y.matrixWorld)
          for (const c of shade.children) c.updateMatrixWorld(true)
          stillRoot.children.push(shade)
          if (shade.userData.viewed) viewed.push(shade.userData.viewed)
        })
      }
      stale = true
    },
    forget(object: THREE.Object3D) {
      known.delete(object)
      stillRoot.children = stillRoot.children.filter((x) => x !== object && !under(x, object))
      stale = true
    },
  }
  function under(shade: THREE.Object3D, owner: THREE.Object3D) {
    let found = false
    owner.traverse((y) => { if (y.userData.shade === shade) found = true })
    return found
  }
}
export type ShadowCache = ReturnType<typeof cacheShadows>
