import { createWardrobe, type Catalog, type Dye, type Piece, type Shown } from '../../engine/wardrobe/index.ts'
import type { BufferGeometry, Vector3 } from 'three'
import type { Bolt } from './cloth'
import { coatOver, girthOf, kerchiefOver, type Girth, type Ring } from './layers'
import { growth } from './faces'
import * as body from './pieces/body'
import * as head from './pieces/head'
import * as legs from './pieces/legs'
import { painted } from './pieces/faces'
import { longHair } from './pieces/hair'
import { tousled } from './pieces/tousled'
import * as travel from './pieces/travel'

export type Bolts = {
  body: Bolt; head: Bolt; face: Bolt; scarf: Bolt; legs: Bolt[]; shins: Bolt[]; arms: Bolt[]
  feet: Bolt[]; elbows: Bolt[]
}
export type Fit = {
  dyes: string[]; skin: string; hair: string
  covered: (area: string) => boolean
  grow: (p: Vector3) => Vector3
  outline: Ring[]
  girth: Girth; over: Girth
  bagOn: () => BufferGeometry[]; pins: boolean
}
export type Make = (bolts: Bolts, fit: Fit) => void

const CLOTH: Dye[] = [
  { id: 'linen', name: 'Linen', color: '#c9b68f', neutral: true }, { id: 'stone', name: 'Stone', color: '#6f6a5e', neutral: true },
  { id: 'walnut', name: 'Walnut', color: '#6a4c35', neutral: true }, { id: 'soot', name: 'Soot', color: '#43413f', neutral: true },
  { id: 'ochre', name: 'Ochre', color: '#b9934f' }, { id: 'rust', name: 'Rust', color: '#a4604a' }, { id: 'rose', name: 'Rosehip', color: '#b3807a' }, { id: 'plum', name: 'Plum', color: '#70495c' },
  { id: 'moss', name: 'Moss', color: '#6b7343' }, { id: 'sage', name: 'Sage', color: '#92a07e' }, { id: 'rain', name: 'Rain', color: '#6f8794' }, { id: 'indigo', name: 'Indigo', color: '#475270' },
  { id: 'cream', name: 'Cream', color: '#ece4d6', neutral: true }, { id: 'ink', name: 'Ink', color: '#2f2e34', neutral: true }, { id: 'crimson', name: 'Crimson', color: '#a83a2c' }, { id: 'navy', name: 'Navy', color: '#2a3a54' },
]
const HAIR: Dye[] = [
  { id: 'chestnut', name: 'Chestnut', color: '#6b4630' }, { id: 'raven', name: 'Raven', color: '#332a28' }, { id: 'copper', name: 'Copper', color: '#96502f' },
  { id: 'honey', name: 'Honey', color: '#ad8449' }, { id: 'flax', name: 'Flax', color: '#ccb183' }, { id: 'silver', name: 'Silver', color: '#9c978f' },
  { id: 'violet', name: 'Violet', color: '#68346c' }, { id: 'scarlet', name: 'Scarlet', color: '#a23c2b' },
]
const SKIN: Dye[] = [
  { id: 'cream', name: 'Cream', color: '#f3d2b3' }, { id: 'peach', name: 'Peach', color: '#ebbd98' }, { id: 'amber', name: 'Amber', color: '#cf9b70' },
  { id: 'hazel', name: 'Hazel', color: '#ab754d' }, { id: 'umber', name: 'Umber', color: '#815237' }, { id: 'cocoa', name: 'Cocoa', color: '#5c3b2a' },
]

