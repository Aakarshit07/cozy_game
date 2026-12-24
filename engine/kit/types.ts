export type Side = 'front' | 'right' | 'left' | 'back'
export type Size = { width: number; depth: number; height: number; rise: number; eaves: number }
export type Spot = { x: number; y: number; z: number }
export type Hole = { at?: number; width: number }
export type WallKind = {
  on: 'wall'; width: number; from: number; to: number
  spread?: number
  hole?: { width: number; from: number; to: number }
}
export type RoofKind = { on: 'roof'; width: number; depth: number; sunk: number; above: number; spread?: number }
export type Catalog = {
  limits: Record<keyof Size, [least: number, most: number]>
  gap: number
  corner: number
  kinds: Record<string, WallKind | RoofKind>
  states: Record<string, string[]>
}
export type OnWall = { kind: string; on: Side; at: number; hole?: Hole; tight?: boolean }
export type OnRoof = { kind: string; on: 'roof'; x: number; z: number }
export type Fitting = OnWall | OnRoof
export type Recipe = {
  seed: number
  size: Size
  parts: Record<string, Fitting>
  states?: Record<string, string>
  seeds?: Record<string, number>
}
export type Part = Spot & { name: string; kind: string; state: string; side?: Side; turn: number; width: number; top: number }

export const SIDES: Side[] = ['front', 'right', 'left', 'back']
export const CORNERS: [string, number, number][] = [['back left', -1, -1], ['front left', -1, 1], ['back right', 1, -1], ['front right', 1, 1]]
export const SHELL = new Set(['roof', ...SIDES.map((s) => `${s} wall`), ...CORNERS.map(([c]) => `${c} corner`)])

export const isLong = (side: Side) => side === 'front' || side === 'back'
export const lengthOf = (size: Size, side: Side) => (isLong(side) ? size.width : size.depth)
export const kindOf = (recipe: Recipe, name: string) => (SHELL.has(name) ? name.split(' ').at(-1)! : recipe.parts[name].kind)
export const statesOf = (catalog: Catalog, kind: string) => (Object.hasOwn(catalog.states, kind) ? catalog.states[kind] : ['whole'])
