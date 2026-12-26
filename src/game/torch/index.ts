import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeFire } from '../../world/fire'
import { lambert } from '../../world/mist'
import { fromYard, height } from '../../world/terrain'
import type { Sound } from '../audio'
import type { Particles } from '../particles'
import type { Player } from '../player'
import { save } from '../save'
import { createTorch } from './rules'

const BY_HOME = [[3.9, 3.7], [1.6, 5.8], [-3.7, 5.4], [5.7, 1.4], [-5.9, 1.6], [5.4, -2.7], [-5.4, -2.6], [-0.6, -4.6], [6.3, 5.4], [-6.4, 4.8]]
const BY_PATH = [[-0.6, 12.9], [6.6, 8.2], [9.1, 2.6], [5.4, -5.2], [9.6, -11.6], [13.9, -19.4], [12.2, -25.2], [17.2, -30.4]]
const BACK = 90, REACH = 1.15, TIP = 0.44
const HOLD = { arm: -0.5, out: 0.3, elbow: -1.15, ease: 7 }
const FLAME = {
  base: 0, tongues: [{ reach: 0, wide: 0.2, tall: 0.36 }, { reach: 0.02, wide: 0.16, tall: 0.28 }, { reach: 0.03, wide: 0.14, tall: 0.22 }],
  logs: { thick: 0.01, long: 0.01, laid: [] }, coals: { count: 1, spread: 0.01, y: 0 },
}

export function makeTorch({ player, sound, sparks }: { player: Player; sound: Sound; sparks: Particles }) {
  const rules = createTorch(save.section('torch', () => rules))
  const group = new THREE.Group(), hand = new THREE.Group(), fire = makeFire(FLAME), at = new THREE.Vector3()
  const wood = lambert({ color: '#b08a5c', emissive: '#c79a63', emissiveIntensity: 0.22 })
  const spots = [...BY_HOME.map(([x, z]) => fromYard(x, z)), ...BY_PATH.map(([x, z]) => ({ x, z }))].map((p, i) => ({ ...p, turn: i * 2.3, gone: 0 }))
  const lay = (g: THREE.BufferGeometry, x: number, y: number, z: number, turn: number, tilt = 0) => g.rotateZ(tilt).rotateY(turn).translate(x, y, z)
  const twig = () => new THREE.CylinderGeometry(0.018, 0.028, 0.62, 6).rotateZ(Math.PI / 2)
  const pile = mergeGeometries([lay(twig(), 0, 0.02, 0, 0), lay(twig(), 0.03, 0.02, 0.08, 0.5), lay(twig(), -0.05, 0.02, -0.07, -0.35), lay(new THREE.CylinderGeometry(0.01, 0.016, 0.2, 5), 0.14, 0.07, 0.03, 0, -0.7)])
  const twigs = new THREE.InstancedMesh(pile, wood, spots.length), dummy = new THREE.Object3D()
  twigs.frustumCulled = false
  const show = (i: number, on: boolean) => {
    const s = spots[i]
    dummy.position.set(s.x, height(s.x, s.z) + 0.05, s.z)
    dummy.rotation.y = s.turn
    dummy.scale.setScalar(on ? 1 : 0)
    dummy.updateMatrix()
    twigs.setMatrixAt(i, dummy.matrix)
    twigs.instanceMatrix.needsUpdate = true
  }
  spots.forEach((_, i) => show(i, true))
  group.add(twigs)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 0.5, 8).translate(0, 0.16, 0), lambert({ color: '#6a4c35' })), wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.1, 9).translate(0, TIP - 0.05, 0), lambert({ color: '#4a382c' }))
  handle.castShadow = true
  fire.group.position.y = TIP - 0.02
  hand.add(handle, wrap, fire.group)
  hand.position.set(-0.012, -0.23, 0.02)
  hand.visible = false
  player.rig.elbows[0].add(hand)
  let held = 0, nextSpark = 0

  return {
    group, rules,
    get lit() { return rules.lit },
    get flame() { return rules.flame },
    tip: (out: THREE.Vector3) => hand.localToWorld(out.set(0, TIP + 0.16, 0)),
    light() {
      if (!rules.light()) return false
      sound.kindle(true)
      save.flush()
      return true
    },
    putOut() { rules.putOut(); save.flush() },
    gather(open: boolean, dt: number, onStick: () => void) {
      group.visible = open
      spots.forEach((s, i) => {
        if (s.gone > 0 && (s.gone -= dt) <= 0) show(i, true)
        if (!open || s.gone > 0 || player.busy || Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > REACH || !rules.add()) return
        s.gone = BACK
        show(i, false)
        if (!player.doing) player.act('pickup')
        sound.pickup()
        onStick()
        save.flush()
      })
    },
    update(dt: number, time: number, night: number) {
      const said = rules.update(dt, night), { rig } = player
      held += ((rules.lit && !player.doing ? 1 : 0) - held) * (1 - Math.exp(-HOLD.ease * dt))
      hand.visible = rules.lit
      if (held > 0.01) {
        rig.arms[0].rotation.x = THREE.MathUtils.lerp(rig.arms[0].rotation.x, HOLD.arm, held)
        rig.arms[0].rotation.z = THREE.MathUtils.lerp(rig.arms[0].rotation.z, -HOLD.out, held)
        rig.elbows[0].rotation.x = THREE.MathUtils.lerp(rig.elbows[0].rotation.x, HOLD.elbow, held)
      }
      hand.rotation.x = -(rig.arms[0].rotation.x + rig.elbows[0].rotation.x) + 0.12
      fire.set(rules.flame, time)
      if (rules.lit && time > nextSpark) {
        nextSpark = time + 0.16
        hand.localToWorld(at.set(0, TIP + 0.2, 0))
        sparks.add(at.x, at.y, at.z, { v: [0, 0.5, 0], spread: 0.2, life: 0.7, size: 0.03, color: '#ffae4a' })
      }
      return said
    },
  }
}
export type HeldTorch = ReturnType<typeof makeTorch>