const PIECES: (Piece & { make: Make; bag?: 'under' | 'pinned' })[] = [
  { id: 'wool-hat', slot: 'hat', name: 'Wool hat', dyes: ['ochre'], covers: ['crown'], make: head.woolHat },
  { id: 'straw-hat', slot: 'hat', name: 'Straw hat', dyes: ['ochre', 'rust'], parts: ['Straw', 'Ribbon'], covers: ['crown'], make: head.strawHat },
  { id: 'beret', slot: 'hat', name: 'Felt beret', dyes: ['plum'], covers: ['crown'], make: head.beret },
  { id: 'headscarf', for: 'sister', slot: 'hat', name: 'Headscarf', dyes: ['rose', 'linen'], parts: ['Cloth', 'Border'], covers: ['crown', 'nape'], make: head.headscarf },
  { id: 'bob', for: 'sister', slot: 'hair', name: 'Bob', dyes: ['chestnut'], covers: ['ears'], make: head.bob },
  { id: 'crop', for: 'brother', slot: 'hair', name: 'Short', dyes: ['chestnut'], make: head.crop },
  { id: 'braids', for: 'sister', slot: 'hair', name: 'Braids', dyes: ['chestnut'], make: head.braids },
  { id: 'bun', for: 'sister', slot: 'hair', name: 'Bun', dyes: ['chestnut'], make: head.bun },
  { id: 'long-hair', for: 'sister', slot: 'hair', name: 'Long and straight', dyes: ['violet'], covers: ['ears', 'back'], make: longHair },
  { id: 'tousled', for: 'brother', slot: 'hair', name: 'Tousled', dyes: ['scarlet'], make: tousled },
  { id: 'mantle', slot: 'outer', name: 'Mantle', dyes: ['rust'], covers: ['chest'], bag: 'under', make: body.mantle },
  { id: 'cloak', slot: 'outer', name: 'Hooded cloak', dyes: ['moss', 'linen'], parts: ['Cloak', 'Lining'], covers: ['chest', 'nape'], hides: ['hat'], bag: 'pinned', make: (b, f) => { body.cloak(b, f); head.hood(b, f) } },
  { id: 'waistcoat', slot: 'outer', name: 'Quilted waistcoat', dyes: ['rain', 'walnut'], parts: ['Quilt', 'Edging'], make: body.waistcoat },
  { id: 'jacket', for: 'brother', slot: 'outer', name: 'Open jacket', dyes: ['crimson', 'cream'], parts: ['Jacket', 'Collar'], covers: ['sleeves', 'throat'], make: travel.jacket },
  { id: 'tunic', for: 'sister', slot: 'top', name: 'Linen tunic', dyes: ['linen'], covers: ['hips'], make: body.tunic },
  { id: 'jumper', slot: 'top', name: 'Knitted jumper', dyes: ['linen', 'rust'], parts: ['Wool', 'Pattern'], make: body.jumper },
  { id: 'dress', for: 'sister', slot: 'top', name: 'Apron dress', dyes: ['rain', 'linen'], parts: ['Dress', 'Apron'], covers: ['hips'], clashes: ['skirt'], make: body.dress },
  { id: 'navy-dress', for: 'sister', slot: 'top', name: 'High-collared dress', dyes: ['navy', 'cream'], parts: ['Dress', 'Collar'], covers: ['hips'], clashes: ['skirt'], make: travel.navyDress },
  { id: 'knotted', for: 'brother', slot: 'top', name: 'Knotted top', dyes: ['ink', 'cream'], parts: ['Top', 'Sash'], make: travel.knotted },
  { id: 'trousers', slot: 'bottom', name: 'Trousers', dyes: ['stone'], make: legs.trousers },
  { id: 'breeches', slot: 'bottom', name: 'Breeches', dyes: ['walnut', 'linen'], parts: ['Breeches', 'Socks'], make: legs.breeches },
  { id: 'loose-trousers', slot: 'bottom', name: 'Loose trousers', dyes: ['ink'], make: travel.looseTrousers },
  { id: 'skirt', for: 'sister', slot: 'bottom', name: 'Gathered skirt', dyes: ['moss', 'linen'], parts: ['Skirt', 'Stockings'], covers: ['hips'], make: legs.skirt },
  { id: 'boots', slot: 'feet', name: 'Tall boots', dyes: ['walnut'], covers: ['calf', 'ankle'], make: legs.boots },
  { id: 'laced', slot: 'feet', name: 'Laced boots', dyes: ['walnut', 'linen'], parts: ['Boots', 'Socks'], covers: ['ankle'], make: legs.laced },
  { id: 'clogs', slot: 'feet', name: 'Clogs', dyes: ['rust', 'linen'], parts: ['Clogs', 'Socks'], make: legs.clogs },
  { id: 'tall-laced', slot: 'feet', name: 'Tall laced boots', dyes: ['soot', 'cream'], parts: ['Boots', 'Laces'], covers: ['calf', 'ankle'], make: travel.tallLaced },
  { id: 'scarf', slot: 'neck', name: 'Long scarf', dyes: ['ochre'], covers: ['throat'], make: body.scarf },
  { id: 'kerchief', slot: 'neck', name: 'Kerchief', dyes: ['rust', 'linen'], parts: ['Cloth', 'Border'], covers: ['throat'], make: body.kerchief },
  { id: 'satchel', slot: 'bag', name: 'Satchel', dyes: ['walnut'], covers: ['slung'], make: body.satchel },
  { id: 'basket', slot: 'bag', name: 'Willow basket', dyes: ['ochre', 'linen'], parts: ['Willow', 'Cloth'], covers: ['slung'], make: body.basket },
  { id: 'strap', slot: 'bag', name: 'Chest strap', dyes: ['soot'], covers: ['slung'], make: travel.chestStrap },
  { id: 'face', slot: 'skin', name: 'Simple face', dyes: ['peach'], make: head.face },
  { id: 'round-face', for: 'sister', slot: 'skin', name: 'Round face', dyes: ['cream'], make: painted('round-face') },
  { id: 'long-face', for: 'brother', slot: 'skin', name: 'Long face', dyes: ['cream'], make: painted('long-face') },
]
const catalog: Catalog = {
  palettes: { cloth: CLOTH, hair: HAIR, skin: SKIN },
  slots: [
    { id: 'hat', name: 'Hat', palette: 'cloth', optional: true }, { id: 'hair', name: 'Hair', palette: 'hair', free: true }, { id: 'skin', name: 'Skin', palette: 'skin', free: true },
    { id: 'neck', name: 'Neck', palette: 'cloth', optional: true }, { id: 'outer', name: 'Outer', palette: 'cloth', optional: true }, { id: 'top', name: 'Top', palette: 'cloth' },
    { id: 'bottom', name: 'Legs', palette: 'cloth' }, { id: 'feet', name: 'Feet', palette: 'cloth' }, { id: 'bag', name: 'Bag', palette: 'cloth', optional: true },
  ],
  pieces: PIECES,
  start: Object.fromEntries([['hat', 'wool-hat', 'ochre'], ['hair', 'bob', 'chestnut'], ['skin', 'face', 'peach'], ['neck', 'scarf', 'ochre'], ['outer', 'mantle', 'rust'], ['top', 'tunic', 'linen'], ['bottom', 'trousers', 'stone'], ['feet', 'boots', 'walnut'], ['bag', 'satchel', 'walnut']].map(([s, piece, dye]) => [s, { piece, dyes: [dye] }])),
}
export const wardrobe = createWardrobe(catalog)

