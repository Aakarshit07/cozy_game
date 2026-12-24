# motion

Walking, running and acting for any character with two legs. Pure maths: no renderer, no clock, and the same result at 20 and at 144 frames a second. Metres, seconds, radians; +y is up and +z is ahead. Turns are about the x axis unless named otherwise, so a negative swing goes forwards.

## A character that walks
```ts
const leg = { thigh: 0.45, shin: 0.45, heel: 0.08, toe: 0.14 }   // `shin` reaches down to the sole; `toe` to the ball of the foot
let phase = 0
function frame(dt: number, speed: number) {
  phase += (speed * dt) / stride(speed, leg).length                // this is what keeps the feet from sliding
  const g = gait(phase, speed, leg)
  g.legs.forEach((l, i) => { hips[i].rotation.x = l.hip; knees[i].rotation.x = l.knee })
  body.position.y = g.pelvis.bob; body.position.x = g.pelvis.sway
  g.arms.forEach((a, i) => { arms[i].rotation.x = a.swing; elbows[i].rotation.x = -a.elbow })
}
```
Speed alone blends standing, walking and running, in proportion to the length of the legs. Add `ankle` (its height above the sole) to `leg` if the foot turns on its own, and apply `l.ankle`. Without it, the boot rolls from heel to ball.

## Feet that stay where they stand, on any ground
```ts
const walker = new Walker(leg, 0.1, (x, z) => heightOfGround(x, z)) // 0.1 from the middle of the body to a hip
walker.update(dt, { x, z, yaw })                                   // after moving the body
walker.body()                                                      // sway, bob, lean and arms, as in gait()
const f = walker.feet[0]                                           // where this foot is, whether it is planted, how high it is lifted
solveLeg({ at, along, pitch: f.pitch, roll: f.roll }, leg)         // `at` is the foot from its hip, `along` points to the toes
```
`solveLeg` returns the turn of the thigh as a quaternion, plus `knee` and `ankle`. `walker.landed` lists the feet that just touched down, for sounds and dust. Lower the body by `hipCeiling` when a foot would be out of reach.

## All of it together
[example.ts](example.ts) is a whole program: a stick figure walks, runs and rests over hills with planted feet, and waves. It is strict TypeScript and needs nothing but this folder and a browser. Copy the folder, then:
```
npx esbuild motion/example.ts --bundle --outfile=example.js && echo '<body><script src=example.js></script>' > index.html
```

## Actions as data
```ts
const wave: Clip = {
  length: 1.2, in: 0.15, out: 0.3, events: { hello: 0.4 },
  keys: [{ at: 0, pose: { arm: 0 } }, { at: 0.4, pose: { arm: -2.6 }, ease: 'out' }, { at: 1.2, pose: { arm: 0 } }],
}
const actions = new Actions(['crouch'])          // channels that belong to the legs
actions.play('wave', wave, (event) => { /* sent once, at 0.4 s, even if the wave is cut short */ })
actions.update(dt)
actions.whole = walking ? 0 : 1                  // while walking, only the upper body acts
arm.rotation.x = actions.mix('arm', g.arms[0].swing)
```
Channel names are yours. A new action fades in over the old one.

## Small tools
`Spring` (exact, for cloth, lean and glances), `ease` and `travel` (a value or a distance under easing), `twoBone`, `wrap`, `smooth`.

## Sharp turns

A person who turns quickly lifts the feet and steps round. `Walker` does the same, and planted feet never slide. The settings are in `STEPS`; pass your own as the fourth argument for a different body.

| Setting | Meaning |
|---|---|
| `gap`, `wide` | How far each foot stays from the middle, as a share of `width`, going straight and turning hard |
| `skew` | The most a foot in the air may point away from the body, in radians |
| `restep` | A planted foot turned further than this is lifted |
| `short`, `reach` | How far ahead a turning step lands, and how far it may stray, as a share of leg length |
| `calm`, `sharp` | Turning speeds, in radians a second, where the change begins and is complete |
| `low` | How much of the usual lift a step gets when it does not start behind the body |

## The look of a walk and a run

`WALK` and `RUN` in `gait.ts` hold the look as numbers, and speed blends one into the other. Lengths are shares of the leg.

| Setting | Meaning |
|---|---|
| `reach`, `back` | How far the body travels over a planted foot, and how far that is moved behind the hips |
| `swing`, `lift`, `peak`, `tuck` | How the foot in the air travels: how strongly it hurries forward, its height, when it is highest (lower is earlier), and how far its toes point down |
| `track` | How far apart the feet land, as a share of the width of the hips |
| `sink`, `bounce`, `low` | How far the hips sit down, how much they rise and fall, and when in the step they are lowest |
| `sway`, `roll`, `twist` | Side to side, tipping and turning. A negative `twist` moves each shoulder with its own arm |
| `lean`, `loaded` | Leaning ahead, and the extra when carrying |
| `arm`, `armBack`, `elbow`, `curl`, `late` | How far the arms swing, how far back they sit, how bent they are, the extra bend in front, and how late it comes |

A person takes steps of about twice the leg length when running, four to four and a half a second. Longer steps on short legs look like lunging: lower the speed instead.
