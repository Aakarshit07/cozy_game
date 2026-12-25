export const STICK_SECONDS = 60
export const MOST = 12
const DYING = 14, NEEDED = 0.35

export function createTorch(saved?: unknown) {
  const was = (saved && typeof saved === 'object' ? saved : {}) as { sticks?: unknown }
  const n = Number(was.sticks)
  let sticks = Number.isFinite(n) ? Math.min(MOST, Math.max(0, Math.floor(n))) : 0, left = 0
  return {
    get sticks() { return sticks },
    get lit() { return left > 0 },
    get flame() { return left <= 0 ? 0 : sticks > 0 ? 1 : 0.3 + 0.7 * Math.min(1, left / DYING) },
    dark: (night: number) => night > NEEDED,
    add() {
      if (sticks >= MOST) return false
      sticks++
      return true
    },
    light() {
      if (left > 0 || sticks === 0) return false
      sticks--
      left = STICK_SECONDS
      return true
    },
    putOut() { left = 0 },
    update(dt: number, night: number): 'out' | 'day' | null {
      if (left <= 0) return null
      if (night < NEEDED * 0.6) { left = 0; return 'day' }
      left -= dt
      if (left > 0) return null
      if (sticks > 0) { sticks--; left = STICK_SECONDS; return null }
      left = 0
      return 'out'
    },
    toJSON: () => ({ sticks: Math.min(MOST, sticks + (left > 0 ? 1 : 0)) }),
  }
}
export type Torch = ReturnType<typeof createTorch>
