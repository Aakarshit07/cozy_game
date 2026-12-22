/** Counts of things, by name. No dependencies, and no opinion about what the things are. */
export function createInventory(saved?: unknown) {
  // A Map, so names such as "constructor" are safe.
  const counts = new Map<string, number>()
  const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const [id, n] of Object.entries(saved)) if (whole(n)) counts.set(id, n)
  }
  const count = (id: string) => counts.get(id) ?? 0
  return {
    count,
    /** Adds a whole number of things. Anything else is ignored. */
    add(id: string, n = 1) { if (whole(n) && whole(count(id) + n)) counts.set(id, count(id) + n) },
    /** Takes all of `n` or nothing. Returns whether it could. */
    take(id: string, n = 1): boolean {
      if (!whole(n) || count(id) < n) return false
      if (count(id) === n) counts.delete(id)
      else counts.set(id, count(id) - n)
      return true
    },
    /** What is held now, in the order it first arrived. */
    list: () => [...counts],
    toJSON: (): Record<string, number> => Object.fromEntries(counts),
  }
}
export type Inventory = ReturnType<typeof createInventory>
