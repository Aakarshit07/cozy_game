const REMEMBERED = 48
const REVIEW = 8
const PAUSE = 0.25
const STEPS = 20
const NEAR_ENOUGH = 1.1

const wholeBeats = (beats: number) => {
  const whole = Math.round(beats)
  return whole > 0 && Math.abs(beats - whole) < 0.4 ? whole : beats
}

export function createPacer(limit = 60) {
  const gaps = new Float64Array(REMEMBERED), sorted = new Float64Array(REMEMBERED)
  let count = 0, last = NaN, beat = 0, ratio = 1, credit = 0

  const measure = () => {
    sorted.set(gaps)
    sorted.sort()
    const usual = sorted[REMEMBERED - Math.ceil(Math.min(count, REMEMBERED) / 2)]
    if (!(usual > 0)) { beat = 0; ratio = 1; return }
    let time = 0, beats = 0
    for (const gap of gaps) { time += gap; beats += wholeBeats(gap / usual) }
    beat = time / beats
    const faster = 1 / (beat * limit)
    ratio = faster < NEAR_ENOUGH ? 1 : Math.round(faster * STEPS) / STEPS
  }

  return {
    due(now: number): boolean {
      const gap = now - last
      last = now
      if (!(gap >= 0 && gap < PAUSE)) { credit = 0; return true }
      gaps[count++ % REMEMBERED] = gap
      if (count % REVIEW === 0) measure()
      if (ratio === 1) { credit = 0; return true }
      credit += wholeBeats(gap / beat) / ratio
      if (credit < 1 - 1e-6) return false
      credit = Math.max(0, credit - Math.floor(credit + 1e-6))
      return true
    },
  }
}
export type Pacer = ReturnType<typeof createPacer>
