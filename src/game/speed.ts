import type * as THREE from 'three'
import { createMeter } from '../../engine/perf/index.ts'
import { askRoute } from './touring'

declare const __VERSION__: string
export const version = __VERSION__

const REFRESH = 0.5
const NAMES = ['Frames a second', 'Slowest frame', 'Drawing calls', 'Triangles', 'Picture scale', 'Detail'] as const
type Detail = { name: string; step: number; steps: number }

const whole = (n: number) => Math.round(n).toLocaleString('en-GB')

export function cardName(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext(), more = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'not given by this browser')
}

export async function toClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true }), before = document.activeElement
    document.body.append(area)
    area.select()
    const done = document.execCommand('copy')
    area.remove()
    if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    return done
  }
}

export type Trial = { name: string; off: () => void; on: () => void }
const WARM = 4, ROUNDS = 14

async function findSlow(renderer: THREE.WebGLRenderer, draw: () => void, trials: Trial[], told: (text: string) => void) {
  const gl = renderer.getContext(), pixel = new Uint8Array(4), rest = () => new Promise((r) => requestAnimationFrame(r))
  const time = async () => {
    let total = 0, asked = 0
    for (let i = 0; i < WARM + ROUNDS; i++) {
      const from = performance.now()
      draw()
      const sent = performance.now()
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      if (i >= WARM) { total += performance.now() - from; asked += sent - from }
      if (i % 6 === 5) await rest()
    }
    return { total: total / ROUNDS, asked: asked / ROUNDS }
  }
  const lines: string[] = [], all = await time()
  lines.push(`Everything: ${all.total.toFixed(1)} ms, of which the processor: ${all.asked.toFixed(1)} ms`)
  for (const [i, t] of trials.entries()) {
    told(`Paused, testing ${i + 1} of ${trials.length}`)
    t.off()
    try { lines.push(`${t.name}: ${(await time()).total.toFixed(1)} ms`) } finally { t.on() }
  }
  lines.push(`Everything again: ${(await time()).total.toFixed(1)} ms`)
  return lines
}

export function makeSpeed(renderer: THREE.WebGLRenderer, button: HTMLElement, detail: () => Detail, draw: () => void, trials: Trial[]) {
  const meter = createMeter()
  let measured = '', shown = false, waited = 0, panel: HTMLElement | undefined, values: HTMLElement[] = [], copy: HTMLButtonElement, find: HTMLButtonElement, testing = false, found: string[] = [], byHand: HTMLTextAreaElement

  const read = () => {
    const now = meter.read(), d = detail()
    const measured = now ? [whole(now.rate), `${whole(now.slowest * 1000)} ms`, whole(now.calls), whole(now.triangles)] : ['...', '...', '...', '...']
    return [...measured, String(+renderer.getPixelRatio().toFixed(2)), `${d.name}, ${d.step} of ${d.steps}`]
  }
  const write = () => {
    waited = 0
    read().forEach((text, i) => { values[i].textContent = text })
  }
  const report = () => [
    `Hearthwood ${__VERSION__}, tested at ${new Date().toLocaleTimeString('en-GB')}`,
    ...(found.length ? ['Time for one picture', `Measured at detail ${measured}`, ...found, ''] : []),
    'Speed over the last 4 seconds',
    ...read().map((text, i) => `${NAMES[i]}: ${text}`),
    `Screen size: ${innerWidth} x ${innerHeight}, ${+devicePixelRatio.toFixed(2)} pixel density`,
    `Graphics card: ${cardName(renderer)}`,
  ].join('\n')

  function build() {
    const list = document.createElement('dl')
    values = NAMES.map((name) => {
      const row = document.createElement('div'), value = document.createElement('dd')
      row.append(Object.assign(document.createElement('dt'), { textContent: name }), value)
      list.append(row)
      return value
    })
    copy = Object.assign(document.createElement('button'), { textContent: 'Copy' })
    find = Object.assign(document.createElement('button'), { textContent: 'Find the slow part' })
    find.onclick = async () => {
      if (testing) return
      testing = copy.disabled = true
      const d = detail()
      measured = `${d.name}, ${d.step} of ${d.steps}`
      find.textContent = 'Testing, the game will pause'
      try {
        found = await findSlow(renderer, draw, trials, (text) => { find.textContent = text })
        find.textContent = 'Done. Copy, or take a screenshot'
        byHand.value = report()
        byHand.rows = byHand.value.split('\n').length + 2
        byHand.scrollTop = 0
        byHand.hidden = false
        panel?.classList.add('found')
      } finally {
        testing = copy.disabled = false
        dispatchEvent(new Event('resize'))
        meter.clear()
      }
    }
    const route = Object.assign(document.createElement('button'), { textContent: 'Run the speed route' })
    route.onclick = () => { if (!testing && !askRoute()) route.textContent = 'This browser does not allow it' }
    byHand = Object.assign(document.createElement('textarea'), { readOnly: true, hidden: true, rows: 4 })
    byHand.setAttribute('aria-label', 'Speed, to copy by hand')
    byHand.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation() })
    copy.onclick = async () => {
      const text = report(), done = await toClipboard(text)
      copy.textContent = done ? 'Copied' : 'Copy this text by hand'
      if (done) setTimeout(() => { copy.textContent = 'Copy' }, 2500)
      byHand.value = text
      byHand.hidden = done && !found.length
      if (!done) byHand.select()
    }
    const made = document.createElement('section')
    made.id = 'speed'
    made.setAttribute('aria-label', 'Speed')
    made.append(list, route, find, copy, byHand)
    document.body.append(made)
    return made
  }

  document.addEventListener('visibilitychange', () => meter.clear())
  button.setAttribute('aria-pressed', 'false')
  return {
    get testing() { return testing },
    toggle() {
      if (testing) return
      shown = !shown
      panel ??= build()
      panel.hidden = !shown
      button.setAttribute('aria-pressed', String(shown))
      renderer.info.autoReset = !shown
      meter.clear()
      copy.textContent = 'Copy'
      find.textContent = 'Find the slow part'
      found = []
      panel.classList.remove('found')
      byHand.rows = 4
      byHand.hidden = true
      if (shown) write()
    },
    frame(seconds: number, draw: () => void) {
      if (!shown) return draw()
      renderer.info.reset()
      draw()
      meter.add(seconds, renderer.info.render)
      waited += seconds
      if (waited >= REFRESH) write()
    },
  }
}
