import * as THREE from 'three'
import type { Viewed } from './scatter.three.ts'

export function cacheShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene, light: THREE.DirectionalLight | THREE.SpotLight) {
  const map = renderer.shadowMap, draw = map.render.bind(map), shadow = light.shadow
  const root = () => Object.assign(new THREE.Group(), { matrixWorldAutoUpdate: false })
  const stillRoot = root(), movingRoot = root(), nothing: THREE.Object3D[] = []
  const known = new Set<THREE.Object3D>(), viewed: Viewed[] = [], seen = new THREE.Matrix4(), now = new THREE.Matrix4()
  let unseen: THREE.Object3D[] = []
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
      for (const x of unseen) x.visible = true
      pass(lights, stillRoot, camera)
      for (const x of unseen) x.visible = false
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
    const clear = renderer.clear
    renderer.clear = () => {}
    try { pass(lights, movingRoot, camera) } finally { renderer.clear = clear }
  }
  const moving: THREE.Object3D[] = []
  return {
    get redraws() { return redraws },
    frame() { due = true },
    refresh() { stale = true },
    unseen(objects: THREE.Object3D[]) { unseen = objects.filter((x) => known.has(x)) },
    still(...objects: THREE.Object3D[]) {
      for (const x of objects) {
        x.updateWorldMatrix(true, true)
        if (!within(x)) stillRoot.children.push(x)
        known.add(x)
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
  function within(x: THREE.Object3D) {
    for (let p = x.parent; p; p = p.parent) if (known.has(p)) return true
    return false
  }
  function under(shade: THREE.Object3D, owner: THREE.Object3D) {
    let found = false
    owner.traverse((y) => { if (y.userData.shade === shade) found = true })
    return found
  }
}
export type ShadowCache = ReturnType<typeof cacheShadows>
