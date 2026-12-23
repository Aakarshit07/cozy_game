import type { Clip } from '../../engine/motion/index.ts'

/**
 * What the character can do, as data. Lengths are metres, angles radians.
 * crouch: hips down. shift: hips forward. side: hips sideways. pitch: bend forward. twist, roll: turn and tilt of the body.
 * head X nods down, Y turns, Z tilts. arm X is negative forwards, Y turns inwards, Z is outwards; elbow folds the forearm forwards. R is the side of the axe and the can.
 * axe: its angle in the hand. edge: which way the blade faces. grip: 1 brings the other hand to the handle. foot: where that foot rests, forward or back. heel: how far that foot tips onto its toes.
 */
export type Move = Clip & {
  /** Seconds the player stands still for it. Without it, walking off simply blends the move away. */ lock?: number
  /** Step this close to the target first */ reach?: number
}
/** Parts of the body that belong to the legs once the player walks */
export const LOWER = ['crouch', 'shift', 'side', 'pitch', 'twist', 'roll', 'footL', 'footR', 'heelL', 'heelR']

const rest = { crouch: 0, shift: 0, pitch: 0, twist: 0, roll: 0 }
const arms = { armLx: 0, armRx: 0, armLy: 0, armRy: 0, armLz: 0.12, armRz: 0.12, elbowL: 0.15, elbowR: 0.15 }
/** Standing again with nothing in the hands, to begin and to end on */
const stand = { ...rest, ...arms, footL: 0, footR: 0, heelL: 0, heelR: 0, headX: 0, headZ: 0 }
/** Down on one knee, the other foot flat in front */
const kneel = { crouch: 0.32, shift: -0.05, footL: -0.24, footR: 0.14, heelL: 1, heelR: 0 }

