export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export const ease = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt)
export const travel = (v: number, to: number, rate: number, dt: number) => to * dt + ((v - to) * (1 - Math.exp(-rate * dt))) / rate

export class Spring {
  value: number
  speed = 0
  private pull: number
  private damp: number
  constructor(pull: number, damp = 1, value = 0) { this.pull = pull; this.damp = damp; this.value = value }
  update(to: number, dt: number) {
    const w = this.pull, z = Math.min(this.damp, 1), x = this.value - to, v = this.speed, e = Math.exp(-z * w * dt)
    if (z > 0.9999) {
      const b = v + w * x
      this.value = to + (x + b * dt) * e
      this.speed = (v - w * b * dt) * e
    } else {
      const d = w * Math.sqrt(1 - z * z), b = (v + z * w * x) / d, c = Math.cos(d * dt), s = Math.sin(d * dt)
      this.value = to + (x * c + b * s) * e
      this.speed = (v * c - (z * w * b + d * x) * s) * e
    }
    return this.value
  }
}
