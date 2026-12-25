export class Sound {
  private ctx?: AudioContext
  private master!: GainNode
  private wind!: GainNode
  private windTone!: BiquadFilterNode
  private fire!: GainNode
  private lap!: GainNode
  private music!: GainNode
  private noise!: AudioBuffer
  private nextBird = 0
  private nextNote = 0
  private nextCrackle = 0
  private step = 0
  muted = false

  start() {
    if (this.ctx) return void this.ctx.resume()
    let c: AudioContext
    try { c = new AudioContext() } catch { return }
    this.ctx = c
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : 0.8
    const comp = c.createDynamicsCompressor()
    this.master.connect(comp).connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    const loop = (type: BiquadFilterType, f: number, q: number) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain()
      s.buffer = this.noise
      s.loop = true
      fl.type = type
      fl.frequency.value = f
      fl.Q.value = q
      g.gain.value = 0
      s.connect(fl).connect(g).connect(this.master)
      s.start(0, Math.random() * 2)
      return { fl, g }
    }
    const w = loop('bandpass', 260, 0.7)
    this.wind = w.g
    this.windTone = w.fl
    this.fire = loop('lowpass', 420, 0.3).g
    this.lap = loop('bandpass', 520, 0.9).g
    this.music = c.createGain()
    this.music.gain.value = 0
    const echo = c.createDelay(1), back = c.createGain(), soft = c.createBiquadFilter()
    echo.delayTime.value = 0.42
    back.gain.value = 0.42
    soft.type = 'lowpass'
    soft.frequency.value = 1800
    this.music.connect(this.master)
    this.music.connect(echo).connect(soft).connect(back).connect(echo)
    back.connect(this.master)
  }

  toggle() {
    this.muted = !this.muted
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.1)
    return this.muted
  }

  private tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine', to?: number, out: AudioNode = this.master, attack = 0.01) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + len)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(vol, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + len + 0.05)
  }

  private burst(f: number, len: number, vol: number, at = this.ctx!.currentTime, type: BiquadFilterType = 'bandpass', q = 1) {
    const c = this.ctx!, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise
    fl.type = type
    fl.frequency.value = f
    fl.Q.value = q
    g.gain.setValueAtTime(vol, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    s.connect(fl).connect(g).connect(this.master)
    s.start(at, Math.random() * 2, len + 0.05)
  }

  footstep(path: boolean) {
    if (this.ctx) this.burst(path ? 900 : 480, 0.09, path ? 0.09 : 0.11, undefined, 'bandpass', 0.8)
  }
  chop() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(1300, 0.07, 0.5, t, 'bandpass', 1.4)
    this.tone(190, t, 0.16, 0.4, 'triangle', 85)
  }
  treeFall() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 9; i++) this.burst(1500 - i * 110, 0.05, 0.2, t + i * 0.11 + Math.random() * 0.05)
  }
  thump() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(300, 0.55, 0.6, t, 'lowpass')
    this.tone(80, t, 0.3, 0.45, 'sine', 45)
  }
  pickup() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone(523, t, 0.25, 0.09, 'triangle')
    this.tone(784, t + 0.07, 0.35, 0.09, 'triangle')
  }
  plant() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 3; i++) this.burst(420 + i * 130, 0.09, 0.2, t + i * 0.1, 'bandpass', 0.9)
    this.tone(330, t + 0.24, 0.22, 0.06, 'triangle')
  }
  pour() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 26; i++) this.burst(1500 + Math.random() * 2300, 0.07, 0.055 * Math.sin(((i + 1) / 27) * Math.PI), t + 0.2 + i * 0.033, 'bandpass', 2.5)
    for (let i = 0; i < 6; i++) this.tone(620 + Math.random() * 500, t + 0.25 + i * 0.13, 0.07, 0.022, 'sine', 1300)
  }
  harvest() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(900, 0.09, 0.2, t, 'bandpass', 0.8)
    this.tone(180, t + 0.03, 0.12, 0.2, 'triangle', 320)
    ;[587, 740, 880].forEach((f, i) => this.tone(f, t + 0.1 + i * 0.075, 0.4, 0.07, 'triangle'))
  }
  sprout(ripe: boolean) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone(392, t, 0.13, 0.045, 'sine', 560)
    if (ripe) { this.tone(659, t + 0.12, 0.5, 0.04, 'triangle'); this.tone(988, t + 0.22, 0.6, 0.03, 'triangle') }
  }
  purr() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 62; i++) this.burst(110 + (i % 2) * 25, 0.045, 0.32 * Math.sin(((i % 31) / 31) * Math.PI), t + i * 0.045, 'lowpass', 2)
  }
  flutter() {
    if (!this.ctx) return
    for (let i = 0; i < 8; i++) this.burst(1100, 0.04, 0.09 * (1 - i / 9), this.ctx.currentTime + i * 0.06, 'bandpass', 0.7)
  }
  place() {
    if (!this.ctx) return
    this.tone(150, this.ctx.currentTime, 0.14, 0.35, 'triangle', 90)
    this.burst(700, 0.08, 0.25)
  }
  puff() {
    if (!this.ctx) return
    this.burst(900, 0.5, 0.12, undefined, 'lowpass', 0.6)
  }
  page() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(2600, 0.16, 0.09, t, 'bandpass', 0.6)
    this.burst(1500, 0.12, 0.07, t + 0.1, 'bandpass', 0.6)
  }
  snore(vol: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 16; i++) this.burst(170 + (i % 2) * 40 + i * 5, 0.07, 0.34 * vol * Math.sin(((i + 1) / 17) * Math.PI), t + i * 0.055, 'lowpass', 4)
    this.burst(620, 0.9, 0.05 * vol, t + 1.15, 'bandpass', 0.8)
    this.tone(560, t + 1.2, 0.5, 0.012 * vol, 'sine', 330, this.master, 0.12)
  }
  kindle(small = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(480, 1.1, small ? 0.2 : 0.4, t, 'lowpass')
    if (small) return
    ;[220, 329.6, 440, 554.4].forEach((f, i) => this.tone(f, t + 1.2 + i * 0.5, 4, 0.08, 'triangle', undefined, this.music, 0.06))
    this.music.gain.setTargetAtTime(0.7, t, 0.3)
  }
  ignite() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.burst(500, 1.6, 0.7, t, 'lowpass')
    this.tone(55, t, 2.6, 0.5, 'sine', 110, this.master, 0.3)
    ;[220, 277.2, 329.6, 440, 554.4, 659.3, 880].forEach((f, i) => this.tone(f, t + 0.7 + i * 0.34, 4.5, 0.1, 'triangle', undefined, this.music, 0.05))
    this.music.gain.setTargetAtTime(0.9, t, 0.2)
  }

  update(time: number, awake: number, near: number, night: number, shore = 0) {
    if (!this.ctx) return
    const c = this.ctx, t = c.currentTime
    this.wind.gain.setTargetAtTime(0.17 - awake * 0.115 + Math.sin(time * 0.31) * 0.025, t, 0.6)
    this.windTone.frequency.setTargetAtTime(280 + Math.sin(time * 0.23) * 90 + awake * 160, t, 0.8)
    const beside = Math.max(0, near - 0.72) / 0.28
    this.fire.gain.setTargetAtTime(near * 0.17 + beside * 0.16, t, 0.3)
    const swell = Math.max(0, Math.sin(time * 1.5)) ** 2 * 0.7 + Math.max(0, Math.sin(time * 1.07 + 2)) ** 3
    this.lap.gain.setTargetAtTime(shore * shore * awake * (0.008 + swell * 0.05), t, 0.12)
    if (near > 0.05 && time > this.nextCrackle) {
      this.burst(1800 + Math.random() * 2600, 0.025, near * (0.1 + Math.random() * 0.2) * (1 + beside * 0.7), undefined, 'bandpass', 3)
      if (beside > 0.1 && Math.random() < 0.12) this.burst(300 + Math.random() * 250, 0.09, beside * 0.22, undefined, 'bandpass', 2)
      this.nextCrackle = time + 0.05 + Math.random() * (0.3 - beside * 0.14)
    }
    if (awake < 0.6) return
    if (time > this.nextBird) {
      if (night < 0.5) {
        const base = 2300 + Math.random() * 1700, n = 2 + ((Math.random() * 4) | 0)
        for (let i = 0; i < n; i++) this.tone(base * (1 + Math.random() * 0.2), t + i * 0.13, 0.1, 0.028, 'sine', base * (0.8 + Math.random() * 0.5), this.music)
        this.nextBird = time + 1.5 + Math.random() * 4
      } else {
        for (let i = 0; i < 4; i++) this.tone(4300, t + i * 0.055, 0.04, 0.012)
        this.nextBird = time + 0.7 + Math.random() * 0.9
      }
    }
    if (time > this.nextNote) {
      const scale = [220, 246.9, 277.2, 329.6, 370, 440, 493.9, 554.4]
      this.step++
      if (this.step % 8 === 1) {
        const chord = this.step % 16 === 1 ? [110, 164.8, 277.2] : [92.5, 138.6, 220]
        chord.forEach((f) => this.tone(f, t, 9, 0.05, 'sine', undefined, this.music, 1.8))
      }
      if (Math.random() < 0.72) this.tone(scale[(Math.random() * scale.length) | 0], t, 3, 0.05, 'triangle', undefined, this.music, 0.02)
      this.nextNote = time + 0.95
    }
  }
}
