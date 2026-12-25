import { COTTAGE, HEARTH, NEIGHBOURS, PATH_POINTS, POND } from '../world/terrain'
import { TRAIL } from './finds'

const X = 70, Z = 135, S = 2.6
const at = (p: { x: number; z: number }) => ({ x: (p.x + X) * S, y: (p.z + Z) * S })
const line = (all: { x: number; z: number }[]) => all.map((p, i) => { const q = at(p); return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}` }).join('')
const put = (p: { x: number; z: number }, art: string) => { const q = at(p); return `<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})">${art}</g>` }
const HOUSE = '<path d="M-7 5V-3L0-9 7-3V5z" fill="#c98f6a"/><path d="M-10-2 0-11 10-2" fill="none"/>', RUIN = '<path d="M-6 4v-6l4-5 2 3 3-1 3 3v6z" fill="#b8ab93"/>'
const LANTERN = '<path d="M-6 6-4-5h8L6 6z" fill="#e9b25c"/><path d="M-7-5 0-12 7-5z" fill="#c98f6a"/>'

export function makeChart(box: HTMLElement, where: () => { x: number; z: number }, closed: () => void) {
  const svg = box.querySelector('svg')!, button = box.querySelector('button')!
  function draw() {
    const pond = at(POND), out = at({ x: -26, z: -84 })
    svg.innerHTML = `<defs><radialGradient id="faded" cx="70%" cy="82%" r="62%"><stop offset=".55" stop-color="#8f979b" stop-opacity="0"/><stop offset="1" stop-color="#8f979b" stop-opacity=".8"/></radialGradient></defs>
      <path d="M6 9 90 4l88 5 90-6 76 6-3 110 5 120-4 108 3 99-92-4-88 6-90-6-72 5 3-118-4-106 4-118z" fill="#ecdfbd"/>
      <g stroke="#5b4636" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">
        <ellipse cx="${pond.x}" cy="${pond.y}" rx="27" ry="21" fill="#9fc0c4"/>
        <path d="${line(PATH_POINTS)}" stroke="#a5815c" stroke-width="4"/>
        <path d="${line(TRAIL)}" stroke="#b2382f" stroke-width="3" stroke-dasharray="1 9"/>
        ${put(COTTAGE, HOUSE)}${NEIGHBOURS.map((n) => put(n, RUIN)).join('')}${put(HEARTH, LANTERN)}
      </g>
      <path d="M6 9 90 4l88 5 90-6 76 6-3 110 5 120-4 108 3 99-92-4-88 6-90-6-72 5 3-118-4-106 4-118z" fill="url(#faded)"/>
      <g fill="#4a372a"><text x="${at(COTTAGE).x - 14}" y="${at(COTTAGE).y + 24}" text-anchor="middle">home</text><text x="${at(HEARTH).x + 14}" y="${at(HEARTH).y + 4}">Hearth</text><text x="${out.x}" y="${out.y}" fill="#b2382f" transform="rotate(-6 ${out.x} ${out.y})">this way</text></g>
      ${put(where(), '<circle r="9" fill="#fff6df" opacity=".6"/><circle r="5" fill="#b2382f" stroke="#fff6df" stroke-width="2"/>')}`
  }
  const it = {
    get open() { return !box.hidden },
    show() { draw(); box.hidden = false; button.focus({ preventScroll: true }) },
    close() { if (box.hidden) return; box.hidden = true; closed() },
  }
  button.onclick = it.close
  box.onclick = (e) => { if (e.target === box) it.close() }
  return it
}
export type Chart = ReturnType<typeof makeChart>
