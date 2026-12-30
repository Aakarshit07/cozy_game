# wardrobe

Mix and match outfits as data: slots, pieces, dyes, and rules for what covers, hides or clashes with what. It draws nothing and has no dependencies, so it suits a 3D character, a paper doll or a spaceship's paint shop.

```ts
import { createWardrobe, type Shown } from './engine/wardrobe/index.ts'

const locker = createWardrobe({
  slots: [
    { id: 'helmet', name: 'Helmet', palette: 'paint', optional: true },
    { id: 'suit', name: 'Suit', palette: 'paint' },        // required: never empty
    { id: 'pack', name: 'Backpack', palette: 'paint', optional: true },
  ],
  palettes: { paint: [
    { id: 'white', name: 'White', color: '#eeeeee', neutral: true },
    { id: 'orange', name: 'Orange', color: '#e08030' },
    { id: 'blue', name: 'Blue', color: '#3060a0' },
  ] },
  pieces: [
    { id: 'bubble', slot: 'helmet', name: 'Bubble helmet', dyes: ['white'] },
    { id: 'flightsuit', slot: 'suit', name: 'Flight suit', dyes: ['orange', 'white'], parts: ['Cloth', 'Stripes'] },
    { id: 'hardshell', slot: 'suit', name: 'Hard shell', dyes: ['white'], hides: ['helmet'], covers: ['back'] },
    { id: 'jetpack', slot: 'pack', name: 'Jetpack', dyes: ['blue'], clashes: ['hardshell'], locked: true },
  ],
  start: { suit: { piece: 'flightsuit', dyes: ['orange', 'white'] } },
})

const draw = (look: Shown[]) => { for (const { slot, piece, colors, covered } of look) console.log(slot, piece, colors, covered) }
draw(locker.look())                            // suit flightsuit ['#e08030', '#eeeeee'] []
locker.onChange(() => draw(locker.look()))
locker.unlock('jetpack')
locker.wear('jetpack')                         // { ok: true, removed: [] }
locker.wear('hardshell')                       // { ok: true, removed: ['jetpack'] }: they clash, the newer choice wins
locker.recolour('suit', 'blue')                // a third argument picks the part
locker.wearAll(locker.random(42, { keep: ['pack'] }))
```

**Rules** go on either piece and name a slot, a piece or `#tag`.
- `clashes`: never worn together. The older piece comes off, or is swapped if its slot is required.
- `look(outfit)` shows any outfit without putting it on, for a second character or a preview.
- `hides`: the other piece stays on but leaves `look()`, and returns when it can be seen. Choosing a hidden piece takes off whatever hides it.
- `covers`: free names for areas. Other pieces get them in `covered`, so your drawing can trim what is beneath.

**Who may wear what**: a piece with `for: 'pilot'` is only for that wearer, and a piece without `for` suits everyone. `dressFor('pilot', usual)` sets the wearer, takes off what is not theirs, and fills required slots from their usual outfit. `dressFor(null)` lifts the rule. `look(outfit)` ignores the wearer.

**Random outfits** use one strong colour, a neighbour or opposite of it, and `neutral` dyes. Slots marked `free` take any colour.

**Saving**: `restore(data)` accepts anything `toJSON()` ever gave. Unknown pieces and dyes are dropped, required slots refilled, and `{ dropped }` names what went.

Mistakes in the catalogue throw when it is created, never later.
