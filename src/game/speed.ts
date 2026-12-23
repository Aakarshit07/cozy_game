import type * as THREE from 'three'
import { createMeter } from '../../engine/perf/index.ts'

const REFRESH = 0.5
const NAMES = ['Frames a second', 'Slowest frame', 'Drawing calls', 'Triangles', 'Picture scale', 'Detail'] as const
type Detail = { name: string; step: number; steps: number }

const whole = (n: number) => Math.round(n).toLocaleString('en-GB')

function cardName(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext(), more = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'not given by this browser')
}

async function toClipboard(text: string) {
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

export function makeSpeed(renderer: THREE.WebGLRenderer, button: HTMLElement, detail: () => Detail) {
  const meter = createMeter()
  let shown = false, waited = 0, panel: HTMLElement | undefined, values: HTMLElement[] = [], copy: HTMLButtonElement, byHand: HTMLTextAreaElement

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
    'Hearthwood speed, over the last 4 seconds',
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
    byHand = Object.assign(document.createElement('textarea'), { readOnly: true, hidden: true, rows: 4 })
    byHand.setAttribute('aria-label', 'Speed, to copy by hand')
    byHand.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation() })
    copy.onclick = async () => {
      const text = report(), done = await toClipboard(text)
      copy.textContent = done ? 'Copied' : 'Copy this text by hand'
      if (done) setTimeout(() => { copy.textContent = 'Copy' }, 2500)
      byHand.hidden = done
      if (!done) { byHand.value = text; byHand.select() }
    }
    const made = document.createElement('section')
    made.id = 'speed'
    made.setAttribute('aria-label', 'Speed')
    made.append(list, copy, byHand)
    document.body.append(made)
    return made
  }

  document.addEventListener('visibilitychange', () => meter.clear())
  button.setAttribute('aria-pressed', 'false')
  return {
    toggle() {
      shown = !shown
      panel ??= build()
      panel.hidden = !shown
      button.setAttribute('aria-pressed', String(shown))
      renderer.info.autoReset = !shown
      meter.clear()
      copy.textContent = 'Copy'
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
