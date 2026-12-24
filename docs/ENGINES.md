# Engines

`engine/` holds systems that work in any game. `src/` is Hearthwood, which uses them.

## Rules (`npm test` enforces the first three)
1. An engine imports only its own files. Files ending `.three.ts` may also import three.
2. Each engine has `index.ts`, a short `README.md` with a working example, and tests ending `.test.ts`.
3. Tests run in plain Node: `npm test`. So write relative imports with `.ts`, and avoid enums and constructor parameter properties.
4. Logic is separate from drawing. Logic takes time as an argument and random numbers from a seed, never from a clock or `Math.random`.
5. Content is data. Adding a crop or a coat means adding an entry, not code.
6. State goes out with `toJSON()` and comes back through a function that checks it. Bad or old data must never crash the game.
7. Keep it small. Build what the game uses now, shaped so it can grow. No speculative options.
8. No comments in the code, in engines or in the game. Clear names and small functions explain it; anything longer belongs in a README.

## Game rules every system respects
- Cozy, never a chore: nothing dies, decays or punishes, and there are no meters to keep full.
- The look is soft, painterly and miniature, like Tiny Glade. World materials go through `misty()` in `src/world/mist.ts`.
- One clear action at a time, on the existing prompt.

## The cycle
1. **Look**: read the code involved, and capture or measure how it is now.
2. **Build** the smallest complete version, with tests.
3. **Check**: `npm test`, `npx tsc --noEmit`, `play`, and pictures of every state you changed. Look at the pictures. After changing any shape, also run `npm run meshes` with the dev server on port 5199: no empty, broken, unlit or inside out triangles.
   - **Looks in motion:** compare a still, a slow turn of the camera and a busy moment, at the same place and time of day. Flicker shows only in motion.
   - **Speed:** measure at least three times each way. A gain smaller than the difference between runs does not count.
   - **Anything made from a seed:** try 200 seeds. Every one gives a valid result, and the same seed always gives the same result.
4. **Criticise** your own work as the reviewer would, and list what is wrong.
5. **Fix**, and go back to 3. Stop when nothing on the list matters to a player, after four rounds at most.
6. **Hand over**: commit in your own copy and report. List each thing that was asked for as built, missing, broken or not checked. Whoever combines the work updates the plan, the log and the lessons. The reviewer then tests it, and what it finds comes back to step 5.

## Engines
| Engine | Job |
|---|---|
| `save` | Keeps progress between visits, one section per system |
| `perf` | Culling, distance levels, merging, kept shadows, and picture quality that follows the frame rate |
| `wardrobe` | Mix and match outfits: slots, pieces, dyes, and rules for clashes, layers and random outfits |
| `crops` | Plots, planting, watering, growth and harvest for any length of time |
| `inventory` | Counts of things, by name |
| `motion` | Walking and running with planted feet, springs, and actions as data |
| `kit` | Buildings from a recipe: measures, places, names and checks the parts, and lays stones and tiles from a seed |
| `water` | Still water for a lake of any shape: shoreline, reflections, rings, floating things |