const list = <Name extends string>(moves: Record<Name, Move>) => moves
export const MOVES = list({
  chop: {
    length: 1, in: 0.08, out: 0.3, lock: 0.64, reach: 1.05, events: { hit: 0.38 },
    keys: [
      { at: 0, pose: { ...rest, armRx: -0.4, armRz: 0.1, elbowR: 0.5, axe: 1.35, edge: 0, grip: 0, headX: 0, headY: 0, footL: 0.1, footR: -0.12 } },
      { at: 0.24, pose: { twist: 0.75, pitch: 0, roll: -0.06, shift: -0.04, side: 0.03, crouch: 0.02, armRx: -1.05, armRz: 0.95, elbowR: 0.7, axe: 2.3, edge: -1.2, grip: 1, headX: 0.08, headY: -0.6 }, ease: 'out' },
      { at: 0.29, pose: { twist: 0.8, armRx: -1.08, armRz: 1, axe: 2.35 } },
      { at: 0.38, pose: { twist: -0.2, pitch: 0.2, roll: 0.03, shift: 0.05, side: 0, crouch: 0.07, armRx: -1.12, armRz: 0, elbowR: 0.25, axe: 2.75, edge: -1.35, headX: 0, headY: 0.1 }, ease: 'in' },
      { at: 0.44, pose: { twist: -0.15, pitch: 0.17, armRx: -1.08, elbowR: 0.34, crouch: 0.055 }, ease: 'out' },
      { at: 0.6, pose: { twist: -0.1, pitch: 0.14, shift: 0.04, armRx: -1, armRz: 0, elbowR: 0.4, axe: 2.7, edge: -1.35, grip: 1 } },
      { at: 1, pose: { ...rest, side: 0, armRx: -0.1, armRz: 0.1, elbowR: 0.28, axe: 1.35, edge: 0, grip: 0, headX: 0, headY: 0, footL: 0.05, footR: -0.05 } },
    ],
  },
  plant: {
    length: 1.7, in: 0.22, out: 0.35, reach: 0.62, events: { set: 0.75 },
    keys: [
      { at: 0, pose: stand },
      { at: 0.45, pose: { ...kneel, pitch: 0.55, armLx: -0.95, armRx: -0.7, armLy: 0.2, armRy: 0.2, armLz: 0, armRz: 0.05, elbowL: 0.55, elbowR: 0.6, headX: 0.12 } },
      { at: 0.75, pose: { ...kneel, pitch: 0.78, armLx: -0.95, armRx: -0.8, armLz: -0.12, armRz: -0.05, elbowL: 0.12, elbowR: 0.3, headX: 0 }, ease: 'in' },
      // and two pats to firm the soil
      { at: 0.92, pose: { armLx: -0.9, armRx: -0.75, elbowL: 0.65, elbowR: 0.7, pitch: 0.72 } },
      { at: 1.03, pose: { armLx: -0.9, armRx: -0.8, elbowL: 0.2, elbowR: 0.25, pitch: 0.78 }, ease: 'in' },
      { at: 1.16, pose: { ...kneel, elbowL: 0.6, elbowR: 0.65, pitch: 0.7, headX: 0, armLx: -0.85, armRx: -0.75 } },
      { at: 1.7, pose: stand },
    ],
  },
  water: {
    length: 2, in: 0.2, out: 0.35, reach: 0.8, events: { pour: 0.45, stop: 1.5 },
    keys: [
      { at: 0, pose: stand },
      { at: 0.3, pose: { armRx: -0.35, armRz: 0.1, armRy: 0.1, elbowR: 1.05, armLx: 0.1, armLz: 0.3, elbowL: 0.5, pitch: 0.04, headX: 0.15 } },
      { at: 0.5, pose: { armRx: -0.75, elbowR: 0.75, armLz: 0.42, pitch: 0.16, crouch: 0.025, twist: -0.1, headX: 0.25, roll: 0.03, footR: 0.08, footL: -0.06 } },
      { at: 1, pose: { armRx: -0.68, elbowR: 0.8, twist: 0.12, roll: -0.02, pitch: 0.19 } },
      { at: 1.5, pose: { armRx: -0.75, armRz: 0.1, armRy: 0.1, elbowR: 0.75, armLx: 0.1, armLz: 0.42, elbowL: 0.5, twist: -0.08, pitch: 0.16, crouch: 0.025, headX: 0.25, headZ: 0.1 } },
      { at: 2, pose: { ...stand, elbowR: 0.4 } },
    ],
  },
  harvest: {
    length: 2, in: 0.2, out: 0.35, reach: 0.6, events: { pull: 0.62 },
    keys: [
      { at: 0, pose: stand },
      { at: 0.36, pose: { crouch: 0.24, shift: -0.08, pitch: 0.82, armLx: -0.95, armRx: -0.95, armLy: 0.2, armRy: 0.2, armLz: -0.05, armRz: -0.05, elbowL: 0.35, elbowR: 0.35, headX: -0.1 } },
      { at: 0.52, pose: { crouch: 0.27, pitch: 0.86, elbowL: 0.12, elbowR: 0.12 } },
      { at: 0.74, pose: { crouch: 0, shift: -0.05, pitch: -0.12, armLx: -0.7, armRx: -0.7, elbowL: 0.9, elbowR: 0.9, headX: 0.1 }, ease: 'out' },
      // held up for a good look
      { at: 0.95, pose: { crouch: 0.01, shift: 0, pitch: 0, armLx: -0.62, armRx: -0.62, armLy: 0.55, armRy: 0.55, elbowL: 1.35, elbowR: 1.35, headX: 0.24, headZ: 0.16 } },
      { at: 1.45, pose: { pitch: -0.03, armLx: -0.7, armRx: -0.7, armLy: 0.55, armRy: 0.55, armLz: -0.05, armRz: -0.05, elbowL: 1.45, elbowR: 1.45, headX: 0.18, headZ: -0.1 } },
      { at: 2, pose: stand },
    ],
  },
  pet: {
    length: 2.6, in: 0.25, out: 0.4, reach: 0.62,
    keys: [
      { at: 0, pose: stand },
      // one hand on the knee, the other from the ears down the back
      { at: 0.45, pose: { ...kneel, pitch: 0.3, armLx: -1.15, armLy: 0.1, armLz: 0, elbowL: 0.35, armRx: -0.35, armRy: 0.25, armRz: 0.12, elbowR: 0.85, headX: 0.1, headZ: 0.1 } },
      ...[0.75, 1.05, 1.35, 1.65, 1.95].map((at, i) => ({ at, pose: i % 2 ? { armLx: -1.2, elbowL: 0.3, pitch: 0.32, headZ: 0.16 } : { armLx: -0.85, elbowL: 0.62, pitch: 0.28, headZ: 0.05 } })),
      { at: 2, pose: { ...kneel, armRx: -0.35, armRy: 0.25, armRz: 0.12, elbowR: 0.85, armLy: 0.1, armLz: 0, headX: 0.1 } },
      { at: 2.6, pose: stand },
    ],
  },
  lay: {
    length: 1.05, in: 0.12, out: 0.3, reach: 1.42, events: { set: 0.45 },
    keys: [
      { at: 0, pose: { ...stand, armLx: -0.5, armRx: -0.5, elbowL: 0.9, elbowR: 0.9 } },
      { at: 0.18, pose: { armLx: -1.1, armRx: -1.1, armLz: 0.1, armRz: 0.1, elbowL: 1.2, elbowR: 1.2, pitch: -0.08 } },
      { at: 0.45, pose: { crouch: 0.03, shift: 0.04, pitch: 0.3, footL: 0.12, footR: -0.08, armLx: -1.6, armRx: -1.6, elbowL: 0.2, elbowR: 0.2, headX: 0.1 }, ease: 'in' },
      { at: 0.62, pose: { crouch: 0.03, pitch: 0.32, armLx: -1.5, armRx: -1.5, armLz: 0.2, armRz: 0.2, elbowL: 0.12, elbowR: 0.12, headX: 0.1 } },
      { at: 1.05, pose: stand },
    ],
  },
  light: {
    length: 4.4, in: 0.2, out: 0.8, lock: 0.7, reach: 1.42, events: { flare: 0.6 },
    keys: [
      { at: 0, pose: stand },
      { at: 0.4, pose: { crouch: 0.03, shift: 0.04, pitch: 0.24, footL: 0.12, footR: -0.08, armLx: -1.45, armLz: 0, elbowL: 0.5, armRx: -1.05, armRy: 0.25, elbowR: 1, headX: 0.15 }, ease: 'out' },
      { at: 0.8, pose: { crouch: 0.03, pitch: 0.3, armLx: -1.6, elbowL: 0.15, armRx: -1, armRy: 0.25, elbowR: 0.95, headX: 0.12 } },
      { at: 1.5, pose: { crouch: 0, shift: -0.04, pitch: -0.1, footL: -0.12, footR: 0, heelL: 0, armLx: -0.45, armRx: -0.45, armLy: -0.3, armRy: -0.3, armLz: 0.4, armRz: 0.4, elbowL: 0.7, elbowR: 0.7, headX: -0.3 } },
      { at: 3.4, pose: { crouch: 0, shift: -0.03, pitch: -0.13, footL: -0.12, footR: 0, armLx: -0.4, armRx: -0.4, armLy: -0.35, armRy: -0.35, armLz: 0.45, armRz: 0.45, elbowL: 0.65, elbowR: 0.65, headX: -0.42 } },
      { at: 4.4, pose: stand },
    ],
  },
  pickup: {
    length: 0.85, in: 0.1, out: 0.25, events: { grab: 0.28 },
    keys: [
      { at: 0, pose: { ...rest, armLx: 0, armLy: 0, armLz: 0.1, elbowL: 0.15, headX: 0 } },
      { at: 0.28, pose: { crouch: 0.24, shift: -0.07, pitch: 0.8, armLx: -0.95, armLz: 0, elbowL: 0.1, twist: 0.1, headX: -0.1 }, ease: 'out' },
      { at: 0.6, pose: { crouch: 0, shift: 0, pitch: 0.04, armLx: -2.15, armLy: 0.2, armLz: 0.05, elbowL: 1.7, twist: -0.1, headX: 0 } }, // over the shoulder, onto the bundle
      { at: 0.85, pose: { ...rest, armLx: -0.2, armLy: 0, armLz: 0.12, elbowL: 0.3 } },
    ],
  },
})
export type MoveName = keyof typeof MOVES

