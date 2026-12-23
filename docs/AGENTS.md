# Agents

Each agent has one job. Its full instructions are in `.claude/agents/`. They all follow the rules and the cycle in [ENGINES.md](ENGINES.md), and take work only from **Now** in [PLAN.md](PLAN.md).

## Working with the owner

When the owner shares an idea:

1. Repeat it briefly and refine it.
2. Say why it helps, what is wrong with it, and what could be better.
3. The owner confirms, changes or rejects it.
4. Only then write it into the project files.

When building:

5. Start only when the owner says so.
6. While building what was agreed, do it, review it, fix it and repeat, without stopping to ask about every step.
7. If something new comes up that was not agreed, ask first.

## Who does what

| Agent | One job | Owns | Hands over |
|---|---|---|---|
| Lead | Plans, combines everyone's work, releases, and talks with the owner | `src/main.ts`, `engine/save`, `engine/inventory`, the Hearth, sound, all documents | A playable version, with the plan and log up to date |
| `crops-engineer` | Planting, growth, watering, harvest | `engine/crops`, the garden | Tested growing rules, and pictures of every stage |
| `character-builder` | How characters look: faces, hair, expressions, bodies, new clothing pieces | `src/game/pieces`, `src/game/rig.ts`, [CHARACTERS.md](CHARACTERS.md) | Pictures beside the reference and in the game |
| `wardrobe-engineer` | The mix and match system | `engine/wardrobe`, `src/game/clothes.ts`, the clothes screen | Pieces that work together in every movement |
| `motion-engineer` | Walking, running, actions | `engine/motion`, `src/game/animate.ts` | Movement shown frame by frame from two sides |
| `water-engineer` | Lakes, shores, reflections | `engine/water`, the pond | Water checked at every time of day, with its cost |
| `world-engineer` | Houses from small parts, later scattering, variants and sleeping regions | `engine/kit`, `src/world/cottage.ts` | A house that matches the old one, and a second house from settings alone |
| `performance-engineer` | Speed, with no visible loss | `engine/perf`, how the world is drawn | Numbers and pictures from before and after |
| `debugger` | Proves the cause of a problem | Nothing; works in a copy | The proven cause and a tested fix |
| `reviewer` | Plays, tries to break, and scores | Nothing; never edits | Scores, must-fix problems and small problems |

## Who works on what

| Step in the plan | Builds | Checks | New agent? |
|---|---|---|---|
| Smooth edges and blur | `performance-engineer` | `reviewer` | No |
| Project documents | Lead | The owner | No |
| Two characters | `character-builder` for the look, then `wardrobe-engineer` for the new slots, then `motion-engineer` for how each one moves. Lead for choosing and naming | `reviewer`, then the owner | No |
| Building kit, cottage inside and repairs | `world-engineer` | `reviewer` | Made |
| Cooking | `crops-engineer`, with the lead | `reviewer` | No |
| Opening cutscene | Lead, with `motion-engineer` | `reviewer`, then the owner | Decide then |
| Second Hearth and first villager | `world-engineer` for the area, `character-builder` for the villager | `reviewer` | No, made by then |
| Weather, then seasons | `weather-engineer` | `reviewer` | **Yes** |

`debugger` is called whenever something is wrong and the cause is not clear. Everyone else rests.

## New agents, and when to make them

| Agent | Job | Create it when |
|---|---|---|
| `weather-engineer` | Wind, rain, wetness, cloud and light, then seasons | Weather becomes Now |

A new agent is made only when no current agent owns the area and the work is more than one task.

## What an agent reads

Only three things: its own file, [ENGINES.md](ENGINES.md), and the task it is given. Its own file holds its job and at most five mistakes to avoid, all from its own area. It does not read the log, the plan or the full list of lessons, and it looks up only the files it touches in `CODE_NOTES.md`.

The lead keeps [LESSONS.md](LESSONS.md) and copies a lesson only to the agent it concerns. A sixth line means an old one goes: turned into a test, merged or dropped.

## How they work together

1. The lead gives each agent one task, its own copy of the project, and what done means.
2. The agent follows the cycle: look, build, check, criticise, fix, hand over.
3. The lead combines the work and tests the whole game.
4. The reviewer checks it. Must-fix problems go back to the agent that owns the area.
5. The lead updates the plan, the log and the lessons, then releases.

- At most three agents build at once, and never two in the same files.
- An agent runs only when it has a task. If no agent owns an area, the lead does it.
- Agents never push, release, or add ideas of their own to Now. They suggest them in their report.
