# inventory

Counts of things, by name. For seeds, harvests, ingredients or goods for sale. No dependencies.

```js
import { createInventory } from './engine/inventory/index.ts'

const bag = createInventory({ flour: 2 }) // what toJSON() gave last time, or nothing
bag.add('egg', 3)
bag.take('flour', 5) // false, and nothing is taken
bag.take('flour', 2) // true
bag.list()           // [['egg', 3]]
JSON.stringify(bag)  // {"egg":3}
```

Broken counts in an old save are dropped. Names it has never seen are kept.
