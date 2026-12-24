import { makeHouse } from './house/house'
import { COTTAGE_RECIPE } from './house/recipe'
import { COTTAGE } from './terrain'

export function makeCottage() {
  const { group, lampGlass, smoke, update } = makeHouse(COTTAGE_RECIPE)
  group.position.set(COTTAGE.x, 0, COTTAGE.z)
  group.rotation.y = COTTAGE.turn
  group.updateMatrixWorld(true)
  return { group, lampGlass, chimney: group.localToWorld(smoke[0]), update }
}
