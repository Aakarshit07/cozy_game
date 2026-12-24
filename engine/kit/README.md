# kit

Buildings from small named parts, a recipe of settings and a seed. It measures, places, names and checks the parts, and
says where each stone or tile goes. It draws nothing and has no dependencies, so the shapes and colours stay in your game.

```ts
import { courses, createKit, place, shingles, type Recipe } from './engine/kit/index.ts'

const kit = createKit({
  limits: { width: [4, 10], depth: [3, 7], height: [2, 4], rise: [1, 4], eaves: [0, 1] },
  gap: 0.1,    // least room between two parts on one wall
  corner: 0.2, // least room between a part and the end of its wall
  kinds: {
    gate: { on: 'wall', width: 1.4, from: 0, to: 2, hole: { width: 1.5, from: 0, to: 2.1 } },
    hatch: { on: 'wall', width: 0.8, from: 0.9, to: 1.8 },
    vent: { on: 'roof', width: 0.5, depth: 0.5, sunk: 0.1, above: 0.4 },
  },
  states: { roof: ['whole', 'torn'], hatch: ['shut', 'stuck'] }, // the first is the usual one
})

const barn: Recipe = {
  seed: 7,
  size: { width: 6, depth: 4, height: 2.5, rise: 2, eaves: 0.5 },
  parts: {
    gate: { kind: 'gate', on: 'front', at: 0 },
    'hay hatch': { kind: 'hatch', on: 'left', at: 0.6 },
    vent: { kind: 'vent', on: 'roof', x: 1, z: -0.4 },
  },
  states: { roof: 'torn' },
}

kit.problems({ ...barn, states: { roof: 'gone' } }) // ['roof cannot be gone, only whole or torn']

const house = kit.plan(barn) // throws the same reasons
house.part('roof')!.state    // 'torn'

const wall = house.part('front wall')!, r = house.random(wall.name)
for (const { u, y, w, h } of courses(r, wall.width, 0, 0.8, [0.2, 0.1], [0.3, 0.3])) {
  const { x, z } = place(wall, u - wall.width / 2)
  if (!house.inHole('front', { x, y, z })) console.log('stone', x, y + h / 2, z, w, h)
}
for (const { x, down } of shingles(house.roof.width, house.roof.length, 0.3, 0.3, 0.2)) {
  const { y, out } = house.roof.at(down, 0.1)
  console.log('tile', x, y, out)
}
```

- **Space**: the house stands on `y = 0` with its middle at the origin, its front towards `+z` and its ridge along `x`.
  `at` is `x` on the front and back, and `z` on the left and right.
- **Parts**: four walls (`front wall`), four corners (`front left corner`) and the `roof` come with every house. Yours are
  added under the names you give them. `place(part, across, out)` is a point beside a part, seen from outside.
- **Kinds**: `width`, `from` and `to` are the room a part needs. `spread` is a wider room, such as open shutters or a
  chimney's cap. `hole` is where nothing else may be laid; a part can set its own in the recipe. A part with `tight: true`
  asks only for its `width` and may stand close to a corner or a neighbour.
- **States**: change one name in `states` and plan again. Every other part keeps its place and its numbers.
- **Bad recipes**: `problems` lists every reason, for missing parts, text in place of numbers and unknown names too. Pass the
  names of your own extras as a second argument, so that they may have a seed: `kit.problems(barn, ['ivy'])`.
- **Seeds**: every name has its own numbers, so changing one part never reshuffles another. `seeds` fixes the number for one name.
- **Laying**: `layers`, `courses` and `shingles` leave no gaps. The first two take their numbers as they go, so use the same
  `r` inside the loop for tilt and colour.
- **Roof**: `heightAt(z)` is its height over the house, and `at(down, lift)` a point down the slope from the ridge.
