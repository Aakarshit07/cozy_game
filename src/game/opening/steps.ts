export const LEFTOVER = 3
export const TWIGS = 3
type Row = { id: string; goal: string; inside: boolean; warm: boolean; count?: number }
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
  { id: 'photo', goal: 'Look at the picture by the fireplace.', inside: true, warm: true },
  { id: 'done', goal: '', inside: false, warm: true },
])
export type Step = (typeof STEPS)[number]['id']

const isStep = (id: unknown): id is Step => STEPS.some((s) => s.id === id)

export function createSteps(saved: unknown, newcomer: boolean) {
  const raw = (saved ?? {}) as { step?: unknown }
  let at = STEPS.findIndex((s) => s.id === (isStep(raw.step) ? raw.step : newcomer ? 'asleep' : 'done')), got = 0
  if (STEPS[at].id === 'home') got = LEFTOVER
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
    toJSON: () => ({ step: now().id }),
  }
}
export type Steps = ReturnType<typeof createSteps>
