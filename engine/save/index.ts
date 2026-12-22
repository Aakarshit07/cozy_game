/**
 * Keeps a game's progress between visits. No dependencies.
 * Each system owns one named section, so systems never need to know about each other.
 */
export type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void }
export type SaveOptions = {
  key: string
  version: number
  /** Turns sections written by an older version into the current shape. */
  migrate?: (sections: Record<string, unknown>, from: number) => Record<string, unknown>
  /** Defaults to localStorage, or to memory alone where storage is blocked. */
  store?: Store
}

export function createSave({ key, version, migrate, store = browserStore() }: SaveOptions) {
  const writers = new Map<string, () => unknown>()
  let sections = read()

  function read(): Record<string, unknown> {
    try {
      const raw = JSON.parse(store.getItem(key) ?? 'null')
      if (!raw || typeof raw.version !== 'number' || typeof raw.sections !== 'object' || !raw.sections) return {}
      if (raw.version === version) return raw.sections
      // A save from a newer game is left alone rather than misread.
      return raw.version < version && migrate ? migrate(raw.sections, raw.version) : {}
    } catch { return {} }
  }

  return {
    /** Registers a section and hands back what was saved for it last time, if anything. Check its shape before trusting it. */
    section(name: string, write: () => unknown): unknown {
      writers.set(name, write)
      return sections[name]
    },
    /** Writes every section. Returns false if the browser refused, for example because storage is full or blocked. */
    flush(): boolean {
      const next = { ...sections }
      for (const [name, write] of writers) next[name] = write()
      try { store.setItem(key, JSON.stringify({ version, sections: next })) } catch { return false }
      sections = next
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
  } catch { /* storage is blocked, for example inside some embedded pages */ }
  return memoryStore()
}
