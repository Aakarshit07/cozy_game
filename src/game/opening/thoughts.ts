const PACE = { least: 2.4, letter: 0.055, gap: 0.35 }

export function makeThoughts(box: HTMLElement) {
  const waiting: { text: string; then?: () => void }[] = []
  let left = 0, now: { text: string; then?: () => void } | null = null
  const drop = () => {
    const was = now
    now = null
    left = PACE.gap
    box.classList.remove('on')
    was?.then?.()
  }
  return {
    get busy() { return !!now || waiting.length > 0 },
    think(...lines: string[]) { for (const text of lines) waiting.push({ text }) },
    after(then: () => void) {
      const last = waiting.at(-1) ?? now
      if (last) last.then = then
      else then()
    },
    next() { if (now) drop() },
    clear() { waiting.length = 0; now = null; left = 0; box.classList.remove('on') },
    update(dt: number) {
      if ((left -= dt) > 0) return
      if (now) return drop()
      const next = waiting.shift()
      if (!next) return
      now = next
      left = Math.max(PACE.least, next.text.length * PACE.letter + 1.2)
      box.textContent = next.text
      box.classList.add('on')
    },
  }
}
