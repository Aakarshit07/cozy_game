export const COTTAGE = { x: -7, z: 5, turn: 0.5 }
export const NEIGHBOURS = [
  { x: 5.5, z: 18, turn: -2.45, seed: 12 },
  { x: 18, z: 12.5, turn: -2.2, seed: 5 },
]
export function fromYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
  return { x: COTTAGE.x + x * c + z * s, z: COTTAGE.z - x * s + z * c }
}
export function toYard(x: number, z: number) {
  const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn), dx = x - COTTAGE.x, dz = z - COTTAGE.z
  return { x: dx * c - dz * s, z: dx * s + dz * c }
}
