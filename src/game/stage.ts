import * as THREE from 'three'
import { cacheShadows } from '../../engine/perf/shadows.three.ts'
import { mergeMoving, mergeStill } from '../../engine/perf/merge.three.ts'
import { scatterFrom, type Viewed } from '../../engine/perf/scatter.three.ts'
import { lambert } from '../world/mist'

const PLAIN = lambert({}).customProgramCacheKey()
/** Painted and unpainted surfaces that differ only in colour can be drawn together. */
export function alike(m: THREE.Material) {
  if (!(m instanceof THREE.MeshLambertMaterial) || m.map || m.alphaMap || m.transparent || m.alphaTest || m.flatShading || m.emissive.getHex()) return null
  const key = m.customProgramCacheKey()
  const known = key === PLAIN || (m.userData.plain && key.replace('true', 'false') === PLAIN) || m.userData.seeThrough === 'eaves' && !m.userData.paint
  return known ? key + m.side + (m.userData.seeThrough ?? '') : null
}

/**
 * Where things join the scene. Whatever is added here is drawn cheaply; plain `scene.add` also
 * works and is always correct, only slower.
 */
export function makeStage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight) {
  const shadows = cacheShadows(renderer, scene, sun), viewed: { layers: THREE.Layers; it: Viewed }[] = []
  // Each camera, reflections included, is shown only what it can see.
  scene.onBeforeRender = (_r, _s, camera) => { for (const v of viewed) if (v.layers.test(camera.layers)) v.it.view(camera) }
  return {
    shadows,
    /**
     * Things that stay put. Small meshes are joined by material, big sets of copies are culled one by
     * one, and their shadows are kept. Parts that move on their own need `userData.moves = true`.
     * After changing one of them, call `shadows.refresh()`.
     */
    still(...objects: THREE.Object3D[]) {
      for (const o of objects) {
        scene.add(o)
        const loose: THREE.InstancedMesh[] = []
        o.traverse((x) => { if (x instanceof THREE.InstancedMesh && !x.frustumCulled && !under(x)) loose.push(x) })
        for (const m of loose) {
          const s = scatterFrom(m, { reach: 0.6 })
          m.removeFromParent()
          scene.add(s.group)
          shadows.still(s.group)
          viewed.push({ layers: s.group.layers, it: s })
        }
        mergeStill(o, { alike })
        o.traverse((x) => { if (x.userData.viewed) viewed.push({ layers: x.layers, it: x.userData.viewed }) })
      }
      shadows.still(...objects)
    },
    /** Gets every shader ready while the page stays responsive, so the first picture does not stutter. */
    async prepare(camera: THREE.Camera, target: THREE.WebGLRenderTarget) {
      const before = renderer.getRenderTarget(), parallel = renderer.extensions.has('KHR_parallel_shader_compile')
      renderer.setRenderTarget(target) // shaders depend on where they draw
      const ready = parallel ? renderer.compileAsync(scene, camera) : void renderer.compile(scene, camera)
      renderer.setRenderTarget(before)
      await Promise.race([ready, new Promise((r) => setTimeout(r, 8000))])
    },
    /** One thing that comes and goes, or moves as a whole. It keeps its place, but leaves its parent. */
    loose(o: THREE.Object3D) { scene.attach(mergeStill(o, { alike })) },
    /** Creatures and other groups of small moving pieces: drawn as one, moved as before. */
    moving(o: THREE.Object3D, bounds?: THREE.Sphere) { scene.add(mergeMoving(o, { alike, bounds })) },
  }
  function under(x: THREE.Object3D) {
    for (let p: THREE.Object3D | null = x; p; p = p.parent) if (p.userData.viewed) return true
    return false
  }
}
