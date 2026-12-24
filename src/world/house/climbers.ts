import * as THREE from 'three'
import { place, type Random } from '../../../engine/kit/index.ts'
import { pick } from '../bits.ts'
import type { Climber } from './recipe.ts'
import { overTear, sag } from './roof.ts'
import type { Site } from './site.ts'

const STEP = 0.075
const STEM = 0.026
const UNDER_EAVES = 0.25
const WINDOW = { half: 1.2, from: 0.5, to: 2.35 }
const UP = new THREE.Vector3(0, 1, 0)
type Trellis = { normal: THREE.Vector3; at: (u: number, v: number) => THREE.Vector3 | null }

export function climbers(site: Site) {
  for (const [name, climber] of Object.entries(site.recipe.climbers ?? {})) {
    const r = site.house.random(name), on = trellis(site, climber)
    for (let i = 0; i < climber.stems; i++) stem(site, climber, on, r)
  }
}

function trellis({ house, recipe: { tear } }: Site, { on, neat }: Climber): Trellis {
  const { size: { width, depth }, roof } = house, w = width / 2, d = depth / 2
  if (on === 'roof') return {
    normal: new THREE.Vector3(0, Math.cos(roof.slope), Math.sin(roof.slope)),
    at(x, v) {
      const down = roof.length - v, { y, out } = roof.at(down)
      return down < 0.4 || Math.abs(x) > w + 0.5 || (tear && overTear(tear, x, down)) ? null : new THREE.Vector3(x, y + 0.14 + sag(width, x), out + 0.1)
    },
  }
  const long = on === 'front' || on === 'back', s = on === 'front' || on === 'right' ? 1 : -1
  const windows = neat ? house.parts.filter((p) => p.kind === 'window' && p.side === on).map((p) => place(p, 0, 0)) : []
  const overWindow = (p: THREE.Vector3) => p.y > WINDOW.from && p.y < WINDOW.to && windows.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < WINDOW.half)
  return {
    normal: long ? new THREE.Vector3(0, 0, s) : new THREE.Vector3(s, 0, 0),
    at(u, y) {
      const p = long ? new THREE.Vector3(u, y, s * (d + 0.1)) : new THREE.Vector3(s * (w + 0.1), y, u)
      const past = long ? u < -w - 0.05 || u > w || y > roof.heightAt(d + UNDER_EAVES) : Math.abs(u) > d || y > roof.heightAt(u) - 0.25
      return past || house.inHole(on, p) || overWindow(p) ? null : p
    },
  }
}

function stem(site: Site, { from, spread, reach, roses }: Climber, on: Trellis, r: Random) {
  let u = from + r() * spread, v = 0, lean = (r() - 0.5) * 0.5, last: THREE.Vector3 | null = null
  const top = reach * (0.55 + r() * 0.45)
  for (let joint = 0; v < top;) {
    lean = lean * 0.93 + (r() - 0.5) * 0.5
    u += Math.sin(lean) * STEP
    v += Math.cos(lean) * STEP
    const at = on.at(u, v)?.addScaledVector(on.normal, 0.03) ?? null
    if (at && last) twig(site, last, at, STEM * (1 - (v / top) * 0.7))
    last = at
    if (at && !(joint++ % 2 && r() < 0.25)) leaf(site, at, on.normal, roses, r)
  }
}

const twist = new THREE.Quaternion(), turn = new THREE.Euler(0, 0, 0, 'YXZ')
function twig({ heaps }: Site, from: THREE.Vector3, to: THREE.Vector3, thick: number) {
  const way = to.clone().sub(from), long = way.length(), middle = from.clone().lerp(to, 0.5)
  if (long >= 0.3) return
  turn.setFromQuaternion(twist.setFromUnitVectors(UP, way.normalize()))
  heaps.stems.add([middle.x, middle.y, middle.z], [turn.x, turn.y, turn.z], [thick, long * 1.15, thick], '#7d6346')
}

function leaf({ recipe: { colours }, heaps }: Site, at: THREE.Vector3, normal: THREE.Vector3, roses: number, r: Random) {
  const p = new THREE.Vector3((r() - 0.5) * 0.26, (r() - 0.5) * 0.16, (r() - 0.5) * 0.26).add(at).addScaledVector(normal, 0.07 + r() * 0.07)
  const tilt = new THREE.Vector3((r() - 0.5) * 0.7, 0.2 + r() * 0.6, (r() - 0.5) * 0.7).add(normal).normalize()
  heaps.vine.stick(p, tilt, Math.PI + (r() - 0.5) * 1.8, 0.6 + r() * 0.75, pick(r, colours.leaves), 0.82 + r() * 0.36)
  if (r() < roses * 1.5) heaps.roses.stick(p.addScaledVector(normal, 0.05), tilt, r() * 6, 1 + r() * 0.7, pick(r, colours.roses))
}