/** Small things to do while standing about, picked in turn. `calm` ones also suit people who ask for less motion. */
export const IDLES: (Clip & { calm?: boolean })[] = [
  { length: 5, in: 0.8, out: 0.9, calm: true, keys: [{ at: 0, pose: { side: 0, roll: 0 } }, { at: 1, pose: { side: 0.055, roll: -0.045, crouch: 0.012, headZ: 0.05 } }, { at: 4, pose: { side: 0.055, roll: -0.045, crouch: 0.012, headZ: 0.05 } }, { at: 5, pose: { side: 0, roll: 0, crouch: 0, headZ: 0 } }] },
  { length: 2.4, in: 0.3, out: 0.5, keys: [ // a tug at the hat
    { at: 0, pose: { armLx: 0, armLz: 0.13, elbowL: 0.15 } }, { at: 0.55, pose: { armLx: -2.3, armLz: 0.55, elbowL: 0.95, headX: 0.12, headZ: -0.1, pitch: 0.03 } }, { at: 0.85, pose: { armLx: -2.22, elbowL: 1.05, headZ: 0.03, headX: 0.2 } },
    { at: 1.1, pose: { armLx: -2.32, elbowL: 0.95, headZ: -0.09, headX: 0.12 } }, { at: 1.4, pose: { armLx: -2.25, armLz: 0.55, elbowL: 1.05, headZ: 0.02, headX: 0.1 } }, { at: 2.4, pose: { armLx: 0, armLz: 0.13, elbowL: 0.15, headX: 0, headZ: 0, pitch: 0 } }] },
  { length: 5, in: 0.8, out: 0.9, calm: true, keys: [{ at: 0, pose: { side: 0, roll: 0 } }, { at: 1, pose: { side: -0.055, roll: 0.045, crouch: 0.012, headZ: -0.05 } }, { at: 4, pose: { side: -0.055, roll: 0.045, crouch: 0.012, headZ: -0.05 } }, { at: 5, pose: { side: 0, roll: 0, crouch: 0, headZ: 0 } }] },
  { length: 4.6, in: 0.7, out: 0.9, keys: [ // up at the clouds
    { at: 0, pose: { headX: 0, headY: 0 } }, { at: 1, pose: { headX: -0.5, headY: 0.35, pitch: -0.07, shift: 0.015 } }, { at: 3.4, pose: { headX: -0.55, headY: -0.3, pitch: -0.08, shift: 0.015 } }, { at: 4.6, pose: { headX: 0, headY: 0, pitch: 0, shift: 0 } }] },
  { length: 3.2, in: 0.4, out: 0.6, keys: [ // a good stretch
    { at: 0, pose: { ...rest, ...arms, heelL: 0, heelR: 0, headX: 0, headZ: 0 } },
    { at: 0.5, pose: { crouch: 0.03, pitch: 0.06, armLx: -0.8, armRx: -0.8, elbowL: 1.6, elbowR: 1.6 } },
    { at: 1.3, pose: { crouch: -0.025, pitch: -0.14, shift: 0.04, armLx: -1.05, armRx: -1.05, armLy: -0.5, armRy: -0.5, armLz: 0.95, armRz: 0.95, elbowL: 1.5, elbowR: 1.5, heelL: 0.25, heelR: 0.25, headX: -0.22, headZ: 0.08, roll: 0.05 } },
    { at: 2.1, pose: { crouch: -0.025, pitch: -0.16, shift: 0.04, armLx: -1.05, armRx: -1.05, armLy: -0.65, armRy: -0.65, armLz: 1.05, armRz: 1.05, elbowL: 1.4, elbowR: 1.4, heelL: 0.28, heelR: 0.28, headX: -0.25, headZ: -0.05, roll: -0.04 } },
    { at: 3.2, pose: { ...rest, ...arms, heelL: 0, heelR: 0, headX: 0, headZ: 0 } }] },
]
