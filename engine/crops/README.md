# crops

Plots, planting, watering, growth and harvest. It only does the sums, so you can draw it any way you like. No dependencies.

```ts
import { createGarden, type Crop } from './engine/crops/index.ts'

// Time here is in minutes. Any unit works, as long as you use one throughout.
const crops: Crop[] = [
  { id: 'basil', name: 'Basil', stages: 4, time: 10, yields: [2, 3], seeds: [1, 2] },
  { id: 'chilli', name: 'Chilli', stages: 5, time: 30, yields: [1, 4], seeds: [1, 1], again: { times: 3, time: 12 }, seasons: ['summer'] },
]
const garden = createGarden({ crops, plots: 6, soak: 8, dry: 0.5, seed: 42 })

garden.plant(0, 'basil')            // true
garden.plant(1, 'chilli', 'winter') // false: wrong season
garden.water(0)                     // wet for the next 8 minutes
garden.advance(5)                   // [{ plot: 0, crop: 'basil', stage: 1, ripe: false }]
garden.look(0)                      // { crop: 'basil', stage: 1, stages: 4, progress: 0.5, ripe: false }
garden.ready(0)                     // 7: three more wet minutes, then four dry ones
garden.advance(7)
const got = garden.harvest(0)       // { crop: 'basil', amount: 2 or 3, seeds: 1 or 2, stays: false }

const text = JSON.stringify(garden)
const later = createGarden({ crops, plots: 6, soak: 8, dry: 0.5, saved: JSON.parse(text) })
```

- **Growth**: `time` is how long a crop takes in wet soil. Dry soil slows it to `dry` and nothing ever dies.
- **Time**: one long `advance` gives the same garden as many short ones, so time away is a single call.
- **Drawing**: call `look` and `wet` for each plot. `advance` tells you which plants just changed.
- **Seeds**: the garden does not count seeds or goods. Keep them wherever you like, for example in `engine/inventory`.
- **Never run out**: give every crop at least 1 in `seeds`.
- **Old saves**: crops that no longer exist leave an empty plot, and broken numbers are ignored.
- A mistake in the crop list throws straight away, with the crop's id.
