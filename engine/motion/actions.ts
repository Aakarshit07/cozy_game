import { clamp } from './ease.ts'

export type Ease = 'smooth' | 'in' | 'out' | 'line'
export type Pose = Record<string, number>
/** A movement as data. A channel missing from a key passes smoothly by; one missing from the clip is left to the walk. */
export type Clip = {
  length: number
  /** Seconds to blend in and out */ in?: number; out?: number
  /** `ease` shapes the way to this key */
  keys: { at: number; pose: Pose; ease?: Ease }[]
  /** Moments the game waits for, in seconds */ events?: Record<string, number>
}
type Track = { name: string; clip: Clip; t: number; weight: number; ending: boolean; on?: (event: string) => void }

const shape: Record<Ease, (k: number) => number> = { smooth: (k) => k * k * (3 - 2 * k), in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, line: (k) => k }

/** The value of one channel at time `t`, or undefined if the clip never mentions it. */
export function sample(clip: Clip, channel: string, t: number) {
  let a: Clip['keys'][number] | undefined
  for (const k of clip.keys) {
    if (!(channel in k.pose)) continue
    if (k.at > t) return a ? a.pose[channel] + (k.pose[channel] - a.pose[channel]) * shape[k.ease ?? 'smooth']((t - a.at) / (k.at - a.at)) : k.pose[channel]
    a = k
  }
  return a?.pose[channel]
}

/** Plays clips over whatever the body is already doing. A new clip fades in over the old one. */
export class Actions {
  /** 0 to 1: how much of the channels in `lower` gets through. Lower it while walking and a clip only moves the upper body. */
  whole = 1
  private tracks: Track[] = []
  private lower: Set<string>
  constructor(lower: Iterable<string> = []) { this.lower = new Set(lower) }

  /** The clip playing now, if any */
  get current() { const t = this.tracks.at(-1); return t && !t.ending ? t.name : null }
  /** Seconds into it */
  get time() { return this.current ? this.tracks.at(-1)!.t : 0 }

  play(name: string, clip: Clip, on?: (event: string) => void) {
    this.stop()
    this.tracks.push({ name, clip, t: 0, weight: 0, ending: false, on })
  }
  /** Fades out what is playing. Events still to come are sent now, so the game never waits for one that was cut short. */
  stop() {
    const t = this.tracks.at(-1)
    if (!t || t.ending) return
    t.ending = true
    const due = Object.entries(t.clip.events ?? {}).filter(([, at]) => at > t.t || (at === 0 && t.t === 0)).sort((a, b) => a[1] - b[1])
    for (const [name] of due) t.on?.(name)
  }
  update(dt: number) {
    for (const t of [...this.tracks]) {
      const was = t.t
      t.t += dt
      if (!t.ending) for (const [name, at] of Object.entries(t.clip.events ?? {}).sort((a, b) => a[1] - b[1])) if ((at > was || (at === 0 && was === 0)) && at <= t.t) t.on?.(name)
      const fade = t.clip.out ?? 0.25
      if (t.ending) t.weight -= dt / fade
      else t.weight = Math.min(clamp(t.t / (t.clip.in ?? 0.15)), clamp((t.clip.length - t.t) / fade))
      if (t.weight <= 0 && (t.ending || t.t >= t.clip.length)) this.tracks.splice(this.tracks.indexOf(t), 1)
    }
  }
  /** Lays the clips over `base`, the value this channel would have without them. */
  mix(channel: string, base: number) {
    for (const t of this.tracks) {
      const v = sample(t.clip, channel, t.t)
      if (v !== undefined) base += (v - base) * shape.smooth(clamp(t.weight)) * (this.lower.has(channel) ? this.whole : 1)
    }
    return base
  }
}
