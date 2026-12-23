import * as THREE from 'three'

export function cloneMaterial<T extends THREE.Material>(m: T): T {
  const c = m.clone() as T, defines = (m as { defines?: Record<string, unknown> }).defines
  if (defines) Object.assign(c, { defines: { ...defines } })
  c.onBeforeCompile = m.onBeforeCompile
  c.customProgramCacheKey = m.customProgramCacheKey
  return c
}
