import * as THREE from 'three'
import { box, mesh } from '../../world/bits'
import { lambert } from '../../world/mist'
import { makePaper, makeSeedBag, makeTin } from '../../world/neighbours'

const UP = 1.42, OUT = 0.42
export function makeBundle() {
  const bundle = new THREE.Group(), reed = lambert({ color: '#a3a85f' }), head = lambert({ color: '#7a5138' }), pole = lambert({ color: '#8f7657' })
  for (let i = 0; i < 9; i++) {
    const long = 0.62 + (i % 3) * 0.06, thick = i % 4 === 0, y = ((i % 3) - 1) * 0.032, z = (Math.floor(i / 3) - 1) * 0.04
    bundle.add(mesh(new THREE.CylinderGeometry(thick ? 0.013 : 0.006, thick ? 0.015 : 0.008, long, 6).rotateZ(Math.PI / 2), thick ? pole : reed, 0, y, z))
    if (!thick) bundle.add(mesh(new THREE.CapsuleGeometry(0.013, 0.07, 3, 7).rotateZ(Math.PI / 2), head, -long / 2, y, z))
  }
  bundle.add(mesh(new THREE.TorusGeometry(0.066, 0.009, 6, 14).rotateY(Math.PI / 2), lambert({ color: '#b5523f' }), 0.02, 0, 0))
  return bundle
}
export function makeShelf() {
  const group = new THREE.Group(), wood = lambert({ color: '#ad8356' }), bundle = makeBundle()
  bundle.position.set(-0.42, UP + 0.085, OUT - 0.02)
  group.add(mesh(box(1.5, 0.05, 0.24, 0.015, 1), wood, 0, UP, OUT))
  for (const s of [-1, 1]) group.add(mesh(box(0.05, 0.13, 0.16, 0.012, 1), wood, s * 0.38, UP - 0.08, OUT - 0.03))
  const seeds = makeSeedBag(), tin = makeTin(), recipe = makePaper(0.2, 0.26)
  seeds.position.set(0.32, UP + 0.025, OUT)
  tin.scale.setScalar(0.62)
  tin.position.set(-0.05, UP + 0.165, OUT - 0.03)
  tin.rotation.x = -0.2
  recipe.position.set(0.6, UP + 0.15, OUT - 0.03)
  recipe.rotation.x = -0.25
  for (const o of [seeds, tin, recipe, bundle]) { o.visible = false; group.add(o) }
  return { group, seeds, tin, recipe, bundle }
}
