export type Dye = {
  id: string; name: string; color: `#${string}`
  neutral?: boolean
}
export type Slot = {
  id: string; name: string
  palette: string
  optional?: boolean
  free?: boolean
}
export type Match = string
export type Piece = {
  id: string; slot: string; name: string
  dyes: string[]
  parts?: string[]
  tags?: string[]
  clashes?: Match[]
  hides?: Match[]
  covers?: string[]
  locked?: boolean
  for?: string
}
export type Worn = { piece: string; dyes: string[] }
export type Outfit = Record<string, Worn>
export type Catalog = { slots: Slot[]; palettes: Record<string, Dye[]>; pieces: Piece[]; start: Outfit }
export type Shown = { slot: string; piece: string; colors: string[]; covered: string[] }
export type Result = {
  ok: boolean
  removed: string[]
}

export function createWardrobe(catalog: Catalog) {
  const slots = new Map(catalog.slots.map((s) => [s.id, s])), pieces = new Map(catalog.pieces.map((p) => [p.id, p]))
  checkCatalog(catalog, slots, pieces)
  const palette = (slot: string) => catalog.palettes[slots.get(slot)!.palette]
  const start = copy(catalog.start)
  const listeners = new Set<(changed: string[]) => void>()
  const tints = new Map<string, string[]>()
  let unlocked = new Set(catalog.pieces.filter((p) => !p.locked).map((p) => p.id))
  let worn = copy(start), wearer: string | null = null, usual: Outfit = start
  const suits = (p: Piece) => !p.for || !wearer || p.for === wearer
  const mayWear = (p: Piece) => unlocked.has(p.id) && suits(p)

  const fits = (match: Match, p: Piece) => match === p.id || match === p.slot || (match[0] === '#' && !!p.tags?.includes(match.slice(1)))
  const names = (list: Match[] | undefined, p: Piece) => !!list?.some((m) => fits(m, p))
  const clash = (a: Piece, b: Piece) => a.slot !== b.slot && (names(a.clashes, b) || names(b.clashes, a))
  const hides = (a: Piece, b: Piece) => a.slot !== b.slot && names(a.hides, b)
  const inside = (o: Outfit) => Object.values(o).map((w) => pieces.get(w.piece)!)

  function settle(from: Outfit, slot: string, item: Worn): { next: Outfit; removed: string[] } | undefined {
    const p = pieces.get(item.piece)!, next = { ...copy(from), [slot]: item }, removed: string[] = []
    const losers = inside(next).filter((o) => clash(o, p) || hides(o, p))
    for (const o of losers) { delete next[o.slot]; removed.push(o.id) }
    for (const o of losers) {
      if (slots.get(o.slot)!.optional) continue
      const swap = catalog.pieces.find((c) => c.slot === o.slot && mayWear(c) && !hides(c, p) && !inside(next).some((q) => clash(c, q)))
      if (!swap) return
      next[o.slot] = { piece: swap.id, dyes: [...(tints.get(swap.id) ?? swap.dyes)] }
    }
    return { next, removed }
  }
  function commit(next: Outfit) {
    const changed = catalog.slots.map((s) => s.id).filter((s) => JSON.stringify(next[s]) !== JSON.stringify(worn[s]))
    worn = next
    for (const w of Object.values(worn)) tints.set(w.piece, w.dyes)
    if (changed.length) for (const fn of [...listeners]) fn(changed)
  }
  const goodDye = (slot: string, id: unknown) => palette(slot).some((d) => d.id === id)

  function check(raw: unknown, allowed = mayWear, first = usual): { outfit: Outfit; dropped: string[] } {
    const dropped: string[] = []
    let outfit: Outfit = {}
    const given = isRecord(raw) ? raw : {}
    for (const s of catalog.slots) {
      const w = Object.hasOwn(given, s.id) ? given[s.id] : undefined
      const p = isRecord(w) && typeof w.piece === 'string' ? pieces.get(w.piece) : undefined
      if (p && p.slot === s.id && allowed(p) && !inside(outfit).some((o) => clash(o, p))) {
        const dyes = isRecord(w) && Array.isArray(w.dyes) ? w.dyes : []
        outfit[s.id] = { piece: p.id, dyes: p.dyes.map((d, i) => (goodDye(s.id, dyes[i]) ? dyes[i] : d)) }
      } else if (w) dropped.push(p?.id ?? s.id)
    }
    for (const s of catalog.slots) if (!s.optional && !outfit[s.id]) {
      const spare = catalog.pieces.filter((p) => p.slot === s.id && allowed(p))
      const best = first[s.id] ?? start[s.id]
      spare.sort((a, b) => Number(b.id === best.piece) - Number(a.id === best.piece))
      const p = spare.find((p) => !inside(outfit).some((o) => clash(o, p)))
      if (!p) return { outfit: copy(first), dropped: [...dropped, ...Object.values(outfit).map((w) => w.piece)] }
      outfit[s.id] = { piece: p.id, dyes: [...(p.id === best.piece ? best.dyes : p.dyes)] }
    }
    return { outfit, dropped }
  }

  return {
    slots: catalog.slots as readonly Slot[],
    choices: (slot: string) => catalog.pieces.filter((p) => p.slot === slot && mayWear(p)),
    dyes: (slot: string) => palette(slot) as readonly Dye[],
    piece: (id: string) => pieces.get(id),
    outfit: () => copy(worn),
    wear(id: string, dyes?: string[]): Result {
      const p = pieces.get(id)
      if (!p || !mayWear(p)) return { ok: false, removed: [] }
      const base = tints.get(id) ?? p.dyes
      const done = settle(worn, p.slot, { piece: id, dyes: base.map((d, i) => (goodDye(p.slot, dyes?.[i]) ? dyes![i] : d)) })
      if (!done) return { ok: false, removed: [] }
      commit(done.next)
      return { ok: true, removed: done.removed }
    },
    remove(slot: string): boolean {
      if (!slots.get(slot)?.optional || !worn[slot]) return false
      const { [slot]: _, ...rest } = worn
      commit(rest)
      return true
    },
    recolour(slot: string, dye: string, part = 0): boolean {
      const w = worn[slot]
      if (!w || !(part in w.dyes) || !goodDye(slot, dye)) return false
      commit({ ...worn, [slot]: { ...w, dyes: w.dyes.map((d, i) => (i === part ? dye : d)) } })
      return true
    },
    dressFor(who: string | null, outfit: Outfit = start) {
      wearer = who
      usual = copy(check(outfit, mayWear, start).outfit)
      commit(check(worn).outfit)
    },
    wearAll(outfit: Outfit) { commit(check(outfit).outfit) },
    hiddenBy(slot: string): string | undefined {
      const p = worn[slot] && pieces.get(worn[slot].piece)!
      return p && inside(worn).find((o) => hides(o, p))?.slot
    },
    look(outfit?: Outfit): Shown[] {
      const shown = outfit ? check(outfit, (p) => unlocked.has(p.id), start).outfit : worn
      const on = catalog.slots.flatMap((s) => (shown[s.id] ? [pieces.get(shown[s.id].piece)!] : []))
      const seen = on.filter((p) => !on.some((o) => hides(o, p)))
      return seen.map((p) => ({
        slot: p.slot, piece: p.id,
        colors: shown[p.slot].dyes.map((d) => palette(p.slot).find((x) => x.id === d)!.color),
        covered: [...new Set(seen.flatMap((o) => (o === p ? [] : o.covers ?? [])))],
      }))
    },
    random(seed: number, { keep = [] as string[] } = {}): Outfit {
      const r = seeded(seed)
      for (let attempt = 0; attempt < 30; attempt++) {
        const next: Outfit = {}
        for (const s of keep) if (worn[s]) next[s] = copy(worn)[s]
        const open = catalog.slots.filter((s) => !keep.includes(s.id)).sort((a, b) => Number(!!a.optional) - Number(!!b.optional))
        const stuck = open.some((s) => {
          if (s.optional && r() < 0.3) return false
          const can = catalog.pieces.filter((p) => p.slot === s.id && mayWear(p) && !inside(next).some((o) => clash(o, p) || hides(o, p) || hides(p, o)))
          if (!can.length) return !s.optional
          next[s.id] = { piece: can[(r() * can.length) | 0].id, dyes: [] }
          return false
        })
        if (stuck) continue
        const schemes = new Map<string, Dye[]>()
        let last = ''
        for (const s of catalog.slots) {
          const w = next[s.id]
          if (!w || keep.includes(s.id)) continue
          if (!schemes.has(s.palette)) schemes.set(s.palette, matching(catalog.palettes[s.palette], r))
          w.dyes = pieces.get(w.piece)!.dyes.map(() => {
            const all = s.free ? palette(s.id) : schemes.get(s.palette)!, other = all.filter((d) => d.id !== last), from = other.length ? other : all
            const d = from[(r() * from.length) | 0].id
            if (!s.free) last = d
            return d
          })
        }
        return next
      }
      return copy(worn)
    },
    unlock(id: string): boolean {
      if (!pieces.has(id) || unlocked.has(id)) return false
      unlocked.add(id)
      return true
    },
    isUnlocked: (id: string) => unlocked.has(id),
    onChange(fn: (changed: string[]) => void) {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    toJSON: () => ({ worn: copy(worn), unlocked: catalog.pieces.filter((p) => p.locked && unlocked.has(p.id)).map((p) => p.id) }),
    restore(data: unknown): { dropped: string[] } {
      if (!isRecord(data)) return { dropped: [] }
      const list = Array.isArray(data.unlocked) ? data.unlocked : []
      unlocked = new Set(catalog.pieces.filter((p) => !p.locked || list.includes(p.id)).map((p) => p.id))
      const { outfit, dropped } = check(isRecord(data.worn) ? data.worn : usual)
      commit(outfit)
      return { dropped }
    },
  }
}
export type Wardrobe = ReturnType<typeof createWardrobe>

export function matching(dyes: Dye[], r: () => number): Dye[] {
  const pick = <T,>(list: T[]) => list[(r() * list.length) | 0]
  const strong = dyes.filter((d) => !d.neutral), quiet = dyes.filter((d) => d.neutral)
  const out: Dye[] = []
  if (strong.length) {
    const main = pick(strong), others = strong.filter((d) => d !== main && harmonious(d.color, main.color))
    out.push(main)
    if (others.length) out.push(pick(others))
  }
  if (quiet.length) { const a = pick(quiet), rest = quiet.filter((d) => d !== a); out.push(a); if (rest.length) out.push(pick(rest)) }
  return out
}
export function harmonious(a: string, b: string) {
  const d = Math.abs(hue(a) - hue(b)), gap = Math.min(d, 360 - d)
  return gap <= 50 || gap >= 140
}
function hue(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 180
}
function seeded(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const copy = (o: Outfit): Outfit => Object.fromEntries(Object.entries(o).map(([k, w]) => [k, { piece: w.piece, dyes: [...w.dyes] }]))
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

function checkCatalog(c: Catalog, slots: Map<string, Slot>, pieces: Map<string, Piece>) {
  const fail = (why: string): never => { throw new Error(`wardrobe: ${why}`) }
  if (slots.size < c.slots.length || pieces.size < c.pieces.length || c.pieces.some((p) => slots.has(p.id))) fail('every slot and piece needs its own id')
  const known = (id: string, slot: string) => c.palettes[slots.get(slot)!.palette].some((d) => d.id === id)
  const tags = new Set(c.pieces.flatMap((p) => p.tags ?? []))
  for (const s of c.slots) if (!c.palettes[s.palette]?.length) fail(`${s.id} uses palette ${s.palette}, which is missing or empty`)
  for (const [name, dyes] of Object.entries(c.palettes)) for (const d of dyes) if (!/^#[0-9a-f]{6}$/i.test(d.color)) fail(`${name} has a colour that is not #rrggbb: ${d.color}`)
  for (const p of c.pieces) {
    if (!slots.has(p.slot)) fail(`${p.id} belongs to unknown slot ${p.slot}`)
    for (const d of p.dyes) if (!known(d, p.slot)) fail(`${p.id} uses unknown dye ${d}`)
    for (const m of [...(p.clashes ?? []), ...(p.hides ?? [])]) if (!(m[0] === '#' ? tags.has(m.slice(1)) : slots.has(m) || pieces.has(m))) fail(`${p.id} has a rule about ${m}, which does not exist`)
  }
  for (const s of c.slots) {
    const w = c.start[s.id], p = w && pieces.get(w.piece)
    if (!w && s.optional) continue
    if (!p || p.slot !== s.id || p.locked || w.dyes.length !== p.dyes.length || !w.dyes.every((d) => known(d, s.id))) fail(`the starting outfit has nothing usable for ${s.id}`)
  }
  for (const k of Object.keys(c.start)) if (!slots.has(k)) fail(`the starting outfit names unknown slot ${k}`)
}
