import * as THREE from 'three'
import { spread, type Spread } from '../../engine/perf/index.ts'
import { height } from '../world/terrain'
import { cardName, toClipboard, version } from './speed'

const STOPS = [
  { name: 'gate', from: 0 }, { name: 'path', from: 0.2 }, { name: 'meadow', from: 0.42 }, { name: 'lake', from: 0.6 }, { name: 'Hearth', from: 0.8 },
]
const TRACK = new THREE.CatmullRomCurve3([[-3, 27], [-2.4, 19], [-1, 12.5], [5, 8.6], [8, 3], [7.6, -5], [8.6, -11], [3, -15], [-5, -14.5], [-9.5, -18], [-6, -25], [3, -27], [11, -28], [16, -31.5]].map(([x, z]) => new THREE.Vector3(x, 0, z)))
const CAMERA = { behind: 0.085, up: 3.4, aim: 1.3 }
const STEP = 1 / 20
const WARM = 100

export function trackAt(k: number, camera: THREE.Vector3, hero: THREE.Vector3) {
  TRACK.getPointAt(CAMERA.behind + k * (1 - CAMERA.behind), hero)
  TRACK.getPointAt(k * (1 - CAMERA.behind), camera)
  hero.y = height(hero.x, hero.z)
  camera.y = Math.max(height(camera.x, camera.z), hero.y) + CAMERA.up
}
export const AIM = CAMERA.aim

type Lap = { all: Spread; script: number; stops: { name: string; time: number }[]; calls: number; triangles: number }
type Detail = { name: string; level: number }
type Trial = { name: string; off: () => void; on: () => void }
type Tour = { renderer: THREE.WebGLRenderer; pictures: number; details: Detail[]; trials: Trial[]; pin: (level: number) => void; start: () => void; move: (k: number, dt: number) => void; draw: () => void }

const ms = (n: number) => `${n.toFixed(1)} ms`

export function makeRoute({ renderer, pictures, details, trials, pin, start, move, draw }: Tour) {
  const gl = renderer.getContext(), pixel = new Uint8Array(4), rest = () => new Promise((r) => requestAnimationFrame(r))
  const panel = document.createElement('section'), told = document.createElement('p'), text = Object.assign(document.createElement('textarea'), { readOnly: true, hidden: true })
  const button = (label: string, onclick: () => void) => Object.assign(document.createElement('button'), { textContent: label, onclick, hidden: true })
  const copy = button('Copy', async () => {
    const done = await toClipboard(text.value)
    copy.textContent = done ? 'Copied' : 'Copy this text by hand'
    if (done) setTimeout(() => { copy.textContent = 'Copy' }, 2500)
    else text.select()
  })
  const again = button('Run it again', () => void run()), back = button('Back to the game', () => location.reload())
  panel.id = 'speed'
  panel.setAttribute('aria-label', 'Speed route')
  told.setAttribute('aria-live', 'polite')
  text.setAttribute('aria-label', 'Speed route results')
  panel.append(told, text, copy, again, back)
  document.body.append(panel)

  async function ride(label: string, level: number, trial?: Trial): Promise<Lap> {
    const times: number[] = [], scripts: number[] = [], stops = STOPS.map((s) => ({ ...s, times: [] as number[] }))
    let calls = 0, triangles = 0, script = 0
    pin(level)
    trial?.off()
    const picture = (k: number) => {
      const from = performance.now()
      renderer.info.reset()
      move(k, STEP)
      draw()
      script = performance.now() - from
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      return performance.now() - from
    }
    start()
    const warm = Math.min(WARM, pictures)
    told.textContent = `${label}: getting ready`
    for (let i = 0; i < warm; i++) { await rest(); picture(i / warm) }
    start()
    for (let i = 0; i < pictures; i++) {
      if (i % Math.ceil(pictures / 10) === 0) told.textContent = `${label}: ${Math.round((i / pictures) * 100)}%`
      await rest()
      const k = i / Math.max(1, pictures - 1), time = picture(k)
      times.push(time)
      scripts.push(script)
      stops.filter((s) => k >= s.from).at(-1)!.times.push(time)
      calls = Math.max(calls, renderer.info.render.calls)
      triangles = Math.max(triangles, renderer.info.render.triangles)
    }
    trial?.on()
    return { all: spread(times), script: spread(scripts).typical, stops: stops.filter((s) => s.times.length).map((s) => ({ name: s.name, time: spread(s.times).typical })), calls, triangles }
  }

  async function run() {
    const reset = renderer.info.autoReset, laps: { name: string; lap: Lap }[] = [], costs: { name: string; lap: Lap }[] = []
    for (const b of [text, copy, again, back]) b.hidden = true
    told.hidden = false
    panel.classList.remove('found')
    renderer.info.autoReset = false
    try {
      const all = details.length + trials.length + 1
      let at = 0
      const label = (name: string) => `Part ${++at} of ${all}, ${name.toLowerCase()}`
      for (const d of details) laps.push({ name: d.name, lap: await ride(label(d.name), d.level) })
      for (const t of trials) costs.push({ name: t.name, lap: await ride(label(t.name), details[0].level, t) })
      costs.push({ name: `${details[0].name}, again`, lap: await ride(label(`${details[0].name}, again`), details[0].level) })
    } finally { renderer.info.autoReset = reset }
    text.value = [
      `Hearthwood ${version}, speed route at ${new Date().toLocaleTimeString('en-GB')}`,
      `The same ${pictures} pictures each time. Under 17 ms is smooth.`,
      ...laps.flatMap(({ name, lap }) => ['', name, `Typical ${ms(lap.all.typical)}, slow ${ms(lap.all.slow)}, worst ${ms(lap.all.worst)}, script ${ms(lap.script)}`,
        lap.stops.map((s) => `${s.name} ${s.time.toFixed(1)}`).join(', '),
        `Most drawn: ${lap.calls} calls, ${lap.triangles.toLocaleString('en-GB')} triangles`]),
      '', `Typical on ${details[0].name.toLowerCase()}, one change at a time`,
      ...costs.map(({ name, lap }) => `${name}: ${ms(lap.all.typical)}, ${lap.stops[0].name} ${lap.stops[0].time.toFixed(1)}`), '',
      `Screen: ${innerWidth} x ${innerHeight}, ${+devicePixelRatio.toFixed(2)} pixel density`,
      `Graphics card: ${cardName(renderer)}`,
    ].join('\n')
    text.rows = text.value.split('\n').length + 3
    panel.classList.add('found')
    told.hidden = true
    for (const b of [text, copy, again, back]) b.hidden = false
  }
  return { run }
}
