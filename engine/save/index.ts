export type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void }
export type SaveOptions = {
  key: string
  version: number
  migrate?: (sections: Record<string, unknown>, from: number) => Record<string, unknown>
  store?: Store
}

export function createSave({ key, version, migrate, store = browserStore() }: SaveOptions) {
  const writers = new Map<string, () => unknown>()
  let over = false, locked = false
  let sections = read()

  function read(): Record<string, unknown> {
    try {
      const raw = JSON.parse(store.getItem(key) ?? 'null')
      if (!raw || typeof raw.version !== 'number' || typeof raw.sections !== 'object' || !raw.sections) return {}
      if (raw.version === version) return raw.sections
      locked = true
      if (raw.version > version || !migrate) return {}
      const moved = migrate(raw.sections, raw.version)
      locked = false
      return moved
    } catch { return {} }
  }

  return {
    section(name: string, write: () => unknown): unknown {
      writers.set(name, write)
      return sections[name]
    },
    flush(): boolean {
      if (over) return true
      if (locked) return false
      const next = { ...sections }
      for (const [name, write] of writers) next[name] = write()
      try { store.setItem(key, JSON.stringify({ version, sections: next })) } catch { return false }
      sections = next
      return true
    },
    moveOn(changes: Record<string, unknown>): boolean {
      if (over || locked) return false
      const next = { ...sections }
      for (const [name, write] of writers) next[name] = write()
      Object.assign(next, changes)
      try { store.setItem(key, JSON.stringify({ version, sections: next })) } catch { return false }
      sections = next
      over = true
      return true
    },
    get found() { return Object.keys(sections).length > 0 },
    get locked() { return locked },
    startOver(keep: string[] = []): boolean {
      sections = Object.fromEntries(Object.entries(sections).filter(([name]) => keep.includes(name)))
      try { store.setItem(key, JSON.stringify({ version, sections })) } catch { return false }
      over = true
      return true
    },
  }
}
export type Save = ReturnType<typeof createSave>

export function memoryStore(): Store {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }
}
function browserStore(): Store {
  try {
    const s = (globalThis as { localStorage?: Store }).localStorage
    if (s) { s.getItem('probe'); return s }
  } catch { }
  return memoryStore()
}
