export const LEFTOVER = 3
export const STEPS = [
  { id: 'asleep', goal: '', inside: true, warm: false },
  { id: 'cold', goal: 'Find something warm to wear.', inside: true, warm: false },
  { id: 'dark', goal: 'Step outside.', inside: true, warm: false },
  { id: 'wood', goal: 'Gather the leftover wood.', inside: false, warm: false },
  { id: 'home', goal: 'Take the wood inside and light the fireplace.', inside: false, warm: false },
  { id: 'photo', goal: 'Look at the picture by the fireplace.', inside: true, warm: true },
  { id: 'done', goal: '', inside: false, warm: true },
] as const
export type Step = (typeof STEPS)[number]['id']

const isStep = (id: unknown): id is Step => STEPS.some((s) => s.id === id)

export function createSteps(saved: unknown, newcomer: boolean) {
  const raw = (saved ?? {}) as { step?: unknown }
  let at = STEPS.findIndex((s) => s.id === (isStep(raw.step) ? raw.step : newcomer ? 'asleep' : 'done')), got = 0
  if (STEPS[at].id === 'home') got = LEFTOVER
  return {
    get step(): Step { return STEPS[at].id },
    get inside() { return STEPS[at].inside },
    get warm() { return STEPS[at].warm },
    get got() { return got },
    get done() { return STEPS[at].id === 'done' },
    get goal() { return STEPS[at].id === 'wood' ? `${STEPS[at].goal} ${got} of ${LEFTOVER}` : STEPS[at].goal },
    past(step: Step) { return at > STEPS.findIndex((s) => s.id === step) },
    finish(step: Step) {
      if (STEPS[at].id !== step || at === STEPS.length - 1) return false
      at++
      return true
    },
    gather() {
      if (STEPS[at].id !== 'wood') return false
      got = Math.min(LEFTOVER, got + 1)
      if (got === LEFTOVER) at++
      return true
    },
    spend() { got = 0 },
    toJSON: () => ({ step: STEPS[at].id }),
  }
}
export type Steps = ReturnType<typeof createSteps>
