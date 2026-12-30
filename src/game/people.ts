import type { Outfit } from '../../engine/wardrobe/index.ts'
import { wardrobe } from './clothes'

export type Person = 'sister' | 'brother'
export const LOOKS: Record<Person, Outfit> = {
  sister: {
    hair: { piece: 'long-hair', dyes: ['violet'] }, skin: { piece: 'round-face', dyes: ['cream'] },
    top: { piece: 'navy-dress', dyes: ['navy', 'cream'] }, bottom: { piece: 'trousers', dyes: ['ink'] }, feet: { piece: 'boots', dyes: ['walnut'] },
  },
  brother: {
    hair: { piece: 'tousled', dyes: ['scarlet'] }, skin: { piece: 'long-face', dyes: ['cream'] }, outer: { piece: 'jacket', dyes: ['crimson', 'cream'] },
    top: { piece: 'knotted', dyes: ['ink', 'cream'] }, bottom: { piece: 'loose-trousers', dyes: ['ink'] }, feet: { piece: 'tall-laced', dyes: ['soot', 'cream'] }, bag: { piece: 'strap', dyes: ['soot'] },
  },
}
export const dressFor = (who: Person) => wardrobe.dressFor(who, LOOKS[who])
export const wearLook = (who: Person) => { dressFor(who); wardrobe.wearAll(LOOKS[who]) }
