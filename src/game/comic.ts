import dusk from '../assets/comic/1.jpg'
import supper from '../assets/comic/2.jpg'
import basket from '../assets/comic/3.jpg'
import storm from '../assets/comic/4.jpg'
import hearth from '../assets/comic/5.jpg'
import hold from '../assets/comic/6.jpg'

type Panel = { picture: string; alt: string; story?: string; says?: { who: string; line: string; side: 'left' | 'right' }[] }
const PANELS: Panel[] = [
  { picture: dusk, alt: 'The village at dusk. Everyone stands around a great stone fireplace, and its fire lights the meadow.', story: 'Every evening, the whole village came to the Hearth.' },
  { picture: supper, alt: 'A family of four around a small table by the fire at home.', story: 'We always had stew. We always had too much.' },
  { picture: basket, alt: 'The sister points at an empty wood basket. The brother looks at it happily.', says: [{ who: 'Sister', line: 'It would be so nice if somebody filled this.', side: 'left' }, { who: 'Brother', line: 'It would!', side: 'right' }] },
  { picture: storm, alt: 'A wall of grey mist comes over the hills towards the cottage.', story: 'Then the storm came.' },
  { picture: hearth, alt: 'The great fireplace stands cold and dark, blown out by the wind.' },
  { picture: hold, alt: 'The sister and the brother hold on to each other in the grey.', says: [{ who: 'Someone', line: 'Don’t let go.', side: 'right' }] },
]

export function makeComic(box: HTMLElement, sound: { page: () => void }) {
  let shown = 0, done = () => {}, openAt = 0
  box.innerHTML = `<ol>${PANELS.map((p) => `<li><figure><img src="${p.picture}" alt="${p.alt}">${p.story ? `<figcaption>${p.story}</figcaption>` : ''}${(p.says ?? []).map((s) => `<blockquote class="${s.side}"><span class="unseen">${s.who}: </span>${s.line}</blockquote>`).join('')}</figure></li>`).join('')}</ol><div class="ends"><button class="skip">Skip the story</button><button class="next">Next</button></div>`
  const all = [...box.querySelectorAll('li')], next = box.querySelector<HTMLButtonElement>('.next')!, skip = box.querySelector<HTMLButtonElement>('.skip')!
  function draw() {
    all.forEach((li, i) => { li.classList.toggle('on', i < shown); li.classList.toggle('now', i === shown - 1); li.ariaHidden = i < shown ? null : 'true' })
    next.textContent = shown === PANELS.length ? 'Begin' : 'Next'
  }
  function close() {
    if (box.hidden) return
    box.hidden = true
    done()
  }
  function turn() {
    if (box.hidden || performance.now() - openAt < 250) return
    if (shown === PANELS.length) return close()
    shown++
    sound.page()
    draw()
  }
  next.onclick = (e) => { e.stopPropagation(); turn() }
  skip.onclick = (e) => { e.stopPropagation(); close() }
  box.onclick = turn
  return {
    play(then: () => void) {
      done = then
      shown = 1
      openAt = performance.now()
      box.hidden = false
      draw()
      next.focus({ preventScroll: true })
    },
    key(code: string) {
      if (box.hidden) return false
      if (code === 'Escape') close()
      else if (['KeyE', 'ArrowRight', 'Space', 'Enter'].includes(code) && document.activeElement !== skip) { if (code === 'KeyE' || code === 'ArrowRight' || document.activeElement !== next) turn() }
      return true
    },
  }
}
