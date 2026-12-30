import test from 'node:test'
import assert from 'node:assert/strict'
import { createWardrobe, harmonious, type Catalog, type Outfit } from './index.ts'

const catalog = (): Catalog => ({
  slots: [
    { id: 'hat', name: 'Hat', palette: 'cloth', optional: true },
    { id: 'hair', name: 'Hair', palette: 'hair', free: true },
    { id: 'coat', name: 'Coat', palette: 'cloth', optional: true },
    { id: 'top', name: 'Top', palette: 'cloth' },
    { id: 'legs', name: 'Legs', palette: 'cloth' },
    { id: 'feet', name: 'Feet', palette: 'cloth' },
  ],
  palettes: {
    hair: [{ id: 'dark', name: 'Dark', color: '#222222' }, { id: 'fair', name: 'Fair', color: '#ddcc88' }],
    cloth: [
      { id: 'cream', name: 'Cream', color: '#eee4cc', neutral: true }, { id: 'soot', name: 'Soot', color: '#444444', neutral: true }, { id: 'oat', name: 'Oat', color: '#b0a080', neutral: true },
      { id: 'red', name: 'Red', color: '#a04030' }, { id: 'gold', name: 'Gold', color: '#b09030' }, { id: 'green', name: 'Green', color: '#507040' }, { id: 'blue', name: 'Blue', color: '#406080' },
    ],
  },
  pieces: [
    { id: 'cap', slot: 'hat', name: 'Cap', dyes: ['red'] },
    { id: 'crown', slot: 'hat', name: 'Crown', dyes: ['gold'], locked: true },
    { id: 'bob', slot: 'hair', name: 'Bob', dyes: ['dark'] },
    { id: 'hoodie', slot: 'coat', name: 'Hoodie', dyes: ['blue'], hides: ['hat'] },
    { id: 'vest', slot: 'coat', name: 'Vest', dyes: ['green', 'oat'] },
    { id: 'shirt', slot: 'top', name: 'Shirt', dyes: ['cream'] },
    { id: 'gown', slot: 'top', name: 'Gown', dyes: ['blue'], clashes: ['#full'] },
    { id: 'trousers', slot: 'legs', name: 'Trousers', dyes: ['soot'] },
    { id: 'skirt', slot: 'legs', name: 'Skirt', dyes: ['red'], tags: ['full'] },
    { id: 'boots', slot: 'feet', name: 'Boots', dyes: ['soot'], covers: ['ankles'] },
    { id: 'shoes', slot: 'feet', name: 'Shoes', dyes: ['oat'] },
  ],
  start: { hair: { piece: 'bob', dyes: ['dark'] }, top: { piece: 'shirt', dyes: ['cream'] }, legs: { piece: 'trousers', dyes: ['soot'] }, feet: { piece: 'boots', dyes: ['soot'] } },
})
const make = () => createWardrobe(catalog())
const shown = (w: ReturnType<typeof make>) => w.look().map((l) => l.piece)
function sound(o: Outfit, c = catalog()) {
  for (const s of c.slots) {
    const p = c.pieces.find((p) => p.id === o[s.id]?.piece)
    if (!s.optional) assert.ok(p, `${s.id} is empty`)
    if (!p) continue
    assert.equal(p.slot, s.id)
    assert.equal(o[s.id].dyes.length, p.dyes.length)
    for (const d of o[s.id].dyes) assert.ok(c.palettes[s.palette].some((x) => x.id === d))
  }
  assert.ok(!(o.top.piece === 'gown' && o.legs.piece === 'skirt'), 'a clash was worn')
}

