/** Keyboard, mouse and touch, reduced to: a move vector, a look drag, zoom and "use". */
export class Input {
  x = 0
  y = 0
  run = false
  lookX = 0
  lookY = 0
  zoom = 0
  keys = new Set<string>()
  onUse = () => {}
  onKey: (k: string) => void = () => {}
  private stick?: { id: number; x: number; y: number }
  private look?: { id: number; x: number; y: number }

  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => {
      // Space and Enter press a button reached with the keyboard, rather than reaching past it into the world
      if (['Space', 'Enter'].includes(e.code) && document.activeElement?.matches('button:focus-visible')) return
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'KeyE' || e.code === 'Space') this.onUse()
      this.onKey(e.code)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => {
      this.keys.clear()
      this.stick = this.look = undefined
      this.x = this.y = 0
    })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom += e.deltaY * 0.004 }, { passive: false })
    el.addEventListener('pointerdown', (e) => {
      const p = { id: e.pointerId, x: e.clientX, y: e.clientY }
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && !this.stick) this.stick = p
      else if (!this.look) this.look = p
      try { el.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    })
    el.addEventListener('pointermove', (e) => {
      if (this.look?.id === e.pointerId) {
        const k = e.pointerType === 'touch' ? 0.007 : 0.005
        this.lookX += (e.clientX - this.look.x) * k
        this.lookY += (e.clientY - this.look.y) * k
        this.look.x = e.clientX
        this.look.y = e.clientY
      } else if (this.stick?.id === e.pointerId) {
        this.x = (e.clientX - this.stick.x) / 55
        this.y = (e.clientY - this.stick.y) / 55
      }
    })
    const end = (e: PointerEvent) => {
      if (this.look?.id === e.pointerId) this.look = undefined
      if (this.stick?.id === e.pointerId) {
        this.stick = undefined
        this.x = this.y = 0
      }
    }
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }

  move() {
    const k = (...c: string[]) => (c.some((v) => this.keys.has(v)) ? 1 : 0)
    let x = this.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')
    let y = this.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp')
    const l = Math.hypot(x, y)
    this.run = k('ShiftLeft', 'ShiftRight') > 0 || (!!this.stick && l > 1.25)
    if (l > 1) { x /= l; y /= l }
    return { x, y, amount: Math.min(1, l) }
  }
}