const { COLLAR } = travel, { BOW } = body, LAYERS = ['bottom', 'top', 'outer', 'neck']
const fixed = (all: Record<string, Ring[]>) => Object.fromEntries(Object.entries(all).map(([id, rings]) => [id, (_: Girth) => rings]))
const OUTLINE: Record<string, (girth: Girth) => Ring[]> = { ...fixed(body.OUTLINE), ...fixed(travel.OUTLINE), jacket: coatOver(travel.OUTLINE.jacket), kerchief: kerchiefOver }, SHELL = { ...body.SHELL, ...travel.SHELL }
const pieces = new Map(PIECES.map((p) => [p.id, p]))
export function sewOutfit(bolts: Bolts, look: Shown[]) {
  const skin = look.find((l) => l.slot === 'skin')!.colors[0], hair = look.find((l) => l.slot === 'hair')!.colors[0]
  const grow = growth(look.find((l) => l.slot === 'skin')!.piece)
  const worn = new Map<string, Ring[]>(), under: Ring[][] = [], outermost: Ring[][] = []
  for (const slot of LAYERS) for (const { piece } of look.filter((l) => l.slot === slot && OUTLINE[l.piece])) {
    const rings = OUTLINE[piece](girthOf(under))
    worn.set(piece, rings)
    if (slot === 'neck') outermost.push(rings)
    else under.push(rings, ...(COLLAR[piece] ?? []))
    outermost.push(...(BOW[piece] ?? []))
  }
  const girth = girthOf(under), over = girthOf([...under, ...outermost])
  const beneath = look.filter((l) => pieces.get(l.piece)!.bag !== 'under'), bagOn = () => beneath.flatMap((l) => SHELL[l.piece]?.(worn.get(l.piece)!) ?? []), pins = look.some((l) => pieces.get(l.piece)!.bag === 'pinned')
  for (const l of look) pieces.get(l.piece)!.make(bolts, { dyes: l.colors, skin, hair, outline: worn.get(l.piece) ?? [], girth, over, bagOn, pins, grow, covered: (area) => l.covered.includes(area) })
}