test('wear, recolour and remove', () => {
  const w = make()
  assert.deepEqual(w.wear('cap', ['blue']), { ok: true, removed: [] })
  assert.deepEqual(w.look()[0], { slot: 'hat', piece: 'cap', colors: ['#406080'], covered: ['ankles'] })
  assert.equal(w.recolour('hat', 'green'), true)
  assert.equal(w.recolour('hat', 'dark'), false, 'a hair colour is not a cloth dye')
  assert.equal(w.recolour('hat', 'green', 3), false)
  assert.equal(w.remove('hat'), true)
  assert.equal(w.remove('hat'), false)
  assert.equal(w.remove('top'), false, 'required slots stay filled')
  w.wear('cap')
  assert.deepEqual(w.outfit().hat.dyes, ['green'], 'a piece remembers its colour')
  assert.equal(w.wear('nothing').ok, false)
})
test('a hood hides a hat, which returns when the hood goes', () => {
  const w = make()
  w.wear('cap'); w.wear('hoodie')
  assert.ok(!shown(w).includes('cap'))
  assert.equal(w.hiddenBy('hat'), 'coat')
  assert.equal(w.outfit().hat.piece, 'cap')
  w.remove('coat')
  assert.ok(shown(w).includes('cap'))
  w.wear('hoodie')
  assert.deepEqual(w.wear('cap').removed, ['hoodie'], 'asking for the hat shows it')
})
test('the newer choice wins a clash, and required slots are swapped rather than emptied', () => {
  const w = make()
  w.wear('skirt')
  assert.deepEqual(w.wear('gown'), { ok: true, removed: ['skirt'] })
  assert.equal(w.outfit().legs.piece, 'trousers')
  assert.deepEqual(w.wear('skirt').removed, ['gown'])
  assert.equal(w.outfit().top.piece, 'shirt')
})
test('a clash that cannot be settled changes nothing', () => {
  const c = catalog()
  c.pieces = c.pieces.filter((p) => p.id !== 'shirt')
  c.pieces.find((p) => p.id === 'gown')!.clashes = ['skirt']
  c.start.top = { piece: 'gown', dyes: ['blue'] }
  const w = createWardrobe(c), before = w.outfit()
  assert.equal(w.wear('skirt').ok, false)
  assert.deepEqual(w.outfit(), before)
})
test('covered areas reach the other pieces only', () => {
  const of = (w: ReturnType<typeof make>, slot: string) => w.look().find((l) => l.slot === slot)!.covered
  const w = make()
  assert.deepEqual(of(w, 'legs'), ['ankles'])
  assert.deepEqual(of(w, 'feet'), [])
  w.wear('shoes')
  assert.deepEqual(of(w, 'legs'), [])
})
test('locked pieces wait to be unlocked', () => {
  const w = make()
  assert.equal(w.wear('crown').ok, false)
  assert.ok(!w.choices('hat').some((p) => p.id === 'crown'))
  for (let i = 0; i < 300; i++) assert.notEqual(w.random(i).hat?.piece, 'crown')
  assert.equal(w.unlock('crown'), true)
  assert.equal(w.unlock('crown'), false)
  assert.equal(w.unlock('nothing'), false)
  assert.equal(w.wear('crown').ok, true)
})
test('events name what changed, once, and only when something did', () => {
  const w = make(), seen: string[][] = [], stop = w.onChange((c) => seen.push(c))
  w.wear('gown'); w.wear('gown'); w.wear('skirt'); w.recolour('top', 'cream')
  assert.deepEqual(seen, [['top'], ['top', 'legs']])
  stop(); w.wear('cap')
  assert.equal(seen.length, 2)
})
test('two thousand random outfits are sound, repeatable, varied and harmonious', () => {
  const w = make(), c = catalog(), all = new Set<string>()
  for (let i = 0; i < 2000; i++) {
    const o = w.random(i)
    sound(o)
    assert.deepEqual(w.random(i), o)
    assert.ok(!(o.hat && o.coat?.piece === 'hoodie'), 'nothing is picked only to be hidden')
    all.add(JSON.stringify(o))
    const strong = [...new Set(Object.entries(o).filter(([s]) => s !== 'hair').flatMap(([, x]) => x.dyes))].map((d) => c.palettes.cloth.find((x) => x.id === d)!).filter((d) => !d.neutral)
    assert.ok(strong.length <= 2)
    if (strong.length === 2) assert.ok(harmonious(strong[0].color, strong[1].color))
  }
  assert.ok(all.size > 700, `only ${all.size} different outfits`)
})
test('random keeps the slots it is told to', () => {
  const w = make()
  w.wear('skirt', ['green']); w.recolour('hair', 'fair')
  for (let i = 0; i < 200; i++) {
    const o = w.random(i, { keep: ['legs', 'hair', 'hat'] })
    assert.deepEqual([o.legs, o.hair, o.hat], [{ piece: 'skirt', dyes: ['green'] }, { piece: 'bob', dyes: ['fair'] }, undefined])
    sound(o)
  }
})
test('five thousand random actions never break an outfit', () => {
  const w = make(), c = catalog()
  let n = 7
  const r = (k: number) => (n = (n * 48271) % 2147483647) % k
  for (let i = 0; i < 5000; i++) {
    const s = c.slots[r(6)].id, dye = c.palettes.cloth[r(7)].id
    ;[() => w.wear(c.pieces[r(11)].id, [dye]), () => w.remove(s), () => w.recolour(s, dye, r(2)), () => w.wearAll(w.random(r(1e6))), () => w.restore(JSON.parse(JSON.stringify(w)))][r(5)]()
    sound(w.outfit())
  }
})
test('an outfit and its unlocked pieces survive saving', () => {
  const a = make(), b = make()
  a.unlock('crown'); a.wear('crown', ['red']); a.wear('vest', ['blue', 'cream']); a.recolour('hair', 'fair')
  assert.deepEqual(b.restore(JSON.parse(JSON.stringify(a))), { dropped: [] })
  assert.deepEqual(b.outfit(), a.outfit())
  assert.ok(b.isUnlocked('crown'))
})
test('old and broken saves are repaired', () => {
  const w = make()
  const { dropped } = w.restore({ worn: {
    hat: { piece: 'tricorn', dyes: ['red'] }, coat: { piece: 'vest', dyes: ['mauve'] }, top: { piece: 'gown', dyes: ['blue'] },
    legs: { piece: 'skirt', dyes: ['red'] }, feet: { piece: 'cap', dyes: ['red'] }, tail: { piece: 'x', dyes: [] },
  }, unlocked: ['tricorn', 4] })
  assert.deepEqual(dropped, ['hat', 'skirt', 'cap'])
  sound(w.outfit())
  assert.deepEqual(w.outfit().coat, { piece: 'vest', dyes: ['green', 'oat'] })
  assert.equal(w.outfit().legs.piece, 'trousers')
  w.restore({ worn: { hat: { piece: 'crown', dyes: ['gold'] } } })
  assert.equal(w.outfit().hat, undefined, 'a locked piece cannot be smuggled in')
  for (const bad of [null, undefined, 4, 'x', [], {}, { worn: null }, { worn: [] }, { worn: { top: 'gown', hat: null, legs: { piece: '__proto__', dyes: 3 } } }, { worn: { hat: { piece: {}, dyes: {} } }, unlocked: 'all' }]) {
    w.restore(bad)
    sound(w.outfit())
  }
})
test('mistakes in the catalogue are caught at once', () => {
  const broken = (change: (c: Catalog) => void) => { const c = catalog(); change(c); return () => createWardrobe(c) }
  assert.throws(broken((c) => c.pieces[0].dyes = ['mauve']), /unknown dye/)
  assert.throws(broken((c) => c.pieces[0].slot = 'tail'), /unknown slot/)
  assert.throws(broken((c) => c.pieces[0].hides = ['#ghost']), /does not exist/)
  assert.throws(broken((c) => c.pieces.push(c.pieces[0])), /own id/)
  assert.throws(broken((c) => { delete c.start.top }), /starting outfit/)
  assert.throws(broken((c) => c.palettes.cloth[0].color = '#fff'), /rrggbb/)
})

