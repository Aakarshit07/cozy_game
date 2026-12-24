import { makeHouse, type Swap } from './house/house'
import { COTTAGE_RECIPE } from './house/recipe'
import { COTTAGE } from './terrain'

export function makeCottage(swap: Swap) {
  const { group, smoke, ...house } = makeHouse(COTTAGE_RECIPE, swap)
  group.position.set(COTTAGE.x, 0, COTTAGE.z)
  group.rotation.y = COTTAGE.turn
  group.updateMatrixWorld(true)
  return { ...house, group, chimney: group.localToWorld(smoke[0]) }
}
