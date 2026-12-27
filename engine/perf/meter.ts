export type Reading = { rate: number; slowest: number; calls: number; triangles: number }

export type Spread = { typical: number; slow: number; worst: number }

export function spread(times: readonly number[]): Spread {
  const sorted = [...times].sort((a, b) => a - b), at = (part: number) => sorted[Math.max(0, Math.ceil(sorted.length * part) - 1)] ?? 0
  return { typical: at(0.5), slow: at(0.95), worst: at(1) }
}

export function createMeter(span = 4, most = 512) {
  const gaps = new Float64Array(most), calls = new Float64Array(most), triangles = new Float64Array(most)
  let first = 0, count = 0, time = 0, fresh = true
  const forget = () => {
    time -= gaps[first]
    first = (first + 1) % most
    count--
  }
  return {
    add(gap: number, drawn: { calls: number; triangles: number }) {
      if (fresh) { fresh = false; return }
      if (count === most) forget()
      const i = (first + count) % most
      gaps[i] = gap
      calls[i] = drawn.calls
      triangles[i] = drawn.triangles
      time += gap
      count++
      while (count > 1 && time - gaps[first] >= span) forget()
    },
    read(): Reading | null {
      if (!count) return null
      let total = 0, slowest = 0, c = 0, t = 0
      for (let k = 0; k < count; k++) {
        const i = (first + k) % most
        total += gaps[i]
        slowest = Math.max(slowest, gaps[i])
        c += calls[i]
        t += triangles[i]
      }
      return { rate: total > 0 ? count / total : 0, slowest, calls: c / count, triangles: t / count }
    },
    clear() {
      first = count = time = 0
      fresh = true
    },
  }
}
export type Meter = ReturnType<typeof createMeter>