test('look can show another outfit without putting it on', () => {
  const w = make(), before = w.outfit()
  let changes = 0
  w.onChange(() => changes++)
  const other = w.look({ top: { piece: 'gown', dyes: ['red'] } })
  assert.deepEqual(other.find((l) => l.slot === 'top')?.colors, ['#a04030'])
  assert.deepEqual(w.outfit(), before)
  assert.equal(changes, 0)
})
test('a wearer only ever gets their own pieces and the shared ones', () => {
  const c = catalog(), own: Record<string, string> = { gown: 'ann', skirt: 'ann', bob: 'ann', vest: 'ben', shirt: 'ben' }
  c.pieces.push({ id: 'crop', slot: 'hair', name: 'Crop', dyes: ['dark'], for: 'ben' }, { id: 'smock', slot: 'top', name: 'Smock', dyes: ['oat'] })
  for (const p of c.pieces) if (own[p.id]) p.for = own[p.id]
  const w = createWardrobe(c), usual: Outfit = { hair: { piece: 'crop', dyes: ['fair'] }, top: { piece: 'shirt', dyes: ['blue'] }, legs: { piece: 'trousers', dyes: ['soot'] }, feet: { piece: 'shoes', dyes: ['oat'] } }
  w.wear('gown'); w.wear('cap')
  w.dressFor('ben', usual)
  assert.deepEqual([w.outfit().hair, w.outfit().top, w.outfit().hat?.piece], [usual.hair, usual.top, 'cap'])
  assert.equal(w.wear('gown').ok, false)
  assert.deepEqual(w.choices('top').map((p) => p.id), ['shirt', 'smock'])
  const theirs = (o: Outfit) => Object.values(o).every((x) => [undefined, 'ben'].includes(c.pieces.find((p) => p.id === x.piece)!.for))
  for (let i = 0; i < 500; i++) { const o = w.random(i); assert.ok(theirs(o)); sound(o, c); w.wearAll(o); assert.ok(theirs(w.outfit())) }
  w.restore({ worn: { hair: { piece: 'bob', dyes: ['dark'] }, top: { piece: 'gown', dyes: ['red'] } } })
  assert.ok(theirs(w.outfit()))
  assert.equal(w.look({ ...usual, top: { piece: 'gown', dyes: ['blue'] } }).find((l) => l.slot === 'top')!.piece, 'gown')
  w.dressFor(null)
  assert.equal(w.wear('gown').ok, true)
})
