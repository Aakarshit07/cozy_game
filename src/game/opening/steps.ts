export const LEFTOVER = 3
export const TWIGS = 3
export const FIRST = 3
export const SCRAPS = 3
export const PAIR = 2
export const BUNDLE = 5
type Row = { id: string; goal: string; inside: boolean; warm: boolean; count?: number; keep?: boolean }
const rows = <const T extends readonly Row[]>(list: T) => list
export const STEPS = rows([
  { id: 'asleep', goal: '', inside: true, warm: false },
  { id: 'cold', goal: 'Put something warm on.', inside: true, warm: false },
  { id: 'note', goal: 'Look at the other bed.', inside: true, warm: false },
  { id: 'dark', goal: 'Step outside.', inside: true, warm: false },
  { id: 'wood', goal: 'Find some wood for a fire.', inside: false, warm: false, count: LEFTOVER },
  { id: 'home', goal: 'Take the wood inside and light the fire.', inside: false, warm: false },
  { id: 'shutter', goal: 'Mend the shutter outside, by the bench.', inside: true, warm: true },
  { id: 'sticks', goal: 'Gather small sticks.', inside: false, warm: true, count: TWIGS },
  { id: 'torch', goal: 'Light a torch.', inside: false, warm: true },
  { id: 'look', goal: 'Walk out and see how far the mist has moved.', inside: false, warm: true },
  { id: 'rest', goal: 'Go in and rest by the fire.', inside: true, warm: true },
  { id: 'food', goal: 'Look for something to eat. Berries grow by the nearest house.', inside: true, warm: true },
  { id: 'first', goal: 'See what else is left at the first house.', inside: false, warm: true, count: FIRST, keep: true },
  { id: 'pot', goal: 'Take the pot home to the fireplace.', inside: false, warm: true },
  { id: 'clear', goal: 'Cut away the tree that fell behind the house.', inside: true, warm: true, count: 3, keep: true },
  { id: 'posts', goal: 'Raise the two front posts.', inside: false, warm: true, count: 2, keep: true },
  { id: 'boards', goal: 'Lift the roof boards back into place.', inside: false, warm: true, count: 3, keep: true },
  { id: 'second', goal: 'Look in the next house.', inside: false, warm: true, count: PAIR, keep: true },
  { id: 'lamp', goal: 'Light the lantern by the gate.', inside: false, warm: true },
  { id: 'reeds', goal: 'Gather reeds and poles in the thicket.', inside: false, warm: true, count: BUNDLE, keep: true },
  { id: 'evening', goal: 'Go home and rest by the fire.', inside: false, warm: true },
  { id: 'photo', goal: 'Look at the picture by the fireplace.', inside: true, warm: true },
  { id: 'find', goal: 'Find the big fireplace. The path leads to it.', inside: false, warm: true },
  { id: 'hearth', goal: '', inside: false, warm: true },
  { id: 'page', goal: 'Find the rest of the note along the path.', inside: false, warm: true, count: SCRAPS, keep: true },
  { id: 'pillow', goal: 'Go home and look under the pillow of the other bed.', inside: false, warm: true },
  { id: 'trail', goal: 'Follow the dotted line past the Hearth.', inside: false, warm: true },
  { id: 'done', goal: '', inside: false, warm: true },
])
export type Step = (typeof STEPS)[number]['id']

const isStep = (id: unknown): id is Step => STEPS.some((s) => s.id === id)

export const DAYLIGHT: Partial<Record<Step, number>> = { clear: 0.45, posts: 0.48, boards: 0.52, second: 0.63, lamp: 0.79, reeds: 0.79, evening: 0.79 }
const ORDER = 3
const MOVED: Record<string, Partial<Record<string, Step>>> = { old: { photo: 'shutter', second: 'pot' }, 2: { photo: 'clear', second: 'pot' } }
export const savedAt = (step: Step) => ({ step, order: ORDER })
export function createSteps(saved: unknown, newcomer: boolean) {
  const old = (saved ?? {}) as { step?: unknown; order?: unknown }, moved = old.order === ORDER ? undefined : MOVED[old.order === 2 ? 2 : 'old'][String(old.step)], raw = moved ? { step: moved } : old
  let at = STEPS.findIndex((s) => s.id === (isStep(raw.step) ? raw.step : newcomer ? 'asleep' : 'done')), got = 0
  if (STEPS[at].id === 'home') got = LEFTOVER
  const start: Row = STEPS[at], before = (raw as { got?: unknown }).got
  if (start.keep && Number.isInteger(before)) got = Math.min(start.count! - 1, Math.max(0, before as number))
  const now = (): Row & { id: Step } => STEPS[at]
  return {
    get step(): Step { return now().id },
    get inside() { return now().inside },
    get warm() { return now().warm },
    get got() { return got },
    get done() { return now().id === 'done' },
    get goal() { const { goal, count } = now(); return count ? `${goal} ${got} of ${count}` : goal },
    past(step: Step) { return at > STEPS.findIndex((s) => s.id === step) },
    finish(step: Step) {
      if (now().id !== step || at === STEPS.length - 1) return false
      at++
      return true
    },
    gather(step: Step) {
      const { id, count } = now()
      if (id !== step || !count) return false
      got = Math.min(count, got + 1)
      if (got === count) {
        at++
        if (id !== 'wood') got = 0
      }
      return true
    },
    spend() { got = 0 },
    toJSON: () => ({ step: now().id, order: ORDER, ...(now().keep ? { got } : {}) }),
  }
}
export type Steps = ReturnType<typeof createSteps>
