import type { CropId } from '../world/crops'

const leaf = (d: string, c = '#8dba57') => `<path d="${d}" fill="${c}"/>`
const ART: Record<CropId, string> = {
  radish: leaf('M15 13C8 11 7 5 8 2c6 1 8 5 8 11zM17 13c0-7 3-10 8-10 0 6-3 9-8 10z') + '<path d="M16 11c6 0 9 4 9 8 0 5-5 8-9 12-4-4-9-7-9-12 0-4 3-8 9-8z" fill="#dc3f66"/><path d="M11 25c2 2 4 4 5 6 1-2 3-4 5-6-3 1-7 1-10 0z" fill="#f6dcdc"/>',
  carrot: leaf('M15 12C10 9 9 5 10 2c4 1 6 5 6 10zM16 12c-1-6 1-9 3-11 2 4 1 8-3 11zM17 12c2-6 5-8 9-7-1 4-4 7-9 7z') + '<path d="M16 10c6 0 8 3 7 7-1 5-5 10-7 14-2-4-6-9-7-14-1-4 1-7 7-7z" fill="#ee8f3f"/><path d="M10 17h5M18 21h4M12 23h4" stroke="#c96f2a" stroke-width="1.4" stroke-linecap="round"/>',
  strawberry: '<path d="M16 9c7-3 12 1 11 7-1 7-7 12-11 15C12 28 6 23 5 16 4 10 9 6 16 9z" fill="#d8343c"/><path d="M11 16v1M16 15v1M21 16v1M13 21v1M18 21v1M16 26v1" stroke="#ffd98a" stroke-width="1.6" stroke-linecap="round"/>' + leaf('M16 10c-4 3-8 2-10-1 3-1 5-2 7-2l2-5h2l2 5c2 0 4 1 7 2-2 3-6 4-10 1z', '#7db15a'),
  cabbage: '<circle cx="16" cy="17" r="13" fill="#8fb387"/><path d="M16 6c7 1 10 6 10 11s-4 11-10 11S6 22 6 17 9 7 16 6z" fill="#cfe0ae"/><path d="M16 28V11M16 22l-6-6M16 22l6-6M16 16l-4-4M16 16l4-4" stroke="#8fb387" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
  sunflower: `<g fill="#ffcf4a">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="16" cy="5.5" rx="3" ry="5" transform="rotate(${i * 30} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="7" fill="#6b4327"/><circle cx="16" cy="16" r="3.4" fill="#8a6a35"/>`,
  pumpkin: '<ellipse cx="16" cy="19" rx="14" ry="11" fill="#d9772f"/><ellipse cx="16" cy="19" rx="9" ry="11" fill="#ee9440"/><ellipse cx="16" cy="19" rx="3.8" ry="11" fill="#f7ab58"/><path d="M14 9c0-3 1-5 4-7l2 2c-2 1-2 3-2 5z" fill="#8a9a55"/>',
  tomato: '<path d="M16 9c8-2 13 3 13 9 0 7-6 12-13 12S3 25 3 18c0-6 5-11 13-9z" fill="#e0482f"/><path d="M8 15c1-2 3-3 5-3" stroke="#ffb39a" stroke-width="2" fill="none" stroke-linecap="round"/>' + leaf('M16 11c-4 3-7 2-9 0 3-2 5-2 7-2l1-6h2l1 6c2 0 4 0 7 2-2 2-5 3-9 0z', '#6fa24a'),
}
type Entry = { id: CropId; name: string; start: number }

export function makeSeedTray(crops: Entry[], choose: (id: CropId) => void) {
  const tray = document.createElement('div'), basket = document.createElement('p')
  tray.id = 'seeds'
  tray.setAttribute('role', 'group')
  tray.setAttribute('aria-label', 'Seeds to plant')
  tray.innerHTML = '<b aria-hidden="true">Q</b>'
  basket.id = 'basket'
  basket.setAttribute('aria-live', 'polite')
  const buttons = crops.map((c, i) => {
    const b = document.createElement('button')
    b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ART[c.id]}</svg><span></span>`
    b.title = `${c.name} seeds (${i + 1})`
    b.onclick = (e) => { choose(c.id); if (e.detail) b.blur() }
    tray.append(b)
    return b
  })
  document.body.append(basket, tray)
  let was = ''
  return {
    show(near: boolean, chosen: CropId, seeds: (id: CropId) => number) {
      const key = near + chosen + crops.map((c) => seeds(c.id))
      if (key === was) return
      was = key
      document.body.classList.toggle('gardening', near)
      tray.inert = !near
      crops.forEach((c, i) => {
        const n = seeds(c.id), b = buttons[i]
        b.querySelector('span')!.textContent = String(n)
        b.setAttribute('aria-label', `${c.name} seeds, ${n} left`)
        b.setAttribute('aria-pressed', String(c.id === chosen))
        b.disabled = n === 0
        b.hidden = n === 0 && c.start === 0
      })
    },
    basket(text: string) {
      if (text && basket.textContent !== text) basket.textContent = text
      basket.classList.toggle('on', !!text)
    },
  }
}
