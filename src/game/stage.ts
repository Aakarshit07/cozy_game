import * as THREE from 'three'
import { cacheShadows } from '../../engine/perf/shadows.three.ts'
import { mergeMoving, mergeStill } from '../../engine/perf/merge.three.ts'
import { scatterFrom, type Viewed } from '../../engine/perf/scatter.three.ts'
import { lambert } from '../world/mist'

const PLAIN = lambert({}).customProgramCacheKey()
export function alike(m: THREE.Material) {
  if (!(m instanceof THREE.MeshLambertMaterial) || m.map || m.alphaMap || m.transparent || m.alphaTest || m.flatShading || m.emissive.getHex()) return null
  const key = m.customProgramCacheKey()
  const known = key === PLAIN || (m.userData.plain && key.replace('true', 'false') === PLAIN) || m.userData.seeThrough === 'eaves' && !m.userData.paint
  return known ? key + m.side + (m.userData.seeThrough ?? '') : null
}

export function makeStage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight) {
  const shadows = cacheShadows(renderer, scene, sun), viewed: { layers: THREE.Layers; it: Viewed }[] = []
  scene.onBeforeRender = (_r, _s, camera) => { for (const v of viewed) if (v.layers.test(camera.layers)) v.it.view(camera) }
  return {
    shadows,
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
        const changing: THREE.Object3D[] = []
        o.traverse((x) => { if (x.userData.changes) changing.push(x) })
        mergeStill(o, { alike, keep: changing })
        for (const x of changing) mergeStill(x, { alike })
        o.traverse((x) => { if (x.userData.viewed) viewed.push({ layers: x.layers, it: x.userData.viewed }) })
      }
      shadows.still(...objects)
    },
    swap(from: THREE.Object3D, to: THREE.Object3D) {
      from.parent!.add(to)
      mergeStill(to, { alike })
      shadows.forget(from)
      shadows.still(to)
      from.removeFromParent()
      free(from)
    },
    async prepare(camera: THREE.Camera, target: THREE.WebGLRenderTarget) {
      const before = renderer.getRenderTarget(), parallel = renderer.extensions.has('KHR_parallel_shader_compile')
      renderer.setRenderTarget(target)
      const ready = parallel ? renderer.compileAsync(scene, camera) : void renderer.compile(scene, camera)
      renderer.setRenderTarget(before)
      await Promise.race([ready, new Promise((r) => setTimeout(r, 8000))])
    },
    loose(o: THREE.Object3D) { scene.attach(mergeStill(o, { alike })) },
    moving(o: THREE.Object3D, bounds?: THREE.Sphere) { scene.add(mergeMoving(o, { alike, bounds })) },
  }
  function under(x: THREE.Object3D) {
    for (let p: THREE.Object3D | null = x; p; p = p.parent) if (p.userData.viewed) return true
    return false
  }
}

function free(o: THREE.Object3D) {
  o.traverse((x) => {
    if (x instanceof THREE.InstancedMesh) {
      x.dispose()
      x.userData.shade?.dispose()
    } else if (x instanceof THREE.Mesh) x.geometry.dispose()
  })
}
