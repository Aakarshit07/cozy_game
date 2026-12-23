# Hearthwood

A cozy 3D browser game in Three.js and TypeScript. `engine/` holds systems that work in any game; `src/` is this game.

- Build only what is under **Now** in `docs/PLAN.md`. Start when the owner says so, and ask before adding anything new.
- Write the owner's ideas as given. Mark anything extra as a suggestion.
- No comments in the code.
- Content is data: a new crop, coat or tree is an entry, not new code.
- Nothing in the game punishes the player.

Check work with `npm test`, `npx tsc --noEmit`, and pictures from the running game.

| Need | Read |
|---|---|
| How to build a system | `docs/ENGINES.md` |
| How things should look | `docs/DESIGN.md` |
| What the game is | `docs/PRODUCT.md` |

An agent reads its own file, `docs/ENGINES.md` and its task. It opens the others only when the task needs them.
