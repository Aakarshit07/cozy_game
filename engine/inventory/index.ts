export function createInventory(saved?: unknown) {
  const counts = new Map<string, number>()
  const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const [id, n] of Object.entries(saved)) if (whole(n)) counts.set(id, n)
  }
  const count = (id: string) => counts.get(id) ?? 0
  return {
    count,
    add(id: string, n = 1) { if (whole(n) && whole(count(id) + n)) counts.set(id, count(id) + n) },
    take(id: string, n = 1): boolean {
      if (!whole(n) || count(id) < n) return false
      if (count(id) === n) counts.delete(id)
      else counts.set(id, count(id) - n)
      return true
    },
    list: () => [...counts],
    toJSON: (): Record<string, number> => Object.fromEntries(counts),
  }
}
export type Inventory = ReturnType<typeof createInventory>
