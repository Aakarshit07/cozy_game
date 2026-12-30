# save

Keeps progress between visits, one named section per system. No dependencies.

```ts
const save = createSave({ key: 'my-game', version: 1 })
const old = save.section('farm', () => farm.toJSON()) // what was saved last time, or undefined
save.flush()                                          // false if the browser refused
```

`save.startOver(['settings'])` forgets everything but the sections named; reload afterwards.

`save.moveOn({ story: later })` saves everything with the named sections replaced; reload afterwards.

Raise `version` and pass `migrate` when a section changes shape. Where storage is blocked, it keeps working in memory for that visit.
