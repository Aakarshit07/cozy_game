export type Ring = [y: number, rx: number, rz: number, dz?: number]
export type Girth = (y: number) => [number, number]
type Rule = { floor: number; gap: number; swell?: number; flattest?: number; from?: number; step?: number }

const BARE: [number, number] = [0.07, 0.066]
export const HAIR = { behind: { floor: 0.142, gap: 0.024, from: 1.2 }, behindThick: { floor: 0.174, gap: 0.024, from: 1.2 }, front: { floor: 0.118, gap: 0.02, flattest: 0.1 }, frontOverCape: { floor: 0.132, gap: 0.034, flattest: 0.1 } } satisfies Record<string, Rule>
export const SCARF = { behind: { floor: 0.15, gap: 0.022, swell: 1.02, from: 1.2, step: 0.03 }, behindCape: { floor: 0.15, gap: 0.022, swell: 1.05, from: 1.2, step: 0.03 }, front: { floor: 0.16, gap: 0.026, swell: 1.05 } } satisfies Record<string, Rule>
const KERCHIEF = { top: 1.245, fall: 0.11, point: 0.17, gap: 0.022, folds: 1.02, least: [0.106, 0.102] }
const COAT = { swell: 1.06, gap: 0.006, below: 0.8 }

export function across(rings: Ring[], y: number): [number, number] {
  if (y >= rings[0][0]) return [0, 0]
  const i = rings.findIndex((r) => r[0] <= y)
  if (i < 0) return [0, 0]
  const a = rings[i - 1], b = rings[i], f = (a[0] - y) / (a[0] - b[0])
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}
export const girthOf = (outlines: Ring[][]): Girth => (y) => outlines.reduce<[number, number]>(([x, z], rings) => { const [a, b] = across(rings, y); return [Math.max(x, a), Math.max(z, b)] }, BARE)

export function restOver(girth: Girth, x: number, y: number, { floor, gap, swell = 1, flattest = 0, from = y, step = 0.01 }: Rule) {
  let deep = 0
  for (let h = from; h > y - 0.01; h -= step) { const [rx, rz] = girth(h); deep = Math.max(deep, rz * Math.sqrt(Math.max(flattest, 1 - (x / rx) ** 2))) }
  return Math.max(floor, deep * swell + gap)
}

export const kerchiefOver = (girth: Girth): Ring[] => Array.from({ length: 9 }, (_, i): Ring => {
  const { top, fall, point, gap, folds, least } = KERCHIEF, t = i / 8, y0 = top - fall * t, y = y0 - point * t, [x0, z0] = girth(y0), [x1, z1] = girth(y)
  return [y, Math.max(least[0], x0 + gap) * folds * Math.max(1, x1 / x0), Math.max(least[1], z0 + gap) * folds * Math.max(1, z1 / z0)]
})
export const coatOver = (cut: Ring[]) => (girth: Girth): Ring[] => cut.map(([y, x, z, d]): Ring => { const [gx, gz] = girth(y), k = y < COAT.below ? COAT.swell : 0; return [y, Math.max(x, gx * k + COAT.gap), Math.max(z, gz * k + COAT.gap), d ?? 0] })
