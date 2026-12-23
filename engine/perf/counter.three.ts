import * as THREE from 'three'

export type Tally = { calls: number; triangles: number }
export function countPasses(renderer: THREE.WebGLRenderer, scene: THREE.Scene, main?: THREE.Camera) {
  const draw = renderer.renderBufferDirect, info = renderer.info
  let on: Record<string, Tally> | null = null
  renderer.renderBufferDirect = function (camera, from, geometry, material, object, group) {
    const calls = info.render.calls, triangles = info.render.triangles
    draw.call(renderer, camera, from, geometry, material, object, group)
    if (!on) return
    const t = (on[from === null ? 'shadow' : from !== scene ? 'screen' : main && camera !== main ? 'other' : 'world'] ??= { calls: 0, triangles: 0 })
    t.calls += info.render.calls - calls
    t.triangles += info.render.triangles - triangles
  }
  return {
    during(frame: () => void) {
      const result: Record<string, Tally> = { shadow: { calls: 0, triangles: 0 }, world: { calls: 0, triangles: 0 }, other: { calls: 0, triangles: 0 }, screen: { calls: 0, triangles: 0 } }
      on = result
      frame()
      on = null
      const all = Object.values(result).reduce((a, b) => ({ calls: a.calls + b.calls, triangles: a.triangles + b.triangles }), { calls: 0, triangles: 0 })
      return { ...result, all }
    },
    stop() { renderer.renderBufferDirect = draw },
  }
}
